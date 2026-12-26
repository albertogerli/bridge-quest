"use client";

import { useEffect, useRef, useState } from "react";
import { PlayingCard } from "@/components/bridge/playing-card";
import type { Card } from "@/lib/bridge-engine";

/** La mano d'esempio, dove non c'è una mano vera da mostrare. Tredici carte: cinque sono una mano di poker. */
export const MANO_ESEMPIO: Card[] = ([["spade", "AQJ", "10", "4"], ["heart", "K98"], ["club", "AQ75"], ["diamond", "K"]] as const).flatMap(
  ([suit, ...pezzi]) => pezzi.flatMap((p) => (p === "10" ? [p] : [...p])).map((rank) => ({ suit, rank }) as Card),
);

/**
 * Una mano a ventaglio, sul panno. Il componente unico per «mostrare le carte»
 * fuori dal tavolo (home, Gioca, Mano del giorno): dove c'è una mano si
 * disegnano le carte vere, mai una riga di testo come «♠ A 10 5».
 *
 * Lo spazio c'è anche prima che le carte arrivino: niente salti nella pagina.
 * Le carte vanno passate già in ordine (`ordinaManoAlternata`), come al tavolo.
 */
export function Ventaglio({
  carte,
  larghezza = 44,
  etichetta,
}: {
  carte: Card[] | null;
  /** Larghezza di una carta in pixel. */
  larghezza?: number;
  /** Cosa dice uno screen reader: «Le tue carte della prossima mano». */
  etichetta?: string;
}) {
  // Lo spazio che c'è davvero: sul telefono tredici carte con la
  // sovrapposizione di sempre non entrano, e la prima finiva tagliata.
  const box = useRef<HTMLDivElement>(null);
  const [spazio, setSpazio] = useState<number | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const misura = () => setSpazio(el.clientWidth - 48 - larghezza * 0.35);
    misura();
    const ro = new ResizeObserver(misura);
    ro.observe(el);
    return () => ro.disconnect();
  }, [larghezza]);
  const n = carte?.length ?? 0;
  const passoIdeale = larghezza * 0.4;
  const passo = spazio && n > 1 ? Math.min(passoIdeale, (spazio - larghezza) / (n - 1)) : passoIdeale;
  // Girando attorno al polso le carte ai lati escono: quando lo spazio è
  // poco il ventaglio si apre meno, altrimenti la prima finiva tagliata.
  const gradi = passo < passoIdeale ? 1.4 : 2.5;
  const sovrapposizione = Math.round(larghezza - passo);
  return (
    <div
      ref={box}
      // `contain-inline-size`: le carte non contano nella larghezza minima di chi
      // le contiene. Senza, su un telefono stretto con il testo ingrandito il
      // ventaglio allargava la pagina e si misurava su quella larghezza.
      className="flex w-full min-w-0 justify-center overflow-hidden px-6 pt-3 contain-inline-size"
      // Sopra 12px; sotto quanto scendono gli angoli delle carte ai lati, che
      // cresce con la carta: con un margine fisso, da grandi finivano tagliati.
      style={{ height: Math.round(larghezza * 1.45) + 12 + Math.max(12, Math.ceil(larghezza * 0.2)) }}
      aria-hidden={!carte}
      aria-label={carte ? etichetta : undefined}
      role={carte ? "img" : undefined}
    >
      {carte?.map((c, i) => (
        // `inert`: le carte sono pulsanti, ma qui sono un disegno dentro
        // role="img". Senza, axe segnala comandi annidati (nested-interactive)
        // e la tastiera si fermava su tredici carte che non fanno niente.
        <div
          key={`${c.suit}${c.rank}`}
          inert
          className="origin-[50%_150%]"
          style={{ marginLeft: i === 0 ? 0 : -sovrapposizione, transform: `rotate(${(i - (carte.length - 1) / 2) * gradi}deg)` }}
        >
          <PlayingCard card={c} cardWidth={larghezza} angolo noHover />
        </div>
      ))}
    </div>
  );
}
