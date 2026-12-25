"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ABF_FIELDS, ABF_STEPS } from "@/lib/abf";
import { siteConfig } from "@/data/content";
import { useIntroStore } from "@/lib/introStore";
import { useMediaQuery } from "@/lib/useMediaQuery";
import AbfRecap from "./AbfRecap";
import Orb from "./Orb";
import { useAssistant } from "./useAssistant";

const EASE = [0.16, 1, 0.3, 1] as const;
export const OPEN_EVENT = "finab-assistante";

const status = { idle: "Prête à vous écouter", connecting: "Un instant…", listening: "Je vous écoute", speaking: "Fina parle" };

export default function VoiceAssistant() {
  const assistant = useAssistant();
  const { phase, mode, orb, lines, draft, setDraft, step, summary, ready, muted, error } = assistant;
  const [open, setOpen] = useState(false);
  const [recap, setRecap] = useState(false);
  const [greeting, setGreeting] = useState(false);
  const [text, setText] = useState("");
  const pathname = usePathname();
  const introDone = useIntroStore((s) => s.done);
  const short = useMediaQuery("(max-height: 760px)");
  const panel = useRef<HTMLDivElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const feed = useRef<HTMLDivElement>(null);
  const live = phase === "conversation" || phase === "connexion";
  const filled = ABF_FIELDS.filter((f) => draft[f.id]).length;

  // Mot d'accueil : une seule fois par visite, après l'ouverture
  useEffect(() => {
    if (!introDone) return;
    try {
      if (sessionStorage.getItem("finab-fina") === "1") return;
    } catch {
      return;
    }
    const show = setTimeout(() => setGreeting(true), 2600);
    const hide = setTimeout(() => setGreeting(false), window.innerWidth < 768 ? 9000 : 16000);
    // Le mot d'accueil s'efface dès que la personne parcourt la page
    const from = window.scrollY;
    const onScroll = () => {
      if (Math.abs(window.scrollY - from) < 350) return;
      clearTimeout(show);
      setGreeting(false);
      window.removeEventListener("scroll", onScroll);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
      window.removeEventListener("scroll", onScroll);
    };
  }, [introDone]);

  const dismissGreeting = () => {
    setGreeting(false);
    try {
      sessionStorage.setItem("finab-fina", "1");
    } catch {
      // sans stockage, l'accueil réapparaîtra simplement
    }
  };

  const openPanel = () => {
    dismissGreeting();
    setOpen(true);
  };

  useEffect(() => {
    const handler = () => {
      setGreeting(false);
      setOpen(true);
    };
    window.addEventListener(OPEN_EVENT, handler);
    return () => window.removeEventListener(OPEN_EVENT, handler);
  }, []);

  useEffect(() => {
    if (!open) return;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    feed.current?.scrollTo({ top: feed.current.scrollHeight, behavior: "smooth" });
  }, [lines, recap]);

  const minimise = () => {
    setOpen(false);
    launcher.current?.focus();
  };
  const close = () => {
    void assistant.stop();
    minimise();
  };
  const openRecap = () => {
    void assistant.stop();
    setRecap(true);
  };

  const orbSize = phase === "accueil" ? (short ? 170 : 230) : short ? 130 : 180;

  // Pas d’assistante dans l’espace partenaire : elle cacherait le tableau de bord
  if (pathname.startsWith("/admin")) return null;

  return (
    <div data-sound-control>
      {/* Lanceur : le noyau lumineux, en bas à gauche */}
      <div className="fixed bottom-[5.25rem] left-3 z-50 flex items-end gap-2 md:bottom-5 md:left-5" style={{ marginBottom: "env(safe-area-inset-bottom, 0px)" }}>
        <motion.button
          ref={launcher}
          type="button"
          onClick={openPanel}
          initial={{ opacity: 0, scale: 0.4 }}
          animate={{ opacity: open ? 0 : 1, scale: open ? 0.4 : 1 }}
          transition={{ duration: 0.8, ease: EASE, delay: open ? 0 : 0.3 }}
          className={`group relative flex h-15 w-15 cursor-pointer md:h-18 md:w-18 items-center justify-center rounded-full bg-ink/80 shadow-[0_0_45px_-8px_rgba(34,197,94,0.8)] ring-1 ring-primary-light/40 backdrop-blur-xl ${open ? "pointer-events-none" : ""}`}
          aria-label="Parler à Fina, l'assistante vocale FINAB"
          aria-expanded={open}
          tabIndex={open ? -1 : 0}
        >
          <Orb state={orb} level={assistant.level} size={84} className="pointer-events-none max-w-none shrink-0 max-md:scale-[0.83]" />
          {live && <span className="absolute right-0 top-0 h-3.5 w-3.5 rounded-full bg-accent ring-2 ring-ink" />}
        </motion.button>

        <AnimatePresence>
          {greeting && !open && pathname !== "/analyse-besoins-financiers" && (
            <motion.div
              initial={{ opacity: 0, x: -24, scale: 0.9 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -16, scale: 0.95 }}
              transition={{ duration: 0.6, ease: EASE }}
              className="relative mb-1 border border-primary-light/25 bg-ink/95 backdrop-blur-xl w-[min(17rem,52vw)] rounded-3xl rounded-bl-md p-3 text-white md:p-4 shadow-2xl"
            >
              <button type="button" onClick={openPanel} className="cursor-pointer pr-5 text-left text-xs leading-snug md:text-sm">
                <strong className="font-semibold">Bonjour, je suis Fina.</strong> Comment puis-je vous aider aujourd&apos;hui ?
              </button>
              <button onClick={openPanel} className="mt-3 cursor-pointer rounded-full max-md:hidden bg-primary px-4 py-2 text-xs font-semibold hover:bg-primary-light">
                Lui parler
              </button>
              <button onClick={dismissGreeting} aria-label="Masquer le message" className="absolute right-2 top-2 h-8 w-8 cursor-pointer text-white/50 hover:text-white">
                ✕
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            ref={panel}
            role="dialog"
            aria-label="Fina, l'assistante vocale FINAB"
            tabIndex={-1}
            initial={{ opacity: 0, x: -60, scale: 0.94, filter: "blur(14px)" }}
            animate={{ opacity: 1, x: 0, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, x: -60, scale: 0.95, filter: "blur(14px)" }}
            transition={{ duration: 0.7, ease: EASE }}
            className="fixed inset-x-2 bottom-2 top-2 z-[60] flex origin-bottom-left flex-col overflow-hidden rounded-[2rem] border border-primary-light/20 bg-[#06110b]/95 text-white shadow-[0_40px_140px_-20px_rgba(34,197,94,0.45)] outline-none backdrop-blur-2xl md:inset-x-auto md:bottom-5 md:left-5 md:top-auto md:h-[min(46rem,calc(100svh-2.5rem))] md:w-[27rem]"
          >
            <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(74,222,128,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(74,222,128,0.05)_1px,transparent_1px)] bg-[size:28px_28px] [mask-image:radial-gradient(ellipse_at_50%_25%,black,transparent_75%)]" />

            <header className="relative flex items-center justify-between px-5 pb-2 pt-4">
              <div>
                <p className="text-sm font-semibold">Fina</p>
                <p className="text-xs text-white/50">Assistante vocale FINAB (intelligence artificielle)</p>
              </div>
              <div className="flex gap-1.5">
                {live && (
                  <button onClick={minimise} aria-label="Réduire sans couper la conversation" className="h-10 w-10 cursor-pointer rounded-full bg-white/10 hover:bg-white/20">
                    –
                  </button>
                )}
                <button onClick={close} aria-label={live ? "Terminer et fermer" : "Fermer"} className="h-10 w-10 cursor-pointer rounded-full bg-white/10 hover:bg-white/20">
                  ✕
                </button>
              </div>
            </header>

            {recap ? (
              <AbfRecap
                draft={draft}
                setDraft={setDraft}
                summary={summary}
                onBack={() => setRecap(false)}
                onDone={() => {
                  setRecap(false);
                  assistant.reset();
                  minimise();
                }}
              />
            ) : (
              <>
                <div className="relative flex flex-col items-center">
                  <Orb key={orbSize} state={orb} level={assistant.level} size={orbSize} />
                  <p className="-mt-1 text-xs uppercase tracking-[0.25em] text-primary-light" aria-live="polite">
                    {phase === "terminee" ? "Conversation terminée" : status[orb]}
                  </p>
                </div>

                {(step || filled > 0) && (
                  <div className="relative mt-4 px-5">
                    <ol className="flex gap-1.5" aria-label="Étapes de l'analyse">
                      {ABF_STEPS.map((s) => {
                        const fields = ABF_FIELDS.filter((f) => f.step === s.id);
                        const part = fields.filter((f) => draft[f.id]).length / fields.length;
                        return (
                          <li key={s.id} className="h-1 flex-1 overflow-hidden rounded-full bg-white/12" aria-current={step === s.id ? "step" : undefined}>
                            <span className="sr-only">{s.label}</span>
                            <span
                              className={`block h-full rounded-full transition-all duration-700 ${step === s.id ? "bg-accent-light" : "bg-primary-light"}`}
                              style={{ width: `${Math.max(step === s.id ? 18 : 0, part * 100)}%` }}
                            />
                          </li>
                        );
                      })}
                    </ol>
                    <div className="mt-2 flex justify-between text-xs text-white/50">
                      <span>{ABF_STEPS.find((s) => s.id === step)?.label ?? "Analyse des besoins"}</span>
                      <span>
                        {filled} {filled > 1 ? "réponses notées" : "réponse notée"}
                      </span>
                    </div>
                  </div>
                )}

                {phase === "accueil" ? (
                  <div className="relative flex min-h-0 flex-1 flex-col justify-end overflow-y-auto px-5 pb-5 pt-3" data-lenis-prevent>
                    <h2 className="text-center text-2xl font-bold tracking-[-0.03em]">
                      Bonjour, comment puis-je <span className="display-italic text-gradient-brand">vous aider</span> ?
                    </h2>
                    <p className="mt-2 text-center text-sm text-white/65">
                      Je réponds à vos questions et je peux préparer avec vous une analyse de vos besoins financiers (ABF).
                    </p>
                    <button
                      onClick={() => assistant.start("voix")}
                      className="mt-5 cursor-pointer rounded-full bg-primary py-3.5 text-sm font-semibold shadow-[0_14px_40px_-12px_rgba(34,197,94,0.9)] transition-colors hover:bg-primary-light"
                    >
                      Parler avec Fina
                    </button>
                    <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                      <button onClick={() => assistant.start("texte")} className="cursor-pointer rounded-full border border-white/20 py-3 text-sm font-medium hover:bg-white/10">
                        Écrire
                      </button>
                      <button onClick={() => setRecap(true)} className="cursor-pointer rounded-full border border-white/20 py-3 text-sm font-medium hover:bg-white/10">
                        Remplir moi-même
                      </button>
                    </div>
                    {error && (
                      <p role="alert" className="mt-3 text-center text-xs text-accent-light">
                        {error}{" "}
                        <a href={siteConfig.whatsapp} target="_blank" rel="noopener noreferrer" className="text-green-400 underline">
                          WhatsApp
                        </a>
                      </p>
                    )}
                    <p className="mt-4 text-center text-[11px] leading-relaxed text-white/45">
                      La conversation passe par le service ElevenLabs : la voix n&apos;est pas enregistrée, le texte est effacé après 30 jours. Rien n&apos;est
                      transmis à un conseiller sans votre accord. Fina ne remplace pas l&apos;avis d&apos;un conseiller.
                    </p>
                  </div>
                ) : (
                  <>
                    <div
                      ref={feed}
                      className="relative mt-3 min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain px-5 pb-4 [mask-image:linear-gradient(to_bottom,transparent,black_24px)]"
                      data-lenis-prevent
                      role="log"
                      aria-label="Conversation"
                    >
                      <div className="h-4" />
                      {lines.map((line) => (
                        <motion.p
                          key={line.id}
                          initial={{ opacity: 0, y: 12 }}
                          animate={{ opacity: 1, y: 0 }}
                          className={`w-fit max-w-[88%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                            line.from === "agent" ? "rounded-bl-md bg-white/8 text-white/90" : "ml-auto rounded-br-md bg-primary/85"
                          }`}
                        >
                          {line.text}
                        </motion.p>
                      ))}
                    </div>

                    <div className="relative border-t border-white/10 px-5 py-4">
                      {error && (
                        <p role="alert" className="mb-3 text-xs text-accent-light">
                          {error}
                        </p>
                      )}
                      {(ready || filled >= 3) && (
                        <button onClick={openRecap} className="mb-3 w-full cursor-pointer rounded-full bg-primary py-3 text-sm font-semibold hover:bg-primary-light">
                          {ready ? "Vérifier et envoyer mon dossier" : "Terminer et vérifier mes réponses"}
                        </button>
                      )}
                      {phase === "terminee" ? (
                        <button
                          onClick={() => assistant.start(mode)}
                          className="w-full cursor-pointer rounded-full border border-white/20 py-3 text-sm font-medium hover:bg-white/10"
                        >
                          Nouvelle conversation
                        </button>
                      ) : (
                        <form
                          className="flex items-center gap-2"
                          onSubmit={(e) => {
                            e.preventDefault();
                            assistant.send(text);
                            setText("");
                          }}
                        >
                          <input
                            value={text}
                            onChange={(e) => setText(e.target.value)}
                            disabled={phase !== "conversation"}
                            aria-label="Votre message"
                            placeholder={mode === "voix" ? "Parlez, ou écrivez ici" : "Écrivez votre message"}
                            maxLength={600}
                            className="min-w-0 flex-1 rounded-full border border-white/15 bg-white/5 px-4 py-3 text-base outline-none placeholder:text-white/35 focus:border-primary-light md:text-sm"
                          />
                          {mode === "voix" && !text && (
                            <button
                              type="button"
                              onClick={assistant.toggleMute}
                              disabled={phase !== "conversation"}
                              aria-pressed={muted}
                              aria-label={muted ? "Réactiver le micro" : "Couper le micro"}
                              className={`flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full ${muted ? "bg-accent" : "bg-white/10 hover:bg-white/20"}`}
                            >
                              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round">
                                <rect x="9" y="3" width="6" height="11" rx="3" />
                                <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" />
                                {muted && <path d="M4 4l16 16" />}
                              </svg>
                            </button>
                          )}
                          {(mode === "texte" || text) && (
                            <button
                              type="submit"
                              aria-label="Envoyer le message"
                              disabled={!text.trim() || phase !== "conversation"}
                              className="h-11 w-11 shrink-0 cursor-pointer rounded-full bg-primary text-lg hover:bg-primary-light disabled:opacity-40"
                            >
                              ↑
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={assistant.stop}
                            aria-label="Terminer la conversation"
                            className="h-11 shrink-0 cursor-pointer rounded-full bg-accent px-4 text-xs font-semibold hover:bg-accent-light"
                          >
                            Fin
                          </button>
                        </form>
                      )}
                    </div>
                  </>
                )}
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
