"use client";

import type { ReactNode } from "react";
import { Check, X } from "lucide-react";
import { TestoSemi } from "@/components/bridge/testo-semi";

/** Com'è andata e perché, sotto il tavolo: la stessa lavagnetta degli esercizi brevi. */
export function Esito({ bene, titolo, destra, testo, children }: { bene: boolean; titolo: string; destra?: ReactNode; testo?: string; children?: ReactNode }) {
  return (
    <div role="status" className="overflow-y-auto rounded-xl bg-card p-3 text-foreground max-lg:max-h-[34dvh] lg:border lg:border-border lg:p-4">
      <p className={`flex items-center gap-2 text-lg font-bold ${bene ? "text-emerald-700 dark:text-emerald-300" : "text-red-700 dark:text-red-300"}`}>
        {bene ? <Check className="h-6 w-6 shrink-0" aria-hidden="true" /> : <X className="h-6 w-6 shrink-0" aria-hidden="true" />}
        <span className="min-w-0 flex-1 text-balance leading-tight">{titolo}</span>
        {destra}
      </p>
      {testo && <p className="mt-1 text-pretty text-base leading-snug"><TestoSemi testo={testo} /></p>}
      {children}
    </div>
  );
}

/** I comandi sotto il tavolo: due o tre, larghi uguali, sotto il pollice. */
export function Comandi({ voci }: { voci: { testo: string; icona: ReactNode; onClick: () => void; spento?: boolean }[] }) {
  return (
    <div className="flex items-stretch justify-around gap-1">
      {voci.map((v) => (
        <button
          key={v.testo}
          type="button"
          onClick={v.onClick}
          disabled={v.spento}
          className="flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-center text-[13px] font-semibold leading-tight transition-colors hover:bg-current/10 disabled:opacity-45 [&_svg]:h-5 [&_svg]:w-5"
        >
          <span aria-hidden="true">{v.icona}</span>
          {v.testo}
        </button>
      ))}
    </div>
  );
}
