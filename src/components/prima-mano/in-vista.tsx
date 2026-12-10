"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Porta in vista il pulsante che fa proseguire, appena compare.
 *
 * Dopo una risposta la spiegazione e «Continua» nascevano sotto il bordo dello
 * schermo: al telefono si vedeva la risposta colorarsi e basta, e per andare
 * avanti bisognava indovinare di dover scorrere (controllo da ospite del
 * 10/12/2026). Chi è distratto o usa una mano sola si ferma lì.
 *
 * `block: "end"` appoggia il pulsante al fondo dello schermo, così sopra resta
 * visibile la spiegazione appena arrivata. Il ritardo aspetta che l'animazione
 * d'ingresso abbia dato al pulsante la sua altezza.
 */
export function InVista({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const fermo = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const id = setTimeout(() => {
      ref.current?.scrollIntoView({ behavior: fermo ? "auto" : "smooth", block: "end" });
    }, 450);
    return () => clearTimeout(id);
  }, []);
  return (
    <div ref={ref} className="scroll-mb-6">
      {children}
    </div>
  );
}
