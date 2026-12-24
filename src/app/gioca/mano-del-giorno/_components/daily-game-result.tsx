"use client";

import { DopoLaMano } from "@/components/bridge/fine-mano";
import { motion } from "motion/react";
import { CelebrationCombo } from "@/components/celebration-effects";
import type { BridgeGameHook } from "@/hooks/use-bridge-game";
import { cardToString } from "@/lib/bridge-engine";
import type { Smazzata } from "@/lib/catalog";
import {
  calcStars,
  formatContractItalian,
  formatVulnerability,
  resultVerdict,
} from "@/lib/daily-hand";
import { useT } from "@/contexts/traduzioni-provider";
import { useCommento } from "@/hooks/use-commento";
import { useContrattoLeggibile } from "@/hooks/use-contratto-leggibile";

type GameOutcome = NonNullable<BridgeGameHook["result"]>;

/** Schermata di fine partita: giudizio, commento del Maestro e riepilogo mano. */
export function DailyGameResult({
  smazzata,
  result,
  showCelebration,
}: {
  smazzata: Smazzata;
  result: GameOutcome;
  showCelebration: boolean;
}) {
  const contrattoLeggibile = useContrattoLeggibile();
  const t = useT();
  /**
   * Il commento della mano non viaggia più con il catalogo: lo si chiede, e
   * arriva solo se spetta. Vedi `src/lib/commenti-smazzate.ts`.
   */
  const commento = useCommento(smazzata);
  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="mx-auto max-w-3xl space-y-4"
    >
      <CelebrationCombo trigger={showCelebration} type={result.result >= 0 ? (result.result >= 2 ? 'epic' : 'medium') : 'small'} />
      <p className="text-center text-lg font-bold">{resultVerdict(result.result)}</p>

      {/* Commentary / Maestro tip */}
      {commento && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          className="card-elevated rounded-2xl bg-card p-5 border border-border"
        >
          <div className="flex items-center gap-2 mb-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-700 dark:bg-emerald-600 text-white font-bold text-xs">
              M
            </div>
            <h4 className="text-sm font-bold text-foreground">
              {t("Analisi del Maestro")}
            </h4>
          </div>
          <p className="text-sm text-foreground/80 leading-relaxed">
            {commento}
          </p>
        </motion.div>
      )}

      {/* Hand summary */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.8 }}
        className="card-elevated rounded-2xl bg-card p-5 border border-border"
      >
        <h4 className="text-sm font-bold text-foreground mb-3">
          {t("Riepilogo mano")}
        </h4>
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">{t("Contratto")}</span>
            <span className="font-bold text-foreground">
              {contrattoLeggibile(smazzata.contract)}
            </span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">{t("Dichiarante")}</span>
            <span className="font-bold text-foreground">
              {formatContractItalian(
                smazzata.contract,
                smazzata.declarer
              )}
            </span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">{t("Vulnerabilità")}</span>
            <span className="font-bold text-foreground">
              {formatVulnerability(smazzata.vulnerability)}
            </span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">{t("Attacco")}</span>
            <span className="font-bold text-foreground">
              {cardToString(smazzata.openingLead)}
            </span>
          </div>
        </div>
      </motion.div>

      <DopoLaMano contratto={smazzata.contract} risultato={result} stelle={calcStars(result.result)} />
    </motion.div>
  );
}
