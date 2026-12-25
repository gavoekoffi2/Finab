"use client";

import { useState } from "react";
import { ABF_FIELDS, ABF_STEPS, validateDraft, type AbfDraft, type AbfField } from "@/lib/abf";
import { siteConfig } from "@/data/content";

const inputClass =
  "w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-sm text-white outline-none transition-colors placeholder:text-white/30 focus:border-primary-light aria-[invalid=true]:border-accent-light";

function FieldInput({ field, value, error, onChange }: { field: AbfField; value: string; error?: string; onChange: (v: string) => void }) {
  const id = `abf-${field.id}`;
  const common = {
    id,
    value,
    "aria-invalid": Boolean(error),
    "aria-describedby": error ? `${id}-erreur` : undefined,
    className: inputClass,
  };
  return (
    <div className={field.kind === "long" ? "sm:col-span-2" : ""}>
      <label htmlFor={id} className="mb-1.5 block text-xs text-white/60">
        {field.label}
        {field.required && <span className="text-accent-light"> *</span>}
      </label>
      {field.kind === "select" ? (
        <select {...common} onChange={(e) => onChange(e.target.value)} className={`${inputClass} [&>option]:text-ink`}>
          <option value="">—</option>
          {field.options?.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      ) : field.kind === "long" ? (
        <textarea {...common} rows={2} maxLength={600} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input
          {...common}
          type={field.kind === "date" || field.kind === "email" || field.kind === "tel" ? field.kind : "text"}
          inputMode={field.kind === "money" ? "decimal" : field.kind === "number" ? "numeric" : undefined}
          maxLength={field.kind === "date" ? undefined : 300}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      {error && (
        <p id={`${id}-erreur`} className="mt-1 text-xs text-accent-light">
          {error}
        </p>
      )}
    </div>
  );
}

interface AbfRecapProps {
  draft: AbfDraft;
  setDraft: (update: (d: AbfDraft) => AbfDraft) => void;
  summary: string;
  onBack: () => void;
  onDone: () => void;
}

// Récapitulatif : rien n'est transmis avant que la personne ait relu, accepté et appuyé sur le bouton.
export default function AbfRecap({ draft, setDraft, summary, onBack, onDone }: AbfRecapProps) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [consent, setConsent] = useState(false);
  const [site, setSite] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [message, setMessage] = useState("");

  const showErrors = (found: Record<string, string>) => {
    setErrors(found);
    const first = ABF_FIELDS.find((f) => found[f.id]);
    if (first) document.getElementById(`abf-${first.id}`)?.focus();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage("");
    const found = validateDraft(draft);
    if (Object.keys(found).length) return showErrors(found);
    setErrors({});
    if (!consent) return setMessage("Cochez la case d'accord pour transmettre votre dossier.");
    setStatus("sending");
    try {
      const response = await fetch("/api/abf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ draft, summary, consent, site }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok) return setStatus("sent");
      setStatus("idle");
      if (data.errors) showErrors(data.errors);
      setMessage(data.error ?? "Le dossier n'a pas pu être transmis.");
    } catch {
      setStatus("idle");
      setMessage("La connexion a échoué. Vos réponses sont toujours là : réessayez dans un instant.");
    }
  };

  if (status === "sent") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-8 py-16 text-center" role="status">
        <span className="flex h-20 w-20 items-center justify-center rounded-full bg-primary text-4xl shadow-[0_0_60px_rgba(34,197,94,0.6)]">✓</span>
        <h3 className="mt-8 text-3xl font-bold tracking-[-0.03em]">Dossier transmis</h3>
        <p className="mt-3 max-w-xs text-sm text-white/70">
          Un conseiller FINAB va examiner votre analyse et vous recontacter avec les coordonnées que vous avez indiquées.
        </p>
        <button onClick={onDone} className="mt-8 cursor-pointer rounded-full bg-white px-6 py-3 text-sm font-semibold text-ink">
          Terminer
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6" data-lenis-prevent>
        <h3 className="text-2xl font-bold tracking-[-0.03em]">Votre analyse, à vérifier</h3>
        <p className="mt-2 text-sm text-white/60">
          Corrigez ou complétez ce que vous voulez. Seuls les champs marqués <span className="text-accent-light">*</span> et un moyen de vous joindre sont
          nécessaires.
        </p>
        {ABF_STEPS.map((step, i) => (
          <fieldset key={step.id} className="mt-7">
            <legend className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary-light">
              <span className="font-display text-base">{i + 1}</span> {step.label}
            </legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {ABF_FIELDS.filter((f) => f.step === step.id).map((field) => (
                <FieldInput
                  key={field.id}
                  field={field}
                  value={draft[field.id] ?? ""}
                  error={errors[field.id]}
                  onChange={(v) => setDraft((d) => ({ ...d, [field.id]: v }))}
                />
              ))}
            </div>
          </fieldset>
        ))}
        {summary && (
          <div className="mt-7 rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="text-xs uppercase tracking-[0.2em] text-white/50">Résumé joint au dossier</p>
            <p className="mt-2 text-sm text-white/80">{summary}</p>
          </div>
        )}
        <input
          tabIndex={-1}
          aria-hidden="true"
          autoComplete="off"
          name="site"
          value={site}
          onChange={(e) => setSite(e.target.value)}
          className="absolute -left-[9999px] h-0 w-0 opacity-0"
        />
      </div>
      <div className="border-t border-white/10 bg-ink/60 px-5 py-4">
        <label className="flex cursor-pointer items-start gap-3 text-xs leading-relaxed text-white/75">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#22c55e]" />
          J&apos;accepte que FINAB la solution reçoive ces renseignements personnels et financiers pour analyser mes besoins et me recontacter.
        </label>
        <p aria-live="polite" className="text-xs text-accent-light empty:hidden [&:not(:empty)]:mt-3">
          {message}
        </p>
        {message && (
          <a href={siteConfig.whatsapp} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-xs text-green-400 underline">
            Nous écrire sur WhatsApp
          </a>
        )}
        <div className="mt-4 flex gap-3">
          <button type="button" onClick={onBack} className="cursor-pointer rounded-full border border-white/20 px-5 py-3 text-sm font-medium">
            Retour
          </button>
          <button
            type="submit"
            disabled={status === "sending"}
            className="flex-1 cursor-pointer rounded-full bg-primary px-5 py-3 text-sm font-semibold transition-colors hover:bg-primary-light disabled:opacity-60"
          >
            {status === "sending" ? "Transmission…" : "Envoyer à un conseiller"}
          </button>
        </div>
      </div>
    </form>
  );
}
