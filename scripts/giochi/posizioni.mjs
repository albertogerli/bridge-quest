/**
 * Posizioni prese da mani vere, giocate dal motore fino al punto che conta.
 *
 *   node scripts/giochi/posizioni.mjs giorno     Il finale del giorno: 450
 *   node scripts/giochi/posizioni.mjs finali     Il Finale: gli 80 presi da mani vere
 *   node scripts/giochi/posizioni.mjs affondali  Affondali!: 200 per livello
 */
import fs from "node:fs";
import { casuale, distribuisci, nel, punti, nome, pbn, seme, linea, NOMI_ATOUT, Partita } from "./base.mjs";

const cosa = process.argv[2];
const r = casuale({ giorno: 20261225, finali: 1312 }[cosa] ?? 777);
const scrivi = (f, v) => { fs.mkdirSync("src/data/giochi", { recursive: true }); fs.writeFileSync(`src/data/giochi/${f}.json`, "[\n" + v.map((x) => "  " + JSON.stringify(x)).join(",\n") + "\n]\n"); console.log(f, v.length); };
const migliori = (o) => { const m = Math.max(...o.map((x) => x.prese)); return o.filter((x) => x.prese === m); };

/** Una mano di Nord-Sud con un contratto sensato: dichiara Sud. */
function mano() {
  for (;;) {
    const m = distribuisci(r), pt = punti(m[0]) + punti(m[2]);
    if (pt < 21 || pt > 33) continue;
    const fit = [0, 1, 2, 3].map((s) => nel(m[0], s).length + nel(m[2], s).length), lungo = fit.indexOf(Math.max(...fit));
    return { m, atout: fit[lungo] >= 8 && r() < 0.65 ? lungo : 4 };
  }
}
const naturale = (g, o) => {
  const b = migliori(o), x = b[(r() * b.length) | 0];
  return g.presa.length ? Math.min(...x.gruppo) : Math.max(...x.gruppo);
};
/** Vera se la carta è già la più alta rimasta del suo seme. */
const padrona = (g, c) => !g.mani.flat().some((x) => seme(x) === seme(c) && x > c);

/**
 * Un finale di quattro, cinque o sei carte in cui la prima mossa conta: quelle
 * giuste sono tutte dello stesso colore (`prime`), così l'indizio e la
 * spiegazione dicono una cosa vera senza che nessuno la scriva a mano.
 * `caso`: la probabilità di farcela a caso, contro la difesa migliore.
 */
function cercaFinale(piuCorto) {
  const { m, atout } = mano(), g = new Partita(m, atout, 3);
  while (g.restano >= piuCorto) {
    if (!g.presa.length && linea(g.primo) === 0 && g.restano <= 6) {
      const o = g.opzioni(), b = migliori(o), max = b[0].prese, livello = g.vinte[0] + max - 6;
      const prime = b.flatMap((x) => x.gruppo);
      if (o.length >= 3 && b.length < o.length && max >= 2 && livello >= 2 && livello <= 7
        && new Set(prime.map(seme)).size === 1 && new Set(g.mani[g.primo].map(seme)).size > 1) {
        const q = g.copia(); let caso = 1, bivi = 0;
        while (q.restano) { const oo = q.opzioni(), bb = migliori(oo); if (linea(q.tocca) === 0 && bb.length < oo.length) { bivi++; caso *= bb.length / oo.length; } q.gioca(naturale(q, oo)); }
        if (bivi >= 2 && !(b.length === 1 && padrona(g, Math.max(...prime))))
          return { caso, bivi, carte: g.restano, dati: { contratto: livello + NOMI_ATOUT[atout], primo: "NESO"[g.primo], obiettivo: max, storia: g.storia.map(nome).join(""), resto: pbn(g.mani).slice(2), prime: prime.map(nome).join("") } };
      }
    }
    g.gioca(naturale(g, g.opzioni()));
  }
  return null;
}

if (cosa === "giorno") {
  const out = [];
  while (out.length < 450) {
    const f = cercaFinale(5);
    if (f && f.bivi >= 3 && f.caso < 0.05) out.push({ id: `g${out.length + 1}`, ...f.dati });
  }
  scrivi("finale-del-giorno", out);
}

if (cosa === "finali") {
  // Livelli 5-8: dopo i venti scritti a mano (`finali.mjs`). Più si restringe la strada, più si sale.
  const FASCE = [[0.06, 0.2], [0.025, 0.06], [0.008, 0.025], [0, 0.008]], per = FASCE.map(() => []);
  while (per.some((v) => v.length < 20)) {
    const f = cercaFinale(4);
    if (!f) continue;
    const l = FASCE.findIndex(([da, a]) => f.caso >= da && f.caso < a);
    if (l < 0 || per[l].length >= 20) continue;
    per[l].push({ id: `m${l + 1}-${per[l].length + 1}`, livello: l + 5, ...f.dati });
  }
  scrivi("finali-veri", per.flat());
}

if (cosa === "affondali") {
  // Livello → carte rimaste. Chi difende, a video, sta sempre in basso.
  const FASCE = { 1: [4, 5], 2: [6, 7], 3: [8, 9] }, per = { 1: [], 2: [], 3: [] };
  while (Object.values(per).some((v) => v.length < 200)) {
    const { m, atout } = mano(), g = new Partita(m, atout, 3);
    while (g.restano > 3) {
      const liv = +Object.keys(FASCE).find((l) => g.restano >= FASCE[l][0] && g.restano <= FASCE[l][1]);
      if (liv && per[liv].length < 200 && linea(g.tocca) === 1) {
        const o = g.opzioni(), b = migliori(o);
        if (o.length >= (liv === 1 ? 3 : 4) && b.length === 1) {
          // Contratto battuto solo così: serve una presa più di quelle che lascia la carta giusta.
          const inPalio = g.restano, servono = g.vinte[0] + (inPalio - b[0].prese) + 1, livello = servono - 6;
          const ovvia = !g.presa.length && padrona(g, Math.max(...b[0].gruppo));
          if (livello >= 2 && livello <= 6 && g.vinte[0] < servono && 14 - servono > g.vinte[1] && !(liv > 1 && ovvia)) {
            const giro = (2 - g.tocca + 4) % 4, gira = (p) => (p + giro) % 4;
            const mani = []; g.mani.forEach((x, p) => { mani[gira(p)] = x; });
            per[liv].push({ id: `a${liv}-${per[liv].length + 1}`, livello: liv, contratto: livello + NOMI_ATOUT[atout], dich: "NESO"[gira(2)], storia: g.storia.map(nome).join(""), resto: pbn(mani).slice(2), giuste: b[0].gruppo.map(nome).join("") });
            break;
          }
        }
      }
      g.gioca(naturale(g, g.opzioni()));
    }
  }
  scrivi("affondali", Object.values(per).flat());
}
