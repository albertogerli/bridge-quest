/**
 * IL MONDO IN 3D DI BRIDGELAB: carta, semi scolpiti, medaglie, panno.
 * Solo geometrie e materiali. Lo usano le scene dal vivo del sito
 * (`components/tre`, sempre caricate in differita) e lo studio che produce
 * immagini e video (`scripts/atelier`).
 */
import * as THREE from "three";
import { SVGLoader } from "three/addons/loaders/SVGLoader.js";

type Punto = [number, number];

export const TRACCIATI = {
  spade: "M12 1.5C9.2 6.8 2.8 9.8 2.8 15.2a4.8 4.8 0 0 0 8 3.5c-.3 1.6-1 2.9-2.3 3.8h7c-1.3-.9-2-2.2-2.3-3.8a4.8 4.8 0 0 0 8-3.5C21.2 9.8 14.8 6.8 12 1.5z",
  heart: "M12 22C7.4 17.6 2 13.6 2 8.3A5.3 5.3 0 0 1 12 5.9 5.3 5.3 0 0 1 22 8.3C22 13.6 16.6 17.6 12 22z",
  diamond: "M12 1.2 20.3 12 12 22.8 3.7 12z",
  club: "M12 1.7a4.8 4.8 0 0 0-4 7.5 4.8 4.8 0 1 0 2.9 8c-.2 2.2-1 4-2.5 5.1h7.2c-1.5-1.1-2.300-2.900-2.500-5.100a4.800 4.800 0 1 0 2.900-8 4.800 4.800 0 0 0-4-7.500z",
};
export const L = 0.64, H = 0.92, R = 0.07, SP = 0.0045;

/** Carta arrotondata e suddivisa, così si può piegare. `piega(x,y)` dà la quota. */
export function geometriaCarta(piega: (x: number, y: number) => number = () => 0) {
  const righe: Punto[] = [], N = 26, M = 14;
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI / 2; righe.push([-H / 2 + R - R * Math.cos(a), L / 2 - R + R * Math.sin(a)]); }
  for (let i = 1; i < N; i++) righe.push([-H / 2 + R + (i / N) * (H - 2 * R), L / 2]);
  for (let i = 8; i >= 0; i--) { const a = (i / 8) * Math.PI / 2; righe.push([H / 2 - R + R * Math.cos(a), L / 2 - R + R * Math.sin(a)]); }
  const faccia = (verso: number) => {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (const [y, w] of righe) for (let j = 0; j <= M; j++) {
      const x = -w + (2 * w * j) / M; pos.push(x, y, piega(x, y) + (verso * SP) / 2);
      uv.push(verso > 0 ? x / L + 0.5 : 0.5 - x / L, y / H + 0.5);
    }
    for (let r = 0; r < righe.length - 1; r++) for (let j = 0; j < M; j++) {
      const a = r * (M + 1) + j, b = a + 1, c = a + M + 1, d = c + 1;
      idx.push(...(verso > 0 ? [a, b, d, a, d, c] : [a, d, b, a, c, d]));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  const giro: Punto[] = []; righe.forEach(([y, w]) => giro.push([w, y])); [...righe].reverse().forEach(([y, w]) => giro.push([-w, y]));
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  giro.forEach(([x, y]) => { const z = piega(x, y); pos.push(x, y, z + SP / 2, x, y, z - SP / 2); uv.push(0, 0, 0, 0); });
  for (let i = 0; i < giro.length; i++) { const a = i * 2, b = ((i + 1) % giro.length) * 2; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const bordo = new THREE.BufferGeometry(); bordo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); bordo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); bordo.setIndex(idx); bordo.computeVertexNormals();
  return { fronte: faccia(1), retro: faccia(-1), bordo };
}

export function carta(tex: THREE.Texture, retro: THREE.Texture, piega?: (x: number, y: number) => number) {
  const g = geometriaCarta(piega), k = new THREE.Group();
  const m = (map: THREE.Texture) => new THREE.MeshPhysicalMaterial({ map, roughness: 0.58 });
  k.add(new THREE.Mesh(g.fronte, m(tex)), new THREE.Mesh(g.retro, m(retro)), new THREE.Mesh(g.bordo, new THREE.MeshStandardMaterial({ color: "#efe7d2", roughness: 0.8, side: THREE.DoubleSide })));
  return k;
}

/** I contorni di uno o più tracciati 24×24, come polilinee chiuse. */
export function contorni(d: string | string[], passi = 220): Punto[][] {
  const dati = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg">${[d].flat().map((x) => `<path d="${x}"/>`).join("")}</svg>`);
  return dati.paths.flatMap((p) => p.subPaths.map((s) => s.getSpacedPoints(passi).map((v): Punto => [v.x - 12, 12 - v.y])));
}

/** Distanza con segno dal bordo (negativa dentro). `tratto` > 0: il disegno è una linea di quella mezza larghezza. */
function distanza(giri: Punto[][], tratto: number) {
  const seg: number[][] = []; for (const g of giri) for (let i = 0; i < g.length - 1; i++) seg.push([...g[i], ...g[i + 1]]);
  return (x: number, y: number) => {
    let m = 1e9, dentro = false;
    for (let i = 0; i < seg.length; i++) {
      const s = seg[i], ax = s[0], ay = s[1], bx = s[2], by = s[3], ex = bx - ax, ey = by - ay, l = ex * ex + ey * ey;
      let t = l ? ((x - ax) * ex + (y - ay) * ey) / l : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const dx = x - ax - ex * t, dy = y - ay - ey * t, q = dx * dx + dy * dy; if (q < m) m = q;
      if (ay > y !== by > y && x < (ex * (y - ay)) / ey + ax) dentro = !dentro;
    }
    m = Math.sqrt(m); return tratto ? m - tratto : dentro ? -m : m;
  };
}

/**
 * Scolpisce un disegno 24×24: marching cubes su un campo di distanza, così lo
 * smusso è tondo e pulito anche negli angoli rientranti, dove quello di
 * ExtrudeGeometry si accartoccia. Misure in unità del disegno; `lato` la scala.
 */
export function scolpisci(d: string | string[], { lato = 1, mezzo = 2, raggio = 1.4, cupola = 0, tratto = 0, n = 150 } = {}) {
  const f2 = distanza(contorni(d, tratto ? 60 : 220), tratto);
  const alto = mezzo + cupola + 0.5, bordo = 13, nx = n, nz = Math.max(12, Math.ceil((n * alto) / bordo)), px = (2 * bordo) / nx, pz = (2 * alto) / nz;
  const D = new Float32Array((nx + 1) * (nx + 1)); for (let j = 0; j <= nx; j++) for (let i = 0; i <= nx; i++) D[j * (nx + 1) + i] = f2(-bordo + i * px, -bordo + j * px);
  const campo = (dd: number, z: number) => { const h = mezzo + cupola * (1 - Math.exp(Math.min(0, dd) / 1.7)); const a = dd + raggio, b = Math.abs(z) - h + raggio; return Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - raggio; };
  const V = new Float32Array((nx + 1) * (nx + 1) * (nz + 1)); let q = 0;
  for (let k = 0; k <= nz; k++) for (let i = 0; i < D.length; i++) V[q++] = campo(D[i], -alto + k * pz);
  const S = (nx + 1) * (nx + 1), pos: number[] = [], indici: number[] = [], visti = new Map<number, number>(), O = [[0,0,0],[1,0,0],[0,1,0],[1,1,0],[0,0,1],[1,0,1],[0,1,1],[1,1,1]];
  // Tetraedri invece dei casi del cubo: niente tabella da 256 righe.
  const T = [[0,1,3,7],[0,3,2,7],[0,2,6,7],[0,6,4,7],[0,4,5,7],[0,5,1,7]];
  const id = (i: number, j: number, k: number) => k * S + j * (nx + 1) + i;
  const punto = (a: number, b: number): number => { const c = a < b ? a * V.length + b : b * V.length + a; let v = visti.get(c); if (v !== undefined) return v;
    const va = V[a], vb = V[b], t = va / (va - vb), co = (u: number) => [(u % S) % (nx + 1), Math.floor((u % S) / (nx + 1)), Math.floor(u / S)], A = co(a), B = co(b);
    v = pos.length / 3; pos.push(-bordo + (A[0] + (B[0] - A[0]) * t) * px, -bordo + (A[1] + (B[1] - A[1]) * t) * px, -alto + (A[2] + (B[2] - A[2]) * t) * pz); visti.set(c, v); return v; };
  for (let k = 0; k < nz; k++) for (let j = 0; j < nx; j++) for (let i = 0; i < nx; i++) {
    const c = O.map(([a, b, e]) => id(i + a, j + b, k + e)); let neg = 0; for (const u of c) if (V[u] < 0) neg++; if (!neg || neg === 8) continue;
    for (const t of T) { const g = t.map((u) => c[u]), den = g.filter((u) => V[u] < 0), fu = g.filter((u) => V[u] >= 0);
      if (den.length === 1) indici.push(...fu.map((u) => punto(den[0], u))); else if (den.length === 3) indici.push(...den.map((u) => punto(u, fu[0])));
      else if (den.length === 2) { const a = punto(den[0], fu[0]), b = punto(den[0], fu[1]), e = punto(den[1], fu[0]), h = punto(den[1], fu[1]); indici.push(a, b, h, a, h, e); } }
  }
  const nor = new Float32Array(pos.length), e = 0.04;
  for (let v = 0; v < pos.length; v += 3) { const x = pos[v], y = pos[v + 1], z = pos[v + 2], d0 = f2(x, y), gx = campo(f2(x + e, y), z) - campo(f2(x - e, y), z), gy = campo(f2(x, y + e), z) - campo(f2(x, y - e), z), gz = campo(d0, z + e) - campo(d0, z - e), l = Math.hypot(gx, gy, gz) || 1; nor[v] = gx / l; nor[v + 1] = gy / l; nor[v + 2] = gz / l; }
  for (let i = 0; i < indici.length; i += 3) { const [a, b, c] = [indici[i] * 3, indici[i + 1] * 3, indici[i + 2] * 3], u = [0, 1, 2].map((k) => pos[b + k] - pos[a + k]), w = [0, 1, 2].map((k) => pos[c + k] - pos[a + k]);
    const nn = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; if (nn[0] * nor[a] + nn[1] * nor[a + 1] + nn[2] * nor[a + 2] < 0) { const t = indici[i + 1]; indici[i + 1] = indici[i + 2]; indici[i + 2] = t; } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(pos.flatMap((_, i) => (i % 3 ? [] : [pos[i] / 26 + pos[i + 2] / 90 + 0.5, pos[i + 1] / 26 + pos[i + 2] / 70 + 0.5])), 2)); g.setIndex(indici); g.scale(lato / 24, lato / 24, lato / 24); return g;
}

/** Lo sfondo che si riflette: una stanza calda e scura, due finestre di luce. */
export function ambiente(forza = 1, tinte = ["#1a2420", "#0a100d"]) {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 512; const x = c.getContext("2d")!;
  const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, tinte[0]); g.addColorStop(1, tinte[1]); x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
  const macchia = (a: number, b: number, w: number, h: number, col: string) => { x.save(); x.filter = "blur(14px)"; x.fillStyle = col; x.fillRect(a, b, w, h); x.restore(); };
  macchia(140, 70, 210, 110, "#fff3dc"); macchia(620, 40, 260, 70, "#ffe2b0"); macchia(880, 200, 60, 180, "#cfe0ff"); macchia(420, 210, 40, 120, "#ffd89a");
  const d = x.getImageData(0, 0, 1024, 512).data, f = new Float32Array(1024 * 512 * 4);
  for (let i = 0; i < 1024 * 512; i++) { const r = Math.floor(i / 1024), k = ((511 - r) * 1024 + (i % 1024)) * 4; for (let j = 0; j < 3; j++) { const v = d[i * 4 + j] / 255; f[k + j] = Math.pow(v, 2.2) * (v > 0.6 ? 6 : 1) * forza; } f[k + 3] = 1; }
  const t = new THREE.DataTexture(f, 1024, 512, THREE.RGBAFormat, THREE.FloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

/** I colori di smalto dei semi. */
export const SMALTO = { spade: "#10161d", heart: "#b3121c", diamond: "#d2600a", club: "#0d6b35" } as const;

export interface DisegnoMedaglia { icona: string | string[]; /** Mezza larghezza della linea, se l'icona è un disegno a tratto. */ tratto?: number; metallo?: Metallo; campo?: string }

export type Metallo = "oro" | "argento" | "bronzo" | "grezza";
const METALLI: Record<Metallo, { metallo: string; campo: string; ruvido?: number; opaco?: boolean }> = {
  oro: { metallo: "#e0a93f", campo: "#0d4a31" }, argento: { metallo: "#cfd4d8", campo: "#123a7a" }, bronzo: { metallo: "#b87445", campo: "#5b1a1c" },
  /** Non ancora vinta: lo stampo in legno scuro, da riempire. */
  grezza: { metallo: "#6d6a60", campo: "#4c4a43", ruvido: 0.75, opaco: true },
};
/** Una medaglia: labbro tornito, giro di perline, campo di smalto, icona in rilievo. */
export function medaglia({ icona, tratto = 0, metallo = "oro", giro = [-0.16, -0.34, 0.03], scala = 0.56, campo, fino = 110 }: DisegnoMedaglia & { giro?: [number, number, number]; scala?: number; fino?: number }) {
  const t = METALLI[metallo], k = new THREE.Group();
  const met = new THREE.MeshPhysicalMaterial({ color: t.metallo, metalness: t.opaco ? 0 : 1, roughness: t.ruvido ?? 0.2 });
  const smalto = new THREE.MeshPhysicalMaterial({ color: campo ?? t.campo, roughness: t.opaco ? 0.9 : 0.24, ior: 1.42 });
  // Profilo tornito: labbro tondo, gola, campo incavato.
  const pr = [[0, 0.02], [0.63, 0.02], [0.645, 0.035], [0.655, 0.075], [0.675, 0.092], [0.70, 0.092], [0.715, 0.08], [0.725, 0.075], [0.80, 0.075], [0.83, 0.066], [0.85, 0.045], [0.857, 0.015], [0.857, -0.05], [0.84, -0.08], [0, -0.08]].map(([x, y]) => new THREE.Vector2(x, y)).reverse();
  const curva = new THREE.LatheGeometry(pr, 128); curva.rotateX(Math.PI / 2); k.add(new THREE.Mesh(curva, met));
  const disco = new THREE.CircleGeometry(0.632, 96); disco.translate(0, 0, 0.0215); k.add(new THREE.Mesh(disco, smalto));
  // Perline sul giro, come sulle monete vere.
  const perla = new THREE.SphereGeometry(0.0155, 10, 7); for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2, m = new THREE.Mesh(perla, met); m.position.set(Math.cos(a) * 0.763, Math.sin(a) * 0.763, 0.078); k.add(m); }
  { const g = scolpisci(icona, { lato: scala * 1.6, mezzo: tratto ? 1.5 : 1.7, raggio: tratto ? Math.min(1, tratto * 0.95) : 0.9, cupola: tratto ? 0 : 0.8, tratto, n: fino }); const m = new THREE.Mesh(g, met); m.position.z = 0.03; k.add(m); }
  k.rotation.set(...giro); return k;
}
/** Panno: trama fine disegnata, non una foto. */
export function panno(colore = "#0e5a3c", lato = 14) {
  const n = 1024, c = document.createElement("canvas"); c.width = c.height = n; const x = c.getContext("2d")!, im = x.createImageData(n, n);
  let s = 7; const caso = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n * n; i++) { const v = 118 + caso() * 74 + ((i % 3) + (Math.floor(i / n) % 3)) * 5; im.data.set([v, v, v, 255], i * 4); }
  x.putImageData(im, 0, 0);
  for (let i = 0; i < 9000; i++) { x.strokeStyle = `rgba(${caso() > 0.5 ? 255 : 0},${caso() > 0.5 ? 255 : 0},128,.10)`; x.beginPath(); const a = caso() * n, b = caso() * n; x.moveTo(a, b); x.lineTo(a + (caso() - 0.5) * 16, b + (caso() - 0.5) * 16); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(lato * 0.9, lato * 0.9); t.anisotropy = 16;
  const t2 = t.clone(); t2.colorSpace = THREE.SRGBColorSpace;
  const base = new THREE.Color(colore).multiplyScalar(1.7);
  return new THREE.Mesh(new THREE.PlaneGeometry(lato, lato), new THREE.MeshPhysicalMaterial({ color: base, map: t2, bumpMap: t, bumpScale: 1, roughness: 0.96 }));
}
