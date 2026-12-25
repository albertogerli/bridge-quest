import { describe, expect, it } from "vitest";
import { daFrammento, inFrammento, leggiDichiarazione, licitaCheArrivaA, righeLicita } from "./stampa-mano";

describe("la licita sul foglio da stampare", () => {
  it("legge le due scritture: quella delle smazzate e quella del tavolo di studio", () => {
    expect(leggiDichiarazione("1H")).toEqual({ tipo: "contratto", livello: "1", seme: "heart" });
    expect(leggiDichiarazione("1♥")).toEqual({ tipo: "contratto", livello: "1", seme: "heart" });
    expect(leggiDichiarazione("3NT")).toEqual({ tipo: "contratto", livello: "3", seme: null });
    expect(leggiDichiarazione("3SA")).toEqual({ tipo: "contratto", livello: "3", seme: null });
    expect(leggiDichiarazione("P")).toEqual({ tipo: "passo" });
    expect(leggiDichiarazione("Passo")).toEqual({ tipo: "passo" });
    expect(leggiDichiarazione("X")).toEqual({ tipo: "contro" });
    expect(leggiDichiarazione("XX")).toEqual({ tipo: "surcontro" });
  });

  it("quello che non riconosce lo stampa com'è", () => {
    expect(leggiDichiarazione("2♣*")).toEqual({ tipo: "altro", testo: "2♣*" });
  });

  it("mazziere Sud: tre caselle vuote, poi la prima dichiarazione sotto Sud", () => {
    const righe = righeLicita({ dealer: "south", bids: ["1H", "P", "2H", "P", "3C", "P", "4H", "P", "P", "P"] });
    expect(righe).toHaveLength(4);
    expect(righe[0].map((v) => v.tipo)).toEqual(["vuota", "vuota", "vuota", "contratto"]);
    expect(righe[1][1]).toEqual({ tipo: "contratto", livello: "2", seme: "heart" });
    expect(righe[3]).toEqual([{ tipo: "passo" }]);
  });

  it("mazziere Ovest: nessuna casella vuota", () => {
    expect(righeLicita({ dealer: "west", bids: ["1NT", "P", "3NT", "P", "P", "P"] })[0][0])
      .toEqual({ tipo: "contratto", livello: "1", seme: null });
  });

  it("senza licita non ci sono righe", () => {
    expect(righeLicita(null)).toEqual([]);
    expect(righeLicita(undefined)).toEqual([]);
    expect(righeLicita({ dealer: "north", bids: [] })).toEqual([]);
  });

  it("la licita si stampa solo se arriva al contratto che si gioca", () => {
    const corso = { dealer: "south" as const, bids: ["1H", "P", "2H", "P", "3C", "P", "4H", "P", "P", "P"] };
    const studio = { dealer: "north" as const, bids: ["1SA", "P", "3SA", "P", "P", "P"] };
    expect(licitaCheArrivaA(corso, "4H")).toBe(corso);
    expect(licitaCheArrivaA(corso, "4♥")).toBe(corso);
    expect(licitaCheArrivaA(studio, "3NT")).toBe(studio);
    // Con il contro il contratto è lo stesso.
    expect(licitaCheArrivaA({ dealer: "south", bids: ["4H", "X", "P", "P", "P"] }, "4♥X")).not.toBeNull();
    // Contratto scelto dal menu dopo aver scritto un'altra asta.
    expect(licitaCheArrivaA(corso, "3NT")).toBeNull();
    // Asta lasciata a metà.
    expect(licitaCheArrivaA({ dealer: "south", bids: ["1H", "P", "2H", "P"] }, "2H")).toBeNull();
    expect(licitaCheArrivaA(null, "4H")).toBeNull();
    expect(licitaCheArrivaA(corso, null)).toBeNull();
  });
});

describe("la mano nell'indirizzo", () => {
  it("torna uguale, simboli e accenti compresi, senza caratteri da indirizzo", () => {
    const testo = JSON.stringify([{ titolo: "Così è — 4♠", mani: {}, n: "ÿ?>~".repeat(50) }]);
    const f = inFrammento(testo);
    expect(f).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(daFrammento(f)).toBe(testo);
  });
});
