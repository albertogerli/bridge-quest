"use client";

import { motion } from "motion/react";
import { Clock, Heart, SkipForward, HeartCrack, Flame, Zap } from "lucide-react";
import { useGameStore } from "@/store/use-game-store";
import type { Powerups } from "../_types";
import { useT } from "@/contexts/traduzioni-provider";

/**
 * Vite, moltiplicatore XP e power-up disponibili. Compare solo nei moduli con
 * almeno un blocco interattivo; sotto, l'avviso di vite esaurite.
 */
export function GamificationBar({
  totalQuizzes,
  lives,
  livesLost,
  xpMultiplier,
  powerups,
  showTimer,
}: {
  totalQuizzes: number;
  lives: number;
  livesLost: boolean;
  xpMultiplier: number;
  powerups: Powerups;
  showTimer: boolean;
}) {
  const t = useT();
  // Le vite si spiegano finché non si è finito il primo modulo: tre cuori e
  // un «50» senza una parola erano segni da indovinare (10/12/2026).
  const primoModulo = useGameStore((s) => Object.keys(s.completedModules).length === 0);
  return (
    <>
      {/* === GAMIFICATION BAR: Hearts + Multiplier + Power-ups === */}
      {totalQuizzes > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="mb-5 flex items-center justify-between"
        >
          {/* Lives (hearts) */}
          <motion.div
            animate={livesLost ? { x: [-4, 4, -4, 4, 0] } : {}}
            transition={{ duration: 0.4 }}
            className="flex items-center gap-1"
          >
            <span className="sr-only">{t("Vite: {n} di 3", { n: lives })}</span>
            {[0, 1, 2].map((i) => (
              <motion.span
                key={i}
                aria-hidden="true"
                animate={i >= lives ? { scale: [1, 0.7] } : {}}
              >
                <Heart
                  className={`size-6 ${i < lives ? "fill-red-600 text-red-600" : "fill-none text-muted-foreground/60"}`}
                  strokeWidth={2.25}
                />
              </motion.span>
            ))}
          </motion.div>

          {/* XP Multiplier */}
          {xpMultiplier > 1 && (
            <motion.div
              initial={{ scale: 0, rotate: -20 }}
              animate={{ scale: 1, rotate: 0 }}
              className={`flex items-center gap-1 rounded-full px-3 py-1 font-bold text-sm shadow-lg ${
                xpMultiplier >= 3
                  ? "bg-red-600 text-white shadow-red-200"
                  : "bg-gold-dark text-white shadow-amber-200"
              }`}
            >
              <motion.span
                animate={{ scale: [1, 1.2, 1] }}
                transition={{ duration: 0.5, repeat: Infinity }}
              >
                {xpMultiplier >= 3 ? <Flame className="size-4 fill-current" aria-hidden="true" /> : <Zap className="size-4 fill-current" aria-hidden="true" />}
              </motion.span>
              {xpMultiplier}x XP
            </motion.div>
          )}

          {/* Power-ups */}
          <div className="flex items-center gap-1.5">
            {powerups.fiftyFifty > 0 && (
              <div className="flex h-8 items-center justify-center rounded-lg bg-primary/10 px-2 text-sm font-bold text-primary dark:bg-primary/15" title={t("Aiuto 50/50: toglie due risposte sbagliate")}>
                50/50
              </div>
            )}
            {powerups.skip > 0 && (
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary dark:bg-primary/15" title={t("Salta")}>
                <SkipForward className="size-4" aria-hidden="true" />
              </div>
            )}
            {showTimer && powerups.extraTime > 0 && (
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary dark:bg-primary/15" title="+15s">
                <Clock className="size-4" aria-hidden="true" />
              </div>
            )}
          </div>
        </motion.div>
      )}

      {totalQuizzes > 0 && primoModulo && lives > 0 && (
        <p className="-mt-2 mb-5 text-sm text-muted-foreground text-pretty">
          {t("Hai tre vite: ogni risposta sbagliata ne toglie una. Se finiscono vai avanti lo stesso, solo senza punti bonus.")}
        </p>
      )}

      {/* Game over (0 lives) */}
      {lives === 0 && (
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="mb-5 rounded-2xl bg-red-50 dark:bg-red-950/30 border-2 border-red-200 dark:border-red-900 p-5 text-center"
        >
          <HeartCrack className="size-8 shrink-0" aria-hidden="true" />
          <p className="text-base font-bold text-red-800 dark:text-red-300 mt-2">{t("Vite esaurite!")}</p>
          <p className="text-sm text-red-600 dark:text-red-400 mt-1">{t("Puoi continuare, ma non guadagnerai XP bonus.")}</p>
        </motion.div>
      )}
    </>
  );
}
