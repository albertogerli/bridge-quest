"use client";

import { motion } from "motion/react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { parseContract } from "@/lib/bridge-engine";
import type { Smazzata } from "@/lib/catalog";
import { handResultFor } from "@/lib/tournament-stats";
import { TOURNAMENT_HAND_COUNT, type TournamentResult } from "../_types";
import { useT } from "@/contexts/traduzioni-provider";
import { useContrattoLeggibile } from "@/hooks/use-contratto-leggibile";

/**
 * Card principale del torneo: stato della settimana, anteprima delle mani e
 * CTA di avvio/ripresa/rigioco.
 *
 * Tutti i conteggi seguono `tournamentHands.length`, non
 * `TOURNAMENT_HAND_COUNT`: se la pool ha meno mani del previsto la sequenza ne
 * gioca meno, e la hero deve raccontare la stessa cosa.
 *
 * Il `data-testid` `torneo-hands` è usato dai test E2E: non rinominarlo.
 */
export function TournamentHero({
  mounted,
  alreadyPlayed,
  totalNeeded,
  countdown,
  tournamentHands,
  existingResult,
  inProgressCount,
  xpLabel,
  onPlay,
}: {
  mounted: boolean;
  alreadyPlayed: boolean;
  totalNeeded: number;
  countdown: string;
  tournamentHands: Smazzata[];
  existingResult: TournamentResult | null;
  inProgressCount: number;
  xpLabel: string;
  onPlay: () => void;
}) {
  const contrattoLeggibile = useContrattoLeggibile();
  const t = useT();
  // Mani realmente in programma questa settimana; finché la pool non è
  // arrivata (0 mani, CTA disabilitata) si mostra il numero nominale.
  const handCount = tournamentHands.length;
  const displayCount = handCount || TOURNAMENT_HAND_COUNT;
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.05 }}
    >
      <div className="relative overflow-hidden rounded-3xl bg-card border border-primary/20 dark:border-primary/20 p-6">
        <div className="relative">
          {alreadyPlayed && (
            <Badge className="mb-3 border-0 bg-emerald-100 text-sm font-bold text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
              {t("Completato")}
            </Badge>
          )}

          {/* Tournament info */}
          <div className="space-y-3 mt-2">
            <div className="inline-flex items-center gap-3 bg-card/80 backdrop-blur-sm rounded-xl px-4 py-3 border border-primary/20 dark:border-primary/20 w-full">
              <div className="text-center flex-1">
                <p className="text-sm font-semibold text-muted-foreground">
                  {t("Mani")}
                </p>
                <p className="text-2xl font-bold text-primary leading-tight">
                  {displayCount}
                </p>
              </div>
              <div className="h-8 w-px bg-primary/20" />
              <div className="text-center flex-1">
                <p className="text-sm font-semibold text-muted-foreground">
                  {t("Prese necessarie")}
                </p>
                <p className="text-2xl font-bold text-foreground leading-tight">
                  {totalNeeded}
                </p>
              </div>
              <div className="h-8 w-px bg-primary/20" />
              <div className="text-center flex-1">
                <p className="text-sm font-semibold text-muted-foreground">
                  {t("Tempo rimasto")}
                </p>
                <p className="text-lg font-bold text-primary leading-tight tabular-nums">
                  {mounted ? countdown : "--"}
                </p>
              </div>
            </div>

            <p className="text-base text-foreground/80 leading-snug">
              {t("Gioca {n} mani selezionate: la stessa sfida per tutti i giocatori questa settimana. Vince chi totalizza più prese!", { n: displayCount })}
            </p>
          </div>

          {/* Hand previews */}
          <div className="mt-4 space-y-2">
            <p className="text-sm font-semibold text-muted-foreground">
              {t("Le {n} mani del torneo", { n: displayCount })}
            </p>
            <div
              className="grid gap-2"
              style={{ gridTemplateColumns: `repeat(${displayCount}, minmax(0, 1fr))` }}
              data-testid="torneo-hands"
            >
              {tournamentHands.map((h, i) => {
                const { tricksNeeded } = parseContract(h.contract);
                // Accoppiamento per smazzataId: per indice, un cambio del set
                // di mani farebbe slittare gli esiti su mani diverse.
                const handResult = handResultFor(existingResult?.handResults, h.id);
                return (
                  <div
                    key={h.id}
                    className={`rounded-xl px-2 py-2.5 text-center border ${
                      handResult
                        ? handResult.result >= 0
                          ? "bg-emerald-50 border-emerald-200 dark:bg-emerald-950/40 dark:border-emerald-900"
                          : "bg-red-50 border-red-200 dark:bg-red-950/40 dark:border-red-900"
                        : "bg-card/70 border-primary/20 dark:border-primary/20"
                    }`}
                  >
                    <p className="text-xs font-bold text-muted-foreground">
                      #{i + 1}
                    </p>
                    <p className="text-sm font-bold text-foreground leading-tight">
                      {contrattoLeggibile(h.contract)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {tricksNeeded}p
                    </p>
                    {handResult && (
                      <p
                        className={`text-xs font-bold mt-0.5 ${
                          handResult.result >= 0
                            ? "text-emerald-600"
                            : "text-red-600"
                        }`}
                      >
                        {handResult.tricksMade}/{handResult.tricksNeeded}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* XP info */}
          {!alreadyPlayed && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.3 }}
              className="mt-4 flex items-center gap-2"
            >
              <div className="inline-flex items-center gap-1.5 bg-primary/10 rounded-full px-3 py-1">
                <span className="text-xs">+150 {xpLabel}</span>
                <span className="text-xs font-bold text-primary">
                  {t("Bonus Torneo")}
                </span>
              </div>
            </motion.div>
          )}

          {/* CTA Button */}
          <div className="mt-5">
            {!alreadyPlayed ? (
              <Button
                onClick={onPlay}
                disabled={tournamentHands.length === 0}
                className="w-full rounded-full bg-primary hover:bg-primary/90 text-lg font-bold h-14 shadow-lg transition-all hover:shadow-xl"
              >
                {inProgressCount > 0 ? t("Riprendi il Torneo (mano {n}/{total})", { n: inProgressCount + 1, total: displayCount }) : t("Gioca il Torneo")}
              </Button>
            ) : (
              <Button
                onClick={onPlay}
                variant="outline"
                className="w-full rounded-2xl text-sm font-bold h-12 border-primary/20 text-primary hover:bg-primary/10"
              >
                {t("Rigioca il torneo (senza punti)")}
              </Button>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
