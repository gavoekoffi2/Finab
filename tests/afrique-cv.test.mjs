import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { mkdtemp, rm, readdir, stat, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createCvStore, MAX_CV_BYTES } from '../src/lib/afrique-cv.mjs';
import { createCvUploadHandlers } from '../src/lib/afrique-cv-http.mjs';
import { serveApplicationCv } from '../src/lib/afrique-cv-admin.mjs';
import { DEFAULT_NOTICE_TEXT, DEFAULT_NOTICE_VERSION, createHandlers, recruitmentConfiguration } from '../src/lib/afrique-recruitment.ts';
import { defaultPaymentTerms, createStripeCheckout } from '../src/lib/afrique-payment.mjs';
import { listApplications, cleanupExpiredApplications, updateApplicationStatus, saveApplication } from '../src/lib/afrique-applications.mjs';

const origin = 'https://finablasolution.cloud';
const submissionId = '123e4567-e89b-42d3-a456-426614174000';
const sessionId = 'cs_test_cvFixture123';
const pdf = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n');
function approvedEnv(dataDir) {
  const terms = defaultPaymentTerms(6042);
  return {
    STRIPE_SECRET_KEY: ['sk', 'test', 'cvFixture123456'].join('_'), STRIPE_ENVIRONMENT: 'test', STRIPE_WEBHOOK_SECRET: ['whsec', 'cvFixture123'].join('_'),
    FINAB_AFRIQUE_PAYMENT_ENABLED: 'true', FINAB_AFRIQUE_OPEN: 'true', FINAB_AFRIQUE_FEE_CAD_CENTS: '6042', FINAB_AFRIQUE_FEE_CAD_APPROVED: 'true',
    FINAB_AFRIQUE_PAYMENT_TERMS_TEXT: terms, FINAB_AFRIQUE_PAYMENT_TERMS_VERSION: 'test-v1', FINAB_AFRIQUE_PAYMENT_TERMS_APPROVED_SHA256: createHash('sha256').update(terms).digest('hex'),
    FINAB_STRIPE_ACCOUNT_COUNTRY: 'CA', FINAB_STRIPE_ACCOUNT_COUNTRY_VERIFIED: 'true', FINAB_AFRIQUE_NOTICE_TEXT: DEFAULT_NOTICE_TEXT,
    FINAB_AFRIQUE_NOTICE_VERSION: DEFAULT_NOTICE_VERSION, FINAB_AFRIQUE_NOTICE_APPROVED_SHA256: createHash('sha256').update(DEFAULT_NOTICE_TEXT).digest('hex'),
    FINAB_AFRIQUE_COLLECTION_COUNTRIES_APPROVED: 'true', FINAB_AFRIQUE_COLLECTION_COUNTRIES_JSON: '["Togo"]', FINAB_AFRIQUE_PAYMENT_DOWNSTREAM_VERIFIED: 'true',
    FINAB_AFRIQUE_APPS_SCRIPT_ENABLED: 'false', FINAB_DATA_DIR: dataDir,
  };
}
function application(config) {
  return { submissionId, lastName: 'Kouassi', firstName: 'Awa', country: 'Togo', otherCountry: '', city: 'Lomé', whatsapp: '+228 90 00 00 00',
    email: 'awa@example.com', referredPersonName: 'Koffi Exemple', referredPersonPhone: '', profession: 'Analyste', experience: '4 à 7 ans',
    background: 'Master finance, analyse et coordination de projets.', exploratory: 'À discuter', hours: null, motivation: 'Contribuer', truth: true, privacy: true,
    consent: true, paymentSessionId: sessionId, website: '', privacyVersion: config.privacyVersion };
}
function stripeFetch({ paid = true, sheet } = {}) {
  return async (url, options = {}) => {
    const target = String(url);
    if (target.endsWith('/checkout/sessions')) return Response.json({ id: sessionId, url: `https://checkout.stripe.com/c/pay/${sessionId}` });
    if (target.endsWith(`/checkout/sessions/${sessionId}`)) return Response.json({ id: sessionId, mode: 'payment', status: 'complete', payment_status: paid ? 'paid' : 'unpaid', currency: 'cad', amount_total: 6042, livemode: false, client_reference_id: submissionId, metadata: { submission_id: submissionId, fee_type: 'dossier_review', fee_currency: 'CAD', reference_amount_xof: '25000' } });
    if (target.startsWith('https://script.google.com/')) { if (sheet) sheet.payload = JSON.parse(options.body); return new Response('ok'); }
    throw new Error(`Unexpected test transport target: ${target}`);
  };
}

test('CV pending : PDF only, 5 Mio maximum, permissions privées, token lié au dossier, suppression après 24 h', async () => {
  const dataDir = await mkdtemp(join(tmpdir(), 'finab-cv-')); let now = Date.now();
  const store = createCvStore({ env: { FINAB_DATA_DIR: dataDir }, now: () => now }); const id = randomUUID();
  try {
    await assert.rejects(store.upload(id, Buffer.from('not a PDF'))); await assert.rejects(store.upload(id, Buffer.alloc(MAX_CV_BYTES + 1)));
    await assert.rejects(store.upload('../escape', pdf)); const token = await store.upload(id, pdf); assert.match(token, /^[a-f0-9]{64}$/);
    assert.equal((await stat(join(dataDir, 'afrique-cv'))).mode & 0o777, 0o700);
    const pending = join(dataDir, 'afrique-cv', 'pending', id);
    for (const file of await readdir(pending)) assert.equal((await stat(join(pending, file))).mode & 0o777, 0o600);
    await assert.rejects(store.finalize(id, '0'.repeat(64), async () => {})); assert.equal(await store.available(id), false);
    now += 24 * 60 * 60 * 1000; await store.cleanup(); assert.deepEqual(await readdir(join(dataDir, 'afrique-cv', 'pending')), []);
    await assert.rejects(store.finalize(id, token, async () => {}));
  } finally { await rm(dataDir, { recursive: true, force: true }); }
});

test('route CV contrôle origine, type, taille, et ne renvoie jamais le token', async () => {
  const dataDir = await mkdtemp(join(tmpdir(), 'finab-cv-http-')); const env = approvedEnv(dataDir); const store = createCvStore({ env });
  const handlers = createCvUploadHandlers({ env, store }); const id = randomUUID(); const token = 'a'.repeat(64);
  const headers = { origin, 'content-type': 'application/pdf', 'idempotency-key': id, 'x-cv-upload-token': token };
  try {
    assert.equal(recruitmentConfiguration(env).open, true);
    const denied = await handlers.POST(new Request(`${origin}/api/afrique/recrutement/cv?submissionId=${id}`, { method: 'POST', headers: { ...headers, origin: 'https://evil.example' }, body: pdf }));
    assert.equal(denied.status, 403);
    const invalid = await handlers.POST(new Request(`${origin}/api/afrique/recrutement/cv?submissionId=${id}`, { method: 'POST', headers, body: Buffer.from('<html>no</html>') })); assert.equal(invalid.status, 400);
    const accepted = await handlers.POST(new Request(`${origin}/api/afrique/recrutement/cv?submissionId=${id}`, { method: 'POST', headers, body: pdf }));
    assert.equal(accepted.status, 200); assert.deepEqual(await accepted.json(), { ok: true }); assert.equal(await store.available(id), false);
    const oversizedId = randomUUID(); const oversized = await handlers.POST(new Request(`${origin}/api/afrique/recrutement/cv?submissionId=${oversizedId}`, { method: 'POST', headers: { ...headers, 'idempotency-key': oversizedId }, body: Buffer.alloc(MAX_CV_BYTES + 1) }));
    assert.equal(oversized.status, 413);
  } finally { await rm(dataDir, { recursive: true, force: true }); }
});

test('CV joint seulement après paiement confirmé; Google Sheet ne reçoit ni token ni chemin', async () => {
  const dataDir = await mkdtemp(join(tmpdir(), 'finab-cv-paid-')); const env = { ...approvedEnv(dataDir), FINAB_AFRIQUE_APPS_SCRIPT_ENABLED: 'true', FINAB_AFRIQUE_APPS_SCRIPT_URL: 'https://script.google.com/macros/s/fixture/exec' }; const config = recruitmentConfiguration(env); const token = 'b'.repeat(64);
  const sheet = {}; const fetchImpl = stripeFetch({ sheet }); const store = createCvStore({ env });
  try {
    await store.upload(submissionId, pdf, token);
    await createStripeCheckout({ submissionId, successUrl: `${origin}/afrique/recrutement`, cancelUrl: `${origin}/afrique/recrutement`, env, fetchImpl });
    const { POST } = createHandlers({ env, fetch: fetchImpl });
    const response = await POST(new Request(`${origin}/api/afrique/recrutement`, { method: 'POST', headers: { origin, 'content-type': 'application/json', 'idempotency-key': submissionId, 'x-cv-token': token }, body: JSON.stringify(application(config)) }));
    assert.equal(response.status, 200); const rows = await listApplications({ env }); assert.equal(rows.length, 1); assert.equal(rows[0].cvReceived, true);
    assert.equal(await store.available(submissionId), true); assert.deepEqual(await store.download(submissionId), pdf);
    assert.equal(sheet.payload.cvReceived, true); assert.equal(JSON.stringify(sheet.payload).includes(token), false); assert.equal(JSON.stringify(sheet.payload).includes('afrique-cv'), false);
  } finally { await rm(dataDir, { recursive: true, force: true }); }
});

test('paiement non confirmé : le CV reste temporaire, non téléchargeable et sans candidature', async () => {
  const dataDir = await mkdtemp(join(tmpdir(), 'finab-cv-unpaid-')); const env = approvedEnv(dataDir); const config = recruitmentConfiguration(env); const token = 'c'.repeat(64);
  const store = createCvStore({ env }); const fetchImpl = stripeFetch({ paid: false });
  try {
    await store.upload(submissionId, pdf, token);
    await createStripeCheckout({ submissionId, successUrl: `${origin}/afrique/recrutement`, cancelUrl: `${origin}/afrique/recrutement`, env, fetchImpl });
    const { POST } = createHandlers({ env, fetch: fetchImpl });
    const response = await POST(new Request(`${origin}/api/afrique/recrutement`, { method: 'POST', headers: { origin, 'content-type': 'application/json', 'idempotency-key': submissionId, 'x-cv-token': token }, body: JSON.stringify(application(config)) }));
    assert.equal(response.status, 402); assert.equal((await listApplications({ env })).length, 0); assert.equal(await store.available(submissionId), false);
    assert.equal((await readdir(join(dataDir, 'afrique-cv', 'pending', submissionId))).length, 2);
  } finally { await rm(dataDir, { recursive: true, force: true }); }
});

test('téléchargement admin protégé et réponse forcée en pièce jointe', async () => {
  let calls = 0; const store = { async download() { calls += 1; return pdf; } }; const list = async () => [{ submissionId, cvReceived: true }];
  const denied = await serveApplicationCv({ session: { role: 'partner' }, submissionId, listApplications: list, store }); assert.equal(denied.status, 401); assert.equal(calls, 0);
  const missing = await serveApplicationCv({ session: { role: 'admin' }, submissionId: randomUUID(), listApplications: list, store }); assert.equal(missing.status, 404); assert.equal(calls, 0);
  const allowed = await serveApplicationCv({ session: { role: 'admin' }, submissionId, listApplications: list, store });
  assert.equal(allowed.status, 200); assert.equal(allowed.headers.get('content-type'), 'application/pdf'); assert.equal(allowed.headers.get('x-content-type-options'), 'nosniff');
  assert.match(allowed.headers.get('content-disposition'), /attachment; filename="CV-123e4567\.pdf"/); assert.deepEqual(Buffer.from(await allowed.arrayBuffer()), pdf); assert.equal(calls, 1);
});

test('rétention : fin de processus datée, purge du CV/dossier après 24 mois et anonymisation du journal', async () => {
  const dataDir = await mkdtemp(join(tmpdir(), 'finab-retention-')); const id = randomUUID(); const token = 'e'.repeat(64);
  const env = { FINAB_DATA_DIR: dataDir }; const completedAt = '2023-11-22T12:00:00.000Z';
  const applicationRow = { submissionId: id, status: 'non_retenue', completedAt, receivedAt: '2023-10-01T00:00:00.000Z', cvReceived: true, email: 'candidate@example.com' };
  try {
    await writeFile(join(dataDir, 'afrique-candidatures.json'), JSON.stringify([applicationRow]), { mode: 0o600 });
    await writeFile(join(dataDir, 'afrique-payment-sessions.json'), JSON.stringify([{ submissionId: id, status: 'approved', payerEmail: 'payer@example.com', payerName: 'Candidat Test' }]), { mode: 0o600 });
    const store = createCvStore({ env }); await store.upload(id, pdf, token); await store.finalize(id, token, async () => undefined);
    const expiredCount = await cleanupExpiredApplications({ env, now: () => Date.parse('2026-11-24T12:00:00.000Z') });
    assert.equal(expiredCount, 1); assert.deepEqual(JSON.parse(await readFile(join(dataDir, 'afrique-candidatures.json'), 'utf8')), []);
    assert.equal(await store.available(id), false);
    const journal = JSON.parse(await readFile(join(dataDir, 'afrique-payment-sessions.json'), 'utf8'));
    assert.equal(journal[0].status, 'approved'); assert.equal('payerEmail' in journal[0], false); assert.equal('payerName' in journal[0], false);
    assert.equal(await cleanupExpiredApplications({ env, now: () => Date.parse('2026-11-24T12:00:00.000Z') }), 0);
  } finally { await rm(dataDir, { recursive: true, force: true }); }
});

test('le statut terminal démarre la rétention et la réouverture l’annule', async () => {
  const dataDir = await mkdtemp(join(tmpdir(), 'finab-status-retention-')); const env = { FINAB_DATA_DIR: dataDir }; const id = randomUUID();
  try {
    await saveApplication({ submissionId: id, email: 'candidate@example.com' }, { env });
    assert.ok(await updateApplicationStatus(id, 'retenue', { env }));
    let rows = JSON.parse(await readFile(join(dataDir, 'afrique-candidatures.json'), 'utf8'));
    assert.ok(rows[0].completedAt); assert.equal(rows[0].status, 'retenue');
    await updateApplicationStatus(id, 'en_etude', { env });
    rows = JSON.parse(await readFile(join(dataDir, 'afrique-candidatures.json'), 'utf8'));
    assert.equal('completedAt' in rows[0], false);
  } finally { await rm(dataDir, { recursive: true, force: true }); }
});

test('les anciens champs d’un dossier restent lisibles sans migration destructive', async () => {
  const dataDir = await mkdtemp(join(tmpdir(), 'finab-cv-legacy-')); const env = { FINAB_DATA_DIR: dataDir };
  try {
    const legacy = { submissionId, referrerName: 'Ancien référent', referrerPhone: '+228 90 11 22 33', banks: 'Ancienne réponse', status: 'nouvelle' };
    await writeFile(join(dataDir, 'afrique-candidatures.json'), JSON.stringify([legacy]), { mode: 0o600 });
    const rows = await listApplications({ env }); assert.equal(rows[0].referrerName, legacy.referrerName); assert.equal(rows[0].referrerPhone, legacy.referrerPhone); assert.equal(rows[0].banks, legacy.banks);
  } finally { await rm(dataDir, { recursive: true, force: true }); }
});
