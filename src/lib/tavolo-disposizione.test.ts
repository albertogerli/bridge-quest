import { describe, expect, it } from "vitest";
import { disposizioneTavolo, filaPrese, RAPPORTO, type ManoDaDisporre, type Posto } from "./tavolo-disposizione";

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

  it.each([[320, 440], [360, 500], [390, 690], [430, 780], [844, 420], [1100, 760]] as const)("a %i×%i, a carte scoperte, ai lati resta il posto dell'etichetta e la presa non ci finisce sopra", (L, A) => {
    const otto = mano([2, 2, 2, 2]);
    const d = disposizioneTavolo(L, A, { north: otto, south: otto, east: otto, west: otto });
    const h = d.carta * RAPPORTO;
    for (const lato of ["east", "west"] as const) {
      expect(Math.min(...d.mani[lato].map((p) => p.y - (h * p.scala) / 2))).toBeGreaterThanOrEqual(d.sopra + 24);
      expect(Math.max(...d.mani[lato].map((p) => p.y + (h * p.scala) / 2))).toBeLessThanOrEqual(d.sotto);
    }
    const bordo = Math.max(...d.mani.west.map((p) => p.x + (d.carta * p.scala) / 2));
    expect(d.presa.west.x - (d.carta * d.presa.west.scala) / 2).toBeGreaterThan(bordo - d.carta * 0.1);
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

  it.each(SCHERMI)("a %i×%i tredici prese perse, le più larghe, stanno sul panno", (L, A) => {
    const d = disposizioneTavolo(L, A, dichiarante);
    const h = d.carta * RAPPORTO;
    const fila = filaPrese(d, Array(13).fill(false));
    for (const p of fila) {
      expect(p.x - (h * p.scala) / 2).toBeGreaterThanOrEqual(0);
      expect(p.x + (h * p.scala) / 2).toBeLessThanOrEqual(L);
      expect(p.y + (h * p.scala) / 2).toBeLessThan(d.sotto - 30);
    }
    // Mai sotto il mazzo coperto dell'avversario, dove gli sta accanto.
    if (L >= 560)
      expect(fila[0].x - (h * fila[0].scala) / 2).toBeGreaterThan(Math.max(...d.mani.west.map((p) => p.x + (h * p.scala) / 2)));
  });

  it("le prese vinte stanno in piedi, le perse sdraiate, e la fila non si sposta quando cresce", () => {
    const d = disposizioneTavolo(390, 690, dichiarante);
    const prima = filaPrese(d, [true, false]);
    const dopo = filaPrese(d, [true, false, true]);
    expect(dopo.map((p) => p.rot)).toEqual([0, 90, 0]);
    expect(dopo.slice(0, 2)).toEqual(prima);
  });

  it("in difesa la fila sta sotto il morto scoperto di lato", () => {
    const d = disposizioneTavolo(390, 640, { ...dichiarante, north: mano([4, 3, 3, 3], true), west: mano([5, 3, 3, 2], false, true) });
    const h = d.carta * RAPPORTO;
    expect(d.fila.y - (h * 0.34) / 2).toBeGreaterThan(Math.max(...d.mani.west.map((p) => p.y + (h * p.scala) / 2)));
  });

  it("a mani finite non ci sono coordinate impossibili", () => {
    const vuota = mano([]);
    const d = disposizioneTavolo(390, 640, { north: vuota, south: vuota, east: vuota, west: vuota });
    for (const p of Object.values(d.presa)) expect(Number.isFinite(p.x + p.y)).toBe(true);
  });
});
