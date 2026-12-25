import assert from "node:assert/strict";
import test from "node:test";
import { normalizeField, parseMoney, toProspect, validateDraft } from "../src/lib/abf.ts";

const base = { prenom: "Awa", nom: "Test", date_naissance: "1990-05-12", courriel: "awa@example.com" };

test("les montants dictés sont lus correctement", () => {
  const cases = { "45 000 $": 45000, "45\u00a0000,50 $": 45000.5, "1,250.75": 1250.75, "1.250.000": 1250000, "45k": 45000, "45 mille": 45000, "2,5 millions": 2500000, "3,5": 3.5, "0": 0, "je ne sais pas": null };
  for (const [text, expected] of Object.entries(cases)) assert.equal(parseMoney(text), expected, text);
});

test("les réponses sont mises au format du champ", () => {
  assert.equal(normalizeField("date_naissance", "12/05/1990"), "1990-05-12");
  assert.equal(normalizeField("date_naissance", "12 mai 1990"), "1990-05-12");
  assert.equal(normalizeField("date_naissance", "le 1er août 1985"), "1985-08-01");
  assert.equal(normalizeField("date_naissance", "31 février 1990"), "");
  assert.equal(normalizeField("date_naissance", "mai 1990"), "");
  assert.equal(normalizeField("date_naissance", "2024-02-31"), "");
  assert.equal(normalizeField("situation_familiale", "Mariée"), "marié");
  assert.equal(normalizeField("situation_familiale", "Conjointe de fait"), "conjoint de fait");
  assert.equal(normalizeField("mode_rencontre", "bureau"), "au bureau");
  assert.equal(normalizeField("mode_rencontre", "à mon domicile"), "à domicile");
  assert.equal(normalizeField("enfants_a_charge", "aucun"), "0");
  assert.equal(normalizeField("champ_inconnu", "x"), "");
});

test("un dossier incomplet est refusé", () => {
  assert.deepEqual(Object.keys(validateDraft({})).sort(), ["date_naissance", "nom", "prenom", "telephone"]);
  assert.deepEqual(validateDraft(base), {});
  assert.ok(validateDraft({ ...base, date_naissance: "2999-01-01" }).date_naissance);
  assert.ok(validateDraft({ ...base, courriel: "awa" }).courriel);
});

test("le dossier est traduit au format de l'outil ABF", () => {
  const p = toProspect({ ...base, type_revenu: "mensuel", revenu: "4 000", assurance_vie_actuelle: "non", enfants_a_charge: "2" }, "Souhaite protéger ses enfants.");
  assert.equal(p.employment.annual_income, 48000);
  assert.equal(p.employment.income_type, "annuel");
  assert.equal(p.identity.dependents_count, 2);
  assert.equal(p.identity.marital_status, "autre");
  assert.equal(p.identity.arrival_in_canada, null);
  assert.equal(p.insurance.has_existing_life_insurance, false);
  assert.match(p.goals.additional_info, /protéger ses enfants/);
  assert.equal(toProspect({ ...base, type_revenu: "horaire", revenu: "25" }).employment.hourly_rate, 25);
});
