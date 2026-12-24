import { Fragment } from "react";
import { SegnoSeme } from "@/components/bridge/faccia-carta";
import { normalizeSuit } from "@/lib/card-labels";

/**
 * Una frase con i semi disegnati invece che scritti: nei font di sistema «♥»
 * può diventare un'emoji. Sul panno i semi prendono il colore del testo,
 * altrove il loro. Il carattere vero resta per chi legge con uno screen reader
 * e per chi copia la frase.
 */
export function TestoSemi({ testo, panno = false }: { testo: string; panno?: boolean }) {
  return (
    <>
      {testo.replace(/\uFE0F/g, "").split(/([0-9AKQJx]*[♠♥♦♣][0-9AKQJx]*)/).map((pezzo, i) => {
        if (i % 2 === 0) return <Fragment key={i}>{pezzo}</Fragment>;
        // «2♣» e «♠QJ2» non si spezzano a fine riga.
        const [prima, segno, dopo] = pezzo.split(/([♠♥♦♣])/);
        const seme = normalizeSuit(segno)!;
        return (
          <span key={i} className="whitespace-nowrap">
            {prima}
            <span className={panno ? "" : `suit-${seme}`}>
              <SegnoSeme seme={seme} className="inline-block h-[0.95em] w-[0.95em] align-[-0.1em]" />
              <span className="sr-only">{segno}</span>
            </span>
            {dopo}
          </span>
        );
      })}
    </>
  );
}
