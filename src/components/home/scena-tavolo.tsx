import type { ReactNode } from "react";
import Image from "next/image";
import { Ventaglio } from "@/components/bridge/ventaglio";
import type { Card } from "@/lib/bridge-engine";

/**
 * La mano da giocare, sul computer: il tavolo di notte a tutta larghezza con le
 * tredici carte grandi. Sul telefono (`lg:hidden`) resta la tessera di chi la usa:
 * qui non c'è la larghezza per una scena.
 */
export function ScenaTavolo({ sopra, titolo, carte, etichetta, children }: {
  sopra: ReactNode;
  titolo: ReactNode;
  carte: Card[] | null;
  etichetta: string;
  /** Sotto le carte: il tasto e quel che serve sapere prima di toccarlo. */
  children: ReactNode;
}) {
  return (
    <section className="relative isolate hidden overflow-hidden rounded-[2rem] bg-panno-scuro px-8 py-9 text-center text-white shadow-2xl lg:block">
      <Image src="/3d/panno-largo.webp" alt="" fill unoptimized className="-z-10 origin-[50%_60%] scale-[1.32] object-cover object-[50%_60%]" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-black/45 via-transparent to-black/40" />
      {/* Il fondo della stanza è nero: dove spuntava sopra il panno sembrava una striscia di troppo. */}
      <div className="absolute inset-x-0 top-0 -z-10 h-1/2 bg-gradient-to-b from-[#0e1610] from-25% to-transparent" />
      <p className="text-lg font-semibold text-white/90">{sopra}</p>
      <h2 className="mt-1 font-display text-5xl font-bold text-balance">{titolo}</h2>
      <div className="mt-7 drop-shadow-[0_24px_30px_rgb(0_0_0/0.55)]"><Ventaglio carte={carte} larghezza={116} etichetta={etichetta} /></div>
      <div className="mt-5 flex items-center justify-center gap-7">{children}</div>
    </section>
  );
}

/** Il tasto bianco della scena. */
export const TASTO_SCENA = "flex h-15 shrink-0 items-center gap-2 rounded-full bg-white px-10 text-xl font-bold text-[#0a3f2b] shadow-2xl transition-transform hover:scale-[1.03] active:scale-[0.98] motion-reduce:transition-none";
