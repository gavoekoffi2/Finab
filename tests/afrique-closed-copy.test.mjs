import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../public/finab-afrique/index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("../public/finab-afrique/app.js", import.meta.url), "utf8");
const compose = readFileSync(new URL("../docker-compose.prod.yml", import.meta.url), "utf8");

test("the public page starts with neutral loading copy, not a hard-coded closed state", () => {
  assert.match(html, /id="availability">Vérification de l’ouverture/);
  assert.doesNotMatch(html, /Candidatures et paiements temporairement fermés|Les candidatures ne sont pas ouvertes à ce jour|aucune candidature ni aucun paiement n['’]est accepté sur ce site|Le parcours est fermé|Le site est fermé/i);
  assert.match(html, /id="fee-open-status">Chargement des conditions/);
});

test("the open UI uses only the server-approved countries and published terms", () => {
  assert.match(html, /id="countries-list"/);
  assert.match(html, /id="fee-open-status"/);
  assert.match(html, /id="fee-faq"/);
  assert.match(app, /config\.collectionCountries/);
  assert.match(app, /approvedCountries/);
  assert.match(app, /public-fee-conditions/);
  assert.match(app, /fee-faq/);
  assert.match(app, /countryFooterStatus/);
  assert.match(app, /sidebarAvailability/);
});

test("production Compose references the private env file without embedding credential values", () => {
  assert.match(compose, /\/opt\/finablasolution\/\.env/);
  assert.match(compose, /\/opt\/finablasolution\/afrique\.env/);
  assert.doesNotMatch(compose, /(?:sk_(?:live|test)_[A-Za-z0-9]{12,}|whsec_[A-Za-z0-9]{12,})/);
});

test("all status copy follows the API availability state", () => {
  assert.match(app, /const statusText = config/);
  assert.match(app, /collectionOpen = config\.open === true && config\.paymentReady === true/);
  assert.match(app, /if \(feeOpenStatus\) feeOpenStatus\.textContent = collectionOpen/);
  assert.match(app, /if \(heroLead\) heroLead\.textContent = collectionOpen/);
  assert.match(app, /document\.querySelector\('#availability'\)\.textContent = collectionOpen/);
  assert.doesNotMatch(html, /aucune candidature ni aucun paiement n['’]est accepté sur ce site/i);
});
