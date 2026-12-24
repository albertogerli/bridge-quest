"use client";

import { useCallback } from "react";
import Image from "next/image";
import { OggettoGirevole } from "./oggetto-girevole";

/** Un ventaglio di carte in 3D da girare col dito. Senza 3D restano le carte ferme. */
export function VentaglioVivo({ facce, etichetta, className = "" }: { facce: string[]; etichetta: string; className?: string }) {
  const chiave = facce.join(" ");
  const costruisci = useCallback(() => import("@/lib/tre/oggetti").then((m) => m.ventaglioDi(chiave.split(" "))), [chiave]);
  const n = facce.length;
  return (
    <OggettoGirevole
      costruisci={costruisci}
      etichetta={etichetta}
      distanza={3.15}
      className={className}
      riserva={
        <span className="relative block h-[74%] aspect-[48/69]" style={{ scale: 1 - (n - 1) * 0.055 }}>
          {facce.map((f, i) => (
            <Image key={f} src={f} alt="" width={480} height={690} priority unoptimized className="absolute inset-0 h-full w-full rounded-[6%] shadow-lg" style={{ transformOrigin: "50% 155%", rotate: `${((n - 1) / 2 - (n - 1 - i)) * 9.7}deg` }} />
          ))}
        </span>
      }
    />
  );
}
