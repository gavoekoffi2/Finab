"use client";

import { FormEvent, useEffect, useState } from "react";
import "../admin.css";

export default function ResetPasswordForm({ initialToken }: { initialToken: string }) {
  const [token, setToken] = useState(initialToken);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (initialToken && window.location.search.includes("token=")) {
      window.history.replaceState({}, "", "/admin/reset-password");
    }
  }, [initialToken]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setError("");
    const form = event.currentTarget;
    const values = new FormData(form);
    const password = String(values.get("password") || "");
    const confirmation = String(values.get("confirmation") || "");
    if (password !== confirmation) {
      setError("Les deux mots de passe ne correspondent pas.");
      setBusy(false);
      return;
    }
    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await response.json();
      if (!response.ok) setError(data.error || "Le lien ne peut pas être utilisé.");
      else {
        setMessage(data.message || "Mot de passe mis à jour.");
        setToken("");
        form.reset();
        window.history.replaceState({}, "", "/admin/reset-password");
      }
    } catch {
      setError("Connexion impossible. Réessayez dans quelques instants.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="admin-shell"><section className="admin-login-card"><span className="admin-kicker">FINAB · SÉCURITÉ DU COMPTE</span><h1>Choisir un nouveau mot de passe</h1>{!token && !message ? <p>Ce lien est incomplet ou a expiré. Demandez-en un nouveau.</p> : <p>Choisissez un mot de passe de 12 à 128 caractères.</p>}{token && !message && <form onSubmit={submit}><label>Nouveau mot de passe<input name="password" required type="password" minLength={12} maxLength={128} autoComplete="new-password" /></label><label>Confirmer le mot de passe<input name="confirmation" required type="password" minLength={12} maxLength={128} autoComplete="new-password" /></label>{error && <div className="admin-error" role="alert">{error}</div>}<button disabled={busy} type="submit">{busy ? "Mise à jour…" : "Enregistrer le nouveau mot de passe"}</button></form>}{message && <p role="status">{message}</p>}{!token && <a href="/admin/forgot-password">Demander un nouveau lien</a>}{message && <a href="/admin">Aller à la connexion</a>}</section></main>;
}
