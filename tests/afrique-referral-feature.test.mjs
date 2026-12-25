import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as payment from "../src/lib/afrique-payment.mjs";
import { listApplications } from "../src/lib/afrique-applications.mjs";
import { DEFAULT_NOTICE_TEXT, DEFAULT_NOTICE_VERSION, createHandlers, recruitmentConfiguration } from "../src/lib/afrique-recruitment.ts";

const submissionId = "123e4567-e89b-42d3-a456-426614174000";
const sessionId = "cs_test_flowABC123";
const origin = "https://finablasolution.cloud";
const terms = payment.defaultPaymentTerms(6042);

function approvedEnv(dataDir, noticeText = DEFAULT_NOTICE_TEXT, noticeVersion = DEFAULT_NOTICE_VERSION) {
  const noticeHash = createHash("sha256").update(noticeText).digest("hex");
  const termsHash = createHash("sha256").update(terms).digest("hex");
  return {
    STRIPE_SECRET_KEY: "sk_test_fake123", STRIPE_ENVIRONMENT: "test", STRIPE_WEBHOOK_SECRET: "whsec_fixture",
    FINAB_AFRIQUE_PAYMENT_ENABLED: "true", FINAB_AFRIQUE_OPEN: "true", FINAB_AFRIQUE_FEE_CAD_CENTS: "6042",
    FINAB_AFRIQUE_FEE_CAD_APPROVED: "true", FINAB_AFRIQUE_PAYMENT_TERMS_TEXT: terms,
    FINAB_AFRIQUE_PAYMENT_TERMS_VERSION: "test-v1", FINAB_AFRIQUE_PAYMENT_TERMS_APPROVED_SHA256: termsHash,
    FINAB_STRIPE_ACCOUNT_COUNTRY: "CA", FINAB_STRIPE_ACCOUNT_COUNTRY_VERIFIED: "true",
    FINAB_AFRIQUE_NOTICE_TEXT: noticeText, FINAB_AFRIQUE_NOTICE_VERSION: noticeVersion,
    FINAB_AFRIQUE_NOTICE_APPROVED_SHA256: noticeHash, FINAB_AFRIQUE_COLLECTION_COUNTRIES_APPROVED: "true",
    FINAB_AFRIQUE_COLLECTION_COUNTRIES_JSON: '["Togo"]', FINAB_AFRIQUE_PAYMENT_DOWNSTREAM_VERIFIED: "true",
    FINAB_DATA_DIR: dataDir, FINAB_AFRIQUE_APPS_SCRIPT_URL: "https://script.google.com/macros/s/test/exec",
  };
}

function candidate(privacyVersion) {
  return {
    submissionId, lastName: "Kouassi", firstName: "Awa", country: "Togo", otherCountry: "", city: "Lomé",
    whatsapp: "+228 90 00 00 00", email: "awa@example.com",
    referredPersonName: "Koffi Exemple", referredPersonPhone: "",
    profession: "Analyste", experience: "4 à 7 ans", background: "Master finance, analyse et coordination de projets.",
    exploratory: "À discuter", hours: 20, motivation: "Contribuer",
    truth: true, privacy: true, consent: true, paymentSessionId: sessionId, website: "", privacyVersion,
  };
}

async function submitInvalidReferral(data) {
  const dataDir = await mkdtemp(join(tmpdir(), "finab-afrique-referral-invalid-"));
  const env = approvedEnv(dataDir);
  let providerCalls = 0;
  try {
    const { POST } = createHandlers({ env, fetch: async () => { providerCalls += 1; throw new Error("aucun appel attendu"); } });
    const response = await POST(new Request(`${origin}/api/afrique/recrutement`, {
      method: "POST", headers: { origin, "content-type": "application/json", "idempotency-key": submissionId },
      body: JSON.stringify({ ...candidate(recruitmentConfiguration(env).privacyVersion), ...data }),
    }));
    return { status: response.status, providerCalls };
  } finally {
    await rm(dataDir, { recursive: true, force: true });
  }
}

test("la personne recommandée est enregistrée même si son téléphone facultatif est absent", async () => {
  const dataDir = await mkdtemp(join(tmpdir(), "finab-afrique-referral-"));
  const env = approvedEnv(dataDir);
  let sheetPayload;
  const fetchImpl = async (url, options = {}) => {
    const target = String(url);
    if (target.endsWith("/checkout/sessions")) return Response.json({ id: sessionId, url: `https://checkout.stripe.com/c/pay/${sessionId}` });
    if (target.endsWith(`/checkout/sessions/${sessionId}`)) return Response.json({
      id: sessionId, mode: "payment", status: "complete", payment_status: "paid", currency: "cad", amount_total: 6042,
      livemode: false, client_reference_id: submissionId,
      metadata: { submission_id: submissionId, fee_type: "dossier_review", fee_currency: "CAD", reference_amount_xof: "25000" },
    });
    if (target.startsWith("https://script.google.com/")) {
      sheetPayload = JSON.parse(options.body);
      return new Response("ok", { status: 200 });
    }
    throw new Error(`URL inattendue ${target}`);
  };
  try {
    await payment.createStripeCheckout({
      submissionId, successUrl: `${origin}/afrique/recrutement`, cancelUrl: `${origin}/afrique/recrutement`, env, fetchImpl,
    });
    const { POST } = createHandlers({ env, fetch: fetchImpl });
    const privacyVersion = recruitmentConfiguration(env).privacyVersion;
    const response = await POST(new Request(`${origin}/api/afrique/recrutement`, {
      method: "POST", headers: { origin, "content-type": "application/json", "idempotency-key": submissionId },
      body: JSON.stringify(candidate(privacyVersion)),
    }));
    assert.equal(response.status, 200);
    const rows = await listApplications({ env });
    assert.equal(rows[0].referredPersonName, "Koffi Exemple");
    assert.equal(rows[0].referredPersonPhone, "");
    assert.equal(sheetPayload.referredPersonName, "Koffi Exemple");
    assert.equal(sheetPayload.referredPersonPhone, "");
  } finally {
    await rm(dataDir, { recursive: true, force: true });
  }
});

test("la notice par défaut couvre la personne que le candidat a recommandée", () => {
  assert.match(DEFAULT_NOTICE_TEXT.toLocaleLowerCase("fr"), /personne que vous avez recommandée ou amenée à soumettre sa candidature/);
  assert.match(DEFAULT_NOTICE_TEXT.toLocaleLowerCase("fr"), /téléphone/);
});

test("la collecte reste fermée si la notice ne couvre que la personne qui a recommandé le candidat", () => {
  const oldNotice = "Vous pouvez indiquer le nom et le téléphone de la personne qui vous a recommandé.";
  assert.equal(recruitmentConfiguration(approvedEnv("", oldNotice, "legacy-v1")).open, false);
});

test("un ancien enregistrement de recommandant partiel reste refusé", async () => {
  const result = await submitInvalidReferral({ referrerName: "Koffi Exemple", referrerPhone: "" });
  assert.equal(result.status, 400);
  assert.equal(result.providerCalls, 0);
});

test("un ancien numéro de recommandant invalide reste refusé", async () => {
  const result = await submitInvalidReferral({ referrerName: "Koffi Exemple", referrerPhone: "pas-un-numero" });
  assert.equal(result.status, 400);
  assert.equal(result.providerCalls, 0);
});

test("un téléphone de personne recommandée sans nom est refusé avant tout appel au prestataire", async () => {
  const result = await submitInvalidReferral({ referredPersonName: "", referredPersonPhone: "+228 91 22 33 44" });
  assert.equal(result.status, 400);
  assert.equal(result.providerCalls, 0);
});

test("un téléphone mal formé de la personne recommandée est refusé avant tout appel au prestataire", async () => {
  const result = await submitInvalidReferral({ referredPersonPhone: "pas-un-numero" });
  assert.equal(result.status, 400);
  assert.equal(result.providerCalls, 0);
});

test("le formulaire et l’espace de gestion identifient la personne recommandée et gardent les anciens dossiers lisibles", async () => {
  const [html, js, admin, route] = await Promise.all([
    readFile(new URL("../public/finab-afrique/index.html", import.meta.url), "utf8"),
    readFile(new URL("../public/finab-afrique/app.js", import.meta.url), "utf8"),
    readFile(new URL("../src/app/admin/dashboard/AfriqueCandidatures.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/app/api/admin/afrique-candidatures/route.ts", import.meta.url), "utf8"),
  ]);
  assert.ok(/id="referred-person-name"/.test(html), "champ nom de la personne recommandée absent");
  assert.ok(/id="referred-person-phone"/.test(html), "champ téléphone facultatif de la personne recommandée absent");
  assert.doesNotMatch(html, /id="referrer-(?:name|phone)"/, "l’ancien sens de recommandation reste dans le formulaire public");
  assert.ok(/referredPersonName:\s*'referred-person-name'/.test(js), "nom de la personne recommandée non collecté");
  assert.ok(/referredPersonPhone:\s*'referred-person-phone'/.test(js), "téléphone de la personne recommandée non collecté");
  assert.ok(/Saisissez un numéro avec indicatif international/.test(js), "message français du format téléphonique absent");
  assert.ok(/<span>Personne recommandée<\/span>/.test(admin), "colonne de la personne recommandée absente du tableau");
  assert.ok(/a\.referredPersonName/.test(admin) && /a\.referredPersonPhone/.test(admin), "coordonnées de la personne recommandée absentes de la ligne");
  assert.ok(/referrerName/.test(admin) && /referrerPhone/.test(admin), "les anciens dossiers ne sont plus interprétables dans l’espace admin");
  assert.ok(/referrerName/.test(route), "colonne CSV du nom absente");
  assert.ok(/referrerPhone/.test(route), "colonne CSV du téléphone absente");
  assert.ok(/referredPersonName/.test(route) && /referredPersonPhone/.test(route), "colonnes CSV de la personne recommandée absentes");
});

test("les textes d’état de candidature et de paiement ne contredisent plus la configuration chargée", async () => {
  const [html, js] = await Promise.all([
    readFile(new URL("../public/finab-afrique/index.html", import.meta.url), "utf8"),
    readFile(new URL("../public/finab-afrique/app.js", import.meta.url), "utf8"),
  ]);
  assert.doesNotMatch(html, /Candidatures et paiements temporairement fermés|Les candidatures ne sont pas ouvertes à ce jour|Aucune candidature ni aucun paiement n’est accepté sur ce site actuellement|Aucune candidature ni aucun paiement n’est accepté sur ce site actuellement|Le parcours est fermé\.|Le formulaire reste fermé jusque-là|Le site est fermé et n’accepte aucune candidature ni aucun paiement/i);
  for (const id of ["availability", "hero-lead", "inline-status", "country-footer-status", "fee-open-status", "fee-rate", "sidebar-availability", "payment-policy", "fee-faq"]) {
    assert.match(html, new RegExp(`id="${id}"`), `zone d’état dynamique absente: ${id}`);
    assert.ok(js.includes(`#${id}`), `état ${id} non synchronisé avec la configuration`);
  }
});
