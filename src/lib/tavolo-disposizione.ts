/**
 * Dove sta ogni carta sul tavolo, dato lo spazio che c'è.
 *
 * Funzione pura: dal telefono in piedi al computer, cambia solo la misura.
 * Il tavolo disegna le carte come elementi con la loro identità e le sposta
 * con una trasformazione: per questo servono le coordinate, e non delle
 * scatole annidate. Una carta che passa dalla mano alla presa è lo stesso
 * elemento che cambia posto, quindi vola davvero.
 *
 * Coordinate: `x` e `y` sono il centro della carta, in pixel del tavolo.
 */

export type Posto = "north" | "east" | "south" | "west";

/** Quante carte e come si mostrano. `colonne`: quante carte per ogni seme, nell'ordine a video. */
export interface ManoDaDisporre {
  coperta: boolean;
  /** Il morto: a colonne se sta sopra o sotto, a righe se sta di lato. */
  morto: boolean;
  semi: number[];
}

export interface PostoCarta {
  x: number;
  y: number;
  rot: number;
  scala: number;
  z: number;
}

export interface Disposizione {
  /** Larghezza della carta a scala 1; l'altezza è `larghezza * RAPPORTO`. */
  carta: number;
  mani: Record<Posto, PostoCarta[]>;
  presa: Record<Posto, PostoCarta>;
  /** Lo spazio della fila delle prese, davanti a chi sta in basso: vedi `filaPrese`. */
  fila: { da: number; a: number; y: number };
  /** Fuori dal tavolo, dalla parte di ogni giocatore: lì tornano le carte degli altri. */
  fuori: Record<Posto, PostoCarta>;
  /** Le due quote libere fra il morto e la mano: lì stanno presa e messaggi. */
  sopra: number;
  sotto: number;
  /** Distanza fra una carta e l'altra nella mano in basso. */
  passo: number;
}

export const RAPPORTO = 92 / 64;
const SCALA_PRESA = 0.34;
const totale = (m: ManoDaDisporre) => m.semi.reduce((a, b) => a + b, 0);
const limita = (min: number, v: number, max: number) => Math.max(min, Math.min(max, v));

export function disposizioneTavolo(larghezza: number, altezza: number, mani: Record<Posto, ManoDaDisporre>): Disposizione {
  const L = larghezza;
  const A = altezza;
  const carta = limita(38, Math.min(L * 0.165, A * 0.135), 104);
  const k = carta / 64;
  const h = carta * RAPPORTO;
  const etichetta = 24;
  // Dove c'è altezza (il telefono in piedi) morto e presa crescono.
  const inPiedi = A > L * 1.45;
  const scalaMorto = inPiedi ? 0.92 : 0.8;
  const out: Record<Posto, PostoCarta[]> = { north: [], east: [], south: [], west: [] };

  /** Le colonne del morto, dall'alto (`verso` 1) o appoggiate in basso (−1). */
  const colonne = (m: ManoDaDisporre, scala: number, alto: number, tetto: number) => {
    const piu = Math.max(1, ...m.semi);
    const striscia = Math.min(30 * k, piu > 1 ? (tetto - h * scala) / (piu - 1) : 30 * k);
    const n = Math.max(1, m.semi.length);
    const largo = Math.min(carta * 1.35, (L - carta * scala - 16) / Math.max(1, n - 1));
    const posti: PostoCarta[] = [];
    m.semi.forEach((quante, col) => {
      for (let i = 0; i < quante; i++) {
        posti.push({
          x: L / 2 + (col - (n - 1) / 2) * largo,
          y: alto + (h * scala) / 2 + i * striscia,
          rot: 0,
          scala,
          z: 20 + i,
        });
      }
    });
    return { posti, altezza: h * scala + (piu - 1) * striscia };
  };

  // ── In basso: la mano di chi gioca ──
  const sud = mani.south;
  const nS = totale(sud);
  let passo = 0;
  let sotto = A - etichetta;
  if (sud.morto && !sud.coperta) {
    const c = colonne(sud, scalaMorto, 0, A * 0.36);
    const alto = A - etichetta - c.altezza;
    out.south = c.posti.map((p) => ({ ...p, y: p.y + alto }));
    sotto = alto;
  } else if (nS > 0) {
    passo = Math.min(carta * 0.7, (L - carta - 12 * k) / Math.max(1, nS - 1));
    const meta = (nS - 1) / 2;
    // L'arco: le carte ai lati scendono e ruotano. Con poche carte si apre meno.
    const freccia = Math.min(h * 0.24, meta * meta * 0.55 * k);
    const giro = Math.min(1.5, 9 / Math.max(1, meta));
    const yBase = A - etichetta - h / 2 - freccia - 2;
    for (let i = 0; i < nS; i++) {
      const d = i - meta;
      out.south.push({
        x: L / 2 + d * passo,
        y: yBase + (meta > 0 ? (d / meta) ** 2 * freccia : 0),
        rot: d * giro,
        scala: 1,
        z: 20 + i,
      });
    }
    sotto = yBase - h / 2;
  }

  // ── In alto: di solito il morto ──
  const nord = mani.north;
  const nN = totale(nord);
  let sopra = etichetta;
  if (nord.coperta) {
    const p = Math.min(16 * k, (L * 0.5) / Math.max(1, nN - 1));
    const scala = 0.6;
    for (let i = 0; i < nN; i++)
      out.north.push({ x: L / 2 + (i - (nN - 1) / 2) * p, y: etichetta + h * scala * 0.5, rot: 0, scala, z: 10 + i });
    if (nN > 0) sopra = etichetta + h * scala;
  } else if (nord.morto) {
    const c = colonne(nord, scalaMorto, etichetta, A * 0.4);
    out.north = c.posti;
    if (nN > 0) sopra = etichetta + c.altezza;
  } else if (nN > 0) {
    const scala = 0.86;
    const p = Math.min(carta * 0.62, (L - carta * scala - 20) / Math.max(1, nN - 1));
    for (let i = 0; i < nN; i++)
      out.north.push({ x: L / 2 + (i - (nN - 1) / 2) * p, y: etichetta + (h * scala) / 2, rot: 0, scala, z: 20 + i });
    sopra = etichetta + h * scala;
  }

  // ── Ai lati ──
  const meta = (sopra + sotto) / 2;
  // A carte tutte scoperte le due mani di lato si stringono: in mezzo ci deve stare la presa.
  const scoperti = [mani.west, mani.east].every((m) => !m.coperta && totale(m) > 0);
  let sinistra = 0;
  let destra = L;
  for (const posto of ["west", "east"] as const) {
    const m = mani[posto];
    const n = totale(m);
    const verso = posto === "west" ? 1 : -1;
    const bordo = posto === "west" ? 0 : L;
    if (n === 0) continue;
    if (m.coperta) {
      const scala = L < 560 ? 0.62 : 0.72;
      // Sul telefono metà del mazzetto resta fuori: basta a dire «ha le carte».
      const dentro = L < 560 ? 0.22 : 0.62;
      const p = Math.min(7 * k, Math.max(0, sotto - sopra - etichetta - 8 - carta * scala) / Math.max(1, n - 1));
      for (let i = 0; i < n; i++)
        out[posto].push({ x: bordo + verso * h * scala * (dentro - 0.02), y: meta + etichetta / 2 + (i - (n - 1) / 2) * p, rot: 90, scala, z: 5 + i });
      const occupa = h * scala * (dentro + 0.5);
      if (posto === "west") sinistra = occupa;
      else destra = L - occupa;
    } else {
      // Scoperto di lato (il morto quando si difende): una riga per seme.
      const righe = m.semi.length;
      // Con le due mani scoperte si tiene il posto dell'etichetta, e se non c'è altezza
      // le carte rimpiccioliscono: di ogni riga si deve leggere l'angolo.
      const testa = scoperti ? etichetta + 4 : 0;
      const spazio = sotto - sopra - 16 - testa;
      const intera = L < 560 ? 0.74 : 0.8;
      const scala = scoperti ? limita(0.5, spazio / (h * (1 + 0.46 * (righe - 1))), intera) : intera;
      const w = carta * scala;
      const piu = Math.max(1, ...m.semi);
      const stretto = Math.min(24 * k * scala + 2, (L * (scoperti ? 0.34 : 0.44) - w) / Math.max(1, piu - 1));
      const alto = Math.min(h * scala * 0.56, (spazio - h * scala) / Math.max(1, righe - 1));
      const cima = meta + testa / 2 - (alto * (righe - 1)) / 2;
      const inizio = posto === "west" ? 8 + w / 2 : L - 8 - w / 2 - stretto * (piu - 1);
      m.semi.forEach((quante, r) => {
        for (let i = 0; i < quante; i++)
          out[posto].push({ x: inizio + i * stretto, y: cima + r * alto, rot: 0, scala, z: 20 + r * 14 + i });
      });
      const occupa = 8 + w + stretto * (piu - 1);
      if (posto === "west") sinistra = occupa;
      else destra = L - occupa;
    }
  }

  // ── Al centro: la presa ──
  const cx = (sinistra + destra) / 2;
  const libero = sotto - sopra - 30;
  const dy = limita(h * 0.2, (libero - h) / 2, h * 0.52);
  const dx = limita(carta * 0.45, (destra - sinistra - carta) / 2, carta * 0.78);
  const cy = (sopra + sotto - 26) / 2;
  const piena = inPiedi ? 1.12 : 1;
  const scala = scoperti ? limita(0.7, dx / (carta * 0.68), piena) : piena;
  const posa = (x: number, y: number, rot: number): PostoCarta => ({ x, y, rot, scala, z: 100 });
  const presa = {
    north: posa(cx, cy - dy, -2),
    east: posa(cx + dx, cy, 3),
    south: posa(cx, cy + dy, 1),
    west: posa(cx - dx, cy, -4),
  };

  // ── Le prese giocate: sopra la riga del messaggio ──
  // Con poca altezza, o tanta larghezza, fra i mazzi dei lati e non sotto.
  const accanto = L >= 560 || sotto - sopra < 260;
  const fila = {
    da: accanto ? sinistra + 14 : 8,
    a: accanto ? destra - 14 : L - 8,
    y: sotto - 38 - (h * SCALA_PRESA) / 2,
  };
  const via = (x: number, y: number): PostoCarta => ({ x, y, rot: 0, scala: 0.6, z: 90 });
  const fuori = { north: via(L / 2, -h), east: via(L + h, cy), south: via(L / 2, A + h), west: via(-h, cy) };

  return { carta, mani: out, presa, fila, fuori, sopra, sotto, passo };
}

/**
 * Le prese in fila come nel duplicato, da sinistra a destra: in piedi quelle
 * vinte, sdraiate quelle perse. Ogni carta prende lo spazio della sua forma,
 * se no fra carte sovrapposte il verso non si legge. Il passo è lo stesso
 * dalla prima alla tredicesima: la fila cresce e non si sposta.
 */
export function filaPrese({ carta, fila }: Pick<Disposizione, "carta" | "fila">, esiti: boolean[]): PostoCarta[] {
  const corto = carta * SCALA_PRESA;
  const lungo = corto * RAPPORTO;
  const stretta = Math.min(0.88, (fila.a - fila.da) / (13 * lungo));
  let bordo = fila.da;
  return esiti.map((vinta, i) => {
    const largo = vinta ? corto : lungo;
    const x = bordo + largo / 2;
    bordo += largo * stretta;
    return { x, y: fila.y, rot: vinta ? 0 : 90, scala: SCALA_PRESA, z: 2 + i };
  });
}
