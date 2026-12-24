"use client";

import { useCallback } from "react";
import { useLingua } from "@/hooks/use-lingua";
import { contrattoLeggibile } from "@/lib/contratto-leggibile";

/**
 * Il contratto come lo legge chi guarda: «3SA» in italiano, «3NT» sotto /en.
 * La funzione pura scrive sempre SA; qui si sa in che lingua è la pagina.
 */
export function useContrattoLeggibile(): (contratto: string | null | undefined) => string {
  const { lingua } = useLingua();
  return useCallback(
    (contratto) => {
      const testo = contrattoLeggibile(contratto);
      return lingua === "en" ? testo.replace("SA", "NT") : testo;
    },
    [lingua],
  );
}
