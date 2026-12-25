"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Link from "@/components/link";
import { ChevronLeft } from "lucide-react";
import { useWeeklyObjectives } from "@/hooks/use-weekly-objectives";
import { Gift, Sparkles, Trophy } from "lucide-react";
import { TestataPagina } from "@/components/testata-pagina";
import { Gettone, type NomeGettone } from "@/components/tre/gettone";
import { useT } from "@/contexts/traduzioni-provider";

// Map weekly objective IDs to Lucide icons
const GETTONE_OBIETTIVO: Record<string, NomeGettone> = {
  quiz: "lampo", hands: "scegli", xp: "obiettivi", modules: "glossario",
  streak: "sfida", minigames: "memory", daily: "licita", perfect: "contratto",
};

// Sparkle particle for confetti effect
/* eslint-disable react-hooks/purity -- particelle decorative: casualità intenzionale a ogni render */
function Sparkle({ delay, x, y }: { delay: number; x: number; y: number }) {
  const colors = ["#059669", "#f59e0b", "#10b981", "#fbbf24", "#34d399", "#fcd34d"];
  const color = colors[Math.floor(Math.random() * colors.length)];
  const size = 4 + Math.random() * 6;
  const rotation = Math.random() * 360;

  return (
    <motion.div
      initial={{ opacity: 1, x: 0, y: 0, scale: 1, rotate: 0 }}
      animate={{
        opacity: [1, 1, 0],
        x: x * (0.5 + Math.random()),
        y: y * (0.5 + Math.random()) - 80,
        scale: [1, 1.2, 0],
        rotate: rotation + 360,
      }}
      transition={{ duration: 1.2 + Math.random() * 0.6, delay, ease: "easeOut" }}
      className="absolute pointer-events-none"
      style={{
        width: size,
        height: size,
        backgroundColor: color,
        borderRadius: Math.random() > 0.5 ? "50%" : "2px",
        left: "50%",
        top: "50%",
      }}
    />
  );
}

/* eslint-enable react-hooks/purity */

// Get current week number for display
function getWeekDisplay(): string {
  const now = new Date();
  const jan1 = new Date(now.getFullYear(), 0, 1);
  const days = Math.floor((now.getTime() - jan1.getTime()) / 86400000);
  const week = Math.ceil((days + jan1.getDay() + 1) / 7);
  return String(week);
}

// Calculate time remaining until end of week (Sunday 23:59)
function getTimeRemaining(): { days: number; hours: number; minutes: number } {
  const now = new Date();
  const dayOfWeek = now.getDay();
  const daysUntilSunday = dayOfWeek === 0 ? 0 : 7 - dayOfWeek;
  const endOfWeek = new Date(now);
  endOfWeek.setDate(now.getDate() + daysUntilSunday);
  endOfWeek.setHours(23, 59, 59, 999);
  const diff = Math.max(0, endOfWeek.getTime() - now.getTime());
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  return { days, hours, minutes };
}

export default function ObiettiviPage() {
  const t = useT();
  const { objectives, allCompleted, bonusClaimed, claimBonus, refreshProgress } = useWeeklyObjectives();
  const [showConfetti, setShowConfetti] = useState(false);
  const [bonusXp, setBonusXp] = useState<number | null>(null);
  const [mounted, setMounted] = useState(false);
  const [timeRemaining, setTimeRemaining] = useState(getTimeRemaining);
  const weekDisplay = useMemo(() => t("Sett. {n}", { n: getWeekDisplay() }), [t]);

  useEffect(() => {
    setMounted(true);
    refreshProgress();
  }, [refreshProgress]);

  // Update countdown every minute
  useEffect(() => {
    const interval = setInterval(() => {
      setTimeRemaining(getTimeRemaining());
    }, 60_000);
    return () => clearInterval(interval);
  }, []);

  const handleClaimBonus = useCallback(() => {
    const xp = claimBonus();
    if (xp) {
      setBonusXp(xp);
      setShowConfetti(true);
      setTimeout(() => setShowConfetti(false), 2500);
      setTimeout(() => setBonusXp(null), 3000);
    }
  }, [claimBonus]);

  // Confetti particles
  /* eslint-disable react-hooks/purity -- particelle decorative memoizzate: casualità intenzionale una-tantum */
  const confettiParticles = useMemo(() => {
    return Array.from({ length: 40 }, (_, i) => ({
      id: i,
      delay: Math.random() * 0.4,
      x: (Math.random() - 0.5) * 300,
      y: (Math.random() - 0.5) * 200 - 100,
    }));
  }, []);
  /* eslint-enable react-hooks/purity */

  const completedCount = objectives.filter((o) => o.completed).length;

  if (!mounted) {
    return (
      <div className="min-h-screen bg-[#fafbfc] dark:bg-[#0f1219] flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Testata a foglio, come le altre pagine: era una banda verde piena con
          il testo bianco, l'unica rimasta del sito (18/11/2026). */}
      <div className="max-w-3xl mx-auto px-4 pt-6 lg:pt-10">
        <Link
          href="/"
          className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
          {t("Indietro")}
        </Link>
        <TestataPagina className="mt-2" titolo={t("Obiettivi Settimanali")} sotto={t("Completa tutti e 3 per il bonus")} gettone="obiettivi" fondo="cuori">
          <span className="rounded-full bg-black/25 px-4 py-2 text-base font-semibold tabular-nums">{weekDisplay}</span>
        </TestataPagina>
        <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
          <span>
            {t("Tempo rimasto:")}{" "}
            <span className="font-semibold tabular-nums text-foreground">
              {timeRemaining.days}g {timeRemaining.hours}h {timeRemaining.minutes}m
            </span>
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-semibold tabular-nums text-foreground">{completedCount}/3</span>
        </p>
      </div>

      {/* Content */}
      <div className="max-w-3xl mx-auto px-4 mt-6 pb-28 space-y-4">
        {/* Overall progress mini bar */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.1 }}
          className="card-clean bg-card rounded-2xl p-4 shadow-sm border border-border"
        >
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-semibold text-foreground">{t("Progresso Globale")}</p>
            <p className="text-xs font-bold text-muted-foreground">
              {t("{n} di 3 completati", { n: completedCount })}
            </p>
          </div>
          <div className="flex gap-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                <motion.div
                  className={`h-full rounded-full ${
                    i < completedCount
                      ? "bg-emerald-700"
                      : "bg-muted"
                  }`}
                  initial={{ width: 0 }}
                  animate={{ width: i < completedCount ? "100%" : "0%" }}
                  transition={{ delay: 0.3 + i * 0.15, duration: 0.5 }}
                />
              </div>
            ))}
          </div>
        </motion.div>

        {/* Objective cards */}
        {objectives.map((obj, i) => {
          const progressPercent = obj.target > 0 ? Math.round((obj.current / obj.target) * 100) : 0;

          return (
            <motion.div
              key={obj.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.15 + i * 0.1 }}
              className={`card-clean rounded-2xl bg-card p-5 shadow-sm border transition-all duration-300 ${
                obj.completed
                  ? "border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30"
                  : "border-border"
              }`}
            >
              <div className="flex items-start gap-4">
                {/* Emoji + completion indicator */}
                <div className="relative flex-shrink-0">
                  <Gettone nome={GETTONE_OBIETTIVO[obj.id] ?? "obiettivi"} className="size-16" />
                  {obj.completed && (
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ type: "spring", stiffness: 500, damping: 25, delay: 0.3 + i * 0.1 }}
                      className="absolute -top-1.5 -right-1.5 w-6 h-6 bg-emerald-500 rounded-full flex items-center justify-center shadow-md"
                    >
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="white"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </motion.div>
                  )}
                </div>

                {/* Text content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-0.5">
                    <h3
                      className={`font-semibold text-base ${
                        obj.completed ? "text-emerald-700 dark:text-emerald-300" : "text-foreground"
                      }`}
                    >
                      {t(obj.title)}
                    </h3>
                    <Badge
                      className={`text-xs font-bold shrink-0 ml-2 ${
                        obj.completed
                          ? "bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/40"
                          : "bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950/40"
                      }`}
                    >
                      +{obj.xpReward} XP
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mb-3">{t(obj.description.replace(String(obj.target), "{n}"), { n: obj.target })}</p>

                  {/* Progress bar */}
                  <div className="relative">
                    <div className="flex items-center justify-between mb-1.5">
                      <span
                        className={`text-xs font-bold tabular-nums ${
                          obj.completed ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"
                        }`}
                      >
                        {obj.current} / {obj.target}
                      </span>
                      <span
                        className={`text-xs font-bold tabular-nums ${
                          obj.completed ? "text-emerald-500" : "text-muted-foreground"
                        }`}
                      >
                        {progressPercent}%
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-muted overflow-hidden">
                      <motion.div
                        className={`h-full rounded-full ${
                          obj.completed
                            ? "bg-emerald-700"
                            : "bg-gold-dark"
                        }`}
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(progressPercent, 100)}%` }}
                        transition={{ delay: 0.4 + i * 0.1, duration: 0.8, ease: "easeOut" }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })}

        {/* Bonus card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.5 }}
          className="relative"
        >
          <div
            className={`card-clean rounded-2xl overflow-hidden transition-all duration-500 ${
              bonusClaimed
                ? "bg-emerald-50 dark:bg-emerald-950/30 border-2 border-emerald-200 dark:border-emerald-900"
                : allCompleted
                  ? "bg-amber-50 dark:bg-amber-950/30 border-2 border-amber-200 dark:border-amber-900"
                  : "bg-card border border-border"
            }`}
          >
            {/* Pulsing glow for claimable state */}
            {allCompleted && !bonusClaimed && (
              <motion.div
                animate={{
                  opacity: [0.3, 0.6, 0.3],
                  scale: [1, 1.02, 1],
                }}
                transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                className="absolute inset-0 bg-amber-50 dark:bg-amber-950/30 rounded-2xl"
              />
            )}

            <div className="relative p-5">
              <div className="flex items-center gap-4">
                <div
                  className={`flex h-16 w-16 items-center justify-center rounded-2xl text-3xl transition-all duration-500 ${
                    bonusClaimed
                      ? "bg-emerald-100 dark:bg-emerald-900/40"
                      : allCompleted
                        ? "bg-amber-100 dark:bg-amber-900/40 shadow-md"
                        : "bg-muted/50"
                  }`}
                >
                  {bonusClaimed ? (
                    <motion.span
                      initial={{ scale: 0, rotate: -180 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: "spring", stiffness: 300, damping: 20 }}
                      className="flex items-center justify-center"
                    >
                      <Trophy className="w-8 h-8 text-emerald-700 dark:text-emerald-300" />
                    </motion.span>
                  ) : allCompleted ? (
                    <motion.span
                      animate={{ rotate: [0, -10, 10, -10, 0] }}
                      transition={{ duration: 0.6, repeat: Infinity, repeatDelay: 2 }}
                      className="flex items-center justify-center"
                    >
                      <Gift className="w-8 h-8 text-amber-600 dark:text-amber-400" />
                    </motion.span>
                  ) : (
                    <span className="opacity-40 flex items-center justify-center"><Gift className="w-8 h-8 text-muted-foreground" /></span>
                  )}
                </div>

                <div className="flex-1">
                  <h3
                    className={`font-semibold text-lg ${
                      bonusClaimed
                        ? "text-emerald-700 dark:text-emerald-300"
                        : allCompleted
                          ? "text-amber-700 dark:text-amber-300"
                          : "text-muted-foreground"
                    }`}
                  >
                    {bonusClaimed ? t("Bonus Riscosso!") : t("Bonus Settimanale")}
                  </h3>
                  <p
                    className={`text-xs mt-0.5 ${
                      bonusClaimed
                        ? "text-emerald-600 dark:text-emerald-400"
                        : allCompleted
                          ? "text-amber-600 dark:text-amber-400"
                          : "text-muted-foreground"
                    }`}
                  >
                    {bonusClaimed
                      ? t("Complimenti, ci vediamo la prossima settimana!")
                      : allCompleted
                        ? t("Tutti gli obiettivi completati! Riscuoti il premio")
                        : t("Completa tutti e 3 gli obiettivi ({n}/3)", { n: completedCount })}
                  </p>
                </div>
              </div>

              {/* Claim button or completed state */}
              <div className="mt-4">
                {bonusClaimed ? (
                  <div className="flex items-center justify-center gap-2 bg-emerald-100 dark:bg-emerald-950/40 rounded-xl py-3">
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#059669"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    <span className="text-sm font-bold text-emerald-700 dark:text-emerald-300">
                      {t("+100 XP riscossi")}
                    </span>
                  </div>
                ) : allCompleted ? (
                  <motion.div
                    animate={{ scale: [1, 1.02, 1] }}
                    transition={{ duration: 1.5, repeat: Infinity }}
                  >
                    <Button
                      onClick={handleClaimBonus}
                      className="w-full h-12 rounded-xl bg-gold-dark text-white font-semibold text-base shadow-lg transition-all duration-200 active:scale-[0.98]"
                    >
                      <Sparkles className="w-5 h-5 mr-2" />
                      {t("Riscuoti +100 XP Bonus")}
                    </Button>
                  </motion.div>
                ) : (
                  <div className="flex items-center justify-center gap-2 bg-muted/50 rounded-xl py-3">
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#9ca3af"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                    <span className="text-sm font-bold text-muted-foreground">
                      {t("+100 XP bloccati")}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Confetti overlay */}
          <AnimatePresence>
            {showConfetti && (
              <motion.div
                initial={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 flex items-center justify-center pointer-events-none overflow-visible"
              >
                {confettiParticles.map((p) => (
                  <Sparkle key={p.id} delay={p.delay} x={p.x} y={p.y} />
                ))}
              </motion.div>
            )}
          </AnimatePresence>

          {/* XP earned floating text */}
          <AnimatePresence>
            {bonusXp !== null && (
              <motion.div
                initial={{ opacity: 0, y: 0, scale: 0.5 }}
                animate={{ opacity: 1, y: -60, scale: 1 }}
                exit={{ opacity: 0, y: -100, scale: 0.8 }}
                transition={{ duration: 0.8, ease: "easeOut" }}
                className="absolute top-0 left-1/2 -translate-x-1/2 pointer-events-none z-10"
              >
                <span className="text-3xl font-bold text-amber-500 drop-shadow-lg">
                  +{bonusXp} XP
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* Motivational tip */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.7 }}
          className="text-center pt-4 pb-2"
        >
          <p className="text-xs text-muted-foreground">
            {allCompleted && bonusClaimed
              ? t("Tutti gli obiettivi completati! Torna lunedì per nuove sfide.")
              : allCompleted
                ? t("Incredibile! Hai completato tutto. Riscuoti il tuo premio!")
                : t("Gli obiettivi si rinnovano ogni lunedì. Buona fortuna!")}
          </p>
        </motion.div>
      </div>
    </div>
  );
}
