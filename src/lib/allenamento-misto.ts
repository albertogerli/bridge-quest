import { casuale, mescola } from "@/lib/serie-domande";

/**
 * A quale esercizio tocca la domanda numero `indice`: l'ordine cambia a ogni
 * serie, e nessuno torna prima che siano passati tutti gli altri.
 */
export const turno = (quanti: number, indice: number, seme: number): number =>
  mescola(Array.from({ length: quanti }, (_, i) => i), casuale(seme + Math.floor(indice / quanti) * 977))[indice % quanti];

/** Il livello di pari grado in un esercizio che ne ha un altro numero, o altri nomi. */
export const pariGrado = <T,>(livelli: readonly T[], grado: number): T => livelli[Math.min(grado, livelli.length - 1)];
