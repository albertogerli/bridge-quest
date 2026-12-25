"use client";

import { Check } from "lucide-react";
import Link from "@/components/link";
import { Gettone, type NomeGettone } from "@/components/tre/gettone";
import { useT } from "@/contexts/traduzioni-provider";

export interface Voce {
  href: string;
  titolo: string;
  descrizione: string;
  icona: NomeGettone;
  /** Sotto il nome: i punti in palio. */
  etichetta?: string;
  fatta?: boolean;
}

/** Due colonne finché i nomi ci stanno: con il testo ingrandito su un telefono stretto diventa una. */
export function Gruppo({ titolo, voci }: { titolo: string; voci: Voce[] }) {
  return (
    <section className="mt-8 lg:mt-12">
      <h2 className="mb-2 font-display text-2xl font-bold">{titolo}</h2>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(9.9rem,1fr))] gap-2 sm:grid-cols-2 lg:grid-cols-3 lg:gap-3">
        {voci.map((v) => <Tessera key={v.href} voce={v} />)}
      </div>
    </section>
  );
}

/** Sul telefono icona e nome; la riga che spiega compare dove c'è spazio, e a chi usa lo screen reader. */
function Tessera({ voce }: { voce: Voce }) {
  const t = useT();
  return (
    <Link
      href={voce.href}
      className="group flex min-h-20 items-center gap-2 rounded-2xl border border-border bg-card p-2 shadow-sm transition-[transform,border-color] hover:border-primary/40 active:scale-[0.98] lg:gap-4 lg:p-4"
    >
      <span className="relative shrink-0 transition-transform duration-200 ease-out group-hover:-translate-y-0.5 group-hover:-rotate-3 motion-reduce:transition-none">
        <Gettone nome={voce.icona} className="size-[48px] lg:size-18" />
        {voce.fatta && (
          <span className="absolute -bottom-1 -right-1 flex size-6 items-center justify-center rounded-full bg-emerald-700 text-white ring-2 ring-card" aria-hidden="true">
            <Check className="size-4" />
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold leading-tight text-foreground text-balance lg:text-lg">{voce.titolo}</span>
        {voce.fatta && <span className="block text-sm text-emerald-700 dark:text-emerald-400">{t("Fatta")}</span>}
        {voce.etichetta && <span className="block text-sm text-muted-foreground tabular-nums">{voce.etichetta}</span>}
        <span className="mt-0.5 hidden text-sm text-muted-foreground text-pretty lg:block">{voce.descrizione}</span>
      </span>
    </Link>
  );
}
