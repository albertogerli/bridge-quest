"use client";

import { PuntiMano } from "@/components/bridge/fine-mano";
import { PartitaAlTavolo } from "@/components/bridge/partita-al-tavolo";
import type { ProfileConfig } from "@/hooks/use-profile";
import type { GameResult } from "@/hooks/use-game-results";
import type { Smazzata } from "@/lib/catalog";
import { calcStars, computeDailyXp } from "@/lib/daily-hand";
import { useDailyPlay } from "../_use-daily-play";
import { DailyGameResult } from "./daily-game-result";
import { useT } from "@/contexts/traduzioni-provider";

/** Playing View — tavolo di gioco della mano del giorno (o di ieri). */
export function PlayingView({
  smazzata,
  isDaily,
  alreadyPlayed,
  onFinish,
  onBack,
  profile,
  saveGameResult,
}: {
  smazzata: Smazzata;
  isDaily: boolean;
  alreadyPlayed: boolean;
  onFinish: (tricks: number, result: number, made: boolean) => void;
  onBack: () => void;
  profile: ProfileConfig;
  saveGameResult: (result: GameResult) => void;
}) {
  const t = useT();
  const { game, showCelebration, replay } = useDailyPlay({ smazzata, isDaily, onFinish, saveGameResult });
  const conPremio = isDaily && !alreadyPlayed;

  return (
    <PartitaAlTavolo
      game={game}
      mano={smazzata}
      indietro={onBack}
      etichettaIndietro={t("Torna alla Mano del Giorno")}
      occhiello={isDaily ? t("Mano del Giorno") : t("Mano di Ieri")}
      titolo={t(smazzata.title)}
      prima={
        conPremio ? (
          <p className="text-center text-sm font-semibold">
            {t("Oggi vale {n} {punti} in più", { n: 50, punti: profile.xpLabel })}
          </p>
        ) : undefined
      }
      azioniFine={[
        { etichetta: t("Rigioca"), onClick: replay },
        { etichetta: t("Torna alla Mano del Giorno"), onClick: onBack },
      ]}
      notaFine={
        game.result && (
          <PuntiMano
            punti={computeDailyXp(game.result.result, conPremio)}
            nome={profile.xpLabel}
            stelle={calcStars(game.result.result)}
          />
        )
      }
    >
      {game.result && <DailyGameResult smazzata={smazzata} result={game.result} showCelebration={showCelebration} />}
    </PartitaAlTavolo>
  );
}
