import { NextResponse } from "next/server";
import { ABF_FIELDS, toProspect, validateDraft, type AbfDraft } from "@/lib/abf";

const API = process.env.ABF_API_URL ?? "https://abf.finablasolution.cloud";
const ADVISOR = process.env.ABF_ADVISOR_SLUG ?? "finab";
const MAX_BODY = 20_000;

// Limite simple par adresse : 5 envois par heure (une seule instance sert le site)
const WINDOW = 60 * 60 * 1000;
const hits = new Map<string, number[]>();
function tooMany(ip: string) {
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW);
  if (recent.length >= 5) return true;
  hits.set(ip, [...recent, now]);
  return false;
}

const fail = (error: string, status: number, errors?: Record<string, string>) => NextResponse.json({ error, errors }, { status });

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (origin && URL.canParse(origin) && new URL(origin).host !== host) return fail("Demande refusée.", 403);

  const raw = await request.text();
  if (raw.length > MAX_BODY) return fail("Le dossier est trop volumineux.", 413);
  let body: { draft?: Record<string, unknown>; summary?: unknown; consent?: unknown; site?: unknown };
  try {
    body = JSON.parse(raw);
  } catch {
    return fail("Demande illisible.", 400);
  }
  if (!body || typeof body !== "object" || !body.draft || typeof body.draft !== "object") return fail("Demande illisible.", 400);
  // Champ invisible : seul un robot le remplit
  if (body.site) return NextResponse.json({ ok: true }, { status: 201 });
  if (body.consent !== true) return fail("Votre accord est nécessaire pour transmettre le dossier.", 400);

  const draft: AbfDraft = {};
  for (const { id } of ABF_FIELDS) if (typeof body.draft[id] === "string") draft[id] = body.draft[id];
  const errors = validateDraft(draft);
  if (Object.keys(errors).length) return fail("Certaines réponses sont à compléter.", 400, errors);

  const ip = request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "inconnue";
  if (tooMany(ip)) return fail("Trop d'envois rapprochés. Réessayez dans une heure ou écrivez-nous sur WhatsApp.", 429);

  try {
    const response = await fetch(`${API}/api/prospects?advisor_slug=${encodeURIComponent(ADVISOR)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(toProspect(draft, typeof body.summary === "string" ? body.summary : "")),
      signal: AbortSignal.timeout(15_000),
    });
    // Aucune donnée personnelle dans les journaux
    if (!response.ok) {
      console.error("ABF : envoi refusé", response.status);
      return fail("Le dossier n'a pas pu être transmis.", 502);
    }
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    console.error("ABF : outil injoignable", error instanceof Error ? error.name : "");
    return fail("Le dossier n'a pas pu être transmis.", 502);
  }
}
