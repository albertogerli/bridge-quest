"use client";

import { useLocale } from "@/hooks/use-lingua";
import type { Stats } from "../_types";
import { useT } from "@/contexts/traduzioni-provider";

/** Metriche di engagement, tempo in app e consenso marketing. */
export function EngagementMetrics({ stats }: { stats: Stats | null }) {
  const locale = useLocale();
  const t = useT();
  return (
    <>
      {/* Engagement metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <div className="bg-card rounded-2xl border border-border p-4">
          <div className="text-xs font-semibold text-muted-foreground">{t("XP totale")}</div>
          <div className="text-2xl font-bold text-primary mt-1">
            {(stats?.totalXp ?? 0).toLocaleString(locale)}
          </div>
        </div>
        <div className="bg-card rounded-2xl border border-border p-4">
          <div className="text-xs font-semibold text-muted-foreground">{t("XP medio/utente")}</div>
          <div className="text-2xl font-bold text-primary mt-1">
            {(stats?.avgXp ?? 0).toLocaleString(locale)}
          </div>
        </div>
        <div className="bg-card rounded-2xl border border-border p-4">
          <div className="text-xs font-semibold text-muted-foreground">{t("Mani medie/utente")}</div>
          <div className="text-2xl font-bold text-foreground mt-1">
            {(stats?.avgHands ?? 0).toLocaleString(locale)}
          </div>
        </div>
        <div className="bg-card rounded-2xl border border-border p-4">
          <div className="text-xs font-semibold text-muted-foreground">{t("Retention 7 giorni")}</div>
          <div className="text-2xl font-bold mt-1" style={{ color: (stats?.retention7d ?? 0) >= 30 ? "#059669" : "#dc2626" }}>
            {stats?.retention7d ?? 0}%
          </div>
        </div>
      </div>

      {/* Marketing consent + Time tracking */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <div className="bg-card rounded-2xl border border-border p-4">
          <div className="text-xs font-semibold text-muted-foreground">{t("Tempo totale app")}</div>
          <div className="text-2xl font-bold text-primary mt-1">
            {Math.round((stats?.totalMinutesAll ?? 0) / 60)}h {(stats?.totalMinutesAll ?? 0) % 60}m
          </div>
        </div>
        <div className="bg-card rounded-2xl border border-border p-4">
          <div className="text-xs font-semibold text-muted-foreground">{t("Tempo medio/utente")}</div>
          <div className="text-2xl font-bold text-foreground mt-1">
            {stats?.avgMinutes ?? 0} min
          </div>
        </div>
        <div className="bg-card rounded-2xl border border-border p-4">
          <div className="text-xs font-semibold text-muted-foreground">{t("Marketing sì/no")}</div>
          <div className="text-2xl font-bold mt-1">
            <span className="text-emerald-600">{stats?.marketingAccepted ?? 0}</span>
            <span className="text-muted-foreground mx-1">/</span>
            <span className="text-red-500">{stats?.marketingDeclined ?? 0}</span>
          </div>
          <div className="text-xs text-muted-foreground mt-0.5">
            {t("{n} non chiesto", { n: stats?.marketingPending ?? 0 })}
          </div>
        </div>
        <div className="bg-card rounded-2xl border border-border p-4">
          <div className="text-xs font-semibold text-muted-foreground">{t("Consenso %")}</div>
          <div className="text-2xl font-bold mt-1" style={{
            color: ((stats?.marketingAccepted ?? 0) + (stats?.marketingDeclined ?? 0)) > 0
              ? (stats!.marketingAccepted / (stats!.marketingAccepted + stats!.marketingDeclined) >= 0.5 ? "#059669" : "#dc2626")
              : "#6b7280"
          }}>
            {((stats?.marketingAccepted ?? 0) + (stats?.marketingDeclined ?? 0)) > 0
              ? Math.round((stats!.marketingAccepted / (stats!.marketingAccepted + stats!.marketingDeclined)) * 100)
              : 0}%
          </div>
        </div>
      </div>
    </>
  );
}
