/** I conti delle serie di domande (`components/giochi/serie-domande`): puri. */

export interface EsitoSerie {
  /** Domande della serie. */
  quante: number;
  giuste: number;
  punti: number;
  /** La serie più lunga di risposte giuste di fila. */
  diFila: number;
  livello: string;
}

/** Una risposta giusta: 100, due per ogni secondo rimasto, dieci per ogni giusta di fila prima di questa. */
export const puntiRisposta = (diFilaPrima: number, secondiRimasti = 0) =>
  100 + Math.floor(Math.max(0, secondiRimasti) * 2) + diFilaPrima * 10;

export function stelleSerie(giuste: number, quante: number): 0 | 1 | 2 | 3 {
  const quota = quante > 0 ? giuste / quante : 0;
  return quota >= 0.9 ? 3 : quota >= 0.65 ? 2 : quota >= 0.4 ? 1 : 0;
}

/** Numeri a caso ripetibili: stesso seme, stessa serie. */
export function casuale(seme: number): () => number {
  let s = seme >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let x = Math.imul(s ^ (s >>> 15), 1 | s);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export function mescola<T>(voci: readonly T[], caso: () => number): T[] {
  const a = [...voci];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(caso() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * `quanti` numeri in ordine, uno dei quali è il giusto, che può stare in
 * qualunque posto. Si estrae prima il posto e poi si scelgono i vicini:
 * prendendo i vicini a caso e ordinandoli, il giusto finiva quasi sempre in
 * mezzo, e nel livello difficile di «Conta Veloce» sempre al terzo posto.
 */
export function numeriVicini(giusto: number, quanti: number, scarto: number, caso: () => number, massimo = 40): number[] {
  const primo = Math.max(0, quanti - 1 - (massimo - giusto));
  const ultimo = Math.min(quanti - 1, giusto);
  const sotto = primo + Math.floor(caso() * (ultimo - primo + 1));
  const scegli = (n: number, spazio: number, verso: 1 | -1) =>
    mescola(Array.from({ length: Math.min(spazio, Math.max(scarto, n)) }, (_, i) => giusto + verso * (i + 1)), caso).slice(0, n);
  return [...scegli(sotto, giusto, -1), giusto, ...scegli(quanti - 1 - sotto, massimo - giusto, 1)].sort((a, b) => a - b);
}

/**
 * La voce numero `indice` di una serie pescata a caso: prima quelle del
 * livello chiesto, poi le altre, e solo alla fine si ricomincia.
 */
export function pesca<T>(voci: readonly T[], delLivello: (v: T) => boolean, seme: number, indice: number): T | undefined {
  const caso = casuale(seme);
  const mazzo = [...mescola(voci.filter(delLivello), caso), ...mescola(voci.filter((v) => !delLivello(v)), caso)];
  return mazzo.length ? mazzo[indice % mazzo.length] : undefined;
}
