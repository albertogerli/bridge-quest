import { describe, expect, it } from "vitest";
import { carteDaTesto, manoNelTesto } from "./mani-testo";
import { openingScenarios } from "@/data/opening-scenarios";
import { biddingScenarios } from "@/data/bidding-practice-data";
import { impasseScenarios } from "@/data/impasse-data";

describe("carteDaTesto", () => {
  it("legge una mano intera, con e senza spazi", () => {
    expect(carteDaTesto("♠ AK32  ♥ Q87  ♦ KJ5  ♣ 1043")?.[0]).toHaveLength(13);
    expect(carteDaTesto("♠AK32 ♥Q87 ♦KJ5 ♣T43")?.[0].at(-3)).toEqual({ suit: "club", rank: "10" });
    expect(carteDaTesto("♠A♠10♠5")?.[0].map((c) => c.rank)).toEqual(["A", "10", "5"]);
  });
  it("tiene separate le due mani e accetta un seme senza carte", () => {
    expect(carteDaTesto("♦K92 + ♦AJ765")?.map((g) => g.length)).toEqual([3, 5]);
    expect(carteDaTesto("♠ — ♥ AK")?.[0]).toHaveLength(2);
  });
  it("tace quando la frase non è fatta solo di carte vere", () => {
    for (const s of ["♥AKxxx + ♥Jx", "KQJ103 → K", "J3 + A102", "♠AA", "", "2SA"]) expect(carteDaTesto(s)).toBeNull();
  });
  it("legge tutti i contenuti degli esercizi brevi", () => {
    for (const s of openingScenarios) expect(carteDaTesto(s.hand)?.[0], s.hand).toHaveLength(13);
    for (const s of biddingScenarios) expect(carteDaTesto(s.handDisplay)?.[0], s.handDisplay).toHaveLength(13);
    for (const s of impasseScenarios) expect(carteDaTesto(`${s.yourHand} + ${s.dummy}`)?.flat(), String(s.id)).toHaveLength(s.totalCards);
  });
  it("trova la mano citata in una frase, solo se è di tredici carte", () => {
    expect(manoNelTesto("Il compagno apre 1♠, voi avete: ♠QJ2 ♥AJ86 ♦32 ♣J852. Cosa rispondete?")).toBe("♠QJ2 ♥AJ86 ♦32 ♣J852");
    expect(manoNelTesto("Con ♠QJ2 ♥AJ ♦32 ♣J8 si passa")).toBeNull();
    expect(manoNelTesto("Si apre 1♠ o 1♥?")).toBeNull();
  });
});
