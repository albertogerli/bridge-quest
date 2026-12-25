import type { Card, Position, Suit } from "@/lib/bridge-engine";
import type { PresaGiocata } from "@/lib/giornale-mano";
import type { Vulnerability } from "@/lib/catalog";
import { contrattoLeggibile } from "@/lib/contratto-leggibile";
import { linguaDaPercorso, localizzaHref } from "@/lib/lingua";

/**
 * La mano da stampare passa alla pagina di stampa attraverso il browser.
 *
 * Non per database: stampare non deve richiedere di essere collegati. Viaggia
 * nel frammento dell'indirizzo (dopo il `#`), che il browser non manda al
 * server: dall'app e dal sito messo sulla schermata Home il foglio si apre in
 * un altro browser, che non vede il `localStorage` di qui, e diceva «Non trovo
 * la mano» (25/12/2026). Il `localStorage` resta per ricaricare la pagina e
 * per le cartelle troppo grandi per un indirizzo.
 */
export const CHIAVE_STAMPA = "bq_stampa_mano";

export interface ManoDaStampare {
  titolo?: string;
  mani: Record<Position, Card[]>;
  prese: PresaGiocata[];
  contratto: string;
  dichiarante: Position;
  risultato?: string;
  /**
   * La licita, quando la mano ne ha una: le smazzate del corso la portano
   * scritta, al tavolo di studio la inserisce l'insegnante. Una mano generata
   * o salvata senza asta non ce l'ha, e il foglio esce come prima.
   */
  licita?: LicitaDaStampare | null;
  /** La zona della mano, quando è nota: con il mazziere dà il par vero. */
  zona?: Vulnerability | null;
}

/** Le dichiarazioni in fila, a partire dal mazziere: «1H», «1♥», «1NT», «P», «X». */
export interface LicitaDaStampare {
  dealer: Position;
  bids: string[];
}

export type VoceLicita =
  | { tipo: "vuota" }
  | { tipo: "passo" }
  | { tipo: "contro" }
  | { tipo: "surcontro" }
  /** `seme` nullo è il senza atout. */
  | { tipo: "contratto"; livello: string; seme: Suit | null }
  | { tipo: "altro"; testo: string };

const COLONNE_LICITA: Position[] = ["west", "north", "east", "south"];
const SEME_LICITA: Record<string, Suit | null> = {
  S: "spade", H: "heart", D: "diamond", C: "club",
  "♠": "spade", "♥": "heart", "♦": "diamond", "♣": "club",
  NT: null, N: null, SA: null,
};

/**
 * Una dichiarazione, comunque sia scritta. Le fonti sono due e scrivono
 * diverso: le smazzate del corso «1H», «3NT», «P»; il tavolo di studio «1♥»,
 * «3SA». Quello che non si riconosce si stampa com'è, invece di sparire.
 */
export function leggiDichiarazione(bid: string): VoceLicita {
  const b = bid.trim();
  const su = b.toUpperCase();
  if (su === "P" || su === "PASS" || su === "PASSO") return { tipo: "passo" };
  if (su === "X" || su === "CONTRO" || su === "CONTRE") return { tipo: "contro" };
  if (su === "XX" || su === "SURCONTRO") return { tipo: "surcontro" };
  const m = /^([1-7])\s*(NT|SA|N|[SHDC♠♥♦♣])$/.exec(su);
  if (m) return { tipo: "contratto", livello: m[1], seme: SEME_LICITA[m[2]] };
  return { tipo: "altro", testo: b };
}

/**
 * La licita a righe di quattro, colonne Ovest-Nord-Est-Sud come «Il gioco».
 * Le caselle prima del mazziere restano vuote: è da lì che si capisce chi ha
 * parlato per primo. Senza dichiarazioni non ci sono righe, e il riquadro non
 * si stampa.
 */
const SIMBOLO_SEME: Record<Suit, string> = { spade: "♠", heart: "♥", diamond: "♦", club: "♣" };

/**
 * La licita, ma solo se porta davvero al contratto dato; altrimenti `null`.
 *
 * Al tavolo di studio il contratto si può anche scegliere dal menu, e in
 * archivio finisce quello che c'era: un'asta lasciata a metà, o chiusa a 3SA
 * sopra una mano giocata a 4♥. Stampata accanto al contratto sarebbe un
 * errore su carta, che è peggio di una licita che manca.
 */
export function licitaCheArrivaA(
  licita: LicitaDaStampare | null | undefined,
  contratto: string | null | undefined,
): LicitaDaStampare | null {
  if (!licita || !Array.isArray(licita.bids) || licita.bids.length < 4) return null;
  const voci = licita.bids.map(leggiDichiarazione);
  if (!voci.slice(-3).every((v) => v.tipo === "passo")) return null;
  let ultimo: VoceLicita | undefined;
  for (const v of voci) if (v.tipo === "contratto") ultimo = v;
  if (!ultimo || ultimo.tipo !== "contratto") return null;
  const dichiarato = `${ultimo.livello}${ultimo.seme ? SIMBOLO_SEME[ultimo.seme] : "SA"}`;
  return contrattoLeggibile(contratto).replace(/X+$/, "") === dichiarato ? licita : null;
}

export function righeLicita(licita: LicitaDaStampare | null | undefined): VoceLicita[][] {
  if (!licita || !Array.isArray(licita.bids) || licita.bids.length === 0) return [];
  const inizio = Math.max(0, COLONNE_LICITA.indexOf(licita.dealer));
  const voci: VoceLicita[] = [
    ...Array.from({ length: inizio }, (): VoceLicita => ({ tipo: "vuota" })),
    ...licita.bids.map(leggiDichiarazione),
  ];
  const righe: VoceLicita[][] = [];
  for (let i = 0; i < voci.length; i += 4) righe.push(voci.slice(i, i + 4));
  return righe;
}

const FRAMMENTO_MASSIMO = 200_000;

/** Testo → base64 per indirizzi. */
export function inFrammento(testo: string): string {
  let binario = "";
  for (const b of new TextEncoder().encode(testo)) binario += String.fromCharCode(b);
  return btoa(binario).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function daFrammento(frammento: string): string {
  const binario = atob(frammento.replace(/-/g, "+").replace(/_/g, "/"));
  return new TextDecoder().decode(Uint8Array.from(binario, (c) => c.charCodeAt(0)));
}

/**
 * La mano arrivata con l'indirizzo passa nel `localStorage` di questo browser
 * e l'indirizzo torna pulito. Se non si può salvare, resta dov'è.
 */
function manoDallIndirizzo(): string | null {
  const frammento = window.location.hash.slice(1);
  if (!frammento) return null;
  try {
    const testo = daFrammento(frammento);
    if (!Array.isArray(JSON.parse(testo))) return null;
    try {
      localStorage.setItem(CHIAVE_STAMPA, testo);
      window.history.replaceState(window.history.state, "", window.location.pathname);
    } catch {}
    return testo;
  } catch {
    return null;
  }
}

/** Una mano, o una cartella intera: una per pagina. */
export function apriStampaMano(mano: ManoDaStampare | ManoDaStampare[]): void {
  const quando = new Date().toISOString();
  const lista = Array.isArray(mano) ? mano : [mano];
  const testo = JSON.stringify(lista.map((m) => ({ ...m, quando })));
  try {
    localStorage.setItem(CHIAVE_STAMPA, testo);
  } catch {
    // Memoria del browser piena o negata: la mano è comunque nell'indirizzo.
  }
  const frammento = inFrammento(testo);
  const pagina = localizzaHref("/stampa-mano", linguaDaPercorso(window.location.pathname));
  window.open(frammento.length <= FRAMMENTO_MASSIMO ? `${pagina}#${frammento}` : pagina, "_blank", "noopener");
}

export function leggiManiDaStampare(): (ManoDaStampare & { quando?: string })[] | null {
  try {
    const grezzo = manoDallIndirizzo() ?? localStorage.getItem(CHIAVE_STAMPA);
    if (!grezzo) return null;
    const dati = JSON.parse(grezzo);
    // Il formato di prima era una mano sola: la si accetta ancora.
    return Array.isArray(dati) ? dati : [dati];
  } catch {
    return null;
  }
}
