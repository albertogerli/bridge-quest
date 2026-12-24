import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Card, Position, TrickPlay } from "@/lib/bridge-engine";
import { firmaMano, leggiManoInCorso, salvaManoInCorso, scordaManoInCorso } from "./mano-in-corso";

const memoria = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (k: string) => memoria.get(k) ?? null,
  setItem: (k: string, v: string) => memoria.set(k, v),
  removeItem: (k: string) => memoria.delete(k),
});
const c = (suit: Card["suit"], rank: Card["rank"]) => ({ suit, rank }) as Card;
const mano = (playerPositions: Position[] = ["south", "north"]) => ({
  hands: { north: [c("spade", "A")], east: [c("spade", "2")], south: [c("spade", "K")], west: [c("spade", "3")] },
  contract: "1S",
  declarer: "south" as Position,
  playerPositions,
});
const storia: TrickPlay[] = [
  { position: "west", card: c("spade", "3") },
  { position: "north", card: c("spade", "A") },
];

describe("la mano lasciata a metà", () => {
  beforeEach(() => memoria.clear());

  it("si ritrova solo con la stessa smazzata e lo stesso posto", () => {
    salvaManoInCorso(firmaMano(mano()), storia);
    expect(leggiManoInCorso(firmaMano(mano()))).toEqual(storia);
    expect(leggiManoInCorso(firmaMano(mano(["east", "west"])))).toBeNull();
  });
  it("scade dopo due giorni", () => {
    salvaManoInCorso("f", storia, 0);
    expect(leggiManoInCorso("f", 49 * 3600e3)).toBeNull();
  });
  it("il solo attacco non è una mano da riprendere", () => {
    salvaManoInCorso("f", storia.slice(0, 1));
    expect(leggiManoInCorso("f")).toBeNull();
  });
  it("finita la mano si scorda", () => {
    salvaManoInCorso("f", storia);
    scordaManoInCorso();
    expect(leggiManoInCorso("f")).toBeNull();
  });
});
