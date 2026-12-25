"use client";

import type { Stats } from "../_types";
import { useT } from "@/contexts/traduzioni-provider";

/** Segmentazione utenti per presenza di username BBO e associazione ASD. */
export function BboAsdSegmentation({ stats }: { stats: Stats | null }) {
  const t = useT();
  return (
    <div className="bg-card rounded-2xl border border-border p-5 mb-8">
      <h2 className="text-sm font-semibold text-muted-foreground mb-4">
        {t("Segmentazione BBO / Associazione")}
      </h2>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-emerald-50 rounded-xl p-4 border border-emerald-200">
          <div className="text-xs font-bold text-emerald-600 uppercase tracking-wider">BBO + ASD</div>
          <div className="text-2xl font-bold text-emerald-700 mt-1">
            {stats?.bboWithAsd ?? 0}
          </div>
          <div className="text-xs text-emerald-600/70 mt-0.5 font-semibold">
            {stats && stats.total > 0 ? Math.round(((stats.bboWithAsd) / stats.total) * 100) : 0}{t("% del totale")}
          </div>
        </div>
        <div className="bg-amber-50 rounded-xl p-4 border border-amber-200">
          <div className="text-xs font-bold text-amber-600 uppercase tracking-wider">{t("BBO senza ASD")}</div>
          <div className="text-2xl font-bold text-amber-700 mt-1">
            {stats?.bboWithoutAsd ?? 0}
          </div>
          <div className="text-xs text-amber-600/70 mt-0.5 font-semibold">
            {stats && stats.total > 0 ? Math.round(((stats.bboWithoutAsd) / stats.total) * 100) : 0}{t("% del totale")}
          </div>
        </div>
        <div className="bg-blue-50 rounded-xl p-4 border border-blue-200">
          <div className="text-xs font-bold text-blue-600 uppercase tracking-wider">{t("ASD senza BBO")}</div>
          <div className="text-2xl font-bold text-blue-700 mt-1">
            {stats?.asdWithoutBbo ?? 0}
          </div>
          <div className="text-xs text-blue-600/70 mt-0.5 font-semibold">
            {stats && stats.total > 0 ? Math.round(((stats.asdWithoutBbo) / stats.total) * 100) : 0}{t("% del totale")}
          </div>
        </div>
        <div className="bg-red-50 rounded-xl p-4 border border-red-200">
          <div className="text-xs font-bold text-red-600 uppercase tracking-wider">{t("No BBO, no ASD")}</div>
          <div className="text-2xl font-bold text-red-600 mt-1">
            {stats?.noBboNoAsd ?? 0}
          </div>
          <div className="text-xs text-red-600/70 mt-0.5 font-semibold">
            {stats && stats.total > 0 ? Math.round(((stats.noBboNoAsd) / stats.total) * 100) : 0}{t("% del totale")}
          </div>
        </div>
      </div>
      {/* Visual bar */}
      {stats && stats.total > 0 && (
        <div className="mt-4 flex rounded-full overflow-hidden h-4">
          <div className="bg-emerald-500 transition-all" style={{ width: `${(stats.bboWithAsd / stats.total) * 100}%` }} title={`BBO + ASD: ${stats.bboWithAsd}`} />
          <div className="bg-amber-400 transition-all" style={{ width: `${(stats.bboWithoutAsd / stats.total) * 100}%` }} title={t("BBO senza ASD: {n}", { n: stats.bboWithoutAsd })} />
          <div className="bg-blue-400 transition-all" style={{ width: `${(stats.asdWithoutBbo / stats.total) * 100}%` }} title={t("ASD senza BBO: {n}", { n: stats.asdWithoutBbo })} />
          <div className="bg-red-400 transition-all" style={{ width: `${(stats.noBboNoAsd / stats.total) * 100}%` }} title={t("No BBO, no ASD: {n}", { n: stats.noBboNoAsd })} />
        </div>
      )}
    </div>
  );
}
