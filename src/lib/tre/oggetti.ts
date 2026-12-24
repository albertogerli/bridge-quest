import * as THREE from "three";
import { carta, medaglia, type DisegnoMedaglia } from "./mondo";
import DISEGNI from "./medaglie.json";

/** Gli oggetti che il sito mostra dal vivo. Porta con sé three.js: importare solo in differita. */
async function immagine(url: string) {
  const t = await new THREE.TextureLoader().loadAsync(url);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Un ventaglio di carte appena incurvate; l'ultima sta davanti e dritta. */
export async function ventaglioDi(facce: string[]): Promise<THREE.Object3D> {
  const [retro, ...fronti] = await Promise.all(["/3d/carte/dorso.webp", ...facce].map(immagine));
  const g = new THREE.Group(), n = fronti.length, PERNO = -1.5;
  fronti.forEach((f, i) => {
    const c = carta(f, retro, (x, y) => 0.07 * x * x - 0.02 * y * y), braccio = new THREE.Group();
    c.position.y = -PERNO;
    braccio.position.set(0, PERNO, (i - (n - 1) / 2) * 0.05);
    braccio.rotation.z = (n - 1 - i) * 0.17 - (n - 1) * 0.085;
    braccio.add(c);
    g.add(braccio);
  });
  g.scale.setScalar(1 - (n - 1) * 0.055);
  return g;
}

export async function medagliaDi(slug: string, presa: boolean): Promise<THREE.Object3D> {
  const d = (DISEGNI as Record<string, DisegnoMedaglia>)[slug];
  const g = new THREE.Group();
  g.add(medaglia({ ...d, metallo: presa ? d.metallo : "grezza", campo: presa ? d.campo : undefined, giro: [0, 0, 0], fino: 72 }));
  return g;
}
