"use client";

import { useLocale } from "@/hooks/use-lingua";
import { MiniCard } from "./cards";
import { GAME_LABELS, type GameStats } from "../_types";
import { useT } from "@/contexts/traduzioni-provider";

/** Statistiche giochi (RPC admin_game_stats). */
export function GameStatsPanel({ gameStats }: { gameStats: GameStats }) {
  const locale = useLocale();
  const t = useT();
  return (
    <div className="bg-card rounded-2xl border border-border p-5 mb-8">
      <h2 className="text-sm font-semibold text-muted-foreground mb-4">
        {t("Statistiche giochi")}
      </h2>

      {/* Counters */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
        <MiniCard label={t("Partite totali")} value={gameStats.totals.plays} color="text-primary" />
        <MiniCard label={t("Partite oggi")} value={gameStats.totals.playsToday} color="text-emerald-600" />
        <MiniCard label={t("Partite 7 giorni")} value={gameStats.totals.plays7d} color="text-purple-600" />
        <MiniCard label={t("Giocatori unici")} value={gameStats.totals.players} color="text-teal-600" />
        <MiniCard label={t("Giocatori 7 giorni")} value={gameStats.totals.players7d} color="text-cyan-600" />
      </div>

      {/* 30-day plays trend */}
      <h3 className="text-xs font-semibold text-muted-foreground mb-2">
        {t("Partite ultimi 30 giorni")}
      </h3>
      <div className="flex items-end gap-[2px] mb-1" style={{ height: 90 }}>
        {(() => {
          const maxPlays = Math.max(...gameStats.daily.map((d) => d.plays), 1);
          return gameStats.daily.map((d) => {
            const ratio = d.plays / maxPlays;
            const barH = d.plays > 0 ? Math.max(ratio * 78, 6) : 0;
            const isToday = d.date === new Date().toISOString().split("T")[0];
            return (
              <div
                key={d.date}
                className="flex-1 flex flex-col items-center justify-end h-full"
                title={t("{n}: {m} partite · {k} giocatori", { n: d.date, m: d.plays, k: d.players })}
              >
                {d.plays > 0 && ratio >= 0.5 && (
                  <span className="text-xs font-bold text-muted-foreground mb-0.5">{d.plays}</span>
                )}
                <div
                  className={`w-full rounded-t transition-all ${isToday ? "bg-emerald-500" : "bg-violet-500/60"}`}
                  style={{ height: barH }}
                />
              </div>
            );
          });
        })()}
      </div>
      <div className="flex justify-between mb-6">
        <span className="text-xs text-muted-foreground">{gameStats.daily[0]?.date.slice(5)}</span>
        <span className="text-xs text-muted-foreground">{t("oggi")}</span>
      </div>

      {/* Per-game breakdown */}
      <h3 className="text-xs font-semibold text-muted-foreground mb-2">
        {t("Per gioco")}
      </h3>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-muted text-left text-xs font-semibold text-muted-foreground">
              <th className="px-3 py-2">{t("Gioco")}</th>
              <th className="px-3 py-2 text-right">{t("Partite")}</th>
              <th className="px-3 py-2 text-right">{t("Ultimi 7 gg")}</th>
              <th className="px-3 py-2 text-right">{t("Giocatori")}</th>
              <th className="px-3 py-2 text-right">{t("Punteggio medio")}</th>
              <th className="px-3 py-2">{t("Ultima partita")}</th>
              <th className="px-3 py-2 w-1/4">{t("Quota")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(() => {
              const maxGame = Math.max(...gameStats.byGame.map((g) => g.plays), 1);
              return gameStats.byGame.map((g) => (
                <tr key={g.game} className="hover:bg-violet-50/40 transition-colors">
                  <td className="px-3 py-2 font-semibold text-foreground">
                    {t(GAME_LABELS[g.game] ?? g.game)}
                  </td>
                  <td className="px-3 py-2 text-right font-bold text-primary">
                    {g.plays.toLocaleString(locale)}
                  </td>
                  <td className="px-3 py-2 text-right text-muted-foreground">
                    {g.plays7d > 0 ? g.plays7d.toLocaleString(locale) : "—"}
                  </td>
                  <td className="px-3 py-2 text-right text-muted-foreground">{g.players}</td>
                  <td className="px-3 py-2 text-right text-muted-foreground">
                    {g.avgScore != null ? g.avgScore.toLocaleString(locale) : "—"}
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">{g.lastPlayed ?? "—"}</td>
                  <td className="px-3 py-2">
                    <div className="h-2 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-violet-500/70"
                        style={{ width: `${Math.max((g.plays / maxGame) * 100, 2)}%` }}
                      />
                    </div>
                  </td>
                </tr>
              ));
            })()}
          </tbody>
        </table>
      </div>
    </div>
  );
}
