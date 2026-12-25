/**
 * Il Finale: i venti problemi, scritti a mano e controllati dal motore.
 *
 * Di ognuno si scrivono solo le ultime carte. Le prime prese — perché sia la
 * fine di una mano vera, da tredici carte — le costruisce `antefatto`, andando
 * all'indietro: chi scarta in una presa non deve più avere quel seme dopo.
 *
 *   node scripts/giochi/finali.mjs          controlla e basta
 *   node scripts/giochi/finali.mjs --scrivi scrive src/data/giochi/finali.json
 */
import fs from "node:fs";
import { nel, rango, punti, daPbn, pbn, nome, casuale, mescola, seme, vincente, linea, NOMI_ATOUT, Partita } from "./base.mjs";

// [id, livello, atout, chi è di mano, "N E S O"]
const P = [
  ["sblocca", 1, 4, 2, "KQ2.A.. T8.JT.. A.43.2. J9.KQ.."],
  ["corta", 1, 4, 2, "4.AQ3.. 8.JT9.. A3.K2.. QJ.76.."],
  ["sorpassa", 1, 4, 2, "AKJ...2 T9.K.K. Q..32.A 87..A.K"],
  ["libera", 1, 4, 2, "KQ2.A2.. JT8.Q.K. A.K.432. 9.T9.AQ."],
  ["atout-prima", 1, 0, 2, ".2.AK.2 Q.K.5.K AK.3.2. .A.QJ.A"],
  ["caduta", 2, 4, 2, "AQ.32.. K.QJT.. 32.AK.. JT.98.."],
  ["ripeti", 2, 4, 2, "AQT.2.. 65.K.K. 432.A.. KJ9.Q.."],
  ["da-che-parte", 2, 4, 2, "32.A.3. K9.K.K. AQ.2.A. JT.Q.Q."],
  ["impasse-taglio", 2, 0, 2, "Q.KQ.A. .A2.K.K AK..2.2 .T9.Q.A"],
  ["taglia", 2, 0, 2, "Q.5.32. J.JT.Q. AK.A3.. .KQ.AK."],
  ["in-presa", 3, 4, 2, "32.2.2. JT.J.J. AQ.3.A. K4.K.Q."],
  ["taglio-e-scarto", 3, 0, 2, "K.32.2. .JT..QJ A.AQ.3. .K4.K.K"],
  ["en-passant", 3, 0, 2, ".2.AK.4 K..54.K J..32.3 .K.Q.AQ"],
  ["gran-colpo", 3, 0, 2, ".32.AK.2 K9.A.54. AQ2..32. .KQJ..AK"],
  ["liscia", 3, 4, 2, "AK43.2.. QJT.KQ.. 65.A.2.2 9..J9.J9"],
  ["compressione", 4, 4, 2, "AJ.K.. 9.Q.K. 2.2..A KQ.A.."],
  ["vienna", 4, 4, 2, "AJ.A..2 KQ.K4.. 2.Q3..A 9.7.K.K"],
  ["incrociata", 4, 4, 2, "A.Q3.2. K5.K6.. Q4.A..A 9.8.KQ."],
  ["spoglia", 4, 4, 2, "32.2..2 JT.J..K AQ.3..A K4.KQ.."],
  ["doppia", 4, 4, 2, "AT.J.. QJ..Q. 2..J.A K9.Q.."],
];

/** Tutte le mosse (gruppi) di chi tocca, e quante ne vanno bene. */
const buone = (g) => { const o = g.opzioni(), m = Math.max(...o.map((x) => x.prese)); return [o.filter((x) => x.prese === m), o]; };

function antefatto(finale, atout, primo, nsPrima, k, r) {
  const usate = new Set(finale.flat()), n = 13 - k;
  for (let giro = 0; giro < 60000; giro++) {
    let mazzo = mescola([...Array(52).keys()].filter((c) => !usate.has(c)), r);
    const dopo = finale.map((x) => [...x]), prese = [];
    let leader = primo, ns = nsPrima;
    for (let t = n; t > 0; t--) {
      const serveNs = linea(leader) === 0, nsDopo = ns - (serveNs ? 1 : 0);
      if (nsDopo < 0 || nsDopo > t - 1) break;
      let trovata = null;
      for (let prova = 0; prova < 40 && !trovata; prova++) {
        // La prima presa la inizia Ovest: gioca Sud. Le altre, chi ha vinto quella prima.
        const inizia = t === 1 ? 3 : (r() * 4) | 0;
        if (t > 1 && (linea(inizia) === 0 ? nsDopo === 0 : nsDopo === t - 1)) continue;
        const s = seme(mazzo[(r() * mazzo.length) | 0]), presa = [];
        // A inizio mano si risponde quasi sempre: gli scarti vengono dopo.
        let scarti = t < 4 ? 0 : t < 7 ? 1 : 2;
        for (let i = 0; i < 4; i++) {
          const p = (inizia + i) % 4, libere = mazzo.filter((c) => !presa.includes(c));
          const puoScartare = i > 0 && scarti > 0 && !dopo[p].some((c) => seme(c) === s);
          const stesse = libere.filter((c) => seme(c) === s);
          const altre = libere.filter((c) => seme(c) !== s && seme(c) !== atout && rango(c) < 10);
          if (puoScartare && altre.length && (!stesse.length || r() < 0.4)) { presa.push(altre[0]); scarti--; }
          else if (stesse.length) presa.push(stesse[(r() * stesse.length) | 0]);
          else break;
        }
        if (presa.length < 4 || (inizia + vincente(presa, atout)) % 4 !== leader) continue;
        trovata = { inizia, presa };
      }
      if (!trovata) break;
      trovata.presa.forEach((c, i) => dopo[(trovata.inizia + i) % 4].push(c));
      mazzo = mazzo.filter((c) => !trovata.presa.includes(c));
      prese.unshift(trovata.presa); ns = nsDopo; leader = trovata.inizia;
    }
    if (prese.length < n || ns !== 0) continue;
    // Una mano credibile: niente colori di otto carte, e un fit se c'è un'atout.
    if (dopo.some((m) => [0, 1, 2, 3].some((s) => nel(m, s).length > 7))) continue;
    if (atout < 4 && nel(dopo[0], atout).length + nel(dopo[2], atout).length < 7) continue;
    if (atout === 4 && dopo.some((m, p) => p % 2 === 0 && [0, 1, 2, 3].some((s) => nel(m, s).length === 0))) continue;
    if (punti(dopo[0]) + punti(dopo[2]) < 20) continue;
    return prese.flat();
  }
  return null;
}

const out = [];
for (const [id, livello, atout, primo, testo] of P) {
  const mani = daPbn(testo), k = mani[0].length;
  const g = new Partita(mani, atout, primo), tutte = mani.flat();
  if (new Set(tutte).size !== tutte.length || mani.some((m) => m.length !== k)) { console.log("✗", id, "carte sbagliate", mani.map((m) => m.length)); continue; }
  const max = Math.max(...g.opzioni().map((o) => o.prese));
  let linea1 = "", bivi = 0;
  while (g.restano) {
    const [b, o] = buone(g);
    if (linea(g.tocca) === 0 && b.length < o.length) { bivi++; linea1 += "*"; }
    // La difesa sceglie la risposta che lascia meno strade giuste.
    const scelta = linea(g.tocca) === 0 ? b[0] : b.map((x) => { const q = g.copia(); q.gioca(x.gruppo[0]); if (!q.restano) return [x, 9]; const [bb, oo] = buone(q); return [x, bb.length / oo.length]; }).sort((a, z) => a[1] - z[1])[0][0];
    linea1 += nome(scelta.gruppo[0]) + (g.presa.length === 3 ? " | " : " ");
    g.gioca(scelta.gruppo[0]);
  }
  const g0 = new Partita(mani, atout, primo), [b0, o0] = buone(g0);
  // Il contratto: quello che rende giusto l'obiettivo, con prese già fatte credibili.
  const livelli = atout === 4 ? [3, 6, 4, 2, 5, 1] : [4, 6, 5, 3, 2, 7];
  let storia = null, contratto = null;
  for (const l of livelli) {
    const ns = l + 6 - max; if (ns < 0 || ns > 13 - k) continue;
    storia = antefatto(mani, atout, primo, ns, k, casuale(id.length * 7919 + l));
    if (storia) { contratto = l + NOMI_ATOUT[atout]; break; }
  }
  console.log(bivi && storia ? "✓" : "✗", livello, id.padEnd(16), `${max}/${k}`, `inizio ${b0.length}/${o0.length}`, "bivi", bivi, contratto, "\n   ", linea1);
  if (storia) out.push({ id, livello, contratto, primo: "NESO"[primo], obiettivo: max, storia: storia.map(nome).join(""), resto: pbn(mani).slice(2) });
}
if (process.argv.includes("--scrivi")) {
  fs.mkdirSync("src/data/giochi", { recursive: true });
  fs.writeFileSync("src/data/giochi/finali.json", "[\n" + out.map((x) => "  " + JSON.stringify(x)).join(",\n") + "\n]\n");
  console.log("scritti", out.length);
}
