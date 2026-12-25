"use client";

import { useEffect, useEffectEvent } from "react";

/** Fa una cosa una volta, quando `vero` lo diventa: la fine di una mano, un errore. */
export function useQuando(vero: boolean, fai: () => void) {
  const evento = useEffectEvent(fai);
  useEffect(() => {
    if (vero) evento();
  }, [vero]);
}
