"use client";

import { useCallback } from "react";
import { useT } from "@/contexts/traduzioni-provider";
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

const SEME: Record<string, string> = { club: "♣", diamond: "♦", heart: "♥", spade: "♠", nt: "SA" };
const POSTO: Record<string, string> = { north: "Nord", east: "Est", south: "Sud", west: "Ovest" };

/**
 * Com'è finita l'asta, in una frase: «4♠X di Sud — 9 prese». Una sola per
 * allenamento, torneo e compito: scritta tre volte, una diceva «1club di Sud»
 * e due restavano in italiano sotto /en.
 */
export function useContrattoGiocato() {
  const t = useT();
  const leggibile = useContrattoLeggibile();
  return useCallback(
    (e: { level: number; strain: string; declarer: string; doppio: 1 | 2 | 4; prese?: number; lato?: "ns" | "ew" } | null) => {
      if (!e) return t("Passo generale");
      const contro = e.doppio === 4 ? "XX" : e.doppio === 2 ? "X" : "";
      const frase = t("{contratto} di {posto}", {
        contratto: leggibile(`${e.level}${SEME[e.strain]}${contro}`),
        posto: t(POSTO[e.declarer]),
      });
      return (
        frase +
        (e.prese === undefined ? "" : ` — ${t("{n} prese", { n: e.prese })}`) +
        (e.lato === "ew" ? ` ${t("(dichiarano gli avversari)")}` : "")
      );
    },
    [t, leggibile],
  );
}
