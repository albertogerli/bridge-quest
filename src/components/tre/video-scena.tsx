"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";

/**
 * Una scena dello studio (`scripts/atelier`) che gira in tondo, dietro a un
 * testo. La fotografia c'è sempre e si vede per prima; il video si scarica
 * solo quando la sezione arriva a schermo, e mai con «riduci movimento» o
 * risparmio dati. Fuori schermo si ferma.
 */
export function VideoScena({ nome, className = "" }: { nome: string; className?: string }) {
  const riduci = useReducedMotion() ?? false;
  const video = useRef<HTMLVideoElement>(null);
  const [parte, setParte] = useState(false);

  useEffect(() => {
    const v = video.current;
    const rete = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (!v || riduci || rete?.saveData) return;
    const occhio = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return v.pause();
      if (!v.src) v.src = `/3d/${nome}-${window.matchMedia("(min-width: 768px)").matches ? "largo" : "alto"}.mp4`;
      // Il browser può rifiutare (batteria scarica): resta la fotografia.
      v.play().catch(() => {});
    }, { rootMargin: "200px" });
    occhio.observe(v);
    return () => occhio.disconnect();
  }, [nome, riduci]);

  return (
    <div className={`overflow-hidden ${className}`} aria-hidden="true">
      <picture>
        <source media="(min-width: 768px)" srcSet={`/3d/${nome}-largo.webp`} />
        <img src={`/3d/${nome}-alto.webp`} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
      </picture>
      <video ref={video} muted loop playsInline preload="none" tabIndex={-1} onPlaying={() => setParte(true)} className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${parte ? "" : "opacity-0"}`} />
    </div>
  );
}
