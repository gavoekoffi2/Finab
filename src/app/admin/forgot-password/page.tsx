"use client";

import { FormEvent, useState } from "react";
import "../admin.css";

export default function ForgotPasswordPage() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setError("");
    const email = String(new FormData(event.currentTarget).get("email") || "");
    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await response.json();
      if (!response.ok) setError(data.error || "La demande n'a pas pu être traitée.");
      else setMessage(data.message || "Si cette adresse correspond à un compte actif, un lien sera envoyé.");
    } catch {
      setError("Connexion impossible. Réessayez dans quelques instants.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="admin-shell"><section className="admin-login-card"><span className="admin-kicker">FINAB · SÉCURITÉ DU COMPTE</span><h1>Réinitialiser le mot de passe</h1><p>Saisissez l’adresse e-mail associée à votre compte. Si elle est enregistrée, vous recevrez un lien valable 30 minutes.</p><form onSubmit={submit}><label>Adresse e-mail<input name="email" required type="email" autoComplete="email" maxLength={254} placeholder="nom@exemple.com" /></label>{error && <div className="admin-error" role="alert">{error}</div>}{message && <p role="status">{message}</p>}<button disabled={busy} type="submit">{busy ? "Envoi en cours…" : "Recevoir un lien"}</button></form><a href="/admin">← Retour à la connexion</a></section></main>;
}
