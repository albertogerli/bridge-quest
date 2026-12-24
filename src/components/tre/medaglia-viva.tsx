"use client";

import { useCallback } from "react";
import Image from "next/image";
import { OggettoGirevole } from "./oggetto-girevole";

export const immagineMedaglia = (slug: string, presa: boolean) => `/3d/medaglie/${slug}${presa ? "" : "-da"}.webp`;

/** Una medaglia in 3D da girare col dito. Senza 3D resta la fotografia. */
export function MedagliaViva({ slug, presa, etichetta, className = "" }: { slug: string; presa: boolean; etichetta: string; className?: string }) {
  const costruisci = useCallback(() => import("@/lib/tre/oggetti").then((m) => m.medagliaDi(slug, presa)), [slug, presa]);
  return (
    <OggettoGirevole
      costruisci={costruisci}
      etichetta={etichetta}
      distanza={5}
      className={className}
      riserva={<Image src={immagineMedaglia(slug, presa)} alt="" width={320} height={320} unoptimized className="size-[84%] object-contain" />}
    />
  );
}
