import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { MAX_LEVEL } from "./xp-levels";
import { cartaDelLivello, facciaTre } from "./carta-livello";

describe("cartaDelLivello", () => {
  it("parte dal 6 di fiori e finisce all'Asso di picche", () => {
    expect(cartaDelLivello(1)).toEqual({ seme: "club", rango: "6" });
    expect(cartaDelLivello(9)).toEqual({ seme: "club", rango: "A" });
    expect(cartaDelLivello(10)).toEqual({ seme: "diamond", rango: "6" });
    expect(cartaDelLivello(MAX_LEVEL)).toEqual({ seme: "spade", rango: "A" });
  });
  it("dà una carta diversa a ogni livello, e per ognuna c'è l'immagine", () => {
    const facce = Array.from({ length: MAX_LEVEL }, (_, i) => cartaDelLivello(i + 1)).map((c) => facciaTre(c.seme, c.rango));
    expect(new Set(facce).size).toBe(MAX_LEVEL);
    for (const f of facce) expect(existsSync(`public${f}`), f).toBe(true);
  });
  it("regge i valori fuori scala", () => {
    expect(cartaDelLivello(0)).toEqual(cartaDelLivello(1));
    expect(cartaDelLivello(99)).toEqual(cartaDelLivello(MAX_LEVEL));
    expect(cartaDelLivello(NaN)).toEqual(cartaDelLivello(1));
  });
});
