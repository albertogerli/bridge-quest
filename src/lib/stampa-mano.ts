import type { Card, Position, Suit } from "@/lib/bridge-engine";
import type { PresaGiocata } from "@/lib/giornale-mano";
import type { Vulnerability } from "@/lib/catalog";
import { contrattoLeggibile } from "@/lib/contratto-leggibile";

/**
 * La mano da stampare passa alla pagina di stampa attraverso il browser.
 *
 * Non per indirizzo: una mano intera con il gioco sono centinaia di caratteri
 * e finirebbe nei log del server. Non per database: stampare non deve
 * richiedere di essere collegati. `localStorage` perché la scheda nuova non
 * eredita sempre la `sessionStorage` di quella che l'ha aperta.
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

/** Una mano, o una cartella intera: una per pagina. */
export function apriStampaMano(mano: ManoDaStampare | ManoDaStampare[]): void {
  try {
    const quando = new Date().toISOString();
    const lista = Array.isArray(mano) ? mano : [mano];
    localStorage.setItem(CHIAVE_STAMPA, JSON.stringify(lista.map((m) => ({ ...m, quando }))));
  } catch {
    // Senza memoria del browser la pagina di stampa dirà che non ha la mano.
  }
  window.open("/stampa-mano", "_blank", "noopener");
}

export function leggiManiDaStampare(): (ManoDaStampare & { quando?: string })[] | null {
  try {
    const grezzo = localStorage.getItem(CHIAVE_STAMPA);
    if (!grezzo) return null;
    const dati = JSON.parse(grezzo);
    // Il formato di prima era una mano sola: la si accetta ancora.
    return Array.isArray(dati) ? dati : [dati];
  } catch {
    return null;
  }
}
