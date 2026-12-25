import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

export const DOSSIER_FEE_XOF = 25000;
export const PAYMENT_CURRENCY = "CAD";
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const STRIPE_SESSION_ID = /^cs_(?:test|live)_[A-Za-z0-9]+$/;
let journalQueue = Promise.resolve();

export const DEFAULT_FEE_CAD_CENTS = 6042;
export const CONTACT_EMAIL = "info@finablasolution.cloud";
export const AFRIQUE_COLLECTION_COUNTRIES = Object.freeze([
  "Guinée", "Burkina Faso", "Togo", "Bénin", "Côte d'Ivoire", "Sénégal", "Mali", "Niger", "Cameroun", "Tchad",
  "Gabon", "Congo-Brazzaville", "République démocratique du Congo", "République centrafricaine", "Madagascar", "Burundi",
  "Rwanda", "Djibouti", "Comores", "Mauritanie",
]);

export function approvedCollectionCountries(env = process.env) {
  const raw = String(env.FINAB_AFRIQUE_COLLECTION_COUNTRIES_JSON || "").trim();
  if (!raw || raw.length > 2000) return [];
  let parsed;
  try { parsed = JSON.parse(raw); } catch { return []; }
  if (!Array.isArray(parsed) || parsed.length < 1 || parsed.length > AFRIQUE_COLLECTION_COUNTRIES.length) return [];
  if (parsed.some((country) => typeof country !== "string" || !AFRIQUE_COLLECTION_COUNTRIES.includes(country))) return [];
  return [...new Set(parsed)];
}

// Montant fixe en centimes CAD. 6042 = 60,42 $ CAD (référence 25 000 XOF au taux du 10 novembre 2026).
export function configuredCadAmountCents(env = process.env) {
  if (env.FINAB_AFRIQUE_FEE_CAD_APPROVED === "false") return 0;
  const raw = env.FINAB_AFRIQUE_FEE_CAD_CENTS;
  const value = raw === undefined || raw === "" ? String(DEFAULT_FEE_CAD_CENTS) : String(raw);
  if (!/^\d{1,8}$/.test(value)) return 0;
  const amount = Number(value);
  return Number.isSafeInteger(amount) && amount >= 50 ? amount : 0;
}

export function formatCad(cents) {
  return `${(cents / 100).toFixed(2).replace(".", ",")} $ CAD`;
}

export const DEFAULT_PAYMENT_TERMS_VERSION = "2026-11-v1";
export function defaultPaymentTerms(amountCadCents = DEFAULT_FEE_CAD_CENTS) {
  return `Les frais d’étude de dossier de ${formatCad(amountCadCents)} (référence : 25 000 F CFA) couvrent uniquement l’examen de votre candidature par FINAB. `
    + "Ils ne garantissent ni sélection, ni embauche, ni revenu. Le paiement est traité de façon sécurisée par Stripe et débité en dollars canadiens; votre banque peut appliquer ses propres frais. "
    + "Une fois le paiement confirmé, les frais ne sont pas remboursables, sauf en cas de double paiement ou d’erreur technique : "
    + `écrivez alors à ${CONTACT_EMAIL} avec votre référence de candidature pour obtenir le remboursement du montant concerné.`;
}

// Conditions : un texte par défaut peut être utilisé, mais uniquement après approbation explicite de son empreinte SHA-256.
export function approvedPaymentTerms(env = process.env) {
  const custom = (env.FINAB_AFRIQUE_PAYMENT_TERMS_TEXT || "").trim();
  const text = custom || defaultPaymentTerms(configuredCadAmountCents(env) || DEFAULT_FEE_CAD_CENTS);
  const version = custom ? (env.FINAB_AFRIQUE_PAYMENT_TERMS_VERSION || "") : DEFAULT_PAYMENT_TERMS_VERSION;
  const hash = createHash("sha256").update(text).digest("hex");
  const ready = text.trim().length > 0 && text.length <= 10000
    && /^[a-zA-Z0-9._-]{1,30}$/.test(version)
    && env.FINAB_AFRIQUE_PAYMENT_TERMS_APPROVED_SHA256 === hash;
  return { ready, text: ready ? text : "", version: ready ? version : "" };
}

function stripeEnvironment(env) {
  const secretKey = (env.STRIPE_SECRET_KEY || "").trim();
  const declared = (env.STRIPE_ENVIRONMENT || "").trim();
  const match = /^sk_(test|live)_[A-Za-z0-9]+$/.exec(secretKey);
  if (!match || !["test", "live"].includes(declared) || declared !== match[1]) return null;
  return { environment: match[1], secretKey };
}

// Chaque approbation financière, juridique et opérationnelle est explicite et vérifiée côté serveur.
export function paymentReadinessIssues(env = process.env) {
  const issues = [];
  const stripe = stripeEnvironment(env);
  if (env.FINAB_AFRIQUE_PAYMENT_ENABLED !== "true") issues.push("FINAB_AFRIQUE_PAYMENT_ENABLED n’est pas à true");
  if (!stripe) issues.push("STRIPE_SECRET_KEY et STRIPE_ENVIRONMENT absents ou incohérents");
  if (!/^whsec_[A-Za-z0-9_+/=-]+$/.test(env.STRIPE_WEBHOOK_SECRET || "")) issues.push("STRIPE_WEBHOOK_SECRET absent ou invalide");
  if (!configuredCadAmountCents(env)) issues.push("montant CAD invalide (FINAB_AFRIQUE_FEE_CAD_CENTS)");
  if (env.FINAB_AFRIQUE_FEE_CAD_APPROVED !== "true") issues.push("montant CAD non approuvé");
  if (env.FINAB_STRIPE_ACCOUNT_COUNTRY !== "CA") issues.push("pays du compte Stripe différent de CA ou non renseigné");
  if (env.FINAB_STRIPE_ACCOUNT_COUNTRY_VERIFIED !== "true") issues.push("pays du compte Stripe non vérifié");
  if (!approvedPaymentTerms(env).ready) issues.push("conditions de paiement non approuvées ou empreinte incorrecte");
  if (env.FINAB_AFRIQUE_COLLECTION_COUNTRIES_APPROVED !== "true") issues.push("pays de collecte non approuvés");
  if (!approvedCollectionCountries(env).length) issues.push("liste explicite des pays de collecte absente ou invalide");
  if (env.FINAB_AFRIQUE_PAYMENT_DOWNSTREAM_VERIFIED !== "true") issues.push("traitement downstream non vérifié");
  if (stripe?.environment === "live" && env.FINAB_AFRIQUE_LIVE_COLLECTION_APPROVED !== "true") issues.push("collecte live non approuvée explicitement");
  return issues;
}

export function isPaymentCollectionReady(env = process.env) {
  return paymentReadinessIssues(env).length === 0;
}

function validateReturnUrl(value) {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.hostname !== "finablasolution.cloud" || url.pathname !== "/afrique/recrutement") {
    throw new Error("URL de retour Stripe refusée.");
  }
  return url;
}

export function buildStripeCheckoutForm({ submissionId, successUrl, cancelUrl, amountCadCents }) {
  if (!UUID_V4.test(String(submissionId || ""))) throw new Error("Identifiant de candidature invalide.");
  if (!Number.isSafeInteger(amountCadCents) || amountCadCents < 50 || amountCadCents > 99999999) throw new Error("Montant CAD invalide.");
  const success = validateReturnUrl(successUrl);
  const cancel = validateReturnUrl(cancelUrl);
  success.searchParams.set("payment", "return");
  success.searchParams.set("submissionId", submissionId);
  success.searchParams.set("session_id", "{CHECKOUT_SESSION_ID}");
  cancel.searchParams.set("payment", "cancel");
  cancel.searchParams.set("submissionId", submissionId);

  const form = new URLSearchParams({
    mode: "payment",
    success_url: success.toString().replace(/%7BCHECKOUT_SESSION_ID%7D/i, "{CHECKOUT_SESSION_ID}"),
    cancel_url: cancel.toString(),
    client_reference_id: submissionId,
    "line_items[0][quantity]": "1",
    "payment_method_types[0]": "card",
    "line_items[0][price_data][currency]": "cad",
    "line_items[0][price_data][unit_amount]": String(amountCadCents),
    "line_items[0][price_data][product_data][name]": "Frais d’étude de dossier — recrutement FINAB Afrique",
    "line_items[0][price_data][product_data][description]": "Frais d’étude de dossier uniquement. Ne garantit ni sélection, ni embauche, ni recrutement.",
    "metadata[submission_id]": submissionId,
    "metadata[fee_type]": "dossier_review",
    "metadata[reference_amount_xof]": String(DOSSIER_FEE_XOF),
    "metadata[fee_currency]": PAYMENT_CURRENCY,
    "payment_intent_data[metadata][submission_id]": submissionId,
    "payment_intent_data[metadata][fee_type]": "dossier_review",
  });
  return form;
}

export function isVerifiedStripeCheckoutSession(session, { sessionId, submissionId, amountCadCents, environment }) {
  if (!session || typeof session !== "object") return false;
  const metadata = session.metadata && typeof session.metadata === "object" ? session.metadata : {};
  return String(session.id || "") === String(sessionId)
    && STRIPE_SESSION_ID.test(String(session.id || ""))
    && session.mode === "payment"
    && session.status === "complete"
    && session.payment_status === "paid"
    && String(session.currency || "").toLowerCase() === "cad"
    && Number(session.amount_total) === amountCadCents
    && Boolean(session.livemode) === (environment === "live")
    && session.client_reference_id === submissionId
    && metadata.submission_id === submissionId
    && metadata.fee_type === "dossier_review"
    && metadata.fee_currency === PAYMENT_CURRENCY
    && Number(metadata.reference_amount_xof) === DOSSIER_FEE_XOF;
}

function journalPath(dataDir, env) {
  return path.join(dataDir || env.FINAB_DATA_DIR || path.join(process.cwd(), "data"), "afrique-payment-sessions.json");
}

async function withJournal(file, change) {
  const task = journalQueue.then(async () => {
    await mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
    let rows = [];
    try {
      const parsed = JSON.parse(await readFile(file, "utf8"));
      if (Array.isArray(parsed)) rows = parsed;
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
    }
    const result = await change(rows);
    const temporary = `${file}.${process.pid}.${Date.now()}.tmp`;
    await writeFile(temporary, JSON.stringify(rows), { encoding: "utf8", mode: 0o600 });
    await rename(temporary, file);
    return result;
  });
  journalQueue = task.catch(() => undefined);
  return task;
}

async function stripeJson(fetchImpl, url, secretKey, init = {}) {
  const response = await fetchImpl(url, {
    ...init,
    headers: { Authorization: `Bearer ${secretKey}`, ...(init.headers || {}) },
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });
  let body;
  try { body = await response.json(); } catch { throw new Error("REPONSE_STRIPE_INVALIDE"); }
  if (!response.ok) {
    // Journal serveur utile au diagnostic (message Stripe, jamais la clé).
    console.error("[finab-afrique] Stripe a refusé la requête :", response.status, body?.error?.type || "", body?.error?.code || "", body?.error?.message || "");
    throw new Error("REQUETE_STRIPE_REFUSEE");
  }
  return body;
}

function requireStripeConfig(env) {
  const stripe = stripeEnvironment(env);
  if (!stripe) throw new Error("PAIEMENT_NON_CONFIGURE");
  return stripe;
}

export async function createStripeCheckout({ submissionId, successUrl, cancelUrl, env = process.env, fetchImpl = globalThis.fetch, dataDir = undefined }) {
  if (!isPaymentCollectionReady(env)) throw new Error("PAIEMENT_NON_PRET");
  const { secretKey } = requireStripeConfig(env);
  const amountCadCents = configuredCadAmountCents(env);
  if (!amountCadCents) throw new Error("MONTANT_CAD_NON_APPROUVE");
  if (!UUID_V4.test(String(submissionId || ""))) throw new Error("IDENTIFIANT_INVALIDE");
  const file = journalPath(dataDir, env);
  const reservation = await withJournal(file, (rows) => {
    const current = rows.find((row) => row.submissionId === submissionId);
    if (current?.status === "manual_review") return { kind: "review", record: current };
    if (current?.status === "approved" && current.sessionId) return { kind: "paid", record: current };
    if (current?.status === "pending" && current.amountCadCents !== amountCadCents) return { kind: "review", record: current };
    if (current?.status === "creating" && Date.now() - Date.parse(current.updatedAt || current.createdAt) < 60000) return { kind: "busy", record: current };
    if (current?.status === "pending" && current.checkoutUrl) return { kind: "ready", record: current };
    if (current?.status === "creating" && current.attempt) return { kind: "retry", record: current };
    const attempt = (current?.attempt || 0) + 1;
    if (attempt > 5) return { kind: "limit", record: current };
    const record = { submissionId, attempt, amountCadCents, status: "creating", sessionId: "", checkoutUrl: "", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    if (current) rows[rows.indexOf(current)] = record;
    else rows.push(record);
    return { kind: "create", record };
  });
  if (reservation.kind === "review") throw new Error("PAIEMENT_A_VERIFIER");
  if (reservation.kind === "paid") return { alreadyPaid: true, sessionId: reservation.record.sessionId };
  if (reservation.kind === "busy") throw new Error("PAIEMENT_EN_CREATION");
  if (reservation.kind === "limit") throw new Error("TROP_DE_TENTATIVES");
  if (reservation.kind === "ready") return { url: reservation.record.checkoutUrl, sessionId: reservation.record.sessionId };

  const record = reservation.record;
  const idempotencyKey = `finab-afrique-dossier-${submissionId}-${record.attempt}`;
  const form = buildStripeCheckoutForm({ submissionId, successUrl, cancelUrl, amountCadCents: record.amountCadCents });
  try {
    const session = await stripeJson(fetchImpl, "https://api.stripe.com/v1/checkout/sessions", secretKey, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", "Idempotency-Key": idempotencyKey },
      body: form.toString(),
    });
    if (!STRIPE_SESSION_ID.test(String(session?.id || "")) || typeof session.url !== "string" || !/^https:\/\/checkout\.stripe\.com\//.test(session.url)) {
      throw new Error("SESSION_STRIPE_INVALIDE");
    }
    const updated = { ...record, sessionId: session.id, checkoutUrl: session.url, status: "pending", updatedAt: new Date().toISOString() };
    await withJournal(file, (rows) => {
      const index = rows.findIndex((row) => row.submissionId === submissionId);
      if (index >= 0 && rows[index].attempt === record.attempt) rows[index] = updated;
    });
    return { url: updated.checkoutUrl, sessionId: updated.sessionId };
  } catch (error) {
    await withJournal(file, (rows) => {
      const current = rows.find((row) => row.submissionId === submissionId && row.attempt === record.attempt);
      if (current) { current.status = "creating"; current.updatedAt = new Date(0).toISOString(); }
    });
    throw error;
  }
}

export async function verifyStripePayment({ sessionId, submissionId, env = process.env, fetchImpl = globalThis.fetch, dataDir = undefined }) {
  const { environment, secretKey } = requireStripeConfig(env);
  if (!STRIPE_SESSION_ID.test(String(sessionId || "")) || !UUID_V4.test(String(submissionId || ""))) return false;
  const file = journalPath(dataDir, env);
  const record = await withJournal(file, (rows) => rows.find((row) => row.submissionId === submissionId && row.sessionId === String(sessionId)) || null);
  if (!record || !record.sessionId) return false;
  const session = await stripeJson(fetchImpl, `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`, secretKey);
  const verified = isVerifiedStripeCheckoutSession(session, { sessionId, submissionId, amountCadCents: record.amountCadCents, environment });
  await withJournal(file, (rows) => {
    const current = rows.find((row) => row.submissionId === submissionId && row.sessionId === String(sessionId));
    if (current) {
      const providerStatus = String(session?.payment_status || session?.status || "unverified").toLowerCase();
      current.status = verified ? "approved" : (session?.payment_status === "paid" || session?.status === "complete") ? "manual_review" : session?.status === "open" ? "pending" : providerStatus;
      current.updatedAt = new Date().toISOString();
      if (verified) {
        current.paidAt = current.paidAt || new Date().toISOString();
        const email = session?.customer_details?.email;
        if (typeof email === "string" && email.length <= 200) current.payerEmail = email;
        const name = session?.customer_details?.name;
        if (typeof name === "string" && name.length <= 200) current.payerName = name;
        if (typeof session?.payment_intent === "string") current.paymentIntentId = session.payment_intent;
      }
    }
  });
  return verified;
}

export function verifyStripeWebhookSignature(rawBody, signatureHeader, secret, now = Date.now()) {
  if (typeof rawBody !== "string" || !signatureHeader || !/^whsec_[A-Za-z0-9_+/=-]+$/.test(secret || "")) return false;
  const parts = signatureHeader.split(",").map((part) => part.split("=", 2));
  const timestamp = parts.find(([key]) => key === "t")?.[1];
  const signatures = parts.filter(([key]) => key === "v1").map(([, value]) => value);
  if (!timestamp || !/^\d+$/.test(timestamp) || Math.abs(Math.floor(now / 1000) - Number(timestamp)) > 300) return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");
  const expectedBytes = Buffer.from(expected, "hex");
  return signatures.some((signature) => {
    if (!/^[a-f0-9]{64}$/i.test(signature)) return false;
    const actualBytes = Buffer.from(signature, "hex");
    return actualBytes.length === expectedBytes.length && timingSafeEqual(actualBytes, expectedBytes);
  });
}

export async function recordStripeWebhook({ rawBody, signatureHeader, env = process.env, dataDir = undefined, now = Date.now, fetchImpl = globalThis.fetch }) {
  const secret = env.STRIPE_WEBHOOK_SECRET || "";
  if (!verifyStripeWebhookSignature(rawBody, signatureHeader, secret, now())) throw new Error("SIGNATURE_WEBHOOK_INVALIDE");
  let event;
  try { event = JSON.parse(rawBody); } catch { throw new Error("EVENEMENT_STRIPE_INVALIDE"); }
  if (typeof event?.id !== "string" || typeof event?.type !== "string") throw new Error("EVENEMENT_STRIPE_INVALIDE");
  const session = event.data?.object;
  if (!session || typeof session !== "object" || !STRIPE_SESSION_ID.test(String(session.id || ""))) return { received: true, matched: false };
  const file = journalPath(dataDir, env);
  const outcome = await withJournal(file, (rows) => {
    const record = rows.find((row) => row.sessionId === session.id);
    if (!record) return { received: true, matched: false };
    record.webhookEventIds = Array.isArray(record.webhookEventIds) ? record.webhookEventIds : [];
    if (!record.webhookEventIds.includes(event.id)) {
      record.webhookEventIds.push(event.id);
      record.webhookEventIds = record.webhookEventIds.slice(-100);
      record.webhookNotice = ["checkout.session.completed", "checkout.session.async_payment_succeeded"].includes(event.type) ? "completion_notice" : event.type;
      record.updatedAt = new Date().toISOString();
    }
    return { received: true, matched: true, submissionId: record.submissionId, status: record.status };
  });
  // Paiement terminé : confirmation immédiate auprès de Stripe, même si le candidat a fermé son navigateur.
  if (outcome.matched && outcome.status !== "approved" && PAYMENT_EVENTS.includes(event.type)) {
    try {
      await verifyStripePayment({ sessionId: session.id, submissionId: outcome.submissionId, env, fetchImpl, dataDir });
    } catch (error) {
      console.error("[finab-afrique] Vérification Stripe après webhook impossible :", error instanceof Error ? error.message : error);
    }
  }
  return { received: true, matched: outcome.matched };
}

const PAYMENT_EVENTS = ["checkout.session.completed", "checkout.session.async_payment_succeeded"];

// Lecture seule du journal des paiements (tableau de bord admin).
export async function listPaymentJournal({ env = process.env, dataDir = undefined } = {}) {
  const file = journalPath(dataDir, env);
  return withJournal(file, (rows) => rows.map((row) => { const copy = { ...row }; delete copy.checkoutUrl; delete copy.webhookEventIds; return copy; }));
}

// Supprime les données d'identification du payeur quand le dossier associé expire,
// tout en préservant les références nécessaires au rapprochement comptable.
export async function redactPaymentPersonalData(submissionIds, { env = process.env, dataDir = undefined, now = Date.now } = {}) {
  const ids = new Set(submissionIds);
  if (!ids.size) return 0;
  const file = journalPath(dataDir, env);
  return withJournal(file, (rows) => {
    let redacted = 0;
    for (const row of rows) {
      if (!ids.has(row.submissionId) || (!row.payerEmail && !row.payerName)) continue;
      delete row.payerEmail;
      delete row.payerName;
      row.personalDataRedactedAt = new Date(now()).toISOString();
      redacted += 1;
    }
    return redacted;
  });
}
