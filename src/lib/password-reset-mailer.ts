import nodemailer from "nodemailer";

const DEFAULT_FROM = "contact@finablasolution.cloud";
const DEFAULT_HOST = "smtp.hostinger.com";

export function isPasswordResetEmailConfigured() {
  return Boolean(
    (process.env.FINAB_SMTP_USER || DEFAULT_FROM).trim() &&
      process.env.FINAB_SMTP_PASSWORD?.trim(),
  );
}

export function isTrustedResetOrigin(value: string) {
  try {
    const origin = new URL(value).origin;
    if (origin === "https://finablasolution.cloud") return true;
    return process.env.NODE_ENV !== "production" && ["http://localhost:3000", "http://127.0.0.1:3000"].includes(origin);
  } catch {
    return false;
  }
}

export function buildPasswordResetUrl(token: string) {
  const rawOrigin = process.env.FINAB_PUBLIC_ORIGIN || "https://finablasolution.cloud";
  const origin = new URL(rawOrigin);
  const localDevelopment = process.env.NODE_ENV !== "production" && ["http://localhost:3000", "http://127.0.0.1:3000"].includes(origin.origin);
  if (!isTrustedResetOrigin(origin.origin) || (origin.protocol !== "https:" && !localDevelopment)) throw new Error("Invalid public origin");
  if (origin.username || origin.password || origin.pathname !== "/" || origin.search || origin.hash) throw new Error("Invalid public origin");
  const link = new URL("/admin/reset-password", origin.origin);
  link.searchParams.set("token", token);
  return link.toString();
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] || character);
}

export async function sendPasswordResetEmail(input: { to: string; name: string; token: string }) {
  const user = (process.env.FINAB_SMTP_USER || DEFAULT_FROM).trim();
  const password = process.env.FINAB_SMTP_PASSWORD?.trim();
  const host = (process.env.FINAB_SMTP_HOST || DEFAULT_HOST).trim();
  const port = Number(process.env.FINAB_SMTP_PORT || "465");
  const from = (process.env.FINAB_SMTP_FROM || DEFAULT_FROM).trim();
  if (!password || !user || !host || !Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Password reset email is not configured");
  if (!/^\S+@finablasolution\.cloud$/i.test(from)) throw new Error("Invalid FINAB sender address");

  const link = buildPasswordResetUrl(input.token);
  const displayName = input.name.trim() || "Bonjour";
  const greeting = `Bonjour ${displayName},`;
  const text = `${greeting}\n\nUne demande de réinitialisation du mot de passe de votre espace FINAB a été effectuée. Utilisez ce lien dans les 30 minutes :\n${link}\n\nCe lien ne peut être utilisé qu'une seule fois. Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.`;
  const html = `<p>${escapeHtml(greeting)}</p><p>Une demande de réinitialisation du mot de passe de votre espace FINAB a été effectuée.</p><p><a href="${escapeHtml(link)}">Choisir un nouveau mot de passe</a></p><p>Ce lien expire dans 30 minutes et ne peut être utilisé qu'une seule fois. Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.</p>`;
  const transport = nodemailer.createTransport({
    host,
    port,
    secure: process.env.FINAB_SMTP_SECURE ? process.env.FINAB_SMTP_SECURE === "true" : port === 465,
    auth: { user, pass: password },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
  try {
    const result = await transport.sendMail({
      from: { name: "FINAB", address: from },
      to: input.to,
      subject: "Réinitialisation du mot de passe FINAB",
      text,
      html,
    });
    const accepted = result.accepted.map((recipient) => recipient.toLowerCase());
    if (!accepted.includes(input.to.toLowerCase())) throw new Error("Reset email recipient was not accepted");
  } finally {
    transport.close();
  }
}
