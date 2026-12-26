import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GRADINI } from "@/lib/scalata";
import { GIOCHI_TAVOLO, giocoDiOggi, haProvato, linkPubblico, puntoDi } from "./giochi-tavolo";

const con = (m: Record<string, string>) => (k: string) => m[k] ?? null;

describe("la vetrina dei giochi al tavolo", () => {
  it("in quattro giorni passano tutti, e solo quelli ammessi", () => {
    const giorni = ["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"];
    expect(new Set(giorni.map((d) => giocoDiOggi(d))).size).toBe(4);
    expect(giocoDiOggi(giorni[0], ["detective"])).toBe("detective");
    expect(giocoDiOggi(giorni[0], [])).toBeNull();
  });

  it("chi non ha mai giocato non ha un punteggio da mostrare", () => {
    for (const g of GIOCHI_TAVOLO) expect(puntoDi(g, con({})), g).toBeNull();
    expect(puntoDi("finale", con({ bq_finali: "rotto" }))).toBeNull();
  });

  it("i finali del giorno non contano fra i cento", () => {
    expect(puntoDi("finale", con({ bq_finali: '{"a":3,"b":1,"2026-12-26":2}' }))).toEqual({ tipo: "risolti", n: 2 });
  });

  it("chi ha giocato solo il finale mandato da un amico lo ritrova nella home", () => {
    expect(haProvato(con({}))).toBe(false);
    expect(haProvato(con({ bq_finali: '{"2026-12-26":2}' }))).toBe(true);
    expect(haProvato(con({ bq_record_scalata: "300" }))).toBe(true);
  });

  it("il record è il migliore fra i livelli; una scalata aperta si riprende", () => {
    expect(puntoDi("affondali", con({ bq_record_affondali_1: "3", bq_record_affondali_3: "5" }))).toEqual({ tipo: "record", n: 5 });
    expect(puntoDi("scalata", con({ bq_scalata: '{"vite":2,"giocate":3,"gradino":4}', bq_record_scalata: "900" }))).toEqual({ tipo: "gradino", n: 4 });
    expect(puntoDi("scalata", con({ bq_scalata: '{"vite":0,"giocate":3,"gradino":4}', bq_record_scalata: "900" }))).toEqual({ tipo: "record", n: 900 });
    expect(GRADINI.length).toBe(10);
  });

  it("il link per un amico resta nella lingua di chi lo manda", () => {
    expect(linkPubblico("/gioca/finale?giorno", "it")).toBe("https://bridgelab.it/gioca/finale?giorno");
    expect(linkPubblico("/gioca/finale?giorno", "en")).toBe("https://bridgelab.it/en/gioca/finale?giorno");
  });

  it("ogni gioco ha il suo manifesto e la sua immagine per i link", () => {
    for (const g of GIOCHI_TAVOLO) {
      expect(existsSync(`public/3d/giochi/${g}.webp`), g).toBe(true);
      expect(existsSync(`public/3d/giochi/${g}-largo.jpg`), g).toBe(true);
    }
  });
});
