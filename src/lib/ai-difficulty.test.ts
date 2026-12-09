import { afterEach, describe, expect, it } from "vitest";
import { AI_LEVEL_PREDEFINITO, getAILevel, setAILevel, tagliaLaPresaDelCompagno, type AILevel } from "./ai-difficulty";
import { createGame, playCard, type Position, type Rank } from "./bridge-engine";

/**
 * Il livello predefinito è una scelta di prodotto costata una segnalazione:
 * era «intermedio», che alla misura risulta fra i peggiori disponibili
 * (vedi `robot-quality.test.ts`). Questi test impediscono che torni indietro
 * per distrazione, e che una scelta esplicita dell'utente venga ignorata.
 */

/** Finto `window` con localStorage, per provare il ramo del browser. */
function conBrowser(valore: string | null) {
  const store = new Map<string, string>();
  if (valore !== null) store.set("bq_ai_level", valore);
  (globalThis as { window?: unknown }).window = {};
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  };
  return store;
}

afterEach(() => {
  delete (globalThis as { window?: unknown }).window;
  delete (globalThis as { localStorage?: unknown }).localStorage;
});

describe("livello predefinito dell'avversario", () => {
  it("è «esperto»", () => {
    // Cambiarlo è legittimo, ma va fatto guardando la misura, non per caso.
    expect(AI_LEVEL_PREDEFINITO).toBe<AILevel>("esperto");
  });

  it("vale anche fuori dal browser, dove non c'è nulla da leggere", () => {
    expect(getAILevel()).toBe("esperto");
  });

  it("vale per chi non ha mai scelto", () => {
    conBrowser(null);
    expect(getAILevel()).toBe("esperto");
  });

  it("NON sovrascrive chi ha scelto: la preferenza dell'utente vince", () => {
    conBrowser("intermedio");
    expect(getAILevel()).toBe("intermedio");
    conBrowser("base");
    expect(getAILevel()).toBe("base");
  });

  it("la scelta salvata è quella riletta", () => {
    const store = conBrowser(null);
    setAILevel("base");
    expect(store.get("bq_ai_level")).toBe("base");
    expect(getAILevel()).toBe("base");
  });
});

describe("storage bloccato (navigazione privata, dati del sito disattivati)", () => {
  function conStorageChePrende() {
    const prende = () => {
      throw new DOMException("bloccato", "SecurityError");
    };
    (globalThis as { window?: unknown }).window = {};
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: prende,
      setItem: prende,
    };
  }

  it("la lettura ricade sul livello predefinito invece di lanciare", () => {
    conStorageChePrende();
    expect(getAILevel()).toBe(AI_LEVEL_PREDEFINITO);
  });

  it("la scrittura non lancia", () => {
    conStorageChePrende();
    expect(() => setAILevel("base")).not.toThrow();
  });
});

describe("tagliaLaPresaDelCompagno — la giocata che vuole un motivo", () => {
  // La mano segnalata il 09/12/2026 (CG10-4): 4♠ di Sud, Ovest incassa A♥ e K♥.
  const semi = ["spade", "heart", "diamond", "club"] as const;
  const mano = (t: string) =>
    t.split(" ").flatMap((g, i) => (g === "-" ? [] : (g.match(/10|./g) ?? []).map((r) => ({ suit: semi[i], rank: r as Rank }))));
  const mani = {
    north: mano("K1097 76 AKQ4 KQ6"), east: mano("Q63 3 J10952 A953"),
    south: mano("AJ854 104 83 J1072"), west: mano("2 AKQJ9852 76 84"),
  };
  const c = (rank: Rank, suit: (typeof semi)[number]) => ({ rank, suit });
  const finoAlRe = () => {
    let s = createGame(mani, "4S", "south");
    const giocate: [Position, ReturnType<typeof c>][] = [
      ["west", c("A", "heart")], ["north", c("6", "heart")], ["east", c("3", "heart")], ["south", c("4", "heart")],
      ["west", c("K", "heart")], ["north", c("7", "heart")],
    ];
    for (const [p, k] of giocate) s = playCard(s, p, k);
    return s;
  };

  it("Est che taglia il K♥ del compagno: sì", () => {
    expect(tagliaLaPresaDelCompagno(finoAlRe(), "east", c("3", "spade"))).toBe(true);
  });

  it("Est che scarta: no", () => {
    expect(tagliaLaPresaDelCompagno(finoAlRe(), "east", c("2", "diamond"))).toBe(false);
  });

  it("Sud che taglia la presa degli avversari: no, è il suo mestiere", () => {
    const s = playCard(finoAlRe(), "east", c("2", "diamond"));
    expect(tagliaLaPresaDelCompagno(s, "south", c("4", "spade"))).toBe(false);
  });

  it("chi attacca non taglia niente", () => {
    const s = createGame(mani, "4S", "south");
    expect(tagliaLaPresaDelCompagno(s, "west", c("2", "spade"))).toBe(false);
  });
});
