"use client";

import type { VoceLicita } from "@/lib/stampa-mano";
import { SuitSymbol } from "@/components/bridge/suit-symbol";
import { useT } from "@/contexts/traduzioni-provider";
import { useTestoSA } from "@/hooks/use-testo-sa";

/**
 * Una dichiarazione su carta: per esteso, perché il foglio lo legge chi sta
 * imparando. Colori fissi e niente animazione — si stampa su bianco, e quella
 * del tavolo (`BiddingPanel`) entra una casella alla volta.
 */
export function Dichiarazione({ voce }: { voce: VoceLicita }) {
  const t = useT();
  const sa = useTestoSA();
  switch (voce.tipo) {
    case "vuota":
      return <span className="text-[#b9b3a6]">—</span>;
    case "passo":
      return <span className="text-[#5b6478]">{t("Passo")}</span>;
    case "contro":
      return <span className="font-bold text-[#B91C1C]">{t("Contro")}</span>;
    case "surcontro":
      return <span className="font-bold text-[#003DA5]">{t("Surcontro")}</span>;
    case "contratto":
      return voce.seme ? (
        <span className="inline-flex items-center justify-center gap-0.5 font-mono font-bold">
          {voce.livello}
          <SuitSymbol suit={voce.seme} size="xs" />
        </span>
      ) : (
        <span className="font-mono font-bold">{sa(`${voce.livello}NT`)}</span>
      );
    default:
      return <span>{voce.testo}</span>;
  }
}
