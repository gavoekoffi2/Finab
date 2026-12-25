"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Conversation } from "@elevenlabs/client";
import { ABF_STEPS, normalizeField, type AbfDraft, type AbfStep } from "@/lib/abf";
import { useExperience } from "@/lib/experienceStore";
import type { OrbState } from "./Orb";

// Identifiant public de l'assistante (l'accès est limité au domaine du site côté ElevenLabs).
const AGENT_ID = process.env.NEXT_PUBLIC_ELEVENLABS_AGENT_ID ?? "agent_0201mapcr8x0favahdh41xve5wmv";

const pages: Record<string, string> = {
  accueil: "/",
  produits: "/produits",
  services: "/services",
  coordination_medicale: "/coordination-medicale",
  devenir_conseiller: "/programme-futurs-conseillers",
  a_propos: "/a-propos",
  actualites: "/actualites",
  contact: "/contact",
  reclamations: "/reclamations",
};

export interface Line {
  id: number;
  from: "agent" | "visiteur";
  text: string;
}

export type Phase = "accueil" | "connexion" | "conversation" | "terminee";
type SessionMode = "voix" | "texte";

export function useAssistant() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("accueil");
  const [mode, setMode] = useState<SessionMode>("voix");
  const [orb, setOrb] = useState<OrbState>("idle");
  const [lines, setLines] = useState<Line[]>([]);
  const [draft, setDraft] = useState<AbfDraft>({});
  const [step, setStep] = useState<AbfStep | null>(null);
  const [summary, setSummary] = useState("");
  const [ready, setReady] = useState(false);
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState("");
  const session = useRef<Conversation | null>(null);
  // Chaque démarrage reçoit un numéro : une connexion abandonnée ne peut plus modifier l'écran
  const attempt = useRef(0);
  const counter = useRef(0);
  const setAssistantActive = useExperience((s) => s.setAssistantActive);

  const push = useCallback((from: Line["from"], text: string) => {
    const clean = text.trim();
    if (clean) setLines((l) => [...l.slice(-60), { id: ++counter.current, from, text: clean }]);
  }, []);

  const stop = useCallback(async () => {
    attempt.current++;
    const active = session.current;
    session.current = null;
    setOrb("idle");
    setAssistantActive(false);
    setPhase((p) => (p === "connexion" ? "accueil" : p === "conversation" ? "terminee" : p));
    await active?.endSession().catch(() => undefined);
  }, [setAssistantActive]);

  const start = useCallback(
    async (wanted: SessionMode) => {
      const id = ++attempt.current;
      const alive = () => attempt.current === id;
      setError("");
      setMode(wanted);
      setMuted(false);
      setLines([]);
      setPhase("connexion");
      setOrb("connecting");
      setAssistantActive(wanted === "voix");
      let microphone = wanted === "texte";
      try {
        if (wanted === "voix") {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          stream.getTracks().forEach((track) => track.stop());
          microphone = true;
          if (!alive()) return;
        }
        const { Conversation: Client } = await import("@elevenlabs/client");
        if (!alive()) return;
        const connect = (connectionType: "webrtc" | "websocket") => Client.startSession({
          agentId: AGENT_ID,
          connectionType,
          textOnly: wanted === "texte",
          stripAudioTags: true,
          clientTools: {
            noter_reponse: ({ champ, valeur }: { champ?: string; valeur?: unknown }) => {
              if (!alive() || !champ) return;
              const value = normalizeField(champ, valeur);
              if (value) setDraft((d) => ({ ...d, [champ]: value }));
            },
            changer_etape: ({ etape }: { etape?: string }) => {
              const found = ABF_STEPS.find((s) => s.id === etape);
              if (alive() && found) setStep(found.id);
            },
            ouvrir_page: ({ page }: { page?: string }) => {
              const href = page ? pages[page] : undefined;
              if (!alive() || !href) return;
              // Page statique hors de l'application : nouvel onglet pour ne pas couper la conversation
              if (page === "devenir_conseiller") window.open(href, "_blank", "noopener");
              else router.push(href);
            },
            terminer_consultation: ({ resume }: { resume?: string }) => {
              if (!alive()) return;
              setSummary(String(resume ?? "").slice(0, 1200));
              setReady(true);
            },
          },
          onMessage: ({ message, source }) => {
            if (!alive()) return;
            push(source === "ai" ? "agent" : "visiteur", message);
            if (wanted === "texte" && source === "ai") setOrb("listening");
          },
          onModeChange: ({ mode: m }) => alive() && wanted === "voix" && setOrb(m === "speaking" ? "speaking" : "listening"),
          onDisconnect: (details) => {
            // Avant l'ouverture, l'échec est traité par le second canal ou le message d'erreur
            if (!alive() || !session.current) return;
            attempt.current++;
            session.current = null;
            setOrb("idle");
            setAssistantActive(false);
            setPhase("terminee");
            if (details.reason === "error") setError("La conversation a été interrompue. Vos réponses sont conservées sur cette page.");
          },
        });
        // La voix passe par WebRTC ; si le réseau le bloque, par une liaison WebSocket
        const conversation = wanted === "texte" ? await connect("websocket") : await connect("webrtc").catch((e) => {
          if (!alive()) throw e;
          return connect("websocket");
        });
        if (!alive()) {
          await conversation.endSession();
          return;
        }
        session.current = conversation;
        setPhase("conversation");
        setOrb("listening");
      } catch (e) {
        if (!alive()) return;
        attempt.current++;
        setPhase("accueil");
        setOrb("idle");
        setAssistantActive(false);
        const name = e instanceof Error ? e.name : "";
        setError(
          !microphone
            ? name === "NotFoundError"
              ? "Aucun micro n'a été trouvé. Vous pouvez continuer par écrit."
              : "Le micro n'est pas autorisé. Autorisez-le dans votre navigateur ou continuez par écrit."
            : "L'assistante est momentanément indisponible. Vous pouvez remplir le dossier vous-même ou nous écrire sur WhatsApp."
        );
      }
    },
    [push, router, setAssistantActive]
  );

  const send = useCallback(
    (text: string) => {
      const value = text.trim();
      if (!value || !session.current) return;
      push("visiteur", value);
      session.current.sendUserMessage(value);
      setOrb("connecting");
    },
    [push]
  );

  const toggleMute = useCallback(() => {
    setMuted((m) => {
      session.current?.setMicMuted(!m);
      return !m;
    });
  }, []);

  const level = useCallback(() => {
    const active = session.current;
    if (!active) return 0;
    try {
      return Math.max(active.getOutputVolume(), active.getInputVolume() * 0.8);
    } catch {
      return 0;
    }
  }, []);

  const reset = useCallback(() => {
    setDraft({});
    setStep(null);
    setSummary("");
    setReady(false);
    setLines([]);
    setError("");
    setPhase("accueil");
  }, []);

  useEffect(
    () => () => {
      attempt.current++;
      void session.current?.endSession().catch(() => undefined);
      useExperience.getState().setAssistantActive(false);
    },
    []
  );

  return { phase, mode, orb, lines, draft, setDraft, step, summary, ready, muted, error, start, stop, send, toggleMute, level, reset };
}

export type Assistant = ReturnType<typeof useAssistant>;
