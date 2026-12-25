import { NextResponse } from "next/server";
import { completePasswordReset } from "@/lib/appointments";
import { isTrustedResetOrigin } from "@/lib/password-reset-mailer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && !isTrustedResetOrigin(origin)) return NextResponse.json({ error: "Requête non autorisée." }, { status: 403, headers: { "Cache-Control": "no-store" } });

  const body = await request.json().catch(() => ({}));
  const token = typeof body.token === "string" ? body.token : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (password.length < 12 || password.length > 128) return NextResponse.json({ error: "Choisissez un mot de passe de 12 à 128 caractères." }, { status: 400, headers: { "Cache-Control": "no-store" } });
  const completed = await completePasswordReset(token, password);
  if (!completed) return NextResponse.json({ error: "Ce lien est invalide ou expiré. Demandez un nouveau lien de réinitialisation." }, { status: 400, headers: { "Cache-Control": "no-store" } });

  const response = NextResponse.json({ message: "Mot de passe mis à jour. Vous pouvez vous connecter." }, { headers: { "Cache-Control": "no-store" } });
  response.cookies.set("finab_session", "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0 });
  return response;
}
