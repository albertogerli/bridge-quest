/**
 * Le facce del mazzo come immagini, dallo stesso disegno del sito
 * (`faccia-carta.tsx`): servono da pellicola alle carte in 3D.
 *
 *   npx tsx scripts/atelier/facce.tsx <cartella>
 */
import { readFileSync, mkdirSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { chromium } from "@playwright/test";
import { FacciaCarta, DorsoCarta } from "../../src/components/bridge/faccia-carta";

(globalThis as { React?: typeof React }).React = React;

const uscita = process.argv[2];
const SEMI = { S: "spade", H: "heart", D: "diamond", C: "club" } as const;
const RANGHI = ["A", "K", "Q", "J", "10", "9", "8", "7", "6", "5", "4", "3", "2"];
const font = readFileSync("public/guida-allievi/font/atkinson-normal-700.woff2").toString("base64");

async function main() {
  mkdirSync(uscita, { recursive: true });
  const b = await chromium.launch({ channel: "chrome" });
  const p = await b.newPage({ viewport: { width: 640, height: 920 } });
  const pagina = (dentro: string) => `<style>
    @font-face{font-family:A;src:url(data:font/woff2;base64,${font});font-weight:100 900}
    :root{--carta-fondo:#fffdf6;--carta-spade:#17212b;--carta-heart:#cf2a2a;--carta-diamond:#c4530a;--carta-club:#1f7a3d}
    body{margin:0;background:#fffdf6}svg,div.d{display:block;width:640px;height:920px;font-family:A}</style>${dentro}`;
  for (const [sigla, seme] of Object.entries(SEMI))
    for (const r of RANGHI) {
      // Senza il bordo tracciato: in 3D il bordo è lo spessore della carta.
      const svg = renderToStaticMarkup(<FacciaCarta seme={seme} rango={r} />).replace(/stroke="#d9d0bb"/, 'stroke="none"');
      await p.setContent(pagina(svg));
      await p.evaluate(() => document.fonts.load("800 20px A"));
      await p.screenshot({ path: `${uscita}/${r === "10" ? "T" : r}${sigla}.png` });
    }
  const dorso = renderToStaticMarkup(<DorsoCarta gradiente="" />)
    .replace(/^<div[^>]*>/, '<div class="d" style="box-sizing:border-box;padding:38px;background:#fffdf6">')
    .replace(/<div class="h-full[^>]*>/, '<div style="height:100%;border-radius:34px;overflow:hidden;background:linear-gradient(135deg,#0b4fc4,#003DA5 45%,#002a75)">')
    .replace('class="h-full w-full"', 'style="width:100%;height:100%"');
  await p.setContent(pagina(dorso));
  await p.screenshot({ path: `${uscita}/dorso.png` });
  await b.close();
}
void main();
