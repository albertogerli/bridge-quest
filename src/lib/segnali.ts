/**
 * Le domande di «Segnali in difesa»: metà delle mani che si giocano, si difendono.
 *
 * Tre famiglie, metodi italiani standard:
 *  - gradimento: il compagno attacca con un onore — carta alta «continua», bassa «cambia»
 *  - conto: il dichiarante muove il colore — alto-basso pari, basso-alto dispari
 *  - lettura: si LEGGE il segnale del compagno e si sceglie la difesa
 */
import type { Card, Rank, Suit } from "@/lib/bridge-engine";
import { mescola } from "@/lib/serie-domande";

type Caso = () => number;
const SUITS: Suit[] = ["spade", "heart", "diamond", "club"];
const suitSymbols: Record<Suit, string> = { spade: "♠", heart: "♥", diamond: "♦", club: "♣" };
const SPOTS: Rank[] = ["9", "8", "7", "6", "5", "4", "3", "2"];
const uno = <T,>(voci: readonly T[], caso: Caso): T => voci[Math.floor(caso() * voci.length)];

/** n distinct spot cards (9..2), sorted high→low */
function randomSpots(n: number, caso: Caso): Rank[] {
  return mescola(SPOTS, caso).slice(0, n).sort((a, b) => Number(b) - Number(a));
}

export type SignalKind = "gradimento" | "conto" | "lettura";

export interface DrillRound {
  kind: SignalKind;
  /** Scenario lines shown above the question */
  scenario: string[];
  question: string;
  /** Your cards in the suit (shown big); card drills answer by tapping one */
  holding: { suit: Suit; ranks: Rank[] } | null;
  /** Text answers (lettura rounds); card rounds answer via holding */
  textOptions: string[] | null;
  /** Correct rank (card rounds) or option index (text rounds) */
  correctRank: Rank | null;
  correctIdx: number | null;
  explanation: string;
  /** Le carte già sul tavolo, e di chi sono. */
  viste?: { di: string; carte: Card[] };
}

type Traduttore = (frase: string, valori?: Record<string, string | number>) => string;

function genGradimento(tr: Traduttore, caso: Caso): DrillRound {
  const suit = uno(SUITS, caso);
  const sym = suitSymbols[suit];
  const positive = caso() < 0.5;

  if (positive) {
    const honor = uno(["K", "Q"] as const, caso);
    const spots = randomSpots(2, caso);
    const ranks = [honor, ...spots];
    return {
      kind: "gradimento",
      scenario: [
        tr("Difendi contro 4{palo}.", { palo: suit === "spade" ? "♥" : "♠" }),
        tr("Il compagno attacca con l'A{sym}.", { sym }),
      ],
      viste: { di: tr("L'attacco del compagno"), carte: [{ suit, rank: "A" }] },
      question: tr("Quale carta giochi per dare il segnale giusto?"),
      holding: { suit, ranks },
      textOptions: null,
      correctRank: spots[0],
      correctIdx: null,
      explanation: tr("Con {honor}{sym} in mano vuoi la continuazione: gioca la carta più alta che puoi permetterti ({carta}{sym}). Carta alta = gradimento. L'onore non si gioca mai sotto l'Asso del compagno!", { honor, sym, carta: spots[0] }),
    };
  }

  const spots = randomSpots(3, caso);
  return {
    kind: "gradimento",
    scenario: [
      tr("Difendi contro 4{palo}.", { palo: suit === "spade" ? "♥" : "♠" }),
      tr("Il compagno attacca con l'A{sym}.", { sym }),
    ],
    viste: { di: tr("L'attacco del compagno"), carte: [{ suit, rank: "A" }] },
    question: tr("Quale carta giochi per dare il segnale giusto?"),
    holding: { suit, ranks: spots },
    textOptions: null,
    correctRank: spots[spots.length - 1],
    correctIdx: null,
    explanation: tr("Senza onori in {sym} non vuoi la continuazione: gioca la carta più bassa ({carta}{sym}). Carta bassa = non gradimento, il compagno cambierà colore.", { sym, carta: spots[spots.length - 1] }),
  };
}

function genConto(tr: Traduttore, caso: Caso): DrillRound {
  const suit = uno(SUITS, caso);
  const sym = suitSymbols[suit];
  const even = caso() < 0.5;
  const spots = randomSpots(even ? 4 : 3, caso);
  const correct = even ? spots[0] : spots[spots.length - 1];

  return {
    kind: "conto",
    scenario: [
      tr("Difendi contro 3SA."),
      tr("Il dichiarante gioca {sym} dal morto: tocca a te, non puoi vincere la presa.", { sym }),
    ],
    question: tr("Quale carta giochi per dare il conto al compagno?"),
    holding: { suit, ranks: spots },
    textOptions: null,
    correctRank: correct,
    correctIdx: null,
    explanation: even
      ? tr("Hai {n} carte (numero PARI): inizia con la carta alta ({carta}{sym}), poi la più bassa. Alto-basso = pari.", { n: spots.length, carta: correct, sym })
      : tr("Hai {n} carte (numero DISPARI): inizia con la carta più bassa ({carta}{sym}). Basso-alto = dispari.", { n: spots.length, carta: correct, sym }),
  };
}

function genLettura(tr: Traduttore, caso: Caso): DrillRound {
  const suit = uno(SUITS, caso);
  const sym = suitSymbols[suit];
  const variant = Math.floor(caso() * 4);

  if (variant === 0 || variant === 1) {
    // Attitude reading: partner plays high (continue) or low (switch)
    const likes = variant === 0;
    const card = likes ? uno(["9", "8"] as const, caso) : uno(["2", "3"] as const, caso);
    return {
      kind: "lettura",
      scenario: [
        tr("Attacchi con l'A{sym} da A-K-7-6-5.", { sym }),
        tr("Il compagno gioca il {card}{sym}, il dichiarante segue basso.", { card, sym }),
      ],
      viste: { di: tr("La carta del compagno"), carte: [{ suit, rank: card }] },
      question: tr("Come continui la difesa?"),
      holding: null,
      textOptions: [tr("Continuo con il K{sym}", { sym }), tr("Cambio colore")],
      correctRank: null,
      correctIdx: likes ? 0 : 1,
      explanation: likes
        ? tr("Il {card}{sym} è una carta alta: gradimento! Il compagno ha un onore o vuole tagliare. Continua con il K{sym}.", { card, sym })
        : tr("Il {card}{sym} è una carta bassa: non gradimento. Insistere regala una presa: meglio cambiare colore.", { card, sym }),
    };
  }

  // Count reading: high-low = even, low-high = odd
  const even = variant === 2;
  const high = uno(["8", "7"] as const, caso);
  const first = even ? high : "2";
  const second = even ? "2" : high;
  return {
    kind: "lettura",
    scenario: [
      tr("Il dichiarante incassa A e K di {sym}.", { sym }),
      tr("Il compagno gioca prima il {first}{sym}, poi il {second}{sym}.", { first, second, sym }),
    ],
    viste: { di: tr("Le carte del compagno, nell'ordine"), carte: [{ suit, rank: first }, { suit, rank: second }] },
    question: tr("Quante carte di {sym} aveva il compagno?", { sym }),
    holding: null,
    textOptions: [tr("Un numero pari (alto-basso)"), tr("Un numero dispari (basso-alto)")],
    correctRank: null,
    correctIdx: even ? 0 : 1,
    explanation: even
      ? tr("{first} poi {second}: alto-basso = numero PARI di carte. Conta la distribuzione del colore prima di decidere cosa tenere!", { first, second })
      : tr("{first} poi {second}: basso-alto = numero DISPARI di carte. Il conto ti dice quante carte ha il dichiarante.", { first, second }),
  };
}

/** Una domanda di una delle famiglie chieste. */
export function domandaSegnali(kinds: SignalKind[], tr: Traduttore, caso: Caso): DrillRound {
  const kind = uno(kinds, caso);
  return kind === "gradimento" ? genGradimento(tr, caso) : kind === "conto" ? genConto(tr, caso) : genLettura(tr, caso);
}
