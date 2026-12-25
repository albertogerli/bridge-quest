"use client";

import { useLocale } from "@/hooks/use-lingua";
import { formatMinutes } from "@/lib/admin-stats";
import { type SortDir, type SortKey, type UserRow } from "../_types";
import { useT } from "@/contexts/traduzioni-provider";

/** Tabella utenti con ricerca e ordinamento per colonna. */
export function UsersTable({
  users,
  search,
  onSearchChange,
  sortKey,
  sortDir,
  onSort,
  onSelectUser,
  formatLastLogin,
}: {
  users: UserRow[];
  search: string;
  onSearchChange: (value: string) => void;
  sortKey: SortKey;
  sortDir: SortDir;
  onSort: (key: SortKey) => void;
  onSelectUser: (id: string) => void;
  formatLastLogin: (val: string | null) => string;
}) {
  const locale = useLocale();
  const t = useT();
  return (
    <div className="bg-card rounded-2xl border border-border overflow-hidden">
      <div className="p-5 border-b border-border flex items-center justify-between">
        <h2 className="text-lg font-semibold text-foreground">
          {t("Utenti ({n})", { n: users.length })}
        </h2>
        <input
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={t("Cerca per nome, BBO o email...")}
          className="w-60 h-10 px-4 rounded-xl border border-border bg-muted text-sm focus:outline-none focus:ring-2 focus:ring-[#003DA5]"
        />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-muted text-left text-xs font-semibold text-muted-foreground">
              <SortTh label={t("Utente")} field="display_name" current={sortKey} dir={sortDir} onClick={onSort} />
              <SortTh label={t("Tipo")} field="profile_type" current={sortKey} dir={sortDir} onClick={onSort} />
              <th className="px-5 py-3">BBO</th>
              <SortTh label="XP" field="xp" current={sortKey} dir={sortDir} onClick={onSort} align="right" />
              <SortTh label="Streak" field="streak" current={sortKey} dir={sortDir} onClick={onSort} align="right" />
              <SortTh label={t("Mani")} field="hands_played" current={sortKey} dir={sortDir} onClick={onSort} align="right" />
              <SortTh label="ASD" field="asd" current={sortKey} dir={sortDir} onClick={onSort} />
              <SortTh label={t("Tempo")} field="total_minutes" current={sortKey} dir={sortDir} onClick={onSort} align="right" />
              <SortTh label={t("Registrato")} field="created_at" current={sortKey} dir={sortDir} onClick={onSort} />
              <SortTh label={t("Ultimo accesso")} field="last_login" current={sortKey} dir={sortDir} onClick={onSort} />
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {users.map((u) => (
              <tr key={u.id} className="hover:bg-blue-50/50 transition-colors cursor-pointer" onClick={() => onSelectUser(u.id)}>
                {/* L'email sta sotto il nome invece che in una colonna sua:
                    la tabella ha già dieci colonne e un indirizzo è lungo. */}
                <td className="px-5 py-3 font-semibold text-foreground">
                  <span className="hover:text-primary hover:underline">{u.display_name || "—"}</span>
                  {u.email && (
                    <span className="block font-normal text-xs text-muted-foreground truncate max-w-[15rem]" title={u.email}>
                      {u.email}
                    </span>
                  )}
                </td>
                <td className="px-5 py-3">
                  <span className="inline-flex items-center gap-1">
                    <span className="capitalize text-muted-foreground">{u.profile_type}</span>
                  </span>
                </td>
                <td className="px-5 py-3 text-muted-foreground">
                  {u.bbo_username || "—"}
                </td>
                <td className="px-5 py-3 text-right font-bold text-primary">
                  {u.xp.toLocaleString(locale)}
                </td>
                <td className="px-5 py-3 text-right">
                  {u.streak > 0 ? `${u.streak}` : "—"}
                </td>
                <td className="px-5 py-3 text-right text-muted-foreground">
                  {u.hands_played}
                </td>
                <td className="px-5 py-3 text-muted-foreground text-xs">
                  {u.asd_name || "—"}
                </td>
                <td className="px-5 py-3 text-right text-muted-foreground text-xs">
                  {formatMinutes(u.total_minutes || 0)}
                </td>
                <td className="px-5 py-3 text-muted-foreground text-xs">
                  {new Date(u.created_at).toLocaleDateString(locale)}
                </td>
                <td className="px-5 py-3 text-muted-foreground text-xs">
                  {formatLastLogin(u.last_login)}
                </td>
              </tr>
            ))}
            {users.length === 0 && (
              <tr>
                <td colSpan={10} className="px-5 py-10 text-center text-muted-foreground">
                  {search ? t("Nessun utente trovato") : t("Nessun utente registrato")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SortTh({
  label,
  field,
  current,
  dir,
  onClick,
  align,
}: {
  label: string;
  field: SortKey;
  current: SortKey;
  dir: SortDir;
  onClick: (k: SortKey) => void;
  align?: "right";
}) {
  const active = current === field;
  return (
    <th
      className={`px-5 py-3 cursor-pointer hover:text-foreground select-none ${align === "right" ? "text-right" : ""}`}
      onClick={() => onClick(field)}
    >
      {label}
      {active && (
        <span className="ml-1">{dir === "asc" ? "↑" : "↓"}</span>
      )}
    </th>
  );
}
