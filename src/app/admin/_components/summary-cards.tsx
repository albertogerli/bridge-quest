"use client";

import { Activity, BarChart3, CalendarDays, Flame, GraduationCap, Presentation, School, Smartphone, Spade, TrendingUp, Users } from "lucide-react";
import { StatCard } from "./cards";
import type { Stats } from "../_types";
import { useT } from "@/contexts/traduzioni-provider";

/** Card di riepilogo: iscrizioni, attività, portale istruttori. */
export function SummaryCards({ stats }: { stats: Stats | null }) {
  const t = useT();
  return (
    <>
      {/* Stats cards - row 1 */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
        <StatCard label={t("Utenti totali")} value={stats?.total ?? 0} icon={Users} color="bg-blue-500" />
        <StatCard label={t("Oggi")} value={stats?.today ?? 0} icon={CalendarDays} color="bg-emerald-500" />
        <StatCard label={t("Ultimi 7 giorni")} value={stats?.week ?? 0} icon={TrendingUp} color="bg-purple-500" />
        <StatCard label={t("Ultimi 30 giorni")} value={stats?.month ?? 0} icon={BarChart3} color="bg-indigo-500" />
      </div>

      {/* Stats cards - row 2 */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <StatCard label={t("Attivi oggi")} value={stats?.activeToday ?? 0} icon={Activity} color="bg-teal-500" />
        <StatCard label={t("Attivi 7 giorni")} value={stats?.activeWeek ?? 0} icon={Smartphone} color="bg-cyan-500" />
        <StatCard label={t("Mani giocate")} value={stats?.totalHands ?? 0} icon={Spade} color="bg-amber-500" />
        <StatCard label={t("Streak max")} value={stats?.maxStreak ?? 0} icon={Flame} color="bg-red-500" />
      </div>

      {/* Scuola · Portale Istruttori */}
      <h2 className="text-sm font-semibold text-muted-foreground mb-3">{t("Scuola · Portale Insegnanti")}</h2>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-8">
        <StatCard label={t("Insegnanti")} value={stats?.instructors ?? 0} icon={Presentation} color="bg-rose-500" />
        <StatCard label={t("Classi")} value={stats?.classes ?? 0} icon={School} color="bg-fuchsia-500" />
        <StatCard label={t("Allievi")} value={stats?.students ?? 0} icon={GraduationCap} color="bg-lime-600" />
      </div>
    </>
  );
}
