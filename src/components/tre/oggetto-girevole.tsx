"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import type { Object3D } from "three";
import { reportError } from "@/lib/report-error";

/**
 * Un oggetto in 3D da girare col dito, col mouse o con Invio.
 *
 * `riserva` è l'immagine ferma: si vede subito, resta se il 3D non parte
 * (WebGL spento, telefono vecchio, risparmio dati) e sotto non cambia posto
 * quando il 3D arriva. Tutto three.js si carica dopo, solo se serve.
 *
 * `costruisci` va tenuta stabile da chi chiama (`useCallback`): se cambia,
 * l'oggetto si ricostruisce.
 */
export function OggettoGirevole({ costruisci, riserva, etichetta, distanza, esposizione, className = "" }: {
  costruisci: () => Promise<Object3D>;
  riserva: ReactNode;
  etichetta: string;
  distanza?: number;
  esposizione?: number;
  className?: string;
}) {
  const tela = useRef<HTMLCanvasElement>(null);
  const scena = useRef<{ gira: () => void } | null>(null);
  const [pronto, setPronto] = useState(false);
  const fermo = useReducedMotion() ?? false;

  useEffect(() => {
    const c = tela.current;
    if (!c) return;
    const rete = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (rete?.saveData) return;
    let vivo = true;
    let chiudi: (() => void) | undefined;
    const parti = () => {
      import("./scena-oggetto")
        .then(({ avviaScena }) => (vivo ? avviaScena(c, { costruisci, distanza, esposizione, fermo, suPronto: () => vivo && setPronto(true) }) : null))
        .then((s) => {
          if (!s) return;
          if (!vivo) return s.chiudi();
          scena.current = s;
          chiudi = s.chiudi;
        })
        // Senza WebGL resta l'immagine: non è un errore da segnalare.
        .catch((err) => { if (!/webgl/i.test(String(err))) reportError("tre:oggetto", err); });
    };
    // Prima la pagina, poi il 3D.
    const conPausa = typeof window.requestIdleCallback === "function";
    const inattesa = conPausa ? window.requestIdleCallback(parti, { timeout: 1200 }) : Number(setTimeout(parti, 200));
    return () => {
      vivo = false;
      if (conPausa) window.cancelIdleCallback(inattesa);
      else clearTimeout(inattesa);
      scena.current = null;
      chiudi?.();
    };
  }, [costruisci, distanza, esposizione, fermo]);

  return (
    <div className={`relative ${className}`}>
      <div className={`absolute inset-0 flex items-center justify-center transition-opacity duration-300 ${pronto ? "opacity-0" : ""}`} aria-hidden="true">{riserva}</div>
      <canvas
        ref={tela}
        role="button"
        tabIndex={0}
        aria-label={etichetta}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); scena.current?.gira(); } }}
        className={`absolute inset-0 h-full w-full cursor-grab touch-pan-y rounded-2xl outline-none transition-opacity duration-300 focus-visible:ring-4 focus-visible:ring-ring/50 active:cursor-grabbing ${pronto ? "" : "opacity-0"}`}
      />
    </div>
  );
}
