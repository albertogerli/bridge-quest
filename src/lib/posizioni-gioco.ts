/**
 * Le posizioni dei giochi al tavolo (Il Finale, Affondali!, Detective), lette
 * da `src/data/giochi`. Le scrivono i programmi in `scripts/giochi`: ogni
 * posizione è una mano vera da tredici carte, con le prese già giocate
 * (`storia`, due lettere a carta) e quello che resta (`resto`, come nei PBN).
 */
import { createGame, determineTrickWinner, nextPlayer, parseContract, partnershipOf, playCard, type Card, type GameState, type Position, type Rank, type Suit, type TrickPlay } from "@/lib/bridge-engine";
import { cardOptions } from "@/lib/dds-table";

const SEMI: Record<string, Suit> = { S: "spade", H: "heart", D: "diamond", C: "club" };
const ORDINE: Suit[] = ["spade", "heart", "diamond", "club"];
export const POSTI: Position[] = ["north", "east", "south", "west"];
/** Le lettere dei file: O è Ovest. */
export const DA_LETTERA: Record<string, Position> = { N: "north", E: "east", S: "south", O: "west" };
const rango = (c: string) => (c === "T" ? "10" : c) as Rank;

export const carteDi = (testo: string): Card[] => (testo.match(/../g) ?? []).map((c) => ({ suit: SEMI[c[0]], rank: rango(c[1]) }));
export const stessa = (a: Card, b: Card) => a.suit === b.suit && a.rank === b.rank;

export function maniDi(testo: string): Record<Position, Card[]> {
  const mani = {} as Record<Position, Card[]>;
  testo.split(" ").forEach((m, p) => {
    mani[POSTI[p]] = m.split(".").flatMap((carte, s) => [...carte].map((c) => ({ suit: ORDINE[s], rank: rango(c) })));
  });
  return mani;
}

export interface Posizione {
  id: string;
  contratto: string;
  /** Chi dichiara. Senza: Sud. */
  dich?: string;
  storia: string;
  resto: string;
}

/** La mano com'era all'inizio, e le carte nell'ordine in cui sono uscite. */
export function manoIntera(p: Posizione): { inizio: GameState; giocate: TrickPlay[] } {
  const mani = maniDi(p.resto);
  const dichiarante = DA_LETTERA[p.dich ?? "S"];
  const atout = parseContract(p.contratto).trumpSuit;
  const giocate: TrickPlay[] = [];
  let tocca = nextPlayer(dichiarante);
  let presa: TrickPlay[] = [];
  for (const card of carteDi(p.storia)) {
    const g = { position: tocca, card };
    mani[tocca].push(card);
    giocate.push(g);
    presa.push(g);
    tocca = presa.length === 4 ? determineTrickWinner(presa, atout) : nextPlayer(tocca);
    if (presa.length === 4) presa = [];
  }
  return { inizio: createGame(mani, p.contratto, dichiarante), giocate };
}

/** La posizione da cui si gioca. */
export function riprendi(p: Posizione): GameState {
  const { inizio, giocate } = manoIntera(p);
  return giocate.reduce((s, g) => playCard(s, g.position, g.card), inizio);
}

export const opzioniDi = (s: GameState) => cardOptions(s.hands, s.trumpSuit, s.leader, s.currentTrick.map((g) => g.card));

/**
 * La carta che gioca il motore: la migliore a carte viste. Fra più carte
 * ugualmente buone sceglie quella dopo la quale l'altra linea ha meno strade
 * giuste: così la difesa mette alla prova invece di regalare la soluzione.
 */
export async function cartaDelMotore(s: GameState): Promise<Card> {
  const opzioni = await opzioniDi(s);
  const massimo = Math.max(...opzioni.map((o) => o.tricks));
  const buone = opzioni.filter((o) => o.tricks === massimo).map((o) => o.card);
  let scelta = buone[0];
  let strade = Infinity;
  for (const carta of buone.slice(0, 6)) {
    const dopo = playCard(s, s.currentPlayer, carta);
    if (dopo.phase === "finished") break;
    if (partnershipOf(dopo.currentPlayer) === partnershipOf(s.currentPlayer)) continue;
    const risposte = await opzioniDi(dopo);
    const meglio = Math.max(...risposte.map((o) => o.tricks));
    const quota = risposte.filter((o) => o.tricks === meglio).length / risposte.length;
    if (quota < strade) { strade = quota; scelta = carta; }
  }
  return scelta;
}

/**
 * La prima carta di Nord-Sud che ha buttato via una presa, e il punto in cui è
 * successo. `passi` sono gli stati uno dopo l'altro.
 */
export async function primoErrore(passi: GameState[]): Promise<{ passo: number; carta: Card; giuste: Card[] } | null> {
  for (let i = 0; i + 1 < passi.length; i++) {
    const s = passi[i];
    if (partnershipOf(s.currentPlayer) !== "ns") continue;
    const dopo = passi[i + 1].hands[s.currentPlayer];
    const carta = s.hands[s.currentPlayer].find((c) => !dopo.some((d) => stessa(c, d)));
    const opzioni = await opzioniDi(s);
    const massimo = Math.max(...opzioni.map((o) => o.tricks));
    const sua = opzioni.find((o) => carta && stessa(o.card, carta));
    if (carta && sua && sua.tricks < massimo) return { passo: i, carta, giuste: opzioni.filter((o) => o.tricks === massimo).map((o) => o.card) };
  }
  return null;
}
