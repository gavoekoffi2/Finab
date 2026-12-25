"use client";

import { useExperience } from "@/lib/experienceStore";
import { toggleMusic } from "@/components/immersive/AmbientMusic";

export default function SoundToggle() {
  const music = useExperience((s) => s.music);
  return (
    <button
      type="button"
      data-sound-control
      onClick={toggleMusic}
      aria-pressed={music}
      aria-label={music ? "Couper la musique d'ambiance" : "Activer la musique d'ambiance"}
      title={music ? "Couper la musique" : "Activer la musique"}
      className={`flex h-11 w-11 cursor-pointer items-center justify-center gap-[3px] rounded-full bg-white/10 transition-colors hover:bg-white/20 ${
        music ? "eq-on text-primary-light" : "text-white/85"
      }`}
    >
      {[0, 0.35, 0.15, 0.5].map((delay, i) => (
        <span key={i} className="eq-bar" style={{ animationDelay: `-${delay}s`, animationDuration: `${0.9 + i * 0.17}s` }} />
      ))}
    </button>
  );
}
