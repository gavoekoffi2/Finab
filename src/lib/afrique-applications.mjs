import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { createCvStore } from "./afrique-cv.mjs";
import { redactPaymentPersonalData } from "./afrique-payment.mjs";

// Registre local des candidatures FINAB Afrique : c'est la source de vérité.
// Le Google Sheet (Apps Script) n'est qu'une copie : son indisponibilité ne doit jamais
// faire perdre une candidature déjà payée.
let queue = Promise.resolve();

function storeFile(dataDir, env) {
  return path.join(dataDir || env.FINAB_DATA_DIR || path.join(process.cwd(), "data"), "afrique-candidatures.json");
}

const FINAL_STATUSES = new Set(["retenue", "non_retenue"]);
const RETENTION_MONTHS = 24;
function plusUtcMonths(timestamp, months) {
  const date = new Date(timestamp);
  const totalMonth = date.getUTCFullYear() * 12 + date.getUTCMonth() + months;
  const year = Math.floor(totalMonth / 12);
  const month = totalMonth % 12;
  const day = Math.min(date.getUTCDate(), new Date(Date.UTC(year, month + 1, 0)).getUTCDate());
  return Date.UTC(year, month, day, date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds(), date.getUTCMilliseconds());
}

async function withStore(file, change) {
  const task = queue.then(async () => {
    await mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
    let rows = [];
    try {
      const parsed = JSON.parse(await readFile(file, "utf8"));
      if (Array.isArray(parsed)) rows = parsed;
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
    }
    const before = JSON.stringify(rows);
    const result = await change(rows);
    if (JSON.stringify(rows) !== before) {
      const temporary = `${file}.${process.pid}.${Date.now()}.tmp`;
      await writeFile(temporary, JSON.stringify(rows), { encoding: "utf8", mode: 0o600 });
      await rename(temporary, file);
    }
    return result;
  });
  queue = task.catch(() => undefined);
  return task;
}

/**
 * Enregistre une candidature payée. Idempotent : un même submissionId n'est enregistré qu'une fois.
 * Retourne { created, application }.
 */
export async function saveApplication(application, { env = process.env, dataDir = undefined } = {}) {
  if (!application || typeof application.submissionId !== "string") throw new Error("CANDIDATURE_INVALIDE");
  return withStore(storeFile(dataDir, env), (rows) => {
    const existing = rows.find((row) => row.submissionId === application.submissionId);
    if (existing) return { created: false, application: existing };
    const record = { ...application, reference: `FA27-${application.submissionId}`, status: "nouvelle", forwardStatus: "en_attente", receivedAt: new Date().toISOString() };
    rows.push(record);
    return { created: true, application: record };
  });
}

export async function markForwarded(submissionId, forwardStatus, { env = process.env, dataDir = undefined } = {}) {
  return withStore(storeFile(dataDir, env), (rows) => {
    const row = rows.find((item) => item.submissionId === submissionId);
    if (row) { row.forwardStatus = forwardStatus; row.forwardedAt = new Date().toISOString(); }
    return Boolean(row);
  });
}

export const APPLICATION_STATUSES = ["nouvelle", "en_etude", "retenue", "non_retenue"];

/** Purge les dossiers finalisés après 24 mois et leurs pièces personnelles associées. */
export async function cleanupExpiredApplications({ env = process.env, dataDir = undefined, now = Date.now } = {}) {
  const root = dataDir || env.FINAB_DATA_DIR || path.join(process.cwd(), "data");
  const cvStore = createCvStore({ env: { ...env, FINAB_DATA_DIR: root }, now });
  return withStore(storeFile(dataDir, env), async (rows) => {
    const expired = [];
    for (const row of rows) {
      if (!FINAL_STATUSES.has(row.status)) continue;
      const endMs = [row.completedAt, row.updatedAt, row.receivedAt].map((value) => Date.parse(value || "")).find(Number.isFinite);
      if (!Number.isFinite(endMs)) continue;
      if (!row.completedAt) row.completedAt = new Date(endMs).toISOString();
      if (now() >= plusUtcMonths(endMs, RETENTION_MONTHS)) expired.push(row);
    }
    if (!expired.length) return 0;
    const ids = expired.map((row) => row.submissionId).filter((id) => typeof id === "string");
    await redactPaymentPersonalData(ids, { env, dataDir, now });
    for (const id of ids) await cvStore.removeAttached(id);
    const expiredSet = new Set(ids);
    for (let index = rows.length - 1; index >= 0; index -= 1) {
      if (expiredSet.has(rows[index].submissionId)) rows.splice(index, 1);
    }
    return ids.length;
  });
}

export async function updateApplicationStatus(submissionId, status, { env = process.env, dataDir = undefined } = {}) {
  if (!APPLICATION_STATUSES.includes(status)) throw new Error("STATUT_INVALIDE");
  return withStore(storeFile(dataDir, env), (rows) => {
    const row = rows.find((item) => item.submissionId === submissionId);
    if (!row) return null;
    row.status = status;
    row.updatedAt = new Date().toISOString();
    if (FINAL_STATUSES.has(status)) row.completedAt = row.completedAt || row.updatedAt;
    else delete row.completedAt;
    return row;
  });
}

export async function listApplications({ env = process.env, dataDir = undefined } = {}) {
  await cleanupExpiredApplications({ env, dataDir });
  return withStore(storeFile(dataDir, env), (rows) => [...rows].sort((a, b) => String(b.receivedAt).localeCompare(String(a.receivedAt))));
}

if (process.env.NODE_ENV === "production") {
  const retentionTimer = setInterval(() => {
    cleanupExpiredApplications().catch(() => console.error("[finab-afrique] nettoyage de rétention impossible"));
  }, 60 * 60 * 1000);
  retentionTimer.unref?.();
}
