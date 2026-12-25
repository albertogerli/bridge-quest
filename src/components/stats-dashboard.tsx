"use client";

import { Dumbbell, TrendingUp, MoveRight, TrendingDown } from "lucide-react";
import { useMemo } from "react";
import { motion } from "motion/react";
import type { GameStats, ContractType } from "@/hooks/use-game-history";
import { useT } from "@/contexts/traduzioni-provider";
import { Gettone } from "@/components/tre/gettone";

// ===== Color helpers =====

function winRateColor(rate: number): string {
  if (rate >= 60) return "#059669"; // emerald-600
  if (rate >= 40) return "#d97706"; // amber-600
  return "#dc2626"; // red-600
}

function contractTypeLabel(type: ContractType): string {
  switch (type) {
    case "SA": return "SA";
    case "♠": return "♠";
    case "♥": return "♥";
    case "♦": return "♦";
    case "♣": return "♣";
  }
}

function contractTypeColor(type: ContractType): string {
  switch (type) {
    case "SA": return "#6366f1"; // indigo
    case "♠": return "#3b82f6"; // blue
    case "♥": return "#ef4444"; // red
    case "♦": return "#f97316"; // orange
    case "♣": return "#059669"; // emerald
  }
}

function contractTypeName(type: ContractType): string {
  switch (type) {
    case "SA": return "Senza Atout";
    case "♠": return "Picche";
    case "♥": return "Cuori";
    case "♦": return "Quadri";
    case "♣": return "Fiori";
  }
}

// ===== Win Rate Ring (SVG) =====

function WinRateRing({ rate }: { rate: number }) {
  const t = useT();
  const circumference = 2 * Math.PI * 42;
  const filled = (rate / 100) * circumference;
  const color = winRateColor(rate);

  return (
    <div className="relative flex items-center justify-center" style={{ width: 120, height: 120 }}>
      <svg width="120" height="120" viewBox="0 0 100 100" className="transform -rotate-90">
        {/* Background ring */}
        <circle
          cx="50" cy="50" r="42"
          fill="none"
          stroke="currentColor"
          className="text-border"
          strokeWidth="8"
        />
        {/* Progress ring */}
        <motion.circle
          cx="50" cy="50" r="42"
          fill="none"
          stroke={color}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: circumference - filled }}
          transition={{ delay: 0.3, duration: 1, ease: "easeOut" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-bold" style={{ color }}>
          {rate}%
        </span>
        <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
          {t("vittorie")}
        </span>
      </div>
    </div>
  );
}

// ===== Last 10 Games Bar Chart =====

function Last10Chart({ stats }: { stats: GameStats }) {
  const last10 = stats.last10;
  if (last10.length === 0) return null;

  const maxTricks = 13;

  return (
    <div className="flex items-end gap-1.5 h-24 px-1">
      {last10.map((game, i) => {
        const won = game.result >= 0;
        const height = Math.max((game.tricksMade / maxTricks) * 100, 8);
        const neededHeight = (game.tricksNeeded / maxTricks) * 100;

        return (
          <div key={i} className="flex-1 flex flex-col items-center gap-0.5 relative h-full justify-end">
            {/* Needed line indicator */}
            <div
              className="absolute left-0 right-0 border-t border-dashed border-muted-foreground/40"
              style={{ bottom: `${neededHeight}%` }}
            />
            {/* Bar */}
            <motion.div
              initial={{ height: 0 }}
              animate={{ height: `${height}%` }}
              transition={{ delay: 0.2 + i * 0.06, duration: 0.4 }}
              className={`w-full rounded-t-sm ${
                won
                  ? "bg-emerald-700"
                  : "bg-red-600"
              }`}
              style={{ minHeight: 4 }}
            />
            {/* Trick count label */}
            <span className="text-xs font-bold text-muted-foreground">{game.tricksMade}</span>
          </div>
        );
      })}
    </div>
  );
}

// ===== Contract Stats Bars =====

function ContractBars({ stats }: { stats: GameStats }) {
  const t = useT();
  if (stats.contractStats.length === 0) return null;

  return (
    <div className="space-y-2.5">
      {stats.contractStats.map((cs) => {
        const color = contractTypeColor(cs.type);
        return (
          <div key={cs.type}>
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-2">
                <span
                  className="text-base font-black leading-none"
                  style={{ color }}
                >
                  {contractTypeLabel(cs.type)}
                </span>
                <span className="text-xs text-muted-foreground font-semibold">
                  {t("{n} partite", { n: cs.played })}
                </span>
              </div>
              <span
                className="text-xs font-bold"
                style={{ color: winRateColor(cs.winRate) }}
              >
                {cs.winRate}%
              </span>
            </div>
            <div className="h-2 rounded-full bg-muted overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${cs.winRate}%` }}
                transition={{ delay: 0.4, duration: 0.6 }}
                className="h-full rounded-full"
                style={{ backgroundColor: color }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ===== Main Dashboard =====

interface StatsDashboardProps {
  stats: GameStats;
}

export function StatsDashboard({ stats }: StatsDashboardProps) {
  const t = useT();
  const trendDisplay = useMemo(() => {
    switch (stats.recentTrend) {
      case "improving":
        return { label: "In miglioramento", icon: TrendingUp, color: "text-emerald-600 dark:text-emerald-400", bg: "bg-emerald-50 dark:bg-emerald-950/40" };
      case "declining":
        return { label: "In calo", icon: TrendingDown, color: "text-red-600 dark:text-red-400", bg: "bg-red-50 dark:bg-red-950/40" };
      default:
        return { label: t("Stabile"), icon: MoveRight, color: "text-muted-foreground", bg: "bg-muted/50" };
    }
  }, [stats.recentTrend, t]);

  if (stats.totalGames === 0) {
    return (
      <div className="rounded-2xl bg-card border-2 border-border shadow-sm p-6 text-center">
        <Gettone nome="classifica" className="mx-auto mb-3 size-24" />
        <p className="text-sm font-bold text-foreground mb-1">
          {t("Nessuna partita registrata")}
        </p>
        <p className="text-xs text-muted-foreground">
          {t("Gioca delle smazzate per vedere le tue statistiche avanzate!")}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Row 1: Win Rate Ring + Quick Stats */}
      <div className="grid grid-cols-2 gap-3">
        {/* Win Rate Card */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1 }}
          className="rounded-2xl bg-card border-2 border-border shadow-sm p-4 flex flex-col items-center justify-center"
        >
          <WinRateRing rate={stats.winRate} />
          <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mt-1">
            {t("Percentuale vittorie")}
          </p>
        </motion.div>

        {/* Quick Stats Stack */}
        <div className="flex flex-col gap-3">
          {/* Average Tricks */}
          <motion.div
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.15 }}
            className="rounded-2xl bg-card border-2 border-border shadow-sm p-3.5 flex-1 flex flex-col justify-center"
          >
            <p className="text-2xl font-bold text-figb dark:text-primary">{stats.avgTricks}</p>
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
              {t("Prese medie")}
            </p>
          </motion.div>

          {/* Best Streak */}
          <motion.div
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 }}
            className="rounded-2xl bg-card border-2 border-border shadow-sm p-3.5 flex-1 flex flex-col justify-center"
          >
            <div className="flex items-center gap-1.5">
              <p className="text-2xl font-bold text-amber-600">{stats.bestStreak}</p>
              {stats.currentStreak > 0 && (
                <span className="text-xs font-bold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                  {t("ora {n}", { n: stats.currentStreak })}
                </span>
              )}
            </div>
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
              {t("Miglior serie")}
            </p>
          </motion.div>
        </div>
      </div>

      {/* Row 2: Contract Stats */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25 }}
        className="rounded-2xl bg-card border-2 border-border shadow-sm p-4"
      >
        <h4 className="text-xs font-semibold text-foreground uppercase tracking-wider mb-3">
          {t("Per tipo di contratto")}
        </h4>
        <ContractBars stats={stats} />
      </motion.div>

      {/* Row 3: Last 10 Games */}
      {stats.last10.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="rounded-2xl bg-card border-2 border-border shadow-sm p-4"
        >
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-xs font-semibold text-foreground uppercase tracking-wider">
              {t("Ultime {n} partite", { n: stats.last10.length })}
            </h4>
            <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground">
              <span className="flex items-center gap-1">
                <span className="inline-block w-2 h-2 rounded-sm bg-emerald-500" />
                {t("Vinto")}
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block w-2 h-2 rounded-sm bg-red-400" />
                {t("Perso")}
              </span>
            </div>
          </div>
          <Last10Chart stats={stats} />
        </motion.div>
      )}

      {/* Row 4: Trend + Weak Suits */}
      <div className="grid grid-cols-2 gap-3">
        {/* Trend */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className={`rounded-2xl border-2 border-border shadow-sm p-4 ${trendDisplay.bg}`}
        >
          <trendDisplay.icon className={`mx-auto mb-1 size-8 ${trendDisplay.color}`} aria-hidden="true" />
          <p className={`text-sm font-semibold ${trendDisplay.color}`}>
            {t(trendDisplay.label)}
          </p>
          <p className="text-xs text-muted-foreground font-semibold mt-0.5">
            {t("Tendenza recente")}
          </p>
        </motion.div>

        {/* Weak Suits or All Good */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="rounded-2xl bg-card border-2 border-border shadow-sm p-4"
        >
          {stats.weakSuits.length > 0 ? (
            <>
              <span className="text-xl block mb-1">⚠️</span>
              <p className="text-xs font-semibold text-foreground uppercase tracking-wider mb-1.5">
                {t("Punti deboli")}
              </p>
              <div className="space-y-1">
                {stats.weakSuits.map((suit) => (
                  <p key={suit} className="text-xs text-red-600 dark:text-red-400 font-semibold leading-tight">
                    {t("Difficoltà con {n} {m}", { n: t(contractTypeName(suit)), m: suit !== "SA" ? suit : "" })}
                  </p>
                ))}
              </div>
            </>
          ) : (
            <>
              <Dumbbell className="block mb-1 mx-auto size-8 shrink-0" aria-hidden="true" />
              <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                {t("Ottimo lavoro!")}
              </p>
              <p className="text-xs text-muted-foreground font-semibold mt-0.5">
                {t("Nessun punto debole")}
              </p>
            </>
          )}
        </motion.div>
      </div>

      {/* Total Games counter */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.45 }}
        className="text-center py-2"
      >
        <p className="text-xs text-muted-foreground font-semibold">
          {stats.totalGames === 1 ? t("Basato su 1 partita registrata") : t("Basato su {n} partite registrate", { n: stats.totalGames })}
        </p>
      </motion.div>
    </div>
  );
}
