import type { Card, Position, TrickPlay } from "@/lib/bridge-engine";

/** La mano lasciata a metà, sul dispositivo. Una sola: l'ultima. */
const CHIAVE = "bq_mano_in_corso";
/** Dopo due giorni non è più «dov'ero rimasto»: si riparte. */
const SCADENZA = 48 * 60 * 60 * 1000;

/** Stessa smazzata, stesso contratto, stesso posto: solo allora si riprende. */
export function firmaMano(m: { hands: Record<Position, Card[]>; contract: string; declarer: Position; playerPositions: Position[] }): string {
  const carte = (["north", "east", "south", "west"] as const)
    .map((p) => m.hands[p].map((c) => c.suit[0] + c.rank).sort().join(""))
    .join("/");
  return [m.contract, m.declarer, [...m.playerPositions].sort().join("+"), carte].join("|");
}

export function salvaManoInCorso(firma: string, storia: TrickPlay[], ora = Date.now()) {
  try {
    localStorage.setItem(CHIAVE, JSON.stringify({ firma, storia, ora }));
  } catch {}
}

/** La storia salvata per questa mano, o `null`. Una carta sola è l'attacco: non c'è niente da riprendere. */
export function leggiManoInCorso(firma: string, ora = Date.now()): TrickPlay[] | null {
  try {
    const s = JSON.parse(localStorage.getItem(CHIAVE) ?? "null");
    if (!s || s.firma !== firma || !Array.isArray(s.storia) || s.storia.length < 2 || ora - s.ora > SCADENZA) return null;
    return s.storia;
  } catch {
    return null;
  }
}

export function scordaManoInCorso() {
  try {
    localStorage.removeItem(CHIAVE);
  } catch {}
}
