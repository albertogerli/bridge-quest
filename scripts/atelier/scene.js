/** Le inquadrature dello studio. Ognuna restituisce scena, camera e, se si muove, `muovi(t)` con t da 0 a 1. */
const luce = (THREE, w, h, colore, forza, pos, verso = [0, 0, 0]) => { const l = new THREE.RectAreaLight(colore, forza, w, h); l.position.set(...pos); l.lookAt(...verso); return l; };

/** Lo sfondo che si riflette: una stanza calda e scura, due finestre di luce. */
function ambiente(THREE, forza = 1, tinte = ["#1a2420", "#0a100d"]) {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 512; const x = c.getContext("2d");
  const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, tinte[0]); g.addColorStop(1, tinte[1]); x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
  const macchia = (a, b, w, h, col) => { x.save(); x.filter = "blur(14px)"; x.fillStyle = col; x.fillRect(a, b, w, h); x.restore(); };
  macchia(140, 70, 210, 110, "#fff3dc"); macchia(620, 40, 260, 70, "#ffe2b0"); macchia(880, 200, 60, 180, "#cfe0ff"); macchia(420, 210, 40, 120, "#ffd89a");
  const d = x.getImageData(0, 0, 1024, 512).data, f = new Float32Array(1024 * 512 * 4);
  for (let i = 0; i < 1024 * 512; i++) { const r = Math.floor(i / 1024), k = ((511 - r) * 1024 + (i % 1024)) * 4; for (let j = 0; j < 3; j++) { const v = d[i * 4 + j] / 255; f[k + j] = Math.pow(v, 2.2) * (v > 0.6 ? 6 : 1) * forza; } f[k + 3] = 1; }
  const t = new THREE.DataTexture(f, 1024, 512, THREE.RGBAFormat, THREE.FloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

const SMALTO = { spade: "#10161d", heart: "#b3121c", diamond: "#d2600a", club: "#0d6b35" };

export const scene = {
  /** Un seme scolpito, su fondo trasparente. */
  async seme({ THREE, SVGLoader, M, opz }) {
    const s = new THREE.Scene(); s.environment = opz.senza === 'env' ? null : ambiente(THREE, 1.5);
    const g = M.scolpisci(THREE, SVGLoader, M.TRACCIATI[opz.seme], { lato: 1.6, mezzo: 2.1, raggio: 1.7, cupola: 1.1 });
    const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: SMALTO[opz.seme], roughness: 0.09, ior: 1.6 })); m.rotation.set(-0.12, -0.42, 0.04);
    s.add(m); if (opz.senza !== 'luci') s.add(luce(THREE, 2, 2, "#fff1dc", 9, [-2.2, 2.6, 2.6]), luce(THREE, 0.6, 2.4, "#ffd9a0", 14, [2.6, 0.4, 0.6]));
    const c = new THREE.PerspectiveCamera(24, 1, 0.1, 30); c.position.set(0, 0, 4.6); return { scena: s, camera: c };
  },

  /** Un gettone: tessera di smalto con l'icona color avorio in rilievo. `opz.icona`, `opz.tratto`, `opz.colore`; `opz.nuda`: solo l'icona. */
  async gettone({ THREE, SVGLoader, M, opz }) {
    const s = new THREE.Scene(); s.environment = ambiente(THREE, 1.35); const k = new THREE.Group();
    const smalto = new THREE.MeshPhysicalMaterial({ color: opz.colore, roughness: 0.14, ior: 1.55 });
    const segno = new THREE.Mesh(M.scolpisci(THREE, SVGLoader, opz.icona, { lato: opz.nuda ? 1.6 : 1.12, mezzo: opz.nuda ? 1.9 : 1.5, raggio: 0.9, cupola: opz.nuda ? 0.9 : 0.6, tratto: opz.tratto ?? 0, n: 130 }), opz.nuda ? smalto : new THREE.MeshPhysicalMaterial({ color: "#fff6e2", roughness: 0.22, ior: 1.5 }));
    if (!opz.nuda) { segno.position.z = 0.17; k.add(new THREE.Mesh(M.scolpisci(THREE, SVGLoader, "M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5z", { lato: 1.9, mezzo: 1.9, raggio: 1.5, cupola: 0.25, n: 120 }), smalto)); }
    k.add(segno); k.rotation.set(-0.16, -0.36, 0.03);
    s.add(k, luce(THREE, 2.2, 2.2, "#fff1dc", 9, [-2.4, 2.8, 2.8]), luce(THREE, 0.5, 2.4, "#ffd9a0", 12, [2.7, 0.3, 0.8]));
    const c = new THREE.PerspectiveCamera(24, 1, 0.1, 30); c.position.set(0, 0, 5); return { scena: s, camera: c };
  },

  /**
   * Una medaglia: bordo zigrinato, campo di smalto, rilievo dell'icona.
   * `opz.icona`: tracciati (`d`), `tratto` se è un disegno a linee; `opz.metallo`.
   */
  async medaglia({ THREE, SVGLoader, M, opz }) {
    const s = new THREE.Scene(); s.environment = ambiente(THREE, opz.metallo === "grezza" ? 0.9 : 1.7);
    s.add(medaglia(THREE, SVGLoader, M, opz), luce(THREE, 2.4, 2.4, "#fff1dc", 7, [-2.4, 2.8, 2.8]), luce(THREE, 0.5, 2.6, "#ffd9a0", 14, [2.7, 0.2, 0.8]));
    const c = new THREE.PerspectiveCamera(24, 1, 0.1, 30); c.position.set(0, 0, 4.9); return { scena: s, camera: c };
  },

  /** Il tavolo di notte: una mano di tredici carte a ventaglio (sempre tredici: è bridge), il mazzo, i quattro semi scolpiti. `opz.taglio`: "largo" o "alto"; `opz.vuoto`: solo panno, semi e lampade, visti da chi è seduto. */
  async tavolo({ THREE, PhysicalCamera, SVGLoader, M, tex, opz, rapporto }) {
    const s = new THREE.Scene(); s.environment = ambiente(THREE, 0.42, ["#141d1a", "#050807"]); s.background = new THREE.Color("#04100b");
    const p = M.panno(THREE, "#0c5237", 30); p.rotation.x = -Math.PI / 2; s.add(p);
    const retro = await tex("dorso"), alto = opz.taglio === "alto";
    // La mano: in piedi, tenuta come la tiene chi gioca, appoggiata all'indietro.
    const mano = new THREE.Group(), giri = [], scolpiti = [], carte = opz.mano ?? ["AS", "QS", "JS", "TS", "4S", "KH", "9H", "8H", "AC", "QC", "7C", "5C", "KD"], n = carte.length;
    for (let i = 0; i < n; i++) { const u = i - (n - 1) / 2, k = M.carta(THREE, await tex(carte[i]), retro, (x, y) => 0.09 * x * x); k.position.set(0, 1.45, 0); const g = new THREE.Group(); g.add(k); g.userData.u = u; giri.push(g); g.position.z = (i - (n - 1) / 2) * 0.019; mano.add(g); }
    mano.rotation.set(-0.3, -0.12, 0.03); const grande = alto ? 0.76 : 0.94; mano.position.set(0, 1.0 - 1.45 * grande, 0); mano.scale.setScalar(grande); if (!opz.vuoto) s.add(mano);
    // Il mazzo, un po' scomposto.
    const mazzo = new THREE.Group(); for (let i = 0; i < 30; i++) { const k = M.carta(THREE, retro, retro); k.rotation.set(-Math.PI / 2, 0, Math.sin(i * 7.3) * 0.03 + i * 0.006); k.position.set(Math.sin(i * 3.1) * 0.008, 0.004 + i * 0.0072, Math.cos(i * 5.7) * 0.008); mazzo.add(k); }
    mazzo.position.set(-0.75, 0, -1.5); mazzo.rotation.y = -0.6; if (!opz.vuoto) s.add(mazzo);
    const semi = opz.vuoto ? (alto ? [["heart", -1.2, -3.0, 0.4, 0.66], ["spade", 1.22, -2.9, -0.35, 0.66], ["club", 0.46, -4.0, -0.2, 0.66], ["diamond", -0.5, -4.2, 0.35, 0.66]] : [["heart", -2.35, -0.9, 0.4, 0.5], ["spade", 2.3, -0.7, -0.4, 0.5], ["club", 1.55, -2.1, -0.3, 0.5], ["diamond", -1.5, -2.3, 0.5, 0.5]]) : [["heart", -1.22, 0.86, 0.4, 0.44], ["club", 1.05, 0.62, -0.35, 0.42], ["diamond", -1.75, -0.35, 0.6, 0.46], ["spade", 0.1, 1.15, 0.15, 0.34]];
    for (const [q, x, z, ry, l] of semi) { const m = new THREE.Mesh(M.scolpisci(THREE, SVGLoader, M.TRACCIATI[q], { lato: l * 1.15, mezzo: 2.1, raggio: 1.7, cupola: 1.1, n: 96 }), new THREE.MeshPhysicalMaterial({ color: SMALTO[q], roughness: 0.1, ior: 1.6 })); m.geometry.computeBoundingBox(); m.rotation.set(-0.12, ry, 0); m.position.set(x, -m.geometry.boundingBox.min.y - 0.012, z); m.userData.ry = ry; scolpiti.push(m); s.add(m); }
    // Le lampade degli altri tavoli, lontane e fuori fuoco.
    let r = 11; const caso = () => ((r = (r * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 20; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.16 + caso() * 0.24, 14, 10), new THREE.MeshStandardMaterial({ color: "#000", emissive: new THREE.Color(["#ffb45a", "#ffd08a", "#ff9440", "#8fd6b0"][i % 4]), emissiveIntensity: 0.7 + caso() * 1.6 })); b.position.set(-9 + caso() * 18, 1.0 + caso() * 3.0, -8 - caso() * 7); s.add(b); }
    s.add(luce(THREE, 1.3, 1.3, "#ffdfae", 36, [-0.9, 3.7, 1.5], [0.1, 0.4, 0.1]), luce(THREE, 0.5, 2.2, "#9cc4ff", 9, [3.4, 1.3, -1.6], [0, 0.7, 0]), luce(THREE, 2.2, 0.4, "#ff9d45", 13, [-3.0, 1.1, -2.2], [0, 0.6, 0]));
    const c = new PhysicalCamera(alto ? 33 : 26, rapporto, 0.1, 60); c.fStop = 0.55; c.apertureBlades = 0;
    if (alto) { c.position.set(0.25, 1.2, 6.3); c.lookAt(0, 1.0, 0); } else { c.position.set(-0.45, 0.92, 5.2); c.lookAt(-0.72, 0.84, 0); }
    if (opz.vuoto) { c.position.set(0, 2.0, alto ? 5.6 : 5.0); c.fov = alto ? 40 : 34; c.fStop = 0.9; c.lookAt(0, alto ? 1.12 : 0.62, -1); s.add(luce(THREE, 2.2, 2.2, "#ffe6bd", 15, [0, 4.4, 1.6], [0, 0, 0.6])); }
    c.focusDistance = c.position.distanceTo(new THREE.Vector3(0, 0.9, 0.05)); c.updateProjectionMatrix();
    const p0 = c.position.clone(), mira = alto ? new THREE.Vector3(0, 1.0, 0) : new THREE.Vector3(-0.72, 0.84, 0), y0 = mano.position.y;
    const liscia = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * k * (k * (k * 6 - 15) + 10); };
    /** Un giro che si richiude: il ventaglio respira, a due terzi si chiude e si riapre. */
    const muovi = (t) => {
      const a = t * Math.PI * 2, chiuso = liscia(0.58, 0.7, t) * (1 - liscia(0.74, 0.92, t));
      giri.forEach((g) => { g.rotation.z = -g.userData.u * (0.112 + 0.004 * Math.sin(a) - 0.102 * chiuso); });
      mano.position.y = y0 + 0.022 * Math.sin(a) + 0.05 * chiuso; mano.rotation.set(-0.3 + 0.02 * Math.cos(a), -0.12 + 0.09 * Math.sin(a) + 0.16 * chiuso, 0.03);
      scolpiti.forEach((m, i) => { m.rotation.y = m.userData.ry + 0.16 * Math.sin(a + i * 1.7); });
      c.position.set(p0.x + 0.22 * Math.sin(a), p0.y + 0.05 * Math.cos(a), p0.z); c.lookAt(mira);
    };
    if (opz.vuoto) return { scena: s, camera: c, esposizione: 0.98 };
    muovi(0); return { scena: s, camera: c, esposizione: 0.98, muovi };
  },

  /**
   * I manifesti dei quattro giochi al tavolo (26/12/2026). `opz.gioco`; il soggetto sta nei due
   * terzi alti, sotto va il titolo. `opz.largo`: l'inquadratura per i link condivisi.
   */
  async manifesto({ THREE, PhysicalCamera, SVGLoader, M, tex, opz, rapporto }) {
    const s = new THREE.Scene(), g = opz.gioco, V = (...a) => new THREE.Vector3(...a);
    const FONDI = { finale: "#0c5237", affondali: "#0a2a5c", detective: "#4a1a4f", scalata: "#6b1420" };
    s.environment = ambiente(THREE, 0.55, ["#1a201e", "#070908"]); s.background = new THREE.Color(FONDI[g]).multiplyScalar(0.12);
    const retro = await tex("dorso"), c = new PhysicalCamera(opz.largo ? 24 : 27, rapporto, 0.1, 60); c.apertureBlades = 0; c.fStop = 1.6;
    const metti = async (n, pos, giro, piega, scala = 1) => { const k = M.carta(THREE, n ? await tex(n) : retro, retro, piega); k.rotation.order = "YXZ"; k.rotation.set(...giro); k.position.set(...pos); k.scale.setScalar(scala); s.add(k); return k; };
    const oro = new THREE.MeshPhysicalMaterial({ color: "#e0a93f", metalness: 1, roughness: 0.18 });
    const stesa = -Math.PI / 2, arco = (q) => (x, y) => q * (x * x + y * y);
    let occhio, mira;
    if (g !== "affondali") { const p = M.panno(THREE, FONDI[g], 30); p.rotation.x = stesa; s.add(p); }
    if (g === "finale") {
      // L'ultima presa: tre carte sul panno, e l'Asso che sta per cadere.
      await metti("KS", [0.42, 0.006, -0.86], [stesa, -0.1, 0], arco(0.03)); await metti("9S", [-0.66, 0.012, -0.12], [stesa, 0.24, 0], arco(0.03)); await metti("JS", [0.8, 0.018, 0.08], [stesa, -0.3, 0], arco(0.03));
      await metti("AS", [-0.04, 0.6, 0.5], [-0.86, 0.16, -0.14], (x, y) => 0.16 * y * y - 0.05 * x, 1.12);
      occhio = V(0.35, 2.6, 3.7); mira = V(0, opz.largo ? 0.28 : 0.05, 0.02);
    }
    if (g === "affondali") {
      // Il Re che va a fondo di prua: l'acqua è una lastra scura con i cerchi veri.
      const n = 420, w = new THREE.PlaneGeometry(16, 16, n, n), p = w.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), r = Math.hypot(x / 1.25, y), r2 = Math.hypot(x + 1.9, y - 1.6); p.setZ(i, 0.036 * Math.sin(r * 11 - 1) * Math.exp(-r * 0.95) + 0.012 * Math.sin(r2 * 13) * Math.exp(-r2 * 0.9) + 0.012 * Math.sin(x * 1.7 + y * 0.9) + 0.008 * Math.sin(y * 3.1 - x * 1.1)); }
      w.computeVertexNormals(); const acqua = new THREE.Mesh(w, new THREE.MeshPhysicalMaterial({ color: "#0b3a86", roughness: 0.07, ior: 1.33, clearcoat: 1, clearcoatRoughness: 0.03 })); acqua.rotation.x = stesa; s.add(acqua);
      await metti("KD", [0, 0.42, 0], [-0.28, -0.3, 0.62], (x, y) => 0.12 * x * x, 1.7);
      await metti("QD", [-0.98, 0.03, -0.75], [stesa + 0.12, 0.5, 0.1], arco(0.1), 0.95); await metti("JD", [1.12, 0.03, -0.3], [stesa + 0.05, -0.6, -0.06], arco(0.1), 0.95);
      occhio = V(0.3, 1.75, 4.7); mira = V(0, opz.largo ? 0.42 : 0.12, 0);
    }
    if (g === "detective") {
      // Cinque dorsi e una Dama: la lente è vetro, e ingrandisce davvero.
      for (const [i, x] of [-1.36, -0.68, 0.68, 1.36].entries()) await metti(null, [x, 0.006 + i * 0.004, -0.34 + Math.abs(x) * 0.12], [stesa, -x * 0.13, 0], arco(0.03));
      await metti("QH", [0, 0.03, -0.32], [stesa, 0, 0], arco(0.02), 1.1);
      const lente = new THREE.Group(), anello = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.045, 24, 120), oro), vetro = new THREE.Mesh(new THREE.SphereGeometry(0.5, 96, 64), new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0, transmission: 1, ior: 1.42 }));
      vetro.scale.z = 0.2; const collo = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.2, 32), oro); collo.position.y = -0.62; const manico = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.62, 12, 32), new THREE.MeshPhysicalMaterial({ color: "#24110a", roughness: 0.22, clearcoat: 1 })); manico.position.y = -1.05;
      lente.add(anello, vetro, collo, manico); lente.rotation.order = "YXZ"; lente.rotation.set(stesa + 0.18, 0.62, 0); lente.position.set(0.02, 0.5, -0.2); s.add(lente);
      occhio = V(0.05, 3.5, 2.7); mira = V(0.05, 0, opz.largo ? -0.05 : 0.16);
    }
    if (g === "scalata") {
      // Una scala di mazzi, e in cima la picca d'oro.
      const passi = ["2C", "4D", "7H", "TS", "AS"];
      for (let i = 0; i < 5; i++) {
        const alti = 10 + i * 34, x = -0.98 + i * 0.47, z = 0.86 - i * 0.44, a = -0.06 + i * 0.05;
        for (let j = 0; j < alti; j++) { const k = await metti(j === alti - 1 ? passi[i] : null, [x + Math.sin(j * 3.1 + i) * 0.006, 0.004 + j * 0.0075, z + Math.cos(j * 5.7) * 0.006], [stesa, a + Math.sin(j * 7.3) * 0.02, 0]); void k; }
        if (i === 4) { const m = new THREE.Mesh(M.scolpisci(THREE, SVGLoader, M.TRACCIATI.spade, { lato: 0.78, mezzo: 2.1, raggio: 1.7, cupola: 1.1, n: 120 }), oro); m.geometry.computeBoundingBox(); m.position.set(x, alti * 0.0075 - m.geometry.boundingBox.min.y - 0.005, z); m.rotation.y = -0.3; s.add(m); }
      }
      occhio = V(-1.0, 2.5, 4.7); mira = V(0.02, opz.largo ? 0.66 : 0.5, 0);
    }
    const lontano = opz.largo ? { finale: 0.92, affondali: 1.1, detective: 1.02, scalata: 1.42 }[g] : { finale: 1.3, affondali: 1.24, detective: 1.28, scalata: 1.3 }[g]; c.position.copy(occhio).sub(mira).multiplyScalar(lontano).add(mira); c.lookAt(mira);
    c.focusDistance = c.position.distanceTo(V(0, g === "finale" ? 0.6 : 0.4, 0.1)); c.updateProjectionMatrix();
    s.add(luce(THREE, 1.5, 1.5, "#ffe2b4", 30, [-1.6, 4.2, 2.2], [0, 0.2, 0]), luce(THREE, 0.5, 2.4, "#9cc4ff", 10, [3.6, 1.6, -1.4], [0, 0.4, 0]), luce(THREE, 2.4, 0.5, "#ff9d45", 11, [-3.0, 1.4, -2.4], [0, 0.3, 0]));
    return { scena: s, camera: c, esposizione: 1.05 };
  },
};

const METALLI = {
  oro: { metallo: "#e0a93f", campo: "#0d4a31" }, argento: { metallo: "#cfd4d8", campo: "#123a7a" }, bronzo: { metallo: "#b87445", campo: "#5b1a1c" },
  /** Non ancora vinta: lo stampo in legno scuro, da riempire. */
  grezza: { metallo: "#6d6a60", campo: "#4c4a43", ruvido: 0.75, opaco: true },
};
function medaglia(THREE, SVGLoader, M, { icona, tratto = 0, metallo = "oro", giro = [-0.16, -0.34, 0.03], scala = 0.56, campo }) {
  const t = METALLI[metallo], k = new THREE.Group();
  const met = new THREE.MeshPhysicalMaterial({ color: t.metallo, metalness: t.opaco ? 0 : 1, roughness: t.ruvido ?? 0.2 });
  const smalto = new THREE.MeshPhysicalMaterial({ color: campo ?? t.campo, roughness: t.opaco ? 0.9 : 0.24, ior: 1.42 });
  // Profilo tornito: labbro tondo, gola, campo incavato.
  const pr = [[0, 0.02], [0.63, 0.02], [0.645, 0.035], [0.655, 0.075], [0.675, 0.092], [0.70, 0.092], [0.715, 0.08], [0.725, 0.075], [0.80, 0.075], [0.83, 0.066], [0.85, 0.045], [0.857, 0.015], [0.857, -0.05], [0.84, -0.08], [0, -0.08]].map(([x, y]) => new THREE.Vector2(x, y)).reverse();
  const curva = new THREE.LatheGeometry(pr, 128); curva.rotateX(Math.PI / 2); k.add(new THREE.Mesh(curva, met));
  const disco = new THREE.CircleGeometry(0.632, 96); disco.translate(0, 0, 0.0215); k.add(new THREE.Mesh(disco, smalto));
  // Perline sul giro, come sulle monete vere.
  const perla = new THREE.SphereGeometry(0.0155, 10, 7); for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2, m = new THREE.Mesh(perla, met); m.position.set(Math.cos(a) * 0.763, Math.sin(a) * 0.763, 0.078); k.add(m); }
  if (icona) { const g = M.scolpisci(THREE, SVGLoader, icona, { lato: scala * 1.6, mezzo: tratto ? 1.5 : 1.7, raggio: tratto ? Math.min(1, tratto * 0.95) : 0.9, cupola: tratto ? 0 : 0.8, tratto, n: 110 }); const m = new THREE.Mesh(g, met); m.position.z = 0.03; k.add(m); }
  k.rotation.set(...giro); return k;
}
export { ambiente, luce, SMALTO };
