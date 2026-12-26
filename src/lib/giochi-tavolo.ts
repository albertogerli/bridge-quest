/** I quattro giochi al tavolo: dove stanno, a chi tocca oggi, a che punto sei. */
import { conLingua, type Lingua } from "@/lib/lingua";

export const GIOCHI_TAVOLO = ["finale", "affondali", "detective", "scalata"] as const;
export type GiocoTavolo = (typeof GIOCHI_TAVOLO)[number];
export const rottaDi = (g: GiocoTavolo) => `/gioca/${g}`;

/** Uno al giorno, a rotazione: in quattro giorni passano tutti. `data` è AAAA-MM-GG. */
export function giocoDiOggi(data: string, ammessi: readonly GiocoTavolo[] = GIOCHI_TAVOLO): GiocoTavolo | null {
  if (!ammessi.length) return null;
  return ammessi[Math.floor(Date.parse(`${data}T12:00:00Z`) / 86_400_000) % ammessi.length];
}

export type Punto =
  | { tipo: "risolti"; n: number }
  | { tipo: "gradino"; n: number }
  | { tipo: "record"; n: number };

/**
 * A che punto è chi guarda, letto dal browser. `null` se non ha mai giocato.
 * Legge le chiavi dei giochi senza importarli: ognuno si porta dietro
 * centinaia di posizioni, e questa riga sta nella home.
 */
export function puntoDi(g: GiocoTavolo, leggi: (chiave: string) => string | null): Punto | null {
  try {
    if (g === "finale") {
      // I finali del giorno stanno sotto la loro data: non contano nei cento.
      const n = Object.keys(JSON.parse(leggi("bq_finali") || "{}") ?? {}).filter((k) => !/^\d{4}-\d\d-\d\d$/.test(k)).length;
      return n ? { tipo: "risolti", n } : null;
    }
    if (g === "scalata") {
      const p = JSON.parse(leggi("bq_scalata") || "null");
      if (p && p.vite > 0 && p.giocate > 0 && p.gradino <= 10) return { tipo: "gradino", n: p.gradino };
    }
    const chiavi = { affondali: ["1", "2", "3"], detective: ["taccuino", "memoria"], scalata: [] }[g].map((l) => `bq_record_${g}_${l}`);
    const n = Math.max(0, ...(g === "scalata" ? ["bq_record_scalata"] : chiavi).map((k) => Number(leggi(k)) || 0));
    return n ? { tipo: "record", n } : null;
  } catch {
    return null;
  }
}

/** Vero se ne ha già giocato almeno uno, anche solo il finale del giorno. */
export const haProvato = (leggi: (chiave: string) => string | null) =>
  (leggi("bq_finali") ?? "{}") !== "{}" || GIOCHI_TAVOLO.some((g) => puntoDi(g, leggi));

/** L'indirizzo da mandare a un amico: nella lingua di chi lo manda. */
export const linkPubblico = (percorso: string, lingua: Lingua) => {
  const [p, coda] = percorso.split("?");
  return `https://bridgelab.it${conLingua(p, lingua)}${coda ? `?${coda}` : ""}`;
};
