import { describe, expect, it } from "vitest";
import { casuale, mescola, pesca, puntiRisposta, stelleSerie } from "./serie-domande";

describe("serie di domande", () => {
  it("i punti crescono con il tempo rimasto e con la serie", () => {
    expect(puntiRisposta(0)).toBe(100);
    expect(puntiRisposta(3, 12.7)).toBe(100 + 25 + 30);
    expect(puntiRisposta(0, -4)).toBe(100);
  });
  it("le stelle", () => {
    expect([9, 7, 4, 3].map((g) => stelleSerie(g, 10))).toEqual([3, 2, 1, 0]);
    expect(stelleSerie(0, 0)).toBe(0);
  });
  it("stesso seme, stesso ordine, e non si perde niente", () => {
    const voci = Array.from({ length: 20 }, (_, i) => i);
    expect(mescola(voci, casuale(7))).toEqual(mescola(voci, casuale(7)));
    expect(mescola(voci, casuale(7))).not.toEqual(voci);
    expect([...mescola(voci, casuale(7))].sort((a, b) => a - b)).toEqual(voci);
  });
  it("prima le domande del livello, senza ripetizioni finché ce ne sono", () => {
    const voci = Array.from({ length: 12 }, (_, i) => i);
    const serie = Array.from({ length: 12 }, (_, i) => pesca(voci, (v) => v < 5, 3, i)!);
    expect(serie.slice(0, 5).every((v) => v < 5)).toBe(true);
    expect(new Set(serie).size).toBe(12);
    expect(pesca([], () => true, 1, 0)).toBeUndefined();
  });
});
