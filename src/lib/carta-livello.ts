import type { CardSuit } from "@/lib/card-labels";
import { MAX_LEVEL } from "@/lib/xp-levels";

/**
 * IL LIVELLO È UNA CARTA (24/12/2026). I livelli sono 36: quattro semi per
 * nove valori, dal 6 all'Asso. Si parte dal 6 di fiori e si sale come nella
 * dichiarazione — fiori, quadri, cuori, picche — fino all'Asso di picche.
 */
const SEMI: readonly CardSuit[] = ["club", "diamond", "heart", "spade"];
const VALORI = ["6", "7", "8", "9", "10", "J", "Q", "K", "A"] as const;

export interface CartaLivello { seme: CardSuit; rango: (typeof VALORI)[number] }

export function cartaDelLivello(livello: number): CartaLivello {
  const n = Math.min(Math.max(1, Math.floor(livello) || 1), MAX_LEVEL) - 1;
  return { seme: SEMI[Math.floor(n / VALORI.length)], rango: VALORI[n % VALORI.length] };
}

const SIGLA: Record<CardSuit, string> = { spade: "S", heart: "H", diamond: "D", club: "C" };

/** L'immagine di una faccia per le carte in 3D (la produce `scripts/atelier/facce.tsx`). */
export const facciaTre = (seme: CardSuit, rango: string) => `/3d/carte/${rango === "10" ? "T" : rango}${SIGLA[seme]}.webp`;

/** La carta di oggi e quelle prese prima, al massimo cinque: l'ultima è davanti. */
export const ventaglioDelLivello = (livello: number, quante = 5): string[] => {
  const n = Math.min(Math.max(1, Math.floor(livello) || 1), MAX_LEVEL), da = Math.max(1, n - quante + 1);
  return Array.from({ length: n - da + 1 }, (_, i) => cartaDelLivello(da + i)).map((c) => facciaTre(c.seme, c.rango));
};
