/** Che cosa produce lo studio. `node scripts/atelier/elenco.mjs medaglie|semi|copertina|video` stampa le inquadrature. */
import fs from "node:fs"; import { pathToFileURL } from "node:url"; import { TRACCIATI } from "./mondo.js";
const lucide = async (n) => { const f = fs.realpathSync(`node_modules/lucide-react/dist/esm/icons/${n}.js`); const testo = fs.readFileSync(f, "utf8"), altra = testo.match(/from ['"]\.\/([\w-]+)\.js['"]/)?.[1];
  if (altra) return lucide(altra);
  const s = testo.match(/const __iconNode = (\[[\s\S]*?\]);\n/)[1]; const nodi = new Function(`return ${s}`)();
  return nodi.map(([t, a]) => t === "path" ? a.d : t === "circle" ? `M${+a.cx - +a.r} ${a.cy}a${a.r} ${a.r} 0 1 0 ${2 * a.r} 0a${a.r} ${a.r} 0 1 0 ${-2 * a.r} 0` : t === "line" ? `M${a.x1} ${a.y1}L${a.x2} ${a.y2}` : t === "rect" ? `M${a.x} ${a.y}h${a.width}v${a.height}h-${a.width}z` : `M${a.points}`); };
const linea = async (n) => ({ icona: await lucide(n), tratto: 1.05 }), pieno = (s) => ({ icona: TRACCIATI[s] });
const VERDE = "#0d4a31", BLU = "#0a3a8c", ROSSO = "#6d1118", NOTTE = "#141b26", VIOLA = "#3a1b56";
const MEDAGLIE = [
  ["prima-presa", pieno("spade"), "bronzo", VERDE], ["studente", await linea("book-open"), "bronzo", BLU], ["impasse", pieno("diamond"), "bronzo", ROSSO], ["praticante", pieno("club"), "argento", NOTTE],
  ["streak", await linea("flame"), "argento", ROSSO], ["colpo", pieno("heart"), "argento", BLU], ["veterano", await linea("medal"), "argento", VERDE], ["piccolo-slam", await linea("star"), "oro", BLU],
  ["mondo", await linea("globe"), "oro", VERDE], ["grande-slam", await linea("crown"), "oro", ROSSO], ["diplomato", await linea("graduation-cap"), "oro", NOTTE], ["campione", await linea("trophy"), "oro", VIOLA],
];
const PODIO = [["1", "M8.300 8 12.800 4.500 12.800 19.500", "oro", VERDE], ["2", "M7.500 8.400a4.600 4.600 0 1 1 8.200 2.900L7.300 19.500h9.700", "argento", BLU], ["3", "M7.600 6.200A4.400 4.400 0 1 1 12 11.700 4.200 4.200 0 1 1 7.200 17.600", "bronzo", ROSSO]];
// Le icone delle pagine: una tinta per gruppo.
const PRATO = "#0f6a42", MARE = "#0b46b8", FUOCO = "#a8141f", SOLE = "#c25708", PRUGNA = "#5a2a86", LAGUNA = "#0a6570";
const GETTONI = [
  ["caso", "shuffle", PRATO], ["scegli", "layout-grid", PRATO], ["licita", "gavel", PRATO], ["minibridge", "graduation-cap", PRATO], ["guidata", "lightbulb", PRATO], ["analisi", "chart-column", PRATO],
  ["apri", "megaphone", MARE], ["prese", "calculator", MARE], ["contratto", "file-check-2", MARE], ["impasse", "split", MARE], ["segnali", "radio", MARE], ["errore", "search", MARE], ["conta", "hash", MARE], ["dichiara", "message-square", MARE], ["pratica", "message-circle", MARE], ["lampo", "zap", MARE], ["memory", "brain", MARE],
  ["finale", "puzzle", LAGUNA], ["affondali", "anchor", LAGUNA], ["detective", "fingerprint-pattern", LAGUNA], ["scalata", "mountain", LAGUNA],
  ["sfida", "flame", FUOCO], ["torneo", "trophy", FUOCO], ["torneo-licita", "gavel", FUOCO], ["classifica", "list-ordered", FUOCO],
  ["licita-amico", "users", SOLE], ["sfida-amico", "swords", SOLE], ["coppie", "users-round", SOLE], ["link", "link-2", SOLE], ["amici", "user-plus", SOLE], ["compagno", "handshake", SOLE], ["forum", "messages-square", SOLE],
  ["ripasso", "refresh-cw", PRATO], ["obiettivi", "target", FUOCO], ["dispense", "file-text", MARE], ["glossario", "book-open", SOLE], ["guida", "compass", PRUGNA], ["prima-mano", "sprout", PRATO],
  ["negozio", "shopping-bag", FUOCO], ["collezione", "layers", PRUGNA], ["impostazioni", "settings", MARE], ["corsi", "graduation-cap", SOLE], ["circolo", "map-pin", FUOCO], ["scopri", "globe", MARE],
  // Gli strumenti dell'insegnante, tutti prugna.
  ["tavolo", "presentation", PRUGNA], ["genera", "wand-sparkles", PRUGNA], ["studio", "flask-conical", PRUGNA], ["lavagna", "monitor", PRUGNA], ["archivio", "archive", PRUGNA], ["combinazioni", "layers", PRUGNA], ["libreria", "library", PRUGNA], ["materiali", "book-open", PRUGNA], ["esercizi", "list-checks", PRUGNA], ["foglio", "printer", PRUGNA],
];
const m = (out, opz) => ({ scena: "medaglia", w: 480, h: 480, campioni: 160, out: `finali/${out}`, opz });
const cose = {
  medaglie: [...MEDAGLIE.flatMap(([n, i, metallo, campo]) => [m(`medaglia-${n}`, { ...i, metallo, campo }), m(`medaglia-${n}-da`, { ...i, metallo: "grezza" })]),
    ...PODIO.map(([n, d, metallo, campo]) => m(`posto-${n}`, { icona: d, tratto: 1.5, metallo, campo, giro: [-0.1, -0.2, 0] })),
    m("medaglia-segreta-da", { icona: ["M8.600 9a3.500 3.500 0 0 1 6.800 1c0 2.300-3.400 2.800-3.400 5", "M12 18.900v.01"], tratto: 1.2, metallo: "grezza" }), m("medaglia-segreta", { icona: await lucide("sparkles"), tratto: 0.9, metallo: "oro", campo: VIOLA })],
  semi: Object.keys(TRACCIATI).map((seme) => ({ scena: "seme", w: 600, h: 600, campioni: 400, out: `finali/seme-${seme}`, opz: { seme } })),
  copertina: [{ scena: "tavolo", w: 1920, h: 1080, campioni: 500, out: "finali/tavolo-largo" }, { scena: "tavolo", w: 900, h: 1500, campioni: 500, out: "finali/tavolo-alto", opz: { taglio: "alto" } }],
  gettoni: await Promise.all(GETTONI.map(async ([n, i, colore]) => ({ scena: "gettone", w: 280, h: 280, campioni: 130, out: `finali/gettone-${n}`, opz: { icona: await lucide(i), tratto: 1.05, colore } }))),
  manifesti: ["finale", "affondali", "detective", "scalata"].flatMap((gioco) => [{ scena: "manifesto", w: 800, h: 1000, campioni: 220, out: `finali/manifesto-${gioco}`, opz: { gioco } }, { scena: "manifesto", w: 1200, h: 630, campioni: 220, out: `finali/condividi-${gioco}`, opz: { gioco, largo: true } }]),
  vuoto: [{ scena: "tavolo", w: 1920, h: 1080, campioni: 300, out: "finali/panno-largo", opz: { vuoto: true } }, { scena: "tavolo", w: 900, h: 1600, campioni: 300, out: "finali/panno-alto", opz: { vuoto: true, taglio: "alto" } }],
  video: [{ scena: "tavolo", w: 1280, h: 720, campioni: 48, fotogrammi: 168, out: "video/largo" }, { scena: "tavolo", w: 576, h: 960, campioni: 48, fotogrammi: 168, out: "video/alto", opz: { taglio: "alto" } }],
};
if (process.argv[1] === decodeURIComponent(new URL(import.meta.url).pathname)) console.log(JSON.stringify(cose[process.argv[2]]));
export { MEDAGLIE, PODIO };
