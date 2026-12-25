"use client";

import { useT } from "@/contexts/traduzioni-provider";
import { AnimatePresence, motion } from "motion/react";
import { calcStars } from "@/lib/tournament-stats";
import { type TournamentResult } from "../_types";

/** Massimo di prese ottenibili in una mano di bridge. */
const TRICKS_PER_HAND = 13;

/**
 * Riepilogo del torneo già concluso questa settimana (stelle, prese, XP).
 *
 * I totali seguono le mani effettivamente giocate: con una pool più corta di
 * TOURNAMENT_HAND_COUNT la barra usava un massimo inesistente.
 */
export function TournamentResultCard({
  alreadyPlayed,
  existingResult,
  xpLabel,
}: {
  alreadyPlayed: boolean;
  existingResult: TournamentResult | null;
  xpLabel: string;
}) {
  const t = useT();
  const playedCount = existingResult?.handResults.length ?? 0;
  const maxTricks = Math.max(playedCount, 1) * TRICKS_PER_HAND;
  return (
    <AnimatePresence>
      {alreadyPlayed && existingResult && (
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ delay: 0.15 }}
          className="mt-5"
        >
          <div
            className={`card-elevated rounded-2xl p-6 text-center ${
              existingResult.totalTricks >= existingResult.totalNeeded
                ? "bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200"
                : "bg-red-50 dark:bg-red-950/30 border border-red-200"
            }`}
          >
            {/* Star Rating */}
            <div className="flex justify-center gap-1 mb-3">
              {[1, 2, 3].map((star) => {
                const totalDelta =
                  existingResult.totalTricks - existingResult.totalNeeded;
                const stars = calcStars(totalDelta);
                return (
                  <motion.span
                    key={star}
                    initial={{ opacity: 0, scale: 0, rotate: -30 }}
                    animate={{ opacity: 1, scale: 1, rotate: 0 }}
                    transition={{
                      delay: 0.3 + star * 0.15,
                      type: "spring",
                      stiffness: 300,
                    }}
                    className={`text-3xl ${
                      star <= stars ? "" : "grayscale opacity-30"
                    }`}
                  >
                    {"\u2B50"}
                  </motion.span>
                );
              })}
            </div>

            <h3
              className={`text-xl font-bold ${
                existingResult.totalTricks >= existingResult.totalNeeded
                  ? "text-emerald-dark"
                  : "text-red-600"
              }`}
            >
              {existingResult.totalTricks >= existingResult.totalNeeded
                ? existingResult.totalTricks > existingResult.totalNeeded
                  ? t("Torneo Vinto +{n}!", { n: existingResult.totalTricks - existingResult.totalNeeded })
                  : t("Torneo Completato!")
                : t("Caduto di {n}", { n: existingResult.totalNeeded - existingResult.totalTricks })}
            </h3>

            <p className="text-sm text-muted-foreground mt-2">
              {t("Prese totali: {n} / {m} necessarie", { n: existingResult.totalTricks, m: existingResult.totalNeeded })}
            </p>

            {/* Tricks bar */}
            <div className="mt-4 mx-auto max-w-xs">
              <div className="h-3 rounded-full bg-muted overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{
                    width: `${Math.min((existingResult.totalTricks / maxTricks) * 100, 100)}%`,
                  }}
                  transition={{ delay: 0.5, duration: 0.8 }}
                  className={`h-full rounded-full ${
                    existingResult.totalTricks >= existingResult.totalNeeded
                      ? "bg-emerald-700"
                      : "bg-red-600"
                  }`}
                />
              </div>
              <div className="relative h-0">
                <div
                  className="absolute -top-3 w-0.5 h-3 bg-foreground/40"
                  style={{
                    left: `${Math.min((existingResult.totalNeeded / maxTricks) * 100, 100)}%`,
                  }}
                />
              </div>
            </div>

            {/* Per-hand breakdown */}
            <div
              className="mt-5 grid gap-2"
              style={{ gridTemplateColumns: `repeat(${Math.max(playedCount, 1)}, minmax(0, 1fr))` }}
            >
              {existingResult.handResults.map((hr, i) => (
                <div
                  key={i}
                  className={`rounded-lg p-2 ${
                    hr.result >= 0 ? "bg-emerald-100/60 dark:bg-emerald-950/40" : "bg-red-100/60 dark:bg-red-950/40"
                  }`}
                >
                  <p className="text-xs font-bold text-muted-foreground">
                    #{i + 1}
                  </p>
                  <p
                    className={`text-sm font-bold ${
                      hr.result >= 0
                        ? "text-emerald-700 dark:text-emerald-300"
                        : "text-red-600 dark:text-red-400"
                    }`}
                  >
                    {hr.tricksMade}/{hr.tricksNeeded}
                  </p>
                  <p
                    className={`text-xs font-bold ${
                      hr.result >= 0
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-red-500 dark:text-red-400"
                    }`}
                  >
                    {hr.result >= 0 ? `+${hr.result}` : hr.result}
                  </p>
                </div>
              ))}
            </div>

            {/* XP earned */}
            <div className="mt-5 flex items-center justify-center">
              <div className="inline-flex items-center gap-2 bg-primary/10 dark:bg-primary/15 rounded-xl px-4 py-2">
                <span className="text-sm font-bold text-primary dark:text-primary">
                  {t("+{n} {m} guadagnati", { n: existingResult.xpEarned, m: xpLabel })}
                </span>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
