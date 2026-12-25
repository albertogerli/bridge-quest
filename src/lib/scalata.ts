/** La Scalata: dieci gradini, tre vite, e gli aiuti che si guadagnano. La partita sta nel browser. */
import mani from "@/data/giochi/scalata.json";
import { maniDi } from "@/lib/posizioni-gioco";
import { casuale, mescola } from "@/lib/serie-domande";

export const AIUTI = ["ritira", "sbircia", "maestro", "rete", "vita"] as const;
export type Aiuto = (typeof AIUTI)[number];
export const VITE = 3;
/** Che cosa aspetta a ogni gradino: il contratto, se è sempre quello, se no solo il livello (il seme lo dà la mano). */
export const GRADINI = [...new Set(mani.map((m) => m.g))].map((g) => {
  const tutti = new Set(mani.filter((m) => m.g === g).map((m) => m.contratto));
  const primo = [...tutti][0];
  return { g, contratto: tutti.size === 1 ? primo : null, livello: primo[0] };
});

export interface Partita {
  seme: number;
  /** Il gradino da fare, da 1. Oltre l'ultimo: in cima. */
  gradino: number;
  vite: number;
  /** Quante mani sono già state giocate: cambia la smazzata dopo una caduta. */
  giocate: number;
  punti: number;
  aiuti: Partial<Record<Aiuto, number>>;
  /** C'è un aiuto da scegliere prima di ripartire. */
  premio: boolean;
}

export const nuovaPartita = (seme: number): Partita => ({ seme, gradino: 1, vite: VITE, giocate: 0, punti: 0, aiuti: { ritira: 1 }, premio: false });
export const inCima = (p: Partita) => p.gradino > GRADINI.length;
export const finita = (p: Partita) => p.vite <= 0 || inCima(p);

/** La mano di adesso: la stessa se si esce e si rientra, un'altra dopo una caduta. */
export function manoDi(p: Partita) {
  const del = mani.filter((m) => m.g === p.gradino);
  const m = mescola(del, casuale(p.seme + p.gradino * 101))[p.giocate % del.length];
  return { contratto: m.contratto, mani: maniDi(m.mani) };
}

/** Tre aiuti fra cui scegliere: la vita solo se ne manca una. */
export function offerta(p: Partita): Aiuto[] {
  const possibili = AIUTI.filter((a) => a !== "vita" || p.vite < VITE);
  return mescola(possibili, casuale(p.seme + p.giocate * 977)).slice(0, 3);
}

export const usa = (p: Partita, a: Aiuto): Partita => ({ ...p, aiuti: { ...p.aiuti, [a]: Math.max(0, (p.aiuti[a] ?? 0) - 1) } });
export const prendi = (p: Partita, a: Aiuto): Partita =>
  a === "vita"
    ? { ...p, vite: Math.min(VITE, p.vite + 1), premio: false }
    : { ...p, aiuti: { ...p.aiuti, [a]: (p.aiuti[a] ?? 0) + 1 }, premio: false };

/** Dopo la mano. `scarto`: prese fatte meno prese promesse. La rete salva la vita, non fa salire. */
export function dopoLaMano(p: Partita, scarto: number): { partita: Partita; esito: "su" | "rete" | "giu"; punti: number } {
  const q = { ...p, giocate: p.giocate + 1 };
  if (scarto >= 0) {
    const punti = p.gradino * 100 + scarto * 20;
    const su = { ...q, gradino: p.gradino + 1, punti: p.punti + punti };
    return { partita: { ...su, premio: !inCima(su) }, esito: "su", punti };
  }
  if (scarto === -1 && (p.aiuti.rete ?? 0) > 0) return { partita: usa(q, "rete"), esito: "rete", punti: 0 };
  return { partita: { ...q, vite: p.vite - 1 }, esito: "giu", punti: 0 };
}

const CHIAVE = "bq_scalata";
export function leggiPartita(): Partita | null {
  try {
    const p = JSON.parse(localStorage.getItem(CHIAVE) ?? "null");
    return p && typeof p.seme === "number" && typeof p.gradino === "number" && p.aiuti && !finita(p) ? p : null;
  } catch { return null; }
}
export const salvaPartita = (p: Partita) => { try { localStorage.setItem(CHIAVE, JSON.stringify(p)); } catch {} };
