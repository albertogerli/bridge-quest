import { describe, expect, it } from "vitest";
import affondali from "@/data/giochi/affondali.json";
import detective from "@/data/giochi/detective.json";
import scalata from "@/data/giochi/scalata.json";
import { testiFinali } from "@/components/giochi/tavolo/testi-finali";
import { getValidCards, parseContract, partnershipOf, playCard, type GameState } from "@/lib/bridge-engine";
import { solveExact } from "@/lib/dds-exact";
import { indiziDi, puntiDetective, SBAGLIO } from "@/lib/detective";
import { DEL_GIORNO, FINALI, stelleFinale } from "@/lib/finali";
import { carteDi, manoIntera, maniDi, POSTI, riprendi, stessa, type Posizione } from "@/lib/posizioni-gioco";
import { dopoLaMano, GRADINI, inCima, manoDi, nuovaPartita, offerta, prendi } from "@/lib/scalata";
import { inItaliano } from "@/lib/traduzioni";

/**
 * I dati li ha scritti un motore (`scripts/giochi`, con la libreria DDS). Qui
 * li ricontrolla l'ALTRO, `dds-exact.ts`: se sbagliassero tutti e due nello
 * stesso modo sarebbe una bella coincidenza.
 */
const intera = (p: Posizione) => {
  const { inizio } = manoIntera(p);
  const carte = POSTI.flatMap((x) => inizio.hands[x]);
  expect(new Set(carte.map((c) => c.suit + c.rank)).size, p.id).toBe(52);
  POSTI.forEach((x) => expect(inizio.hands[x].length, `${p.id} ${x}`).toBe(13));
};
/** Prese che Nord-Sud fanno ancora, da una posizione a inizio presa. */
const ancora = (s: GameState) => (s.phase === "finished" ? 0 : solveExact(s.hands, s.trumpSuit, s.currentPlayer).nsTricks);

const SCRITTI = FINALI.filter((f) => f.livello! <= 4);

it("tanti casi, e nessuno due volte", () => {
  for (const [lista, quanti] of [[FINALI, 100], [DEL_GIORNO, 450], [affondali, 600], [detective, 300]] as const) {
    expect(lista.length).toBe(quanti);
    expect(new Set(lista.map((x) => x.id)).size).toBe(quanti);
    expect(new Set(lista.map((x) => x.resto + x.storia)).size).toBe(quanti);
  }
  expect(new Set(scalata.map((m) => m.mani)).size).toBe(600);
});

describe("Il Finale", () => {
  it.each([...FINALI, ...DEL_GIORNO].map((f) => [f.id, f] as const))("%s: mano intera, e l'obiettivo è il massimo possibile", (_, f) => {
    intera(f);
    const s = riprendi(f);
    expect(partnershipOf(s.currentPlayer)).toBe("ns");
    expect(ancora(s)).toBe(f.obiettivo);
    // Con quelle prese il contratto è fatto giusto: l'obiettivo e il contratto dicono la stessa cosa.
    expect(s.trickCount.ns + f.obiettivo).toBe(parseContract(f.contratto).tricksNeeded);
  });
  const vale = (s: GameState): number => {
    if (s.currentTrick.length === 0) return s.trickCount.ns + ancora(s);
    const esiti = getValidCards(s.hands[s.currentPlayer], s.currentTrick).map((c) => vale(playCard(s, s.currentPlayer, c)));
    return partnershipOf(s.currentPlayer) === "ns" ? Math.max(...esiti) : Math.min(...esiti);
  };
  // Le frasi «con ogni altra carta» e «con ogni altro colore» nascono da `prime`.
  it.each([...FINALI, ...DEL_GIORNO].filter((f) => f.prime).map((f) => [f.id, f] as const))("%s: le prime carte giuste sono quelle, e di un colore solo", (_, f) => {
    const s = riprendi(f), prime = carteDi(f.prime!), prima = vale(s);
    expect(new Set(prime.map((c) => c.suit)).size).toBe(1);
    for (const c of s.hands[s.currentPlayer]) expect(vale(playCard(s, s.currentPlayer, c)) >= prima, `${c.suit} ${c.rank}`).toBe(prime.some((p) => stessa(p, c)));
  }, 60_000);
  /**
   * Quello che la spiegazione dice di NON fare deve davvero costare la presa
   * (25/12/2026: in tre problemi non era vero, e si vinceva lo stesso). Le carte
   * di Nord-Sud in ordine, l'ultima è lo sbaglio; la difesa fa del suo meglio.
   */
  const SBAGLI: Record<string, string> = {
    sblocca: "H3", corta: "H2", sorpassa: "SQ S2J", libera: "SA S2 HK H2", "atout-prima": "D2", caduta: "S2 SQ",
    ripeti: "HA", "da-che-parte": "SQ", "impasse-taglio": "SA", taglia: "SA", "in-presa": "H3", "taglio-e-scarto": "HQ",
    "en-passant": "SJ", "gran-colpo": "SQ", liscia: "S5 SA SK", compressione: "S2", vienna: "CA", incrociata: "CA D2 HA", spoglia: "SA", doppia: "S2",
  };
  it.each(SCRITTI.map((f) => [f.id, f] as const))("%s: lo sbaglio di cui parla la spiegazione costa davvero", (id, f) => {
    let s = riprendi(f);
    const prima = vale(s);
    for (const testo of SBAGLI[id].split(" ")) {
      while (partnershipOf(s.currentPlayer) === "ew") {
        const mosse = getValidCards(s.hands[s.currentPlayer], s.currentTrick).map((c) => playCard(s, s.currentPlayer, c));
        s = mosse.reduce((a, b) => (vale(b) < vale(a) ? b : a));
      }
      const [seme, ...ranghi] = testo;
      // «S2J»: la più bassa che c'è fra quelle nominate.
      const carta = ranghi.map((r) => carteDi(seme + r)[0]).find((c) => getValidCards(s.hands[s.currentPlayer], s.currentTrick).some((v) => stessa(v, c)));
      expect(carta, `${id}: ${testo} non si può giocare`).toBeDefined();
      s = playCard(s, s.currentPlayer, carta!);
    }
    expect(vale(s), id).toBeLessThan(prima);
  });
  it("ogni problema scritto a mano ha titolo, indizio e perché", () => {
    const testi = testiFinali(inItaliano);
    expect(Object.keys(testi).sort()).toEqual(SCRITTI.map((f) => f.id).sort());
    expect([1, 2, 3, 4, 5, 6, 7, 8].map((l) => FINALI.filter((f) => f.livello === l).length)).toEqual([5, 5, 5, 5, 20, 20, 20, 20]);
    expect(SCRITTI.length + FINALI.filter((f) => f.prime).length).toBe(FINALI.length);
    expect(DEL_GIORNO.every((f) => f.prime)).toBe(true);
  });
  it("le stelle", () => {
    expect(stelleFinale({ errori: 0, indizio: false, soluzione: false })).toBe(3);
    expect(stelleFinale({ errori: 0, indizio: true, soluzione: false })).toBe(2);
    expect(stelleFinale({ errori: 5, indizio: false, soluzione: false })).toBe(1);
    expect(stelleFinale({ errori: 0, indizio: false, soluzione: true })).toBe(1);
  });
});

describe("Affondali!", () => {
  // Dopo una carta la presa va finita: si prova ogni seguito, con il meglio per ciascuno.
  const finisci = (s: GameState): number => {
    if (s.currentTrick.length === 0) return s.trickCount.ns + ancora(s);
    const seme = s.currentTrick[0].card.suit;
    const mano = s.hands[s.currentPlayer], segue = mano.filter((c) => c.suit === seme);
    const esiti = (segue.length ? segue : mano).map((c) => finisci(playCard(s, s.currentPlayer, c)));
    return partnershipOf(s.currentPlayer) === "ns" ? Math.max(...esiti) : Math.min(...esiti);
  };
  // Le posizioni corte bastano a provare la regola; le lunghe le ha già risolte DDS.
  it.each(affondali.filter((a) => a.livello === 1).map((a) => [a.id, a] as const))("%s: solo la carta indicata batte il contratto", (_, a) => {
    intera(a);
    const s = riprendi(a), servono = 14 - parseContract(a.contratto).tricksNeeded, giuste = carteDi(a.giuste);
    expect(s.currentPlayer).toBe("south");
    const seme = s.currentTrick[0]?.card.suit, segue = s.hands.south.filter((c) => c.suit === seme);
    for (const c of segue.length ? segue : s.hands.south)
      expect(finisci(playCard(s, "south", c)) >= servono, `${a.id} ${c.suit} ${c.rank}`).toBe(giuste.some((g) => stessa(g, c)));
  }, 60_000);
  it("le altre sono mani intere, tocca a Sud e la carta è nella sua mano", () => {
    for (const a of affondali) {
      intera(a);
      const s = riprendi(a);
      expect(s.currentPlayer, a.id).toBe("south");
      expect(partnershipOf(s.declarer), a.id).toBe("ew");
      expect(carteDi(a.giuste).every((g) => s.hands.south.some((c) => stessa(c, g))), a.id).toBe(true);
    }
  });
});

describe("Detective", () => {
  it("le prove tornano con le carte", () => {
    for (const d of detective) {
      intera(d);
      const { inizio, giocate } = manoIntera(d);
      const seme = { S: "spade", H: "heart", D: "diamond", C: "club" }[d.colore];
      const dove = d.dama === "O" ? "west" : "east";
      expect(inizio.hands[dove].some((c) => c.suit === seme && c.rank === "Q"), d.id).toBe(true);
      expect(giocate.some((g) => g.card.suit === seme && g.card.rank === "Q"), d.id).toBe(false);
      expect(d.quote.length, d.id).toBe(giocate.length / 4 + 1);
      const chi = d.chi === "O" ? "west" : "east";
      expect(indiziDi(giocate)[chi].punti, d.id).toBe(d.visti);
      const tutti = inizio.hands[chi].reduce((n, c) => n + ({ A: 4, K: 3, Q: 2, J: 1 }[c.rank as string] ?? 0), 0);
      if (d.detto === "passo") expect(tutti, d.id).toBeLessThan(12);
      else expect(tutti, d.id).toBeGreaterThanOrEqual(12);
      if (d.prova === "passo") { expect(d.visti + 2, d.id).toBeGreaterThanOrEqual(12); expect(dove, d.id).not.toBe(chi); }
    }
  });
  it("il taccuino vede chi non ha risposto", () => {
    const i = indiziDi([
      { position: "west", card: { suit: "heart", rank: "K" } }, { position: "north", card: { suit: "heart", rank: "2" } },
      { position: "east", card: { suit: "club", rank: "3" } }, { position: "south", card: { suit: "heart", rank: "A" } },
    ]);
    expect(i.west.punti).toBe(3);
    expect(i.east.finiti.has("heart")).toBe(true);
    expect(i.west.finiti.size).toBe(0);
  });
  it("tirare a indovinare subito rende meno che aspettare la prova", () => {
    expect((puntiDetective(0) - SBAGLIO) / 2).toBeLessThan(puntiDetective(8));
  });
});

describe("La Scalata", () => {
  it("dieci gradini, sessanta mani intere per ognuno", () => {
    expect(GRADINI.length).toBe(10);
    for (const { g } of GRADINI) expect(scalata.filter((m) => m.g === g).length).toBe(60);
    for (const m of scalata) {
      const mani = maniDi(m.mani);
      expect(new Set(POSTI.flatMap((p) => mani[p]).map((c) => c.suit + c.rank)).size).toBe(52);
    }
  });
  it("si sale, si cade, la rete salva", () => {
    const p = nuovaPartita(7);
    const su = dopoLaMano(p, 1);
    expect(su.partita).toMatchObject({ gradino: 2, vite: 3, punti: 120, premio: true });
    expect(dopoLaMano(p, -1).partita).toMatchObject({ gradino: 1, vite: 2, premio: false });
    const conRete = { ...p, aiuti: { rete: 1 } };
    expect(dopoLaMano(conRete, -1).partita).toMatchObject({ gradino: 1, vite: 3, aiuti: { rete: 0 } });
    expect(dopoLaMano(conRete, -2).partita.vite).toBe(2);
    expect(inCima(dopoLaMano({ ...p, gradino: 10 }, 0).partita)).toBe(true);
    expect(dopoLaMano({ ...p, gradino: 10 }, 0).partita.premio).toBe(false);
  });
  it("dopo una caduta la mano cambia, uscendo e rientrando no", () => {
    const p = nuovaPartita(7);
    expect(manoDi(p)).toEqual(manoDi({ ...p }));
    expect(manoDi(p).mani).not.toEqual(manoDi({ ...p, giocate: 1 }).mani);
  });
  it("la vita si offre solo a chi ne ha persa una", () => {
    for (let s = 0; s < 40; s++) {
      expect(offerta(nuovaPartita(s))).not.toContain("vita");
      expect(new Set(offerta({ ...nuovaPartita(s), vite: 1 })).size).toBe(3);
    }
    expect(prendi({ ...nuovaPartita(1), vite: 1, premio: true }, "vita")).toMatchObject({ vite: 2, premio: false });
  });
});
