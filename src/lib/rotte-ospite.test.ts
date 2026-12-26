import { describe, expect, it } from "vitest";
import { apertaAgliOspiti, entraDaOspite, vaAlLogin } from "./rotte-ospite";

describe("pagine aperte a chi prova senza account", () => {
  it("studiare e giocare contro il computer", () => {
    for (const p of ["/prima-mano", "/lezioni", "/lezioni/3/2", "/gioca", "/gioca/minibridge", "/gioca/smazzata", "/impara/", "/gioca/sfida"]) {
      expect(apertaAgliOspiti(p), p).toBe(true);
    }
  });
  it("non ciò che chiede un account vero", () => {
    for (const p of ["/profilo", "/classi", "/gioca/sfida-amico", "/gioca/sfida-imp", "/gioca/torneo", "/gioca/licita", "/istruttori", "/amici", "/gioca/sfida-link"]) {
      expect(apertaAgliOspiti(p), p).toBe(false);
    }
  });
  it("un prefisso simile non basta", () => {
    expect(apertaAgliOspiti("/lezioni-segrete")).toBe(false);
    expect(apertaAgliOspiti("/gioca/smazzata/altro")).toBe(false);
  });
});

describe("il link mandato da un amico", () => {
  it("apre il gioco a chi non è mai stato sul sito", () => {
    for (const p of ["/gioca/finale", "/gioca/finale?giorno", "/gioca/affondali/", "/gioca/detective", "/gioca/scalata"]) {
      expect(entraDaOspite(p), p).toBe(true);
      expect(apertaAgliOspiti(p), p).toBe(true);
    }
  });
  it("e nient'altro", () => {
    for (const p of ["/", "/gioca", "/gioca/torneo", "/profilo", "/gioca/finale/x"]) expect(entraDaOspite(p), p).toBe(false);
  });
});

describe("il cancello e l'ospite appena entrato", () => {
  const base = { caricando: false, utente: false, pubblica: false, percorso: "/lezioni", stato: false, salvato: false };

  it("chi non è ospite e non ha account va al login", () => {
    expect(vaAlLogin(base)).toBe(true);
  });

  it("l'ospite appena entrato non va al login anche se React non lo sa ancora", () => {
    expect(vaAlLogin({ ...base, salvato: true })).toBe(false);
  });

  it("l'ospite va al login solo dove serve un account", () => {
    expect(vaAlLogin({ ...base, stato: true, salvato: true, percorso: "/amici" })).toBe(true);
  });

  it("finché non si sa, si aspetta; chi è collegato o su una pagina pubblica resta", () => {
    expect(vaAlLogin({ ...base, stato: null })).toBe(false);
    expect(vaAlLogin({ ...base, caricando: true })).toBe(false);
    expect(vaAlLogin({ ...base, utente: true, percorso: "/amici" })).toBe(false);
    expect(vaAlLogin({ ...base, pubblica: true })).toBe(false);
  });
});
