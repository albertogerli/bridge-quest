import { describe, expect, it } from "vitest";
import { calcolaWrapped, contrattoNudo, fasciaOraria, percentile, vale, type RigheAnno } from "./calcola";

const vuote: RigheAnno = { moduli: [], giochi: [], aste: [], badge: [], accessi: [] };

describe("calcolaWrapped", () => {
  it("conta mani, minigiochi, aste, stelle e badge dell'anno, non di altri anni", () => {
    const w = calcolaWrapped(
      {
        ...vuote,
        giochi: [
          { game_type: "smazzata", created_at: "2026-03-01T10:00:00Z" },
          { game_type: "mano-del-giorno", created_at: "2026-03-02T10:00:00Z" },
          { game_type: "memory", created_at: "2026-03-02T11:00:00Z" },
          { game_type: "smazzata", created_at: "2025-12-30T10:00:00Z" },
        ],
        aste: [
          { contratto: "3SA", stelle: 2.5, created_at: "2026-04-01T10:00:00Z" },
          { contratto: "4♠X", stelle: "1.5", created_at: "2026-04-02T10:00:00Z" },
        ],
        badge: [{ earned_at: "2026-05-01T10:00:00Z" }, { earned_at: "2025-05-01T10:00:00Z" }],
      },
      2026,
    );
    expect(w.maniGiocate).toBe(2);
    expect(w.minigiochi).toBe(1);
    expect(w.aste).toBe(2);
    expect(w.stelle).toBe(4);
    expect(w.badge).toBe(1);
  });

  it("i giorni e le ore sono quelli italiani", () => {
    // 23:30 a Roma del 31 dicembre è ancora 2026 e ancora notte.
    const tardi = Array.from({ length: 10 }, () => ({ game_type: "smazzata", created_at: "2026-12-31T22:30:00Z" }));
    const w = calcolaWrapped({ ...vuote, giochi: tardi }, 2026);
    expect(w.giorniAttivi).toBe(1);
    expect(w.personaggio?.tipo).toBe("civetta");
    expect(w.meseTop?.mese).toBe(12);
  });

  it("trova la serie di giorni consecutivi più lunga", () => {
    const giorni = ["2026-02-01", "2026-02-02", "2026-02-03", "2026-02-10", "2026-02-11"];
    const w = calcolaWrapped(
      { ...vuote, accessi: giorni.map((g) => ({ logged_in_at: `${g}T09:00:00Z` })) },
      2026,
    );
    expect(w.serieMassima).toBe(3);
    expect(w.giorniAttivi).toBe(5);
  });

  it("il contratto preferito serve almeno due volte, e ignora contro e surcontro", () => {
    const una = calcolaWrapped({ ...vuote, aste: [{ contratto: "4♥", stelle: 1, created_at: "2026-01-05T10:00:00Z" }] }, 2026);
    expect(una.contrattoPreferito).toBeNull();
    const due = calcolaWrapped(
      {
        ...vuote,
        aste: [
          { contratto: "4♥X", stelle: 1, created_at: "2026-01-05T10:00:00Z" },
          { contratto: "4♥", stelle: 1, created_at: "2026-01-06T10:00:00Z" },
          { contratto: "1SA", stelle: 1, created_at: "2026-01-07T10:00:00Z" },
        ],
      },
      2026,
    );
    expect(due.contrattoPreferito).toEqual({ contratto: "4♥", volte: 2 });
  });

  it("niente personaggio con troppo poca attività per dirlo", () => {
    const w = calcolaWrapped({ ...vuote, giochi: [{ game_type: "smazzata", created_at: "2026-03-01T23:00:00Z" }] }, 2026);
    expect(w.personaggio).toBeNull();
  });
});

describe("contrattoNudo", () => {
  it("accetta i contratti veri e scarta il resto", () => {
    expect(contrattoNudo("3SA")).toBe("3SA");
    expect(contrattoNudo("3NT")).toBe("3SA");
    expect(contrattoNudo("6♣XX")).toBe("6♣");
    expect(contrattoNudo("P")).toBeNull();
    expect(contrattoNudo(null)).toBeNull();
  });
});

describe("fasciaOraria", () => {
  it("divide la giornata", () => {
    expect(fasciaOraria(23)).toBe("civetta");
    expect(fasciaOraria(2)).toBe("civetta");
    expect(fasciaOraria(7)).toBe("allodola");
    expect(fasciaOraria(13)).toBe("pausa-pranzo");
    expect(fasciaOraria(16)).toBe("pomeridiano");
    expect(fasciaOraria(20)).toBe("serale");
  });
});

describe("vale e percentile", () => {
  it("non manda un riassunto di zeri", () => {
    expect(vale(calcolaWrapped(vuote, 2026))).toBe(false);
  });
  it("percentile: quanti hanno fatto meno", () => {
    expect(percentile(50, [10, 20, 50, 80])).toBe(50);
    expect(percentile(100, [10, 20, 50, 80])).toBe(100);
    expect(percentile(5, [])).toBe(0);
  });
});
