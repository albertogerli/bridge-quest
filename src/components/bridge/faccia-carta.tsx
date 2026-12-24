import type { CardSuit } from "@/lib/card-labels";

/**
 * IL MAZZO DI BRIDGELAB (24/12/2026): un disegno solo, vettoriale, per tutte
 * le carte del sito — mano, morto, presa, ventagli, giochi.
 *
 * Prima ogni posto aveva la sua carta: rettangoli bianchi con un carattere al
 * centro, il seme preso dal font (che su alcuni Android diventa un'emoji) e il
 * morto fatto di targhette. Qui i semi e le figure sono tracciati nostri.
 * Le figure sono a figura unica e non specchiate, come nei mazzi regionali
 * italiani: su un telefono è il doppio dello spazio per riconoscerle.
 *
 * I colori vengono da `--carta-*` in `globals.css`, così il mazzo a due colori
 * è una riga di CSS e non un secondo disegno.
 */

const TRACCIATI: Record<CardSuit, string> = {
  spade: "M12 1.5C9.2 6.8 2.8 9.8 2.8 15.2a4.8 4.8 0 0 0 8 3.5c-.3 1.6-1 2.9-2.3 3.8h7c-1.3-.9-2-2.2-2.3-3.8a4.8 4.8 0 0 0 8-3.5C21.2 9.8 14.8 6.8 12 1.5z",
  heart: "M12 22C7.4 17.6 2 13.6 2 8.3A5.3 5.3 0 0 1 12 5.9 5.3 5.3 0 0 1 22 8.3C22 13.6 16.600 17.600 12 22z",
  diamond: "M12 1.200 20.300 12 12 22.800 3.700 12z",
  club: "M12 1.700a4.800 4.800 0 0 0-4 7.500 4.800 4.800 0 1 0 2.900 8c-.2 2.200-1 4-2.500 5.100h7.200c-1.500-1.100-2.300-2.900-2.500-5.100a4.800 4.800 0 1 0 2.900-8 4.800 4.800 0 0 0-4-7.500z",
};

export const coloreCarta = (seme: CardSuit) => `var(--carta-${seme})`;

/** Il segno di un seme. Fuori dalle carte prende il colore del testo. */
export function SegnoSeme({ seme, className }: { seme: CardSuit; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d={TRACCIATI[seme]} />
    </svg>
  );
}

const Seme = ({ seme, x, y, lato, fill }: { seme: CardSuit; x: number; y: number; lato: number; fill?: string }) => (
  <path d={TRACCIATI[seme]} transform={`translate(${x} ${y}) scale(${lato / 24})`} fill={fill} />
);

const ORO = "#dba53a";
const ORO_SCURO = "#a8741a";
const PELLE = "#f2cfae";
const INCHIOSTRO = "#17212b";
const AVORIO = "#fffdf6";

/** Mezzo busto in un riquadro 34×62. `currentColor` è il colore del seme. */
function Figura({ rango, seme }: { rango: string; seme: CardSuit }) {
  return (
    <>
      <rect width="34" height="62" rx="4" fill="currentColor" opacity=".13" />
      {rango === "K" && (
        <>
          <path d="M1 62V47q0-9 9-12l7 5 7-5q9 3 9 12v15z" fill="currentColor" />
          <path d="M9 34l8 7 8-7 1 5-9 9-9-9z" fill={AVORIO} />
          <path d="M9 17h16v9q0 12-8 13-8-1-8-13z" fill="#6d4a2f" />
          <path d="M11 16h12v9q0 4-3 4h-6q-3 0-3-4z" fill={PELLE} />
          <path d="M8.500 15 6.500 4l5.500 4.500L17 2l5 6.500L27.500 4l-2 11z" fill={ORO} />
          <path d="M8.500 13.500h17V17h-17z" fill={ORO_SCURO} />
          <path d="M14.500 30.500h5" stroke={PELLE} strokeWidth="1.600" strokeLinecap="round" />
        </>
      )}
      {rango === "Q" && (
        <>
          <path d="M6.500 37Q3 10 17 9.500 31 10 27.500 37z" fill="#8a4a24" />
          <path d="M3 62V49q0-9 10-12h8q10 3 10 12v13z" fill="currentColor" />
          <path d="M14.500 28h5v8l-2.500 4-2.500-4z" fill={PELLE} />
          <path d="M11 20q0-5 6-5t6 5v3q0 7-6 8-6-1-6-8z" fill={PELLE} />
          <path d="M11 37q6 9 12 0" fill="none" stroke={ORO} strokeWidth="2" />
          <path d="M8.500 13 8 6l4.500 3L17 3l4.500 6L26 6l-.5 7q-8.500-4-17 0z" fill={ORO} />
          <path d="M15.200 27.500h3.600" stroke="#b03030" strokeWidth="1.700" strokeLinecap="round" />
        </>
      )}
      {rango === "J" && (
        <>
          <path d="M8 13h18v17q-1.500 2-4 2H12q-2.500 0-4-2z" fill="#b8792c" />
          <path d="M3 62V48q0-8 9-12h10q9 4 9 12v14z" fill="currentColor" />
          <path d="M17 36h5q9 4 9 12v14H17z" fill={ORO} />
          <path d="M11 34h12l1.500 4L17 45l-7.500-7z" fill={AVORIO} />
          <path d="M11.500 15h11v10q0 7-5.500 7.500-5.500-.5-5.500-7.500z" fill={PELLE} />
          <path d="M5 15Q5 5 17 5t12 9q-12-4-24 1z" fill="currentColor" />
          <path d="M23 9q0-7 9-8.500 0 9-9 8.500z" fill={ORO} />
          <path d="M15 28h4" stroke="#9c4a35" strokeWidth="1.500" strokeLinecap="round" />
        </>
      )}
      <circle cx="14.200" cy="21.500" r="1.150" fill={INCHIOSTRO} />
      <circle cx="19.800" cy="21.500" r="1.150" fill={INCHIOSTRO} />
      <Seme seme={seme} x={11} y={48} lato={12} fill={AVORIO} />
    </>
  );
}

export type VarianteCarta =
  /** Valore sopra il seme, a sinistra: la mano a ventaglio. */
  | "angolo"
  /** Valore e seme affiancati in alto: le colonne del morto. */
  | "riga"
  /** Solo valore e seme, grandi e al centro: le carte piccole. */
  | "centro";

/** La faccia di una carta: riempie il riquadro che la contiene (64×92). */
export function FacciaCarta({ seme, rango, variante = "angolo" }: { seme: CardSuit; rango: string; variante?: VarianteCarta }) {
  const figura = rango === "K" || rango === "Q" || rango === "J";
  const dieci = rango === "10";
  const testo = (x: number, y: number, corpo: number, ancora: "middle" | "start") => (
    <text
      x={x}
      y={y}
      fontSize={corpo}
      fontWeight={800}
      textAnchor={ancora}
      fill="currentColor"
      {...(dieci ? { textLength: corpo * 0.9, lengthAdjust: "spacingAndGlyphs" as const } : {})}
    >
      {rango}
    </text>
  );
  return (
    <svg
      viewBox="0 0 64 92"
      className="block h-full w-full select-none font-sans"
      style={{ color: coloreCarta(seme) }}
      aria-hidden="true"
    >
      <rect x=".5" y=".5" width="63" height="91" rx="7" fill="var(--carta-fondo)" stroke="#d9d0bb" />
      {variante === "centro" ? (
        <>
          {testo(32, 45, 46, "middle")}
          <Seme seme={seme} x={15} y={50} lato={34} fill="currentColor" />
        </>
      ) : variante === "riga" ? (
        <>
          {testo(5, 25, 28, "start")}
          <Seme seme={seme} x={dieci ? 33 : 25} y={5} lato={21} fill="currentColor" />
          {figura ? (
            <g transform="translate(31 39) scale(.8)"><Figura rango={rango} seme={seme} /></g>
          ) : (
            <Seme seme={seme} x={24} y={48} lato={36} fill="currentColor" />
          )}
        </>
      ) : (
        <>
          {testo(13.500, 23, 25, "middle")}
          <Seme seme={seme} x={5} y={27} lato={17} fill="currentColor" />
          {figura ? (
            <g transform="translate(26.500 25)"><Figura rango={rango} seme={seme} /></g>
          ) : (
            <Seme seme={seme} x={rango === "A" ? 20 : 24} y={rango === "A" ? 44 : 49} lato={rango === "A" ? 41 : 36} fill="currentColor" />
          )}
        </>
      )}
    </svg>
  );
}

/** Il dorso: cornice avorio, reticolo e i quattro semi. Il colore è quello comprato in negozio. */
export function DorsoCarta({ gradiente, className = "" }: { gradiente: string; className?: string }) {
  return (
    <div className={`h-full w-full rounded-[11%/8%] bg-[#fffdf6] p-[6%] shadow-[inset_0_0_0_1px_#d9d0bb] ${className}`} aria-hidden="true">
      <div className={`h-full w-full overflow-hidden rounded-[8%/6%] bg-gradient-to-br ${gradiente}`}>
        <svg viewBox="0 0 56 84" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <defs>
            <pattern id="bq-dorso" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <path d="M0 0h8M0 0v8" stroke="#fff" strokeOpacity=".28" strokeWidth="1.200" />
            </pattern>
          </defs>
          <rect width="56" height="84" fill="url(#bq-dorso)" />
          <path d="M28 20 46 42 28 64 10 42z" fill="#fffdf6" />
          <g transform="translate(20 34)" fill="#17212b">
            <Seme seme="spade" x={3.500} y={-6} lato={9} />
            <Seme seme="heart" x={11} y={3.500} lato={9} fill="#cf2a2a" />
            <Seme seme="club" x={3.500} y={13} lato={9} />
            <Seme seme="diamond" x={-4} y={3.500} lato={9} fill="#cf2a2a" />
          </g>
        </svg>
      </div>
    </div>
  );
}
