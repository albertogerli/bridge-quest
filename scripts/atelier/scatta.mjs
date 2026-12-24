/**
 * Lo studio fotografico: apre `studio.html` in Chrome e salva le inquadrature.
 *   node scripts/atelier/scatta.mjs <cartella di lavoro> '<json: [{scena,w,h,campioni,out,opz,fotogrammi}]>'
 * La cartella di lavoro contiene `facce/` (vedi facce.tsx) e un `node_modules`
 * con three, three-mesh-bvh e three-gpu-pathtracer: non stanno nel progetto.
 */
import { chromium } from "@playwright/test"; import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const QUI = path.dirname(fileURLToPath(import.meta.url)), [, , lavoro, elenco] = process.argv;
const TIPI = { ".js": "text/javascript", ".html": "text/html", ".png": "image/png", ".webp": "image/webp" };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split("?")[0]); const f = u.startsWith("/nm/") ? path.join(lavoro, "node_modules", u.slice(4)) : u.startsWith("/facce/") ? path.join(lavoro, u) : path.join(QUI, u);
  fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { "content-type": TIPI[path.extname(f)] ?? "application/octet-stream" }); r.end(b); }); }).listen(0);
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 1920, height: 1200 } }); p.on("console", (m) => m.type() !== "warning" && !/404/.test(m.text()) && console.log("»", m.text().slice(0, 400))); p.on("pageerror", (e) => console.log("ERR", e.message));
for (const l of JSON.parse(elenco)) {
  // Una pagina nuova per scena: la memoria della scheda grafica riparte da zero.
  await p.goto(`http://localhost:${srv.address().port}/studio.html`); await p.waitForFunction(() => window.pronto, null, { timeout: 30000 });
  const t0 = Date.now(); await p.evaluate(([s, w, h, o]) => window.prepara(s, w, h, o), [l.scena, l.w, l.h, l.opz ?? {}]);
  const n = l.fotogrammi ?? 1;
  for (let i = l.da ?? 0; i < n; i++) { const d = await p.evaluate(([t, c]) => window.scatta(t, c), [n > 1 ? i / n : l.t ?? 0, l.campioni]);
    const f = path.join(lavoro, n > 1 ? `${l.out}/${String(i).padStart(4, "0")}.png` : `${l.out}.png`); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(d.split(",")[1], "base64")); }
  console.log(l.out, ((Date.now() - t0) / 1000).toFixed(1) + "s");
}
await b.close(); srv.close();
