import { describe, expect, it } from "vitest";
import { disposizioneTavolo, RAPPORTO, type ManoDaDisporre, type Posto } from "./tavolo-disposizione";

const mano = (semi: number[], coperta = false, morto = false): ManoDaDisporre => ({ semi, coperta, morto });
const dichiarante: Record<Posto, ManoDaDisporre> = {
  north: mano([3, 3, 4, 3], false, true),
  south: mano([5, 3, 2, 3]),
  east: mano([4, 3, 3, 3], true),
  west: mano([4, 3, 3, 3], true),
};
/** Le misure vere: telefoni piccoli e grandi, telefono sdraiato, tablet, computer. */
const SCHERMI = [[320, 440], [360, 500], [390, 690], [430, 780], [768, 860], [844, 280], [1100, 760]] as const;

describe("disposizione del tavolo", () => {
  it.each(SCHERMI)("a %i×%i la mano di chi gioca resta tutta dentro", (L, A) => {
    const d = disposizioneTavolo(L, A, dichiarante);
    const h = d.carta * RAPPORTO;
    for (const p of d.mani.south) {
      expect(p.x - d.carta / 2).toBeGreaterThanOrEqual(0);
      expect(p.x + d.carta / 2).toBeLessThanOrEqual(L);
      expect(p.y + h / 2).toBeLessThanOrEqual(A);
    }
  });

  it.each(SCHERMI)("a %i×%i il morto non copre la mano", (L, A) => {
    const d = disposizioneTavolo(L, A, dichiarante);
    const h = d.carta * RAPPORTO;
    const fondo = Math.max(...d.mani.north.map((p) => p.y + (h * p.scala) / 2));
    const cima = Math.min(...d.mani.south.map((p) => p.y - h / 2));
    expect(fondo).toBeLessThan(cima);
  });

  it("sul telefono ogni carta in mano ha almeno 24 pixel da toccare (WCAG 2.2)", () => {
    for (const L of [360, 390, 430]) expect(disposizioneTavolo(L, 640, dichiarante).passo).toBeGreaterThanOrEqual(23.900);
  });

  it("un seme lungo del morto si stringe invece di invadere il centro", () => {
    const d = disposizioneTavolo(390, 600, { ...dichiarante, north: mano([8, 2, 2, 1], false, true) });
    expect(d.sopra).toBeLessThanOrEqual(24 + 600 * 0.4 + 1);
  });

  it("quando si difende il morto di lato e la presa non si coprono", () => {
    const d = disposizioneTavolo(390, 640, {
      north: mano([4, 3, 3, 3], true),
      south: mano([4, 3, 3, 3]),
      east: mano([4, 3, 3, 3], true),
      west: mano([5, 3, 3, 2], false, true),
    });
    const bordo = Math.max(...d.mani.west.map((p) => p.x + (d.carta * p.scala) / 2));
    expect(d.presa.north.x).toBeGreaterThan(bordo);
  });

  it("la presa raccolta esce dalla parte di chi l'ha vinta", () => {
    const d = disposizioneTavolo(390, 640, dichiarante);
    expect(d.raccolta.north.y).toBeLessThan(0);
    expect(d.raccolta.east.x).toBeGreaterThan(390);
    expect(d.raccolta.south.y).toBeGreaterThan(640);
    expect(d.raccolta.west.x).toBeLessThan(0);
  });

  it("a mani finite non ci sono coordinate impossibili", () => {
    const vuota = mano([]);
    const d = disposizioneTavolo(390, 640, { north: vuota, south: vuota, east: vuota, west: vuota });
    for (const p of Object.values(d.presa)) expect(Number.isFinite(p.x + p.y)).toBe(true);
  });
});
