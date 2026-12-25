/** Il Finale: quali problemi, quali stelle. I progressi stanno nel browser. */
import finali from "@/data/giochi/finali.json";
import veri from "@/data/giochi/finali-veri.json";
import giorno from "@/data/giochi/finale-del-giorno.json";
import { dateToIndex } from "@/lib/daily-hand";
import type { Posizione } from "@/lib/posizioni-gioco";

export interface Finale extends Posizione {
  livello?: number;
  /** Quante delle prese rimaste deve fare Nord-Sud. */
  obiettivo: number;
  /** Le prime carte giuste, tutte di un colore: solo per i finali presi da mani vere. */
  prime?: string;
}

/** Venti scritti a mano, ognuno con la sua tecnica, poi ottanta presi da mani vere. */
export const FINALI: Finale[] = [...finali, ...veri];
export const DEL_GIORNO: Finale[] = giorno;
export const finaleDelGiorno = (data: string) => DEL_GIORNO[dateToIndex(`finale-${data}`, DEL_GIORNO.length)];

/** Tre al primo colpo, due con un inciampo o l'indizio, una con di più o dopo aver visto la soluzione. */
export const stelleFinale = (p: { errori: number; indizio: boolean; soluzione: boolean }) =>
  p.soluzione ? 1 : Math.max(1, 3 - p.errori - (p.indizio ? 1 : 0));

const CHIAVE = "bq_finali";
/** Stelle per problema; il finale del giorno sta sotto la sua data. */
export function leggiFinali(): Record<string, number> {
  try { return JSON.parse(localStorage.getItem(CHIAVE) || "{}") ?? {}; } catch { return {}; }
}
/** Vero se è la prima volta che riesce: solo allora si danno i punti. */
export function segnaFinale(chiave: string, stelle: number): boolean {
  const s = leggiFinali();
  const nuova = !s[chiave];
  try { localStorage.setItem(CHIAVE, JSON.stringify({ ...s, [chiave]: Math.max(stelle, s[chiave] ?? 0) })); } catch {}
  return nuova;
}
/** Da dove riparte chi apre il gioco: il primo non risolto. */
export const prossimoFinale = (fatti: Record<string, number>, dopo = -1): number => {
  const giro = FINALI.map((_, i) => (dopo + 1 + i) % FINALI.length);
  return giro.find((i) => !fatti[FINALI[i].id]) ?? giro[0];
};
