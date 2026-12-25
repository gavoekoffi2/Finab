import { create } from "zustand";

// État partagé de l'expérience sonore : la musique s'efface dès que l'assistante est en conversation.
interface ExperienceState {
  music: boolean;
  assistantActive: boolean;
  setMusic: (on: boolean) => void;
  setAssistantActive: (on: boolean) => void;
}

export const useExperience = create<ExperienceState>((set) => ({
  music: false,
  assistantActive: false,
  setMusic: (music) => set({ music }),
  setAssistantActive: (assistantActive) => set({ assistantActive }),
}));
