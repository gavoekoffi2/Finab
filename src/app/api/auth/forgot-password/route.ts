import { NextResponse } from "next/server";
import { issuePasswordResetToken, revokePasswordResetToken } from "@/lib/appointments";
import { allowPasswordResetRequest } from "@/lib/password-reset-rate-limit";
import { isPasswordResetEmailConfigured, sendPasswordResetEmail } from "@/lib/password-reset-mailer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const genericMessage = "Si cette adresse correspond à un compte FINAB actif, un lien de réinitialisation sera envoyé.";
const unavailableMessage = "La récupération par e-mail n'est pas encore activée. Contactez FINAB pour obtenir de l'aide.";

export async function POST(request: Request) {
  const noStore = { "Cache-Control": "no-store" };
  if (!isPasswordResetEmailConfigured()) return NextResponse.json({ error: unavailableMessage }, { status: 503, headers: noStore });
  const body = await request.json().catch(() => ({}));
  const email = typeof body.email === "string" ? body.email.trim().slice(0, 254) : "";
  const ip = request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!allowPasswordResetRequest({ ip, email })) return NextResponse.json({ message: genericMessage }, { headers: noStore });
  if (!/^\S+@\S+\.\S+$/.test(email)) return NextResponse.json({ message: genericMessage }, { headers: noStore });

  const issued = await issuePasswordResetToken(email);
  if (issued) {
    try {
      await sendPasswordResetEmail({ to: issued.user.email, name: issued.user.name, token: issued.token });
    } catch {
      await revokePasswordResetToken(issued.token).catch(() => undefined);
      console.error("FINAB password reset email delivery failed");
    }
  }
  return NextResponse.json({ message: genericMessage }, { headers: noStore });
}
