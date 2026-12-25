/**
 * La Scalata: dieci gradini, dal contratto di 1SA al grande slam.
 *
 * Ogni mano si può fare davvero, e non solo a carte scoperte: si rimescolano
 * le carte di Est e Ovest e si conta quante volte il contratto riesce. Le mani
 * che vivono di una distribuzione fortunata restano fuori.
 *
 *   node scripts/giochi/scalata.mjs
 */
import fs from "node:fs";
import { dds, casuale, distribuisci, mescola, nel, punti, pbn, NOMI_ATOUT } from "./base.mjs";

const r = casuale(90210), PER = 60, PROVE = 12;
// [livello, atout possibili, punti min-max, fit minimo, prese in più richieste, quota minima di riuscita]
const GRADINI = [
  [1, [4], 22, 24, 0, 1, 0.8], [2, [0, 1], 21, 23, 8, 1, 0.8], [2, [2, 3], 21, 24, 8, 1, 0.75], [3, [4], 26, 28, 0, 1, 0.75], [4, [0, 1], 25, 27, 8, 1, 0.75],
  [3, [4], 24, 26, 0, 0, 0.6], [4, [0, 1], 23, 26, 8, 0, 0.6], [5, [2, 3], 26, 29, 9, 0, 0.55], [6, [0, 1, 4], 31, 34, 8, 0, 0.6], [7, [0, 1, 4], 35, 38, 8, 0, 0.75],
];
const prese = (m, a) => 13 - Math.max(...dds.SolveBoardPBN({ trump: a, first: 3, currentTrickSuit: [], currentTrickRank: [], remainCards: pbn(m) }, -1, 3, 1).score.slice(0, 13));
const out = [];
GRADINI.forEach(([livello, atouts, da, a, fitMin, extra, quota], g) => {
  let n = 0;
  while (n < PER) {
    const m = distribuisci(r), pt = punti(m[0]) + punti(m[2]);
    if (pt < da || pt > a || punti(m[2]) < 9) continue;
    const atout = atouts[(r() * atouts.length) | 0];
    const l = [0, 2].map((p) => [0, 1, 2, 3].map((s) => nel(m[p], s).length));
    if (atout === 4 ? l.some((x) => Math.min(...x) < 2 || Math.max(...x) > 6) || l[0][0] + l[1][0] >= 9 || l[0][1] + l[1][1] >= 9 : l[0][atout] + l[1][atout] < fitMin || l[1][atout] < 4) continue;
    if (prese(m, atout) < livello + 6 + extra) continue;
    let ok = 0;
    for (let i = 0; i < PROVE; i++) { const x = mescola([...m[1], ...m[3]], r); if (prese([m[0], x.slice(0, 13), m[2], x.slice(13)], atout) >= livello + 6) ok++; }
    if (ok / PROVE < quota) continue;
    out.push({ g: g + 1, contratto: livello + NOMI_ATOUT[atout], mani: pbn(m).slice(2) }); n++;
  }
  console.log("gradino", g + 1, "ok");
});
fs.writeFileSync("src/data/giochi/scalata.json", "[\n" + out.map((x) => "  " + JSON.stringify(x)).join(",\n") + "\n]\n");
