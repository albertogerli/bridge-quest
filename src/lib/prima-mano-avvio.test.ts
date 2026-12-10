import { describe, expect, it } from "vitest";
import { passoSuccessivo } from "./prima-mano-avvio";

const PASSI = ["benvenuto", "tavolo", "presa", "obbligo", "ruoli", "atout", "mini-prese", "mano-vera", "vittoria"];

describe("passoSuccessivo", () => {
  it("avanza di uno quando la presa non è stata fatta all'ingresso", () => {
    expect(passoSuccessivo(1, PASSI, false)).toBe(2);
  });
  it("salta «presa» per chi ha già risposto nella pagina d'ingresso", () => {
    expect(passoSuccessivo(1, PASSI, true)).toBe(3);
  });
  it("non salta nient'altro", () => {
    expect(passoSuccessivo(3, PASSI, true)).toBe(4);
    expect(passoSuccessivo(0, PASSI, true)).toBe(1);
  });
  it("non esce dall'elenco", () => {
    expect(passoSuccessivo(8, PASSI, true)).toBe(8);
  });
});
