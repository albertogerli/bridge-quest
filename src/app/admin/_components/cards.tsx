"use client";

import { useLocale } from "@/hooks/use-lingua";
import type { LucideIcon } from "lucide-react";

/** Primitive di presentazione condivise dalla dashboard admin. */

export function StatCard({
  label,
  value,
  icon: Icona,
  color,
}: {
  label: string;
  value: number;
  icon: LucideIcon;
  color: string;
}) {
  const locale = useLocale();
  return (
    <div className="bg-card rounded-2xl border border-border p-4 sm:p-5">
      <div className="flex items-center gap-3 mb-2">
        <div
          className={`size-10 shrink-0 ${color} rounded-xl flex items-center justify-center text-white text-lg`}
        >
          <Icona className="size-5" aria-hidden="true" />
        </div>
        <div className="text-sm font-semibold leading-tight text-muted-foreground">{label}</div>
      </div>
      <div className="font-display text-3xl font-bold tabular-nums text-foreground">{value.toLocaleString(locale)}</div>
    </div>
  );
}

export function MiniCard({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="text-center">
      <div className={`text-2xl font-black ${color}`}>{value}</div>
      <div className="text-xs text-muted-foreground mt-0.5">{label}</div>
    </div>
  );
}

export function UserStatBox({ label, value, sub, color }: { label: string; value: string; sub: string; color: string }) {
  return (
    <div className="bg-muted rounded-xl p-3 text-center">
      <div className="text-xs font-semibold text-muted-foreground">{label}</div>
      <div className={`text-xl font-bold mt-1 ${color}`}>{value}</div>
      <div className="text-xs text-muted-foreground mt-0.5">{sub}</div>
    </div>
  );
}
