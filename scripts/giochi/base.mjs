/**
 * Attrezzi comuni ai generatori dei giochi al tavolo (Il Finale, Affondali!,
 * Detective, La Scalata). Girano in locale e scrivono file in `src/data/giochi`:
 * non toccano il database.
 *
 * Una carta è un numero: seme * 13 + rango (0 = due … 12 = asso). Posti: 0 N, 1 E, 2 S, 3 O.
 */
import { loadDds, Dds } from "../dds.mjs";

export const dds = new Dds(await loadDds());
export const R = "23456789TJQKA", S = "SHDC", SEMI = "SHDC";
export const seme = (c) => (c / 13) | 0, rango = (c) => c % 13;
export const nome = (c) => S[seme(c)] + R[rango(c)];
export const carta = (s) => S.indexOf(s[0]) * 13 + R.indexOf(s[1]);
export const punti = (m) => m.reduce((n, c) => n + Math.max(0, rango(c) - 8), 0);
export const nel = (m, s) => m.filter((c) => seme(c) === s);
export const linea = (p) => p % 2;

export function casuale(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let x = Math.imul(s ^ (s >>> 15), 1 | s);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
/**
 * Come `casuale`, ma con un periodo di fatto infinito (sfc32). Serve a Detective, che
 * consuma miliardi di numeri: con l'altro ricominciava da capo, e 300 casi erano 98.
 */
export function casualeLungo(seed) {
  let a = 0x9e3779b9, b = 0x243f6a88, c = seed >>> 0, d = 1;
  const f = () => {
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0; a = b ^ (b >>> 9); b = (c + (c << 3)) | 0; c = (c << 21) | (c >>> 11); c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
  for (let i = 0; i < 20; i++) f();
  return f;
}
export function mescola(a, r) {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export const distribuisci = (r) => {
  const m = mescola([...Array(52).keys()], r);
  return [0, 1, 2, 3].map((p) => m.slice(p * 13, p * 13 + 13).sort((a, b) => b - a));
};
export const pbn = (mani) => "N:" + mani.map((m) => [0, 1, 2, 3].map((s) => nel(m, s).sort((a, b) => b - a).map((c) => R[rango(c)]).join("")).join(".")).join(" ");
export const daPbn = (t) => t.replace(/^N:/, "").trim().split(/\s+/).map((m) => m.split(".").flatMap((x, s) => [...x].map((r) => s * 13 + R.indexOf(r))));

/** Ogni carta giocabile con le prese che la sua linea fa ancora. `atout` 4 = senza. */
export function opzioni(mani, atout, primo, presa = []) {
  const r = dds.SolveBoardPBN({ trump: atout, first: primo, currentTrickSuit: presa.map(seme), currentTrickRank: presa.map((c) => rango(c) + 2), remainCards: pbn(mani) }, -1, 3, 1);
  const out = [];
  for (let i = 0; i < r.cards; i++) {
    const gruppo = [r.suit[i] * 13 + r.rank[i] - 2];
    for (let k = 2; k <= 14; k++) if (r.equals[i] & (1 << k)) gruppo.push(r.suit[i] * 13 + k - 2);
    out.push({ gruppo, prese: r.score[i] });
  }
  return out;
}
export const vincente = (presa, atout) => {
  let v = 0;
  for (let i = 1; i < presa.length; i++) {
    const a = presa[i], b = presa[v];
    if (seme(a) === seme(b) ? a > b : seme(a) === atout) v = i;
  }
  return v;
};
export const legali = (mano, presa) => {
  if (!presa.length) return mano;
  const n = nel(mano, seme(presa[0]));
  return n.length ? n : mano;
};
export class Partita {
  constructor(mani, atout, primo) { this.mani = mani.map((m) => [...m]); this.atout = atout; this.primo = primo; this.presa = []; this.storia = []; this.vinte = [0, 0]; }
  get tocca() { return (this.primo + this.presa.length) % 4; }
  get restano() { return Math.max(...this.mani.map((m) => m.length)); }
  opzioni() { return opzioni(this.mani, this.atout, this.primo, this.presa); }
  gioca(c) {
    const p = this.tocca;
    this.mani[p] = this.mani[p].filter((x) => x !== c);
    this.presa.push(c); this.storia.push(c);
    if (this.presa.length === 4) { const v = (this.primo + vincente(this.presa, this.atout)) % 4; this.vinte[linea(v)]++; this.primo = v; this.presa = []; }
  }
  copia() { const q = new Partita(this.mani, this.atout, this.primo); q.presa = [...this.presa]; q.storia = [...this.storia]; q.vinte = [...this.vinte]; return q; }
}
export const NOMI_ATOUT = ["S", "H", "D", "C", "NT"];
