"use client";

import { useSyncExternalStore } from "react";

/** Telefoni e tablet in piedi, e telefoni sdraiati: lì il tavolo è lo schermo. */
const MISURA = "(max-width: 1023px), (max-height: 520px)";

export function useSchermoPieno(): boolean {
  return useSyncExternalStore(
    (avvisa) => {
      const mq = window.matchMedia(MISURA);
      mq.addEventListener("change", avvisa);
      return () => mq.removeEventListener("change", avvisa);
    },
    () => window.matchMedia(MISURA).matches,
    () => false,
  );
}
