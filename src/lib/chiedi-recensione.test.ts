import { describe, expect, it } from "vitest";
import { eOraDiChiedere } from "./chiedi-recensione";

const oggi = new Date("2026-12-14T12:00:00Z");
const pronto = { piattaforma: "ios" as const, moduli: 3, mani: 0, primoUso: "2026-12-01", ultimaRichiesta: null, oggi };

describe("eOraDiChiedere", () => {
  it("chiede a chi ha fatto abbastanza, da qualche giorno, e non è mai stato interpellato", () => {
    expect(eOraDiChiedere(pronto)).toBe(true);
    expect(eOraDiChiedere({ ...pronto, moduli: 0, mani: 5 })).toBe(true);
  });
  it("solo nell'app iOS", () => {
    for (const piattaforma of ["web", "pwa", "android"] as const) {
      expect(eOraDiChiedere({ ...pronto, piattaforma })).toBe(false);
    }
  });
  it("non a chi ha appena cominciato", () => {
    expect(eOraDiChiedere({ ...pronto, moduli: 2, mani: 4 })).toBe(false);
    expect(eOraDiChiedere({ ...pronto, primoUso: "2026-12-13" })).toBe(false);
  });
  it("aspetta se non sa da quanto la persona usa l'app", () => {
    expect(eOraDiChiedere({ ...pronto, primoUso: null })).toBe(false);
    expect(eOraDiChiedere({ ...pronto, primoUso: "non-una-data" })).toBe(false);
  });
  it("non richiede prima di 120 giorni dall'ultima volta", () => {
    expect(eOraDiChiedere({ ...pronto, ultimaRichiesta: "2026-10-01" })).toBe(false);
    expect(eOraDiChiedere({ ...pronto, ultimaRichiesta: "2026-08-01" })).toBe(true);
  });
});
