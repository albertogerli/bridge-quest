"use client";

import { useLocale } from "@/hooks/use-lingua";
import type { RefObject } from "react";
import { UserStatBox } from "./cards";
import { buildUserActivity, daysSince, isFullTimestamp, last30Days, rankBy } from "@/lib/admin-stats";
import { type LoginRecord, type UserRow } from "../_types";
import { useT } from "@/contexts/traduzioni-provider";

/** Scheda di dettaglio di un singolo utente (modale). */
export function UserDetailModal({
  user: u,
  users,
  loginHistory,
  dialogRef,
  onClose,
  formatLastLogin,
}: {
  user: UserRow;
  users: UserRow[];
  loginHistory: LoginRecord[];
  dialogRef: RefObject<HTMLDivElement | null>;
  onClose: () => void;
  formatLastLogin: (val: string | null) => string;
}) {
  const locale = useLocale();
  const t = useT();
  // Calculate days since registration
  const daysSinceReg = daysSince(u.created_at);

  const { activeDaysLog, activeDaySet, createdDay } = buildUserActivity(u, loginHistory);

  // Find user rank by XP
  const xpRank = rankBy(users, u.id, "xp");

  // Find user rank by hands
  const handsRank = rankBy(users, u.id, "hands_played");

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-user-dialog-title"
        className="bg-card rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto m-4"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-[#003DA5] to-[#0052CC] text-white p-6 rounded-t-2xl">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-white/20 flex items-center justify-center text-2xl font-bold">
                {(u.display_name || "?")[0].toUpperCase()}
              </div>
              <div>
                <h2 id="admin-user-dialog-title" className="text-xl font-bold">{u.display_name || t("Anonimo")}</h2>
                <div className="flex items-center gap-3 mt-1 text-sm text-white/80">
                  <span>{u.profile_type}</span>
                  {u.bbo_username && <span>BBO: {u.bbo_username}</span>}
                </div>
                {/* Link mailto: da qui si scrive all'utente senza passare per
                    copia-e-incolla, che è il modo tipico di sbagliare
                    destinatario. */}
                {u.email && (
                  <a
                    href={`mailto:${u.email}`}
                    onClick={(e) => e.stopPropagation()}
                    className="block mt-1 text-sm text-white/90 underline underline-offset-2 hover:text-white break-all"
                  >
                    {u.email}
                  </a>
                )}
              </div>
            </div>
            <button onClick={onClose} aria-label={t("Chiudi")} className="text-white/70 hover:text-white text-xl font-bold w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/10"><span aria-hidden="true">✕</span></button>
          </div>
        </div>

        {/* Stats grid */}
        <div className="p-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
            <UserStatBox label="XP" value={u.xp.toLocaleString(locale)} sub={`#${xpRank} su ${users.length}`} color="text-primary" />
            <UserStatBox label="Streak" value={u.streak > 0 ? `${u.streak}` : "0"} sub={u.streak > 0 ? t("giorni") : "—"} color="text-orange-500" />
            <UserStatBox label={t("Mani giocate")} value={u.hands_played.toLocaleString(locale)} sub={`#${handsRank} su ${users.length}`} color="text-emerald-600" />
            <UserStatBox label={t("Tempo in app")} value={(u.total_minutes || 0) >= 60 ? `${Math.floor(u.total_minutes / 60)}h ${u.total_minutes % 60}m` : `${u.total_minutes || 0}m`} sub={daysSinceReg > 0 ? t("{n} min/giorno", { n: Math.round((u.total_minutes || 0) / daysSinceReg) }) : "—"} color="text-violet-600" />
          </div>

          {/* Info table */}
          <div className="bg-muted rounded-xl p-4 mb-6">
            <h3 className="text-xs font-semibold text-muted-foreground mb-3">{t("Dettagli profilo")}</h3>
            <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t("Registrato")}</span>
                <span className="font-semibold text-foreground">{new Date(u.created_at).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" })}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t("Ultimo accesso")}</span>
                <span className="font-semibold text-foreground">{formatLastLogin(u.last_login)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">ASD</span>
                <span className="font-semibold text-foreground">{u.asd_name || t("Nessuno")}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t("Marketing")}</span>
                <span className={`font-semibold ${u.marketing_consent === true ? "text-emerald-600" : u.marketing_consent === false ? "text-red-500" : "text-muted-foreground"}`}>
                  {u.marketing_consent === true ? t("Accettato") : u.marketing_consent === false ? t("Rifiutato") : t("Non chiesto")}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t("Giorni dall'iscrizione")}</span>
                <span className="font-semibold text-foreground">{daysSinceReg}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t("ID")}</span>
                <span className="font-mono text-xs text-muted-foreground max-w-[160px] truncate" title={u.id}>{u.id}</span>
              </div>
            </div>
          </div>

          {/* Activity heatmap - last 30 days */}
          <div className="mb-6">
            <h3 className="text-xs font-semibold text-muted-foreground mb-3">{t("Attività ultimi 30 giorni")}</h3>
            <div className="flex gap-1 flex-wrap">
              {last30Days().map((d, i) => {
                const key = d.toISOString().split("T")[0];
                const wasActive = activeDaySet.has(key);
                const isToday = i === 29;
                const dayName = d.toLocaleDateString(locale, { weekday: "short" }).slice(0, 2);
                const dayNum = d.getDate();
                const isFirstOfWeek = d.getDay() === 1;
                return (
                  <div key={key} className={`flex flex-col items-center gap-0.5 ${isFirstOfWeek && i > 0 ? "ml-1" : ""}`} title={`${key}: ${wasActive ? "attivo" : "inattivo"}`}>
                    <div className={`w-7 h-7 rounded-md flex items-center justify-center text-xs font-bold transition-all ${
                      wasActive
                        ? "bg-emerald-500 text-white"
                        : isToday
                          ? "bg-muted text-muted-foreground ring-2 ring-gray-300"
                          : "bg-muted text-muted-foreground"
                    }`}>
                      {dayNum}
                    </div>
                    {(i === 0 || isFirstOfWeek) && <span className="text-xs text-muted-foreground">{dayName}</span>}
                  </div>
                );
              })}
            </div>
            <div className="mt-2 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-emerald-500" /> {t("Attivo")}</span>
              <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-muted" /> {t("Inattivo")}</span>
              <span className="ml-auto font-semibold">{t("{n} giorni attivi su 30", { n: activeDaySet.size })}</span>
            </div>
          </div>

          {/* Activity log from login_history */}
          {activeDaysLog.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-muted-foreground mb-3">{t("Log accessi ({n} giorni)", { n: activeDaysLog.length })}</h3>
              <div className="space-y-1 max-h-64 overflow-y-auto">
                {activeDaysLog.map(ad => {
                  const isRegistration = ad.date === createdDay;
                  return (
                    <div key={ad.date} className="flex items-center justify-between text-xs bg-muted rounded-lg px-3 py-2">
                      <span className="font-semibold text-foreground">
                        {new Date(ad.date + "T12:00:00").toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "short" })}
                        {isRegistration && <span className="ml-1.5 text-xs font-bold text-blue-500">{t("registrazione")}</span>}
                      </span>
                      <span className="text-muted-foreground flex items-center gap-1.5">
                        {ad.logins.map((login, i) => {
                          if (!isFullTimestamp(login)) return <span key={i}>—</span>;
                          const t = new Date(login);
                          return <span key={i} className="bg-card rounded px-1.5 py-0.5 text-muted-foreground">{t.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}</span>;
                        })}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
