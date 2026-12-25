"use client";

import { useCallback } from "react";
import { audioManager, type SoundName } from "@/lib/audio-manager";

/** I nomi storici di questo hook, sopra l'unico motore (`audio-manager.ts`). */
const NOMI = {
  cardPlay: "cardPlay",
  trickWon: "trickWon",
  trickLost: "trickLost",
  correct: "success",
  wrong: "error",
  levelUp: "levelUp",
  chestOpen: "chestOpen",
  click: "buttonClick",
} as const satisfies Record<string, SoundName>;

export type SoundType = keyof typeof NOMI;

export function useSounds() {
  const playSound = useCallback((type: SoundType, ritardo = 0) => audioManager.play(NOMI[type], ritardo), []);
  return { playSound };
}
