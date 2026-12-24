import * as THREE from "three";
import { ambiente } from "@/lib/tre/mondo";

/**
 * Un oggetto solo, che si gira col dito. È la parte con three.js dentro:
 * si carica in differita da `OggettoGirevole`, mai nel pacchetto della pagina.
 */
export interface OpzioniScena {
  costruisci: () => Promise<THREE.Object3D>;
  /** Distanza della camera: più è piccola, più l'oggetto è grande. */
  distanza?: number;
  esposizione?: number;
  /** Con «riduci movimento» non si muove da solo; a mano sì. */
  fermo?: boolean;
  suPronto?: () => void;
}
export interface Scena { gira: () => void; chiudi: () => void }

export async function avviaScena(tela: HTMLCanvasElement, { costruisci, distanza = 3, esposizione = 1.05, fermo = false, suPronto }: OpzioniScena): Promise<Scena> {
  const r = new THREE.WebGLRenderer({ canvas: tela, antialias: true, alpha: true, powerPreference: "low-power" });
  // «Neutral» tiene bianco il cartoncino e rossi i cuori; ACES li ingrigiva.
  r.toneMapping = THREE.NeutralToneMapping;
  r.toneMappingExposure = esposizione;
  const scena = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(r);
  const cielo = ambiente(1.35, ["#6f7d77", "#2a332f"]);
  const luce = pmrem.fromEquirectangular(cielo);
  cielo.dispose();
  pmrem.dispose();
  scena.environment = luce.texture;
  const chiave = new THREE.DirectionalLight("#fff4e4", 2.2);
  // Da destra: l'ultima carta del ventaglio fa ombra su quelle dietro.
  chiave.position.set(2.2, 2.6, 3.4);
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  chiave.castShadow = true;
  chiave.shadow.mapSize.set(1024, 1024);
  Object.assign(chiave.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, near: 1, far: 9 });
  chiave.shadow.radius = 5;
  chiave.shadow.bias = -0.0008;
  chiave.shadow.normalBias = 0.004;
  scena.add(chiave);
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 30);
  camera.position.z = distanza;

  const oggetto = await costruisci();
  oggetto.traverse((o) => { o.castShadow = o.receiveShadow = true; });
  const perno = new THREE.Group();
  perno.add(oggetto);
  scena.add(perno);

  let vivo = true, visibile = true, quadro = 0, prima = 0, tempo = 0;
  let preso = false, x0 = 0, y0 = 0, mosso = 0;
  // Dove sta (giro, inclina) e dove vuole andare: una molla li insegue.
  let giro = fermo ? 0 : -2.4, vGiro = 0, meta = 0, inclina = 0, metaIncl = 0;

  const misura = () => {
    const { clientWidth: w, clientHeight: h } = tela;
    if (!w || !h) return;
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const disegna = (ora: number) => {
    quadro = 0;
    if (!vivo || !visibile) return;
    const dt = Math.min(0.033, (ora - prima) / 1000 || 0.016);
    prima = ora;
    tempo += dt;
    if (!preso) {
      vGiro += ((meta - giro) * 34 - vGiro * 7.5) * dt;
      giro += vGiro * dt;
      inclina += (metaIncl - inclina) * Math.min(1, dt * 7);
    }
    const onda = fermo ? 0 : 1;
    perno.rotation.set(inclina - 0.06 + onda * Math.sin(tempo * 0.9) * 0.07, giro + onda * Math.sin(tempo * 0.7) * 0.3, 0);
    perno.position.y = onda * Math.sin(tempo * 1.1) * 0.012;
    r.render(scena, camera);
    // Fermo e assestato: si smette di disegnare, la batteria ringrazia.
    if (!fermo || preso || Math.abs(meta - giro) > 0.002 || Math.abs(vGiro) > 0.01 || Math.abs(metaIncl - inclina) > 0.002) riparti();
  };
  const riparti = () => { if (!quadro && vivo && visibile) quadro = requestAnimationFrame(disegna); };

  const giu = (e: PointerEvent) => { preso = true; mosso = 0; x0 = e.clientX; y0 = e.clientY; vGiro = 0; tela.setPointerCapture(e.pointerId); riparti(); };
  const muovi = (e: PointerEvent) => {
    if (!preso) return;
    const dx = e.clientX - x0, dy = e.clientY - y0;
    x0 = e.clientX; y0 = e.clientY;
    mosso += Math.abs(dx) + Math.abs(dy);
    giro += dx * 0.011;
    vGiro = vGiro * 0.5 + dx * 0.33;
    inclina = Math.max(-0.7, Math.min(0.7, inclina + dy * 0.006));
  };
  const su = () => {
    if (!preso) return;
    preso = false;
    // Un tocco gira dall'altra parte; un trascinamento si ferma sulla faccia
    // verso cui lo si è lanciato.
    meta = mosso < 6 ? meta + Math.PI : Math.round((giro + vGiro * 0.22) / Math.PI) * Math.PI;
    metaIncl = 0;
    riparti();
  };
  tela.addEventListener("pointerdown", giu);
  tela.addEventListener("pointermove", muovi);
  tela.addEventListener("pointerup", su);
  tela.addEventListener("pointercancel", su);
  const occhio = new IntersectionObserver(([v]) => { visibile = v.isIntersecting && !document.hidden; riparti(); });
  occhio.observe(tela);
  const scheda = () => { visibile = !document.hidden; riparti(); };
  document.addEventListener("visibilitychange", scheda);
  const metro = new ResizeObserver(() => { misura(); riparti(); });
  metro.observe(tela);
  misura();
  await r.compileAsync(scena, camera);
  if (vivo) { r.render(scena, camera); suPronto?.(); riparti(); }

  return {
    gira: () => { meta += Math.PI; riparti(); },
    chiudi: () => {
      vivo = false;
      cancelAnimationFrame(quadro);
      occhio.disconnect();
      metro.disconnect();
      document.removeEventListener("visibilitychange", scheda);
      tela.removeEventListener("pointerdown", giu);
      tela.removeEventListener("pointermove", muovi);
      tela.removeEventListener("pointerup", su);
      tela.removeEventListener("pointercancel", su);
      scena.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        for (const mat of [m.material].flat()) { (mat as THREE.MeshStandardMaterial | undefined)?.map?.dispose(); mat?.dispose(); }
      });
      chiave.shadow.dispose();
      luce.dispose();
      r.dispose();
    },
  };
}
