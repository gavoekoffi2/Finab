"use client";

import { useEffect, useRef } from "react";
import { useExperience } from "@/lib/experienceStore";

const KEY = "finab-musique";
const VOLUME = 0.12;

function savedChoice() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function toggleMusic() {
  const { music, setMusic } = useExperience.getState();
  setMusic(!music);
  try {
    localStorage.setItem(KEY, music ? "off" : "on");
  } catch {
    // stockage indisponible : le choix vaut pour cette visite
  }
}

// Musique d'ambiance très discrète. Les navigateurs exigent un geste : elle démarre au premier clic,
// sauf si le visiteur l'a coupée, et reste téléchargée uniquement à ce moment-là.
export default function AmbientMusic() {
  const audio = useRef<HTMLAudioElement | null>(null);
  const music = useExperience((s) => s.music);
  const assistantActive = useExperience((s) => s.assistantActive);

  useEffect(() => {
    if (savedChoice() === "off") return;
    const start = (e: Event) => {
      // Le bouton musique et l'assistante gèrent eux-mêmes le son
      if ((e.target as Element | null)?.closest?.("[data-sound-control]")) return;
      useExperience.getState().setMusic(true);
      stop();
    };
    const stop = () => {
      window.removeEventListener("click", start, true);
      window.removeEventListener("keydown", start, true);
    };
    // Phase de capture : la cible est encore dans la page quand on l'examine
    window.addEventListener("click", start, true);
    window.addEventListener("keydown", start, true);
    return stop;
  }, []);

  useEffect(() => {
    let frame = 0;
    const playing = music && !assistantActive;
    const apply = () => {
      const el = audio.current;
      if (!el) return;
      const target = playing && !document.hidden ? VOLUME : 0;
      if (target > 0 && el.paused) {
        el.play().catch(() => useExperience.getState().setMusic(false));
      }
      cancelAnimationFrame(frame);
      const fade = () => {
        const next = el.volume + Math.sign(target - el.volume) * 0.0016;
        if (Math.abs(target - el.volume) <= 0.002) {
          el.volume = target;
          if (target === 0) el.pause();
          return;
        }
        el.volume = Math.min(1, Math.max(0, next));
        frame = requestAnimationFrame(fade);
      };
      fade();
    };
    if (playing && !audio.current) {
      const el = new Audio("/audio/ambiance-finab.mp3");
      el.loop = true;
      el.volume = 0;
      audio.current = el;
    }
    apply();
    const onVisibility = () => {
      if (document.hidden) audio.current?.pause();
      else apply();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [music, assistantActive]);

  useEffect(() => () => audio.current?.pause(), []);
  return null;
}
