"use client";

import { PartitaAlTavolo } from "@/components/bridge/partita-al-tavolo";
import type { Smazzata } from "@/lib/catalog";
import { useTournamentHand } from "../_use-tournament-hand";
import type { HandResult } from "../_types";
import { useT } from "@/contexts/traduzioni-provider";

/** Una singola mano del torneo: tavolo di bridge, contratto e esito. */
export function SingleHandView({
  smazzata,
  handNumber,
  totalHands,
  handResults,
  onFinish,
  onBack,
}: {
  smazzata: Smazzata;
  handNumber: number;
  totalHands: number;
  handResults: HandResult[];
  onFinish: (tricksMade: number, result: number) => void;
  onBack: () => void;
}) {
  const t = useT();
  const { game } = useTournamentHand({ smazzata, onFinish });

  return (
    <PartitaAlTavolo
      game={game}
      mano={smazzata}
      soloUltima
      reclamo={false}
      indietro={onBack}
      etichettaIndietro={t("Torna al torneo")}
      occhiello={`${t("Torneo")} · ${t("Mano {n} di {m}", { n: handNumber, m: totalHands })}`}
      titolo={t(smazzata.title)}
      inizio={t("Gioca la mano {n}", { n: handNumber })}
      prima={
        <div className="flex justify-center gap-1.5" aria-hidden="true">
          {Array.from({ length: totalHands }, (_, i) => (
            <span
              key={i}
              className={`h-2 max-w-10 flex-1 rounded-full ${
                i < handNumber - 1
                  ? handResults[i]?.result >= 0 ? "bg-[#ffd873]" : "bg-[#ff8a7a]"
                  : i === handNumber - 1 ? "bg-white lg:bg-primary" : "bg-white/25 lg:bg-muted"
              }`}
            />
          ))}
        </div>
      }
      // Alla mano dopo ci porta la pagina, da sola.
      notaFine={handNumber < totalHands ? t("Passaggio alla prossima mano...") : t("Calcolo risultati finali...")}
    />
  );
}
