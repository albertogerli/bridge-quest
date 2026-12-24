"use client";

import { useCallback } from "react";
import { audioManager, type SoundName } from "@/lib/audio-manager";

export function useSound() {
  const play = useCallback((sound: SoundName) => audioManager.play(sound), []);
  return { play };
}
