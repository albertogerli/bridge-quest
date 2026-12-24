/**
 * Le carte scritte a parole nei contenuti («♠ AK32 ♥ Q87 ♦ KJ5 ♣ 943»,
 * «♥AKJ + ♥Q5», «♠A♠Q♠5») diventano carte da disegnare.
 *
 * Gruppi separati da «+» restano gruppi: sono le due mani della linea.
 * `null` quando la frase non è solo carte — un «x», una freccia, un seme che
 * manca: allora si mostra il testo com'è, senza inventare carte.
 */
import type { Card, Rank, Suit } from "./bridge-engine";

const SEMI: Record<string, Suit> = { "♠": "spade", "♥": "heart", "♦": "diamond", "♣": "club" };

export function carteDaTesto(testo: string | null | undefined): Card[][] | null {
  if (!testo) return null;
  const gruppi: Card[][] = [];
  for (const pezzo of testo.replace(/\uFE0F/g, "").split("+")) {
    const carte: Card[] = [];
    let seme: Suit | null = null;
    for (const [segno] of pezzo.matchAll(/10|[♠♥♦♣]|\S/g)) {
      if (SEMI[segno]) { seme = SEMI[segno]; continue; }
      if (segno === "-" || segno === "—" || segno === "–") continue;
      const rango = segno === "T" ? "10" : segno;
      if (!seme || !/^(10|[AKQJ2-9])$/.test(rango)) return null;
      carte.push({ suit: seme, rank: rango as Rank });
    }
    if (!carte.length || new Set(carte.map((c) => c.suit + c.rank)).size !== carte.length) return null;
    gruppi.push(carte);
  }
  return gruppi;
}

/** La mano intera citata dentro una frase («voi avete: ♠QJ2 ♥AJ86 ♦32 ♣J852»), se c'è. */
export function manoNelTesto(testo: string): string | null {
  const trovata = /♠[^♠♥♦♣]*♥[^♠♥♦♣]*♦[^♠♥♦♣]*♣\s*(?:10|[AKQJT2-9]|\s(?=[AKQJT2-9]))*/.exec(testo.replace(/\uFE0F/g, ""))?.[0];
  return trovata && carteDaTesto(trovata)?.[0].length === 13 ? trovata : null;
}
