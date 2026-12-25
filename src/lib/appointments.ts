import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { chmod, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

export type AppointmentStatus = "new" | "confirmed" | "completed" | "cancelled";
export type Appointment = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  whatsapp: string;
  date: string;
  time: string;
  timezone: "America/Toronto";
  message: string;
  status: AppointmentStatus;
  createdAt: string;
};
export type DashboardUser = { id: string; name: string; email: string; phone: string; role: "owner" | "partner" | "admin"; active: boolean; passwordHash: string; createdAt: string; sessionVersion?: number; resetTokenHash?: string; resetTokenExpiresAt?: number };

type Store = { appointments: Appointment[]; users: DashboardUser[] };
const dataDir = process.env.FINAB_DATA_DIR || path.join(process.cwd(), "data");
const dataFile = path.join(dataDir, "appointments.json");
const secret = process.env.FINAB_SESSION_SECRET || "change-this-finab-session-secret";

async function ensureStore(): Promise<Store> {
  await mkdir(dataDir, { recursive: true });
  try { return JSON.parse(await readFile(dataFile, "utf8")) as Store; } catch { const empty = { appointments: [], users: [] }; await writeFile(dataFile, JSON.stringify(empty, null, 2), "utf8"); return empty; }
}
async function saveStore(store: Store) { const tmp = `${dataFile}.tmp`; await writeFile(tmp, JSON.stringify(store, null, 2), { encoding: "utf8", mode: 0o600 }); await chmod(tmp, 0o600); await rename(tmp, dataFile); }
export async function listAppointments() { return (await ensureStore()).appointments.sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`)); }
export async function addAppointment(input: Omit<Appointment, "id" | "status" | "createdAt" | "timezone">) { const store = await ensureStore(); const appointment: Appointment = { ...input, id: randomBytes(10).toString("hex"), status: "new", timezone: "America/Toronto", createdAt: new Date().toISOString() }; store.appointments.push(appointment); await saveStore(store); return appointment; }
export async function updateAppointment(id: string, status: AppointmentStatus) { const store = await ensureStore(); const item = store.appointments.find((a) => a.id === id); if (!item) return null; item.status = status; await saveStore(store); return item; }
export async function archiveAndClearAppointments() { const store = await ensureStore(); const archivedCount = store.appointments.length; const archiveDir = path.join(dataDir, "appointment-archives"); await mkdir(archiveDir, { recursive: true }); const archiveFile = path.join(archiveDir, `appointments-archive-${new Date().toISOString().replace(/[:.]/g, "-")}.json`); await writeFile(archiveFile, JSON.stringify({ archivedAt: new Date().toISOString(), appointments: store.appointments }, null, 2), "utf8"); store.appointments = []; await saveStore(store); return { archivedCount, archiveFile: path.basename(archiveFile) }; }
export function hashPassword(password: string) { const salt = randomBytes(16).toString("hex"); return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`; }
export function verifyPassword(password: string, stored: string) { const [salt, hash] = stored.split(":"); if (!salt || !hash) return false; const actual = scryptSync(password, salt, 64); return timingSafeEqual(actual, Buffer.from(hash, "hex")); }
export async function ensureAdminUser() { const store = await ensureStore(); const email = (process.env.FINAB_ADMIN_EMAIL || "").toLowerCase().trim(); const password = process.env.FINAB_ADMIN_PASSWORD || ""; if (email && password && !store.users.some((u) => u.email === email)) { store.users.push({ id: randomBytes(10).toString("hex"), name: process.env.FINAB_ADMIN_NAME || "Administrateur FINAB", email, phone: process.env.FINAB_ADMIN_PHONE || "", role: "owner", active: true, passwordHash: hashPassword(password), createdAt: new Date().toISOString() }); await saveStore(store); } return store; }
export async function findUser(login: string) { const store = await ensureAdminUser(); const normalized = login.toLowerCase().trim(); return store.users.find((u) => u.active && (u.email === normalized || u.phone === login.trim())) || null; }
export async function createDashboardUser(input: { name: string; email: string; phone: string; password: string; role: "partner" | "admin" }) { const store = await ensureAdminUser(); const email = input.email.toLowerCase().trim(); if (input.password.length < 12 || input.password.length > 128) throw new Error("Le mot de passe doit contenir entre 12 et 128 caractères."); if (store.users.some((u) => u.email === email || (input.phone && u.phone === input.phone))) throw new Error("Cet utilisateur existe déjà."); const user: DashboardUser = { id: randomBytes(10).toString("hex"), name: input.name.trim(), email, phone: input.phone.trim(), role: input.role, active: true, passwordHash: hashPassword(input.password), createdAt: new Date().toISOString(), sessionVersion: 0 }; store.users.push(user); await saveStore(store); return { ...user, passwordHash: undefined };
}
export async function issuePasswordResetToken(email: string, now = Date.now()) {
  const store = await ensureAdminUser();
  const user = store.users.find((candidate) => candidate.active && candidate.email === email.toLowerCase().trim());
  if (!user) return null;
  const token = randomBytes(32).toString("base64url");
  user.resetTokenHash = createHash("sha256").update(token).digest("hex");
  user.resetTokenExpiresAt = now + 30 * 60 * 1000;
  await saveStore(store);
  return { token, user: { id: user.id, name: user.name, email: user.email } };
}
export async function issuePasswordResetTokenForUser(userId: string, now = Date.now()) {
  const store = await ensureAdminUser();
  const user = store.users.find((candidate) => candidate.id === userId && candidate.active);
  if (!user) return null;
  const token = randomBytes(32).toString("base64url");
  user.resetTokenHash = createHash("sha256").update(token).digest("hex");
  user.resetTokenExpiresAt = now + 30 * 60 * 1000;
  await saveStore(store);
  return { token, user: { id: user.id, name: user.name, email: user.email } };
}
export async function revokePasswordResetToken(token: string) {
  const store = await ensureAdminUser();
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const user = store.users.find((candidate) => candidate.resetTokenHash === tokenHash);
  if (!user) return;
  delete user.resetTokenHash;
  delete user.resetTokenExpiresAt;
  await saveStore(store);
}
export async function completePasswordReset(token: string, password: string, now = Date.now()) {
  if (!token || token.length > 256 || password.length < 12 || password.length > 128) return false;
  const store = await ensureAdminUser();
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const user = store.users.find((candidate) => {
    const storedHash = candidate.resetTokenHash;
    return typeof storedHash === "string" && /^[a-f0-9]{64}$/.test(storedHash) && timingSafeEqual(Buffer.from(storedHash, "hex"), Buffer.from(tokenHash, "hex"));
  });
  if (!user || !user.active || !user.resetTokenExpiresAt || user.resetTokenExpiresAt <= now) {
    if (user) { delete user.resetTokenHash; delete user.resetTokenExpiresAt; await saveStore(store); }
    return false;
  }
  user.passwordHash = hashPassword(password);
  user.sessionVersion = (user.sessionVersion ?? 0) + 1;
  delete user.resetTokenHash;
  delete user.resetTokenExpiresAt;
  await saveStore(store);
  return true;
}
export async function listUsers() { return (await ensureAdminUser()).users.map(({ passwordHash, resetTokenHash, resetTokenExpiresAt, sessionVersion, ...user }) => { void passwordHash; void resetTokenHash; void resetTokenExpiresAt; void sessionVersion; return user; }); }
export function createSession(user: Pick<DashboardUser, "id" | "email" | "role" | "sessionVersion">) { const payload = Buffer.from(JSON.stringify({ id: user.id, email: user.email, role: user.role, ver: user.sessionVersion ?? 0, exp: Date.now() + 1000 * 60 * 60 * 12 })).toString("base64url"); const sig = createHmac("sha256", secret).update(payload).digest("base64url"); return `${payload}.${sig}`; }
export function readSession(token?: string) { try { if (!token) return null; const [payload, sig] = token.split("."); const expected = createHmac("sha256", secret).update(payload).digest("base64url"); if (!sig || sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null; const data = JSON.parse(Buffer.from(payload, "base64url").toString()) as { id: string; email: string; role: string; ver?: number; exp: number }; return data.exp > Date.now() ? data : null; } catch { return null; } }
export async function readCurrentSession(token?: string) { const session = readSession(token); if (!session) return null; const store = await ensureAdminUser(); const user = store.users.find((candidate) => candidate.id === session.id && candidate.active); if (!user || (session.ver ?? 0) !== (user.sessionVersion ?? 0)) return null; return session; }
export const allowedWindows: Record<number, [number, number][]> = { 1: [[12, 18]], 2: [[10, 14], [18, 21]], 3: [[10, 14], [18, 21]], 4: [[10, 14]] };
export function isAllowedSlot(date: string, time: string) { const [y, m, d] = date.split("-").map(Number); const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); const hour = Number(time.split(":")[0]) + Number(time.split(":")[1]) / 60; return (allowedWindows[weekday] || []).some(([from, to]) => hour >= from && hour < to); }
