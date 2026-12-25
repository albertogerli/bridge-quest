import { type Position, type Suit, type TrickPlay } from "@/lib/bridge-engine";

/** Quanto costa accusare la persona sbagliata. */
export const SBAGLIO = 60;
/**
 * Cento punti prima della prima carta, otto in meno a ogni presa. Con la
 * penalità, tirare a indovinare subito rende in media 20: aspettare la prova conviene.
 */
export const puntiDetective = (prese: number) => Math.max(20, 100 - prese * 8);

export interface Indizi { carte: Record<Suit, number>; finiti: Set<Suit>; punti: number }
const VALE: Partial<Record<string, number>> = { A: 4, K: 3, Q: 2, J: 1 };

/** Il taccuino: per ogni posto quante carte di ogni seme ha mostrato, quali semi ha finito, quanti punti. */
export function indiziDi(giocate: TrickPlay[]): Record<Position, Indizi> {
  const vuoto = (): Indizi => ({ carte: { spade: 0, heart: 0, diamond: 0, club: 0 }, finiti: new Set(), punti: 0 });
  const out: Record<Position, Indizi> = { north: vuoto(), east: vuoto(), south: vuoto(), west: vuoto() };
  giocate.forEach(({ position, card }, i) => {
    const suo = out[position];
    suo.carte[card.suit]++;
    suo.punti += VALE[card.rank] ?? 0;
    const chiesto = giocate[i - (i % 4)].card.suit;
    if (card.suit !== chiesto) suo.finiti.add(chiesto);
  });
  return out;
}
