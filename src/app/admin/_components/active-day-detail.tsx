"use client";

import { useLocale } from "@/hooks/use-lingua";
import { formatMinutes, isFullTimestamp, resolveDayUsers } from "@/lib/admin-stats";
import { type DailyActivity, type UserRow } from "../_types";
import { useT } from "@/contexts/traduzioni-provider";

/** Tabella di dettaglio degli utenti attivi in un singolo giorno. */
export function ActiveDayDetail({
  day,
  expandedDay,
  users,
  onClose,
  onSelectUser,
}: {
  day: DailyActivity;
  expandedDay: string;
  users: UserRow[];
  onClose: () => void;
  onSelectUser: (id: string) => void;
}) {
  const locale = useLocale();
  const t = useT();
  const dayLabel = new Date(expandedDay + "T12:00:00").toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" });
  // Resolve full user data for active users that day
  const dayUsers = resolveDayUsers(day.activeUsers, users);

  return (
    <div className="border-t border-border pt-3">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-bold text-foreground capitalize">{dayLabel}</h3>
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-teal-600 bg-teal-50 px-2 py-0.5 rounded-full">
            {t("{n} utenti", { n: dayUsers.length })}
          </span>
          <button onClick={onClose} className="text-xs text-muted-foreground hover:text-muted-foreground">✕</button>
        </div>
      </div>
      {dayUsers.length > 0 ? (
        <div className="overflow-x-auto max-h-80 overflow-y-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-muted text-left text-xs font-semibold text-muted-foreground">
                <th className="px-3 py-2">{t("Utente")}</th>
                <th className="px-3 py-2">{t("Tipo")}</th>
                <th className="px-3 py-2">BBO</th>
                <th className="px-3 py-2 text-right">XP</th>
                <th className="px-3 py-2 text-right">{t("Streak")}</th>
                <th className="px-3 py-2 text-right">{t("Mani")}</th>
                <th className="px-3 py-2">ASD</th>
                <th className="px-3 py-2 text-right">{t("Tempo")}</th>
                <th className="px-3 py-2">{t("Accesso")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {dayUsers.map((u) => (
                <tr key={u.id} className="hover:bg-blue-50/50 cursor-pointer transition-colors" onClick={() => onSelectUser(u.id)}>
                  <td className="px-3 py-2 font-semibold text-foreground">{u.display_name || "—"}</td>
                  <td className="px-3 py-2">{u.profile_type}</td>
                  <td className="px-3 py-2 text-muted-foreground">{u.bbo_username || "—"}</td>
                  <td className="px-3 py-2 text-right font-bold text-primary">{u.xp.toLocaleString(locale)}</td>
                  <td className="px-3 py-2 text-right">{u.streak > 0 ? `${u.streak}` : "—"}</td>
                  <td className="px-3 py-2 text-right text-muted-foreground">{u.hands_played}</td>
                  <td className="px-3 py-2 text-muted-foreground max-w-[120px] truncate" title={u.asd_name || ""}>{u.asd_name || "—"}</td>
                  <td className="px-3 py-2 text-right text-muted-foreground">
                    {formatMinutes(u.total_minutes || 0)}
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">
                    {isFullTimestamp(u.login_time) ? new Date(u.login_time).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }) : u.login_time}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">{t("Nessun utente attivo questo giorno")}</p>
      )}
    </div>
  );
}
