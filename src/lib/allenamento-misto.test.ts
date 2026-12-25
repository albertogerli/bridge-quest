import { describe, expect, it } from "vitest";
import { pariGrado, turno } from "./allenamento-misto";

describe("turno", () => {
  it("in un giro passano tutti gli esercizi, una volta sola", () => {
    for (let seme = 0; seme < 50; seme++) {
      for (const giro of [0, 9]) {
        expect(new Set(Array.from({ length: 9 }, (_, i) => turno(9, giro + i, seme))).size).toBe(9);
      }
    }
  });
  it("la serie non comincia sempre dallo stesso", () => {
    expect(new Set(Array.from({ length: 60 }, (_, s) => turno(9, 0, s))).size).toBe(9);
  });
});

it("pariGrado: chi ha un livello solo usa quello", () => {
  expect(pariGrado(["unico"], 2)).toBe("unico");
  expect(pariGrado(["a", "b", "c"], 1)).toBe("b");
});
