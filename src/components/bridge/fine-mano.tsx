"use client";

import dynamic from "next/dynamic";
import { ChevronRight, Lightbulb, Star } from "lucide-react";
import Link from "@/components/link";
import { useT } from "@/contexts/traduzioni-provider";

/** I pezzi che si ripetono sotto l'esito di una mano. */

const ShareResult = dynamic(() => import("@/components/bridge/share-result").then((m) => m.ShareResult), { ssr: false });

export const stelleDi = (scarto: number) => (scarto > 0 ? 3 : scarto === 0 ? 2 : scarto === -1 ? 1 : 0);

export function Stelle({ n, su = 3 }: { n: number; su?: number }) {
  const t = useT();
  return (
    <span className="inline-flex gap-1" role="img" aria-label={t("{n} stelle su {m}", { n, m: su })}>
      {Array.from({ length: su }, (_, i) => (
        <Star key={i} className={`h-6 w-6 ${i < n ? "fill-current" : "opacity-40"}`} aria-hidden="true" />
      ))}
    </span>
  );
}

/** I punti guadagnati, sotto l'esito: una riga, sul panno. */
export function PuntiMano({ punti, nome, stelle, su, bonus }: { punti: number; nome: string; stelle?: number; su?: number; bonus?: string }) {
  return (
    <span className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[#ffd873]">
      {stelle !== undefined && <Stelle n={stelle} su={su} />}
      <span className="text-lg font-bold">+{punti} {nome}</span>
      {bonus && <span className="text-sm font-semibold text-white">{bonus}</span>}
    </span>
  );
}

/** Condividi e analizza: gli ultimi due passi, uguali in tutti i giochi. */
export function DopoLaMano({ contratto, risultato, stelle, inDifesa, analisi = true }: {
  contratto: string;
  risultato: { tricksMade: number; tricksNeeded: number; result: number };
  stelle: number;
  inDifesa?: boolean;
  analisi?: boolean;
}) {
  const t = useT();
  return (
    <div className="grid gap-4">
      {analisi && (
        <Link href="/gioca/analisi" className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 transition-shadow hover:shadow-md">
          <span className="min-w-0 flex-1">
            <span className="block text-base font-bold">{t("Analizza la mano")}</span>
            <span className="block text-sm text-muted-foreground">{t("Scopri dove potevi migliorare")}</span>
          </span>
          <ChevronRight className="h-5 w-5 text-primary" aria-hidden="true" />
        </Link>
      )}
      <ShareResult
        contract={contratto}
        tricksMade={risultato.tricksMade}
        tricksNeeded={risultato.tricksNeeded}
        result={risultato.result}
        stars={stelle}
        defended={inDifesa}
      />
    </div>
  );
}

/** Il consiglio del maestro prima di giocare: c'è, ma lo apre chi lo vuole. */
export function ConsiglioPrima({ testo }: { testo: string | null | undefined }) {
  const t = useT();
  if (!testo) return null;
  return (
    <details className="rounded-xl bg-card text-foreground">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 text-base font-semibold [&::-webkit-details-marker]:hidden">
        <Lightbulb className="h-5 w-5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
        {t("Mostra suggerimento")}
      </summary>
      <p className="max-h-[30vh] overflow-y-auto px-4 pb-4 text-base leading-relaxed">{testo}</p>
    </details>
  );
}
