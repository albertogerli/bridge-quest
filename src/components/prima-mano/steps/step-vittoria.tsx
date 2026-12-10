"use client";

import { useEffect, useState, useRef } from "react";
import Link from "@/components/link";
import { motion } from "motion/react";
import { Star, Play, GraduationCap, UserRoundPlus } from "lucide-react";
import { useSharedAuth } from "@/contexts/auth-provider";
import { ConfettiBurst, StarBurst } from "@/components/celebration-effects";
import { GuidedPath } from "@/components/beginner/guided-path";
import { StepShell } from "../step-shell";
import type { StepProps } from "../types";
import { useT } from "@/contexts/traduzioni-provider";

interface StepVittoriaProps extends StepProps {
  totalXp: number;
  handResult: { tricksMade: number; tricksNeeded: number; made: boolean } | null;
  quizScore: { correct: number; total: number };
  miniPreseScore: { won: number; total: number };
}

const ACHIEVEMENTS = [
  "Sai come si vince una presa.",
  "Sai quando devi rispondere al seme.",
  "Conosci i ruoli al tavolo.",
  "Sai quando l'atout può tagliare.",
];

function useAnimatedCounter(target: number, duration = 1200) {
  const [value, setValue] = useState(0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (target <= 0) return;
    const startTime = performance.now();
    const animate = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Ease out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(eased * target));
      if (progress < 1) {
        rafRef.current = requestAnimationFrame(animate);
      }
    };
    rafRef.current = requestAnimationFrame(animate);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [target, duration]);

  return value;
}

function quizStars(correct: number, total: number): number {
  if (total === 0) return 0;
  const ratio = correct / total;
  if (ratio >= 1) return 3;
  if (ratio >= 0.75) return 2;
  if (ratio >= 0.5) return 1;
  return 0;
}

export function StepVittoria({
  onComplete,
  playSound,
  totalXp,
  handResult,
  quizScore,
  miniPreseScore,
}: StepVittoriaProps) {
  const t = useT();
  const { user, loading: authLoading } = useSharedAuth();
  const [showConfetti, setShowConfetti] = useState(false);
  const animatedXp = useAnimatedCounter(totalXp, 1500);
  const stars = quizStars(quizScore.correct, quizScore.total);

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowConfetti(true);
      playSound("levelUp");
    }, 600);
    return () => clearTimeout(timer);
  }, [playSound]);

  // Call onComplete(0) once -- XP was already awarded in previous steps
  const completedRef = useRef(false);
  useEffect(() => {
    if (!completedRef.current) {
      completedRef.current = true;
      onComplete(0);
    }
  }, [onComplete]);

  const summaryItems = [
    ...ACHIEVEMENTS,
    t("Hai giocato 4 mini-prese. ({won}/{total})", { won: miniPreseScore.won, total: miniPreseScore.total }),
    handResult
      ? t("Hai giocato la tua prima mano vera! ({made}/{needed} prese)", { made: handResult.tricksMade, needed: handResult.tricksNeeded })
      : t("Hai giocato la tua prima mano vera!"),
  ];

  return (
    <StepShell
      kicker={t("Applauso")}
      title={t("Hai giocato la tua prima mano.")}
      body={t("Non hai studiato tutto il bridge. Hai studiato abbastanza per iniziare.")}
    >
      <ConfettiBurst trigger={showConfetti} count={50} />
      <StarBurst trigger={showConfetti} />

      {/* Achievements list */}
      <div className="mt-6 space-y-2">
        {summaryItems.map((text, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3 + i * 0.18, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="flex items-start gap-3 rounded-[20px] border border-gray-200 bg-white px-4 py-3"
          >
            <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100">
              <span className="text-xs text-emerald-600">{"\u2713"}</span>
            </div>
            <p className="text-sm leading-6 text-[#44536d]">{text}</p>
          </motion.div>
        ))}
      </div>

      {/* XP total */}
      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 1.5, type: "spring", stiffness: 200 }}
        className="mt-6 rounded-[28px] border border-[#c8a44e]/30 bg-gold-dark p-6 text-center shadow-[0_10px_40px_rgba(200,164,78,0.15)]"
      >
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/90">
          {t("XP Totali Guadagnati")}
        </p>
        {/* Bianco: oro su fondo oro non si leggeva (contrasto sotto 1,5:1). */}
        <p className="mt-3 text-5xl font-black tabular-nums text-white">
          +{animatedXp}
        </p>
      </motion.div>

      {/* Quiz stars */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 2 }}
        className="mt-4 flex items-center justify-center gap-1"
      >
        {[1, 2, 3].map((n) => (
          <Star
            key={n}
            className={`h-6 w-6 ${
              n <= stars
                ? "fill-[#f0d37a] text-[#c8a44e]"
                : "fill-none text-[#d8d0c0]"
            }`}
          />
        ))}
        <span className="ml-2 text-sm text-[#5c677d]">
          {t("Quiz: {giuste}/{totale}", { giuste: quizScore.correct, totale: quizScore.total })}
        </span>
      </motion.div>

      {/*
        IL MOMENTO GIUSTO PER L'ACCOUNT. Chi gioca senza registrarsi ha appena
        guadagnato dei punti che vivono solo in questo browser, e nessuno
        glielo diceva: l'invito non c'era né qui né nella home (controllo da
        ospite del 10/12/2026). Si propone adesso, che c'è qualcosa da tenere,
        e non si impone: sotto ci sono i passi successivi, che funzionano
        anche senza. Al primo accesso i progressi locali salgono sull'account
        (`use-supabase-sync`).
      */}
      {!authLoading && !user && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 2.1 }}
          className="mt-6 rounded-[24px] border border-[#12305f]/15 bg-white p-5"
        >
          <p className="font-bold text-[#12305f]">
            {t("Tieni i tuoi {n} punti", { n: totalXp })}
          </p>
          <p className="mt-1 text-sm leading-6 text-[#44536d]">
            {t("Adesso sono salvati solo su questo dispositivo. Con un account gratuito li ritrovi ovunque. Puoi farlo anche più tardi.")}
          </p>
          <Link
            href="/login?mode=signup"
            className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-figb px-6 font-bold text-white transition-transform active:scale-[0.98] sm:w-auto"
          >
            <UserRoundPlus className="h-5 w-5" aria-hidden="true" />
            {t("Crea l'account gratuito")}
          </Link>
        </motion.div>
      )}

      {/* Recommended next step: MiniBridge */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 2.2 }}
        className="mt-6"
      >
        <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-[#8f6b16]">
          {t("Il prossimo passo")}
        </p>
        <Link href="/gioca/minibridge" className="block">
          <div className="relative overflow-hidden rounded-[24px] border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 p-5 transition-all hover:shadow-lg">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-700 text-white shadow-md">
                <GraduationCap className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <p className="font-bold text-[#12305f]">{t("Prova il MiniBridge")}</p>
                  <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-xs font-bold uppercase tracking-wider text-white">
                    {t("Consigliato")}
                  </span>
                </div>
                <p className="mt-0.5 text-sm leading-6 text-[#5c677d]">
                  {t("Gioca una mano intera senza licita: conti i punti e scegli il contratto. Il modo migliore per continuare a imparare giocando.")}
                </p>
              </div>
              <Play className="h-5 w-5 shrink-0 text-emerald-600" />
            </div>
          </div>
        </Link>
      </motion.div>

      {/* Other next steps */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 2.4 }}
        className="mt-4"
      >
        <GuidedPath variant="full" />
      </motion.div>
    </StepShell>
  );
}
