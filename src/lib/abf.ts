/* Analyse des besoins financiers (ABF) : champs recueillis par l'assistante, vérifiés par le visiteur,
   puis traduits au format attendu par l'outil ABF des conseillers. */

export const ABF_STEPS = [
  { id: "identite", label: "Identité" },
  { id: "coordonnees", label: "Coordonnées" },
  { id: "emploi", label: "Emploi" },
  { id: "finances", label: "Finances" },
  { id: "assurance", label: "Assurances" },
  { id: "objectifs", label: "Objectifs" },
  { id: "rendez_vous", label: "Rendez-vous" },
] as const;

export type AbfStep = (typeof ABF_STEPS)[number]["id"];
type Kind = "text" | "long" | "date" | "money" | "number" | "email" | "tel" | "select";

export interface AbfField {
  id: string;
  step: AbfStep;
  label: string;
  kind: Kind;
  required?: boolean;
  options?: string[];
}

export const ABF_FIELDS: AbfField[] = [
  { id: "prenom", step: "identite", label: "Prénom", kind: "text", required: true },
  { id: "nom", step: "identite", label: "Nom", kind: "text", required: true },
  { id: "date_naissance", step: "identite", label: "Date de naissance", kind: "date", required: true },
  { id: "situation_familiale", step: "identite", label: "Situation familiale", kind: "select", options: ["célibataire", "marié", "conjoint de fait", "monoparental", "autre"] },
  { id: "enfants_a_charge", step: "identite", label: "Enfants à charge", kind: "number" },
  { id: "statut_residence", step: "identite", label: "Statut de résidence", kind: "text" },
  { id: "date_arrivee_canada", step: "identite", label: "Date d'arrivée au Canada", kind: "date" },
  { id: "telephone", step: "coordonnees", label: "Téléphone", kind: "tel" },
  { id: "courriel", step: "coordonnees", label: "Courriel", kind: "email" },
  { id: "ville", step: "coordonnees", label: "Ville", kind: "text" },
  { id: "province_ou_pays", step: "coordonnees", label: "Province ou pays", kind: "text" },
  { id: "profession", step: "emploi", label: "Profession", kind: "text" },
  { id: "employeur", step: "emploi", label: "Employeur", kind: "text" },
  { id: "type_revenu", step: "emploi", label: "Type de revenu", kind: "select", options: ["annuel", "mensuel", "horaire"] },
  { id: "revenu", step: "emploi", label: "Revenu ($)", kind: "money" },
  { id: "total_actifs", step: "finances", label: "Total des actifs ($)", kind: "money" },
  { id: "total_dettes", step: "finances", label: "Total des dettes ($)", kind: "money" },
  { id: "hypotheque", step: "finances", label: "Hypothèque ($)", kind: "money" },
  { id: "depenses_mensuelles", step: "finances", label: "Dépenses mensuelles ($)", kind: "money" },
  { id: "epargne_mensuelle", step: "finances", label: "Épargne mensuelle ($)", kind: "money" },
  { id: "assurance_vie_actuelle", step: "assurance", label: "Assurance vie actuelle", kind: "select", options: ["oui", "non"] },
  { id: "couverture_actuelle", step: "assurance", label: "Couverture actuelle ($)", kind: "money" },
  { id: "autres_protections", step: "assurance", label: "Autres protections", kind: "text" },
  { id: "raison_sans_assurance", step: "assurance", label: "Raison de l'absence d'assurance", kind: "text" },
  { id: "objectif_principal", step: "objectifs", label: "Objectif principal", kind: "long" },
  { id: "besoin_famille_deces", step: "objectifs", label: "Besoins de la famille en cas de décès", kind: "long" },
  { id: "objectif_court_terme", step: "objectifs", label: "Objectif à court terme", kind: "text" },
  { id: "objectif_long_terme", step: "objectifs", label: "Objectif à long terme", kind: "text" },
  { id: "budget_mensuel", step: "objectifs", label: "Budget mensuel envisagé ($)", kind: "money" },
  { id: "disponibilites", step: "rendez_vous", label: "Disponibilités", kind: "text" },
  { id: "mode_rencontre", step: "rendez_vous", label: "Mode de rencontre", kind: "select", options: ["téléphone", "visioconférence", "au bureau", "à domicile"] },
  { id: "remarques", step: "rendez_vous", label: "Remarques", kind: "long" },
];

export type AbfDraft = Record<string, string>;

const FIELD = new Map(ABF_FIELDS.map((f) => [f.id, f]));

/** « 45 000,50 $ », « 45k » ou « 45 mille » → 45000.5 / 45000. Renvoie null si aucun montant n'est lisible. */
export function parseMoney(value: string): number | null {
  const text = value.toLowerCase().replace(/[\s\u00a0\u202f'’]/g, "");
  const match = text.match(/\d[\d.,]*/);
  if (!match) return null;
  let digits = match[0].replace(/[.,]$/, "");
  // Un séparateur suivi de trois chiffres groupe les milliers, sinon c'est une décimale
  digits = digits.replace(/[.,](?=\d{3}(?:\D|$))/g, "").replace(",", ".");
  const amount = Number(digits);
  if (!Number.isFinite(amount)) return null;
  const after = text.slice(match.index! + match[0].length);
  return Math.round(amount * (/^(k|mille)/.test(after) ? 1000 : /^(m$|million)/.test(after) ? 1_000_000 : 1) * 100) / 100;
}

export function isIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const MONTHS = ["janv", "fev", "mars", "avr", "mai", "juin", "juil", "aou", "sept", "oct", "nov", "dec"];

/** Met une réponse dictée au format du champ. Une valeur illisible devient vide : le visiteur la complète. */
export function normalizeField(id: string, raw: unknown): string {
  const field = FIELD.get(id);
  const value = String(raw ?? "").trim().slice(0, 600);
  if (!field || !value) return "";
  switch (field.kind) {
    case "money": {
      const amount = parseMoney(value);
      return amount === null ? "" : String(amount);
    }
    case "number":
      return value.match(/\d+/)?.[0] ?? (/^(aucun|zero|non|pas)/.test(plain(value)) ? "0" : "");
    case "date": {
      const fr = value.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
      const spoken = plain(value).match(/(\d{1,2})(?:er)?\s+([a-z]+)\s+(\d{4})/);
      const month = spoken ? MONTHS.findIndex((m) => spoken[2].startsWith(m)) + 1 : 0;
      if (spoken && month) {
        const date = `${spoken[3]}-${String(month).padStart(2, "0")}-${spoken[1].padStart(2, "0")}`;
        return isIsoDate(date) ? date : "";
      }
      const iso = fr ? `${fr[3]}-${fr[2].padStart(2, "0")}-${fr[1].padStart(2, "0")}` : value.slice(0, 10);
      return isIsoDate(iso) ? iso : "";
    }
    case "select": {
      const wanted = plain(value);
      const options = field.options ?? [];
      return options.find((o) => plain(o) === wanted) ?? options.find((o) => wanted.includes(plain(o).split(" ").at(-1)!.slice(0, 6))) ?? "";
    }
    default:
      return value;
  }
}

export function validateDraft(draft: AbfDraft, today = new Date()): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const field of ABF_FIELDS) {
    const value = (draft[field.id] ?? "").trim();
    if (field.required && !value) errors[field.id] = "Ce champ est nécessaire.";
    else if (value && field.kind === "date") {
      const now = today.toISOString().slice(0, 10);
      if (!isIsoDate(value) || value > now || value < "1900-01-01") errors[field.id] = "Cette date n'est pas valide.";
    } else if (value && field.kind === "email" && !/^\S+@\S+\.\S+$/.test(value)) errors[field.id] = "Ce courriel n'est pas valide.";
    else if (value && field.kind === "tel" && value.replace(/\D/g, "").length < 7) errors[field.id] = "Ce numéro semble incomplet.";
    else if (value && field.kind === "money" && parseMoney(value) === null) errors[field.id] = "Indiquez un montant en chiffres.";
    else if (value && field.kind === "number" && (!/^\d+$/.test(value) || Number(value) > 20)) errors[field.id] = "Indiquez un nombre entre 0 et 20.";
  }
  if (!draft.telephone?.trim() && !draft.courriel?.trim()) errors.telephone = "Indiquez un téléphone ou un courriel pour être recontacté.";
  return errors;
}

/** Format `ProspectSubmission` de l'outil ABF. */
export function toProspect(draft: AbfDraft, summary = "") {
  const text = (id: string, max = 300) => (draft[id] ?? "").trim().slice(0, max);
  const money = (id: string) => parseMoney(draft[id] ?? "") ?? 0;
  const income = money("revenu");
  const type = text("type_revenu");
  const notes = [
    "Dossier préparé avec l'assistante du site FINAB et vérifié par la personne avant l'envoi.",
    type === "mensuel" && income ? `Revenu déclaré par mois : ${income} $ (annualisé dans le formulaire).` : "",
    text("remarques", 600) && `Remarques : ${text("remarques", 600)}`,
    summary.trim() && `Résumé de la conversation : ${summary.trim().slice(0, 1200)}`,
  ].filter(Boolean);
  return {
    identity: {
      legal_last_name: text("nom"),
      first_names: text("prenom"),
      date_of_birth: text("date_naissance"),
      arrival_in_canada: text("date_arrivee_canada") || null,
      residency_status: text("statut_residence"),
      marital_status: text("situation_familiale") || "autre",
      dependents_count: Math.min(20, Number(text("enfants_a_charge")) || 0),
    },
    contact: { phone: text("telephone"), email: text("courriel"), city: text("ville"), province: text("province_ou_pays") },
    employment: {
      occupation: text("profession"),
      employer_name: text("employeur"),
      income_type: type === "horaire" ? "horaire" : "annuel",
      annual_income: type === "horaire" ? 0 : type === "mensuel" ? Math.round(income * 12 * 100) / 100 : income,
      hourly_rate: type === "horaire" ? income : 0,
    },
    financial: {
      total_assets: money("total_actifs"),
      total_debts: money("total_dettes"),
      mortgage: money("hypotheque"),
      monthly_expenses: money("depenses_mensuelles"),
      monthly_savings: money("epargne_mensuelle"),
    },
    insurance: {
      has_existing_life_insurance: text("assurance_vie_actuelle") === "oui",
      existing_life_coverage: money("couverture_actuelle"),
      existing_retirement_savings_note: text("autres_protections"),
      no_insurance_reason: text("raison_sans_assurance"),
    },
    goals: {
      priority_projects: text("objectif_principal", 600),
      family_need_if_death: text("besoin_famille_deces", 600),
      short_term_goals: text("objectif_court_terme"),
      long_term_goals: text("objectif_long_terme"),
      acceptable_monthly_budget: money("budget_mensuel"),
      additional_info: notes.join("\n"),
    },
    meeting: { availability: text("disponibilites"), preferred_mode: text("mode_rencontre"), consent_acknowledged: true },
  };
}
