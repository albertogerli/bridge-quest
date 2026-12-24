"use client";

import type { Stats } from "../_types";
import { useT } from "@/contexts/traduzioni-provider";

/** Classifica dei primi 10 utenti per XP. */
export function TopUsersPanel({ stats }: { stats: Stats | null }) {
  const t = useT();
  return (
    <div className="bg-card rounded-2xl border border-border p-5">
      <h2 className="text-sm font-semibold text-muted-foreground mb-4">
        {t("Top 10 utenti per XP")}
      </h2>
      <div className="space-y-2">
        {stats?.topUsers.map((u, i) => (
          <div key={u.id} className="flex items-center gap-3">
            <span className={`w-6 text-center font-black ${i === 0 ? "text-amber-500 text-lg" : i === 1 ? "text-muted-foreground text-base" : i === 2 ? "text-amber-700 text-base" : "text-muted-foreground text-sm"}`}>
              {i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `${i + 1}`}
            </span>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold text-foreground truncate">
                {u.display_name || "Anonimo"}
              </div>
            </div>
            <span className="text-sm font-bold text-[#003DA5]">
              {u.xp.toLocaleString("it-IT")} XP
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
