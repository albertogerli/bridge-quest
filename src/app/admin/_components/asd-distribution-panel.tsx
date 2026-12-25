"use client";

import { useLocale } from "@/hooks/use-lingua";
import { asdMediansAreApproximate, buildAsdRows, filterAsdRows, formatMinutes } from "@/lib/admin-stats";
import type { AsdTab, Stats } from "../_types";
import { useT } from "@/contexts/traduzioni-provider";

/** Distribuzione ASD con tab per ASD / provincia / regione. */
export function AsdDistributionPanel({
  stats,
  asdTab,
  asdSearch,
  onTabChange,
  onSearchChange,
}: {
  stats: Stats | null;
  asdTab: AsdTab;
  asdSearch: string;
  onTabChange: (tab: AsdTab) => void;
  onSearchChange: (value: string) => void;
}) {
  const locale = useLocale();
  const t = useT();
  return (
    <div className="bg-card rounded-2xl border border-border p-5">
      <h2 className="text-sm font-semibold text-muted-foreground mb-3">
        {t("Distribuzione ASD")}
      </h2>
      {/* Tabs */}
      <div className="flex gap-1 bg-muted rounded-lg p-1 mb-3">
        {([["asd", t("Per ASD")], ["province", t("Per Provincia")], ["regione", t("Per Regione")]] as const).map(([key, label]) => (
          <button
            key={key}
            onClick={() => onTabChange(key)}
            className={`flex-1 text-xs font-semibold py-1.5 rounded-md transition-all ${
              asdTab === key ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {/* Search */}
      <input
        type="text"
        value={asdSearch}
        onChange={(e) => onSearchChange(e.target.value)}
        placeholder={asdTab === "asd" ? t("Cerca ASD...") : asdTab === "province" ? t("Cerca provincia...") : t("Cerca regione...")}
        className="w-full h-8 px-3 mb-3 rounded-lg border border-border bg-muted text-xs focus:outline-none focus:ring-2 focus:ring-[#003DA5]/30"
      />
      {stats && stats.asdDistribution.length > 0 ? (
        (() => {
          const dist = stats.asdDistribution;
          const q = asdSearch.toLowerCase();
          // Per provincia/regione le mediane sono ricostruite dalle mediane per
          // ASD (i dati per utente non arrivano fin qui): si dichiarano stime.
          const approx = asdMediansAreApproximate(asdTab);

          // Build aggregated data based on tab
          const rows = buildAsdRows(dist, asdTab);

          // Filter by search
          const filtered = filterAsdRows(rows, q);
          const maxCount = filtered[0]?.count || 1;
          const totalUsers = filtered.reduce((s, r) => s + r.count, 0);
          const lowEngagementCount = filtered.filter(r => r.lowEngagement).length;

          return (
            <>
              <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
                <span>{t("{n} {m} · {k} utenti", { n: filtered.length, m: asdTab === "asd" ? "ASD" : asdTab === "province" ? t("province") : t("regioni"), k: totalUsers })}</span>
                {approx && (
                  <span className="text-muted-foreground" title={t("Le mediane di gruppo sono ricostruite dalle mediane per ASD, non dai dati dei singoli utenti")}>
                    {t("mediane stimate")}
                  </span>
                )}
                {lowEngagementCount > 0 && asdTab === "asd" && (
                  <span className="text-orange-500 font-semibold">{t("{n} da riattivare", { n: lowEngagementCount })}</span>
                )}
              </div>
              <div className="space-y-0 max-h-[500px] overflow-y-auto pr-1">
                {filtered.map((row) => (
                  <div key={row.label} className={`py-3 border-b border-border last:border-0 ${row.lowEngagement ? "bg-orange-50/50 -mx-2 px-2 rounded-lg" : ""}`}>
                    {/* Header: name + count + low engagement badge */}
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-foreground break-words">{row.label}</p>
                        {row.detail && <p className="text-xs text-muted-foreground">{row.detail}</p>}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {row.lowEngagement && (
                          <span className="text-xs font-bold text-orange-600 bg-orange-100 rounded-full px-2 py-0.5">{t("RIATTIVARE")}</span>
                        )}
                        <span className="text-sm font-bold text-primary">{row.count}</span>
                      </div>
                    </div>

                    {/* Group stats (without top user) */}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mb-1">
                      <span className="text-xs text-muted-foreground">
                        {t("Mediana XP{n}:", { n: approx ? ` ${t("(stima)")}` : "" })}{" "}<span className="font-semibold text-foreground">{row.restMedianXp.toLocaleString(locale)}</span>
                        {row.count > 1 && <span className="text-muted-foreground ml-0.5">{t("({n} utenti)", { n: row.count - 1 })}</span>}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {t("Uso mediano{n}:", { n: approx ? ` ${t("(stima)")}` : "" })}{" "}<span className="font-semibold text-foreground">{formatMinutes(row.restMedianMinutes)}</span>
                      </span>
                      {row.firstSignup && row.lastActive && (
                        <span className="text-xs text-muted-foreground">
                          {row.firstSignup} → {row.lastActive}
                        </span>
                      )}
                    </div>

                    {/* Top performer — separated */}
                    <div className="flex items-center gap-1.5 mb-1.5 pl-2 border-l-2 border-amber-300">
                      <span className="text-xs text-amber-700 font-semibold">{row.topUser}</span>
                      <span className="text-xs text-amber-500">{row.topUserXp.toLocaleString(locale)} XP · {formatMinutes(row.medianMinutes)}</span>
                    </div>

                    {/* Bar */}
                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          row.lowEngagement ? "bg-orange-400/70" :
                          asdTab === "regione" ? "bg-emerald-500/70" : asdTab === "province" ? "bg-amber-500/70" : "bg-[#003DA5]/70"
                        }`}
                        style={{ width: `${Math.max((row.count / maxCount) * 100, 3)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </>
          );
        })()
      ) : (
        <p className="text-sm text-muted-foreground">{t("Nessun utente con ASD associato")}</p>
      )}
    </div>
  );
}
