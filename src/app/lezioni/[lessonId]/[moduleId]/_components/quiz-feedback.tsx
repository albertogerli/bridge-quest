"use client";

import { Heart, PartyPopper, Zap, Star } from "lucide-react";
import { motion } from "motion/react";
import type { ProfileConfig } from "@/hooks/use-profile";
import { useT } from "@/contexts/traduzioni-provider";

/**
 * Esito della risposta al quiz a scelta multipla: ogni profilo ha la sua
 * celebrazione (junior sgargiante, senior pacata) e il suo incoraggiamento.
 */
export function QuizFeedback({
  isCorrect,
  correctStreak,
  profile,
  isJunior,
}: {
  isCorrect: boolean;
  correctStreak: number;
  profile: ProfileConfig;
  isJunior: boolean;
}) {
  const t = useT();
  if (isCorrect) {
    return (
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 400, damping: 15 }}
        className="space-y-2"
      >
        {/* Junior: HUGE celebration */}
        {isJunior ? (
          <div className="rounded-2xl bg-primary p-4 flex items-center gap-3 shadow-lg shadow-purple-300">
            <motion.span
              className="inline-flex"
              animate={{ rotate: [0, 20, -20, 0], scale: [1, 1.5, 1] }}
              transition={{ duration: 0.6, repeat: 1 }}
            >
<Star className="size-8 fill-current text-[#e0a92e]" aria-hidden="true" />
            </motion.span>
            <div>
              <p className="text-base font-bold text-white">
                {profile.correctMessages[correctStreak % profile.correctMessages.length]} +20 {profile.xpLabel}
              </p>
              {correctStreak >= 2 && (
                <p className="text-sm font-bold text-pink-100">
                  {t("COMBO x{n}! +{m} bonus!", { n: correctStreak, m: correctStreak >= 3 ? 15 : 10 })}
                </p>
              )}
            </div>
          </div>
        ) : profile.profile === "giovane" ? (
          /* Giovane: big flashy correct */
          <div className="rounded-xl bg-gold-dark p-3 flex items-center gap-3 shadow-lg shadow-amber-200">
            <motion.span
              className="inline-flex"
              animate={{ rotate: [0, 15, -15, 0], scale: [1, 1.3, 1] }}
              transition={{ duration: 0.5 }}
            >
<Zap className="size-7 fill-current text-white" aria-hidden="true" />
            </motion.span>
            <div>
              <p className="text-sm font-bold text-white">
                {t("CORRETTO! +20 {n}", { n: profile.xpLabel })}
              </p>
              {correctStreak >= 2 && (
                <p className="text-sm font-bold text-amber-100">
                  {t("Combo x{n} — bonus +{m}", { n: correctStreak, m: correctStreak >= 3 ? 15 : 10 })}
                </p>
              )}
            </div>
          </div>
        ) : profile.profile === "adulto" ? (
          /* Adulto: Maestro Fiori encouragement */
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 p-3 flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-white font-bold text-sm shadow-md">
              M
            </div>
            <div>
              <p className="text-sm font-bold text-emerald-800 dark:text-emerald-300">
                {profile.correctMessages[correctStreak % profile.correctMessages.length]} +20 {profile.xpLabel}
              </p>
              {correctStreak >= 2 && (
                <p className="text-sm text-emerald-600 dark:text-emerald-400 mt-0.5">{t("Serie di {n} risposte!", { n: correctStreak })}</p>
              )}
            </div>
          </div>
        ) : (
          /* Senior: calm, warm congratulation */
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 p-4 flex items-center gap-3">
            <PartyPopper className="size-7 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-base font-bold text-emerald-800 dark:text-emerald-300">
                {t("Ottimo lavoro!")}
              </p>
              <p className="text-sm text-emerald-600 dark:text-emerald-400">
                {t("Hai guadagnato 20 {n}. Continua al tuo ritmo.", { n: profile.xpLabel })}
              </p>
            </div>
          </div>
        )}
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ x: [-5, 5, -5, 0] }}
      animate={{ x: 0 }}
      className="space-y-2"
    >
      {isJunior ? (
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-orange-200 p-4 flex items-center gap-3">
          <motion.span
            className="inline-flex"
            animate={{ scale: [1, 1.2, 1] }}
            transition={{ duration: 0.4 }}
          >
<Heart className="size-7 text-orange-600 dark:text-orange-300" aria-hidden="true" />
          </motion.span>
          <div>
            <p className="text-sm font-bold text-orange-800 dark:text-orange-300">
              {profile.wrongMessage}
            </p>
            <p className="text-sm text-orange-600 dark:text-orange-400 mt-0.5">
              {t("Leggi la spiegazione — imparerai qualcosa di nuovo!")}
            </p>
          </div>
        </div>
      ) : profile.profile === "senior" ? (
        <div className="rounded-xl bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-900 p-4 flex items-center gap-3">
          <Heart className="size-7 shrink-0" aria-hidden="true" />
          <div>
            <p className="text-base font-semibold text-orange-800 dark:text-orange-300">
              {profile.wrongMessage}
            </p>
          </div>
        </div>
      ) : profile.profile === "giovane" ? (
        <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 p-3 flex items-center gap-2">
          <Zap className="size-5 shrink-0" aria-hidden="true" />
          <p className="text-sm font-bold text-red-800 dark:text-red-300">
            {profile.wrongMessage}
          </p>
        </div>
      ) : (
        <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 p-3 flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-white font-bold text-sm shadow-md">
            M
          </div>
          <p className="text-sm font-semibold text-red-800 dark:text-red-300">
            {profile.wrongMessage}
          </p>
        </div>
      )}
    </motion.div>
  );
}
