/**
 * Detective: mani che si giocano da sole, e una Dama da trovare.
 *
 * Nord e Sud hanno Asso, Re, Fante e Dieci di un colore, divisi fra le due
 * mani: la Dama si può catturare da tutte e due le parti, se si sa dov'è. Il
 * colore non viene toccato: si guarda che cosa giocano gli avversari.
 *
 * LE PROVE SONO VERE. Dopo ogni presa si calcola la probabilità che la Dama
 * stia a Ovest, su tutte le distribuzioni compatibili con quello che si è
 * visto: carte uscite, semi finiti, e quello che l'avversario ha detto in
 * licita. Si tengono solo le mani che partono in dubbio e finiscono con una
 * risposta chiara, e in cui quella risposta è quella giusta.
 *
 *   for i in 0 1 2 3 4 5; do node scripts/giochi/detective.mjs $i & done; wait
 *   node scripts/giochi/detective.mjs unisci
 */
import fs from "node:fs";
import { casualeLungo, distribuisci, nel, punti, nome, carta, seme, rango, mescola, legali, vincente, NOMI_ATOUT, Partita } from "./base.mjs";

// Sei parti in parallelo: `node scripts/giochi/detective.mjs 0` … `5`, poi `unisci`.
const PARTI = 6, parte = process.argv[2] ?? "0", DATI = "src/data/giochi/detective.json", pezzo = (i) => `/tmp/detective-${i}.json`;
const riga = (v) => "[\n" + v.map((x) => "  " + JSON.stringify(x)).join(",\n") + "\n]\n";
if (parte === "unisci") {
  const tutti = [...Array(PARTI).keys()].flatMap((i) => JSON.parse(fs.readFileSync(pezzo(i), "utf8")));
  fs.writeFileSync(DATI, riga(tutti.map((x, i) => ({ ...x, id: `d${i + 1}` }))));
  console.log("uniti", tutti.length);
  process.exit(0);
}
const r = casualeLungo(4242 + 1000 * parte), A = 12, K = 11, Q = 10, J = 9, T = 8;
const QUANTE = 300 / PARTI, MONDI = 1500;

/** Quello che un avversario ha detto: ha passato di mano, o ha aperto di 1 a colore. */
function licita(m) {
  const p = punti(m), l = [0, 1, 2, 3].map((s) => nel(m, s).length);
  if (p <= 11 && Math.max(...l) <= 6 && !(p >= 10 && l.filter((x) => x >= 5).length > 1)) return { tipo: "passo" };
  if (p >= 12 && p <= 19) { const s = [0, 1].find((x) => l[x] >= 5); if (s !== undefined) return { tipo: "apre", seme: s }; }
  return null;
}
const compatibile = (m, d) => {
  const p = punti(m);
  return d.tipo === "passo" ? p <= 11 : p >= 12 && nel(m, d.seme).length >= 5;
};

/** Quota di mondi in cui la Dama è a Ovest. */
function quota(g, viste, vuoti, detto, chi, dama) {
  const ignote = [...g.mani[1], ...g.mani[3]], nO = g.mani[3].length;
  let si = 0, tot = 0;
  for (let i = 0; i < MONDI; i++) {
    const m = mescola(ignote, r), o = m.slice(0, nO), e = m.slice(nO);
    if (o.some((c) => vuoti[3].has(seme(c))) || e.some((c) => vuoti[1].has(seme(c)))) continue;
    if (!compatibile([...(chi === 3 ? o : e), ...viste[chi]], detto)) continue;
    tot++; if (o.includes(dama)) si++;
  }
  return tot >= 25 ? si / tot : null;
}

/** Un gioco da persone: chi guida incassa o affranca, chi segue vince al risparmio, chi scarta butta le piccole. */
function scegli(g, k, dama) {
  const p = g.tocca, mano = g.mani[p], ok = legali(mano, g.presa), altri = g.mani.flat();
  const padrona = (c) => !altri.some((x) => seme(x) === seme(c) && x > c);
  if (!g.presa.length) {
    const fuori = ok.filter((c) => seme(c) !== k);
    if (!fuori.length) return null;
    const alte = fuori.filter(padrona);
    if (alte.length && r() < 0.75) return alte[(r() * alte.length) | 0];
    const lungo = [0, 1, 2, 3].filter((s) => s !== k).sort((a, b) => nel(mano, b).length - nel(mano, a).length)[0];
    const n = nel(fuori, lungo); return n.length ? Math.min(...n) : Math.min(...fuori);
  }
  const s = seme(g.presa[0]), segue = seme(ok[0]) === s && ok.every((c) => seme(c) === s);
  const v = vincente(g.presa, g.atout), delCompagno = (g.presa.length - v) % 2 === 0;
  if (segue) {
    const batte = ok.filter((c) => vincente([...g.presa, c], g.atout) === g.presa.length);
    if (delCompagno && g.presa.length >= 2) return Math.min(...ok);
    if (!batte.length || (g.presa.length === 1 && r() < 0.7)) return Math.min(...ok);
    return g.presa.length === 3 ? Math.min(...batte) : Math.max(...batte);
  }
  const tagli = ok.filter((c) => seme(c) === g.atout);
  if (tagli.length && !delCompagno) return Math.min(...tagli);
  // La difesa può scartare una piccola del colore chiave, mai la Dama né restare senza guardia.
  const scarti = ok.filter((c) => c !== dama && seme(c) !== g.atout && !padrona(c) && (p % 2 ? !(seme(c) === k && mano.includes(dama)) : seme(c) !== k));
  return scarti.length ? scarti.sort((a, b) => rango(a) - rango(b))[0] : null;
}

const out = [], conta = {};
while (out.length < QUANTE) {
  const m = distribuisci(r), k = (r() * 4) | 0, dama = k * 13 + Q;
  const ha = (p, x) => m[p].includes(k * 13 + x);
  const ns = [0, 2].map((p) => [A, K, J, T].filter((x) => ha(p, x)));
  // Asso di qua e Re di là, col Fante o il Dieci accanto: si può passare da tutte e due le parti.
  if (ns[0].length + ns[1].length !== 4 || ns[0].length !== 2 || ha(0, A) === ha(0, K)) continue;
  if (nel(m[0], k).length < 3 || nel(m[2], k).length < 3) continue;
  const pt = punti(m[0]) + punti(m[2]);
  if (pt < 22 || pt > 30) continue;
  const chi = r() < 0.5 ? 3 : 1, detto = licita(m[chi]);
  if (!detto || (detto.tipo === "apre" && detto.seme === k)) continue;
  const fit = [0, 1, 2, 3].map((s) => (s === k ? 0 : nel(m[0], s).length + nel(m[2], s).length));
  const lungo = fit.indexOf(Math.max(...fit)), atout = fit[lungo] >= 8 && lungo < 2 && !(detto.tipo === "apre" && detto.seme === lungo) ? lungo : 4;
  if (atout === 4 && detto.tipo === "apre" && !nel(m[0], detto.seme).concat(nel(m[2], detto.seme)).some((c) => rango(c) >= K)) continue;
  const g = new Partita(m, atout, 3), viste = [[], [], [], []], vuoti = [0, 1, 2, 3].map(() => new Set()), quote = [];
  quote.push(quota(g, viste, vuoti, detto, chi, dama));
  if (quote[0] === null || Math.abs(quote[0] - 0.5) > 0.22) continue;
  let ok = true;
  while (g.restano > 4) {
    const c = scegli(g, k, dama);
    if (c === null || c === dama || (g.presa.length && seme(g.presa[0]) === k)) { ok = false; break; }
    const p = g.tocca;
    if (g.presa.length && seme(c) !== seme(g.presa[0])) vuoti[p].add(seme(g.presa[0]));
    viste[p].push(c); g.gioca(c);
    if (!g.presa.length) { const q = quota(g, viste, vuoti, detto, chi, dama); if (q === null) { ok = false; break; } quote.push(q); }
  }
  if (!ok) continue;
  const vera = m[3].includes(dama), fine = quote.at(-1), sicura = vera ? fine : 1 - fine;
  const presto = quote.findIndex((q) => (vera ? q : 1 - q) >= 0.85);
  // Mai una pista che dice il contrario della verità, e mai risolta alla prima presa.
  if (sicura < 0.88 || presto < 3 || quote.some((q) => (vera ? q : 1 - q) < 0.3)) continue;
  // La prova: i punti dell'avversario che ha parlato, oppure il conto delle carte.
  const visti = punti(viste[chi]), haLei = vera === (chi === 3);
  const resta = [1, 3].map((p) => nel(m[p], k).length);
  let prova = null;
  if (detto.tipo === "passo" && !haLei && visti >= 10) prova = "passo";
  else if (detto.tipo === "apre" && haLei) {
    const altri = punti(g.mani[1]) + punti(g.mani[3]) - 2;
    if (visti + altri < 12) prova = "apertura";
  }
  if (!prova && Math.abs(resta[0] - resta[1]) >= 2 && vuoti[1].size + vuoti[3].size >= 2 && (resta[1] > resta[0]) === vera) prova = "conta";
  if (!prova) continue;
  if ((conta[prova] ?? 0) >= Math.ceil(QUANTE / 3)) continue;
  conta[prova] = (conta[prova] ?? 0) + 1;
  // La mano intera resta com'è: le ultime carte servono a mostrare la soluzione.
  out.push({
    id: `d${out.length + 1}`, contratto: (atout === 4 ? 3 : 4) + NOMI_ATOUT[atout], colore: "SHDC"[k], dama: vera ? "O" : "E",
    chi: chi === 3 ? "O" : "E", detto: detto.tipo === "passo" ? "passo" : "SHDC"[detto.seme], prova, visti, presto,
    quote: quote.map((q) => Math.round(q * 100)), storia: g.storia.map(nome).join(""),
    resto: g.mani.map((x) => [0, 1, 2, 3].map((s) => nel(x, s).map((c) => nome(c)[1]).join("")).join(".")).join(" "),
  });
}
fs.writeFileSync(pezzo(parte), riga(out));
console.log(out.length, conta, out.slice(0, 6).map((x) => [x.prova, x.detto, x.chi, x.dama, x.visti, x.quote.join(" ")]));
void carta; void T; void J;
