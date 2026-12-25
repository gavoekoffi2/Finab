import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { issuePasswordResetTokenForUser, listUsers, readCurrentSession, revokePasswordResetToken } from "@/lib/appointments";
import { allowPasswordResetRequest } from "@/lib/password-reset-rate-limit";
import { isPasswordResetEmailConfigured, sendPasswordResetEmail } from "@/lib/password-reset-mailer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ userId: string }> }) {
  const session = await readCurrentSession((await cookies()).get("finab_session")?.value);
  if (!session) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  if (session.role !== "owner") return NextResponse.json({ error: "Réservé au propriétaire" }, { status: 403 });
  if (!isPasswordResetEmailConfigured()) return NextResponse.json({ error: "La messagerie FINAB n'est pas configurée." }, { status: 503 });

  const { userId } = await context.params;
  if (!/^[a-f0-9]{20}$/i.test(userId)) return NextResponse.json({ error: "Compte introuvable." }, { status: 404 });
  const user = (await listUsers()).find((candidate) => candidate.id === userId);
  if (!user || !user.active) return NextResponse.json({ error: "Compte introuvable ou inactif." }, { status: 404 });
  const ip = request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "owner";
  if (!allowPasswordResetRequest({ ip, email: user.email })) return NextResponse.json({ error: "Trop de demandes. Réessayez plus tard." }, { status: 429 });
  const issued = await issuePasswordResetTokenForUser(userId);
  if (!issued) return NextResponse.json({ error: "Compte introuvable ou inactif." }, { status: 404 });
  try {
    await sendPasswordResetEmail({ to: issued.user.email, name: issued.user.name, token: issued.token });
    return NextResponse.json({ message: "Le lien de réinitialisation a été envoyé à l'adresse du compte." }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    await revokePasswordResetToken(issued.token).catch(() => undefined);
    console.error("FINAB admin-triggered password reset email delivery failed");
    return NextResponse.json({ error: "L'envoi du lien a échoué. Vérifiez la configuration de messagerie et réessayez." }, { status: 502 });
  }
}
