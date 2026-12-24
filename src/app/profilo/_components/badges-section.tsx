"use client";

import { useState } from "react";
import Image from "next/image";
import { Check, Share2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { immagineMedaglia, MedagliaViva } from "@/components/tre/medaglia-viva";
import { useT } from "@/contexts/traduzioni-provider";
import { useLingua } from "@/hooks/use-lingua";
import type { SecretAchievement } from "@/hooks/use-secret-achievements";
import { badgeVicini } from "@/lib/profile-stats";
import type { ProfileBadge } from "../_types";

/**
 * LA BACHECA (24/12/2026). Medaglie di metallo su velluto blu al posto dei
 * cerchi grigi: prima le tre più vicine, con quanto manca; poi tutte. Un
 * tocco apre la medaglia in 3D, da girare. Quelle non prese sono ancora da
 * coniare — stesso disegno, metallo grezzo.
 */
export function BadgesSection({ badges, earnedCount, sharedBadge, onShareBadge, earnedSecretAchievements, totalSecretAchievements }: {
  badges: ProfileBadge[];
  earnedCount: number;
  sharedBadge: string | null;
  onShareBadge: (badgeName: string) => void;
  earnedSecretAchievements: SecretAchievement[];
  totalSecretAchievements: number;
}) {
  const t = useT();
  const { lingua } = useLingua();
  const [aperta, setAperta] = useState<string | null>(null);
  const scelta = badges.find((b) => b.slug === aperta) ?? null;
  const n = (v: number) => v.toLocaleString(lingua === "en" ? "en-US" : "it-IT");
  const quanto = (b: ProfileBadge) => t("{fatto} di {soglia}", { fatto: n(b.fatto ?? 0), soglia: n(b.soglia ?? 1) });
  const vicini = badgeVicini(badges);
  const nascosti = totalSecretAchievements - earnedSecretAchievements.length;
  return (
    <section className="velluto-bg rounded-3xl p-5 text-white shadow-xl sm:p-8">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="font-display text-2xl font-bold">{t("Le tue medaglie")}</h2>
        <p className="text-sm tabular-nums text-white/80">{t("{fatto} di {soglia}", { fatto: earnedCount, soglia: badges.length })}</p>
      </div>

      {vicini.length > 0 && (
        <ul className="mt-5 grid gap-3 md:grid-cols-3" aria-label={t("Le più vicine")}>
          {vicini.map((b) => (
            <li key={b.slug}>
              <button
                type="button"
                onClick={() => setAperta(b.slug)}
                className="flex w-full items-center gap-4 rounded-2xl bg-white/8 p-3 text-left transition-colors hover:bg-white/14 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/50"
              >
                {/* Si vede com'è una volta presa: è quella che si vuole. */}
                <Image src={immagineMedaglia(b.slug, true)} alt="" width={320} height={320} unoptimized className="size-20 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{t(b.name)}</span>
                  <span className="block text-sm text-white/80">{t(b.desc)}</span>
                  <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-black/35">
                    <span className="block h-full rounded-full bg-gold" style={{ width: `${((b.fatto ?? 0) / (b.soglia ?? 1)) * 100}%` }} />
                  </span>
                  <span className="mt-1 block text-sm tabular-nums text-white/80">{quanto(b)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <ul className="mt-6 grid grid-cols-3 gap-x-2 gap-y-5 sm:grid-cols-4 lg:grid-cols-6">
        {badges.map((b) => (
          <li key={b.slug}>
            <button
              type="button"
              onClick={() => setAperta(b.slug)}
              aria-label={`${t(b.name)}. ${b.earned ? t("Conquistata") : t("Da conquistare")}`}
              className="group flex w-full flex-col items-center gap-1.5 rounded-2xl p-1 text-center focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/50"
            >
              <Image src={immagineMedaglia(b.slug, b.earned)} alt="" width={320} height={320} unoptimized loading="lazy" className="w-full max-w-28 transition-transform duration-200 ease-out group-hover:-translate-y-1 group-active:scale-95 motion-reduce:transition-none" />
              <span className={`text-sm leading-tight ${b.earned ? "font-semibold" : "text-white/75"}`}>{t(b.name)}</span>
            </button>
          </li>
        ))}
      </ul>

      <div className="mt-7 border-t border-white/15 pt-5">
        <h3 className="font-display text-lg font-bold">{t("Medaglie segrete")}</h3>
        <ul className="mt-3 grid grid-cols-3 gap-x-2 gap-y-5 sm:grid-cols-4 lg:grid-cols-6">
          {earnedSecretAchievements.map((a) => (
            <li key={a.id} className="flex flex-col items-center gap-1.5 text-center">
              <Image src={immagineMedaglia("segreta", true)} alt="" width={320} height={320} unoptimized loading="lazy" className="w-full max-w-28" />
              <span className="text-sm font-semibold leading-tight">{t(a.name)}</span>
              <span className="text-sm leading-tight text-white/75">{t(a.description)}</span>
            </li>
          ))}
          {nascosti > 0 && (
            <li className="col-span-3 flex items-center gap-4">
              <Image src={immagineMedaglia("segreta", false)} alt="" width={320} height={320} unoptimized loading="lazy" className="size-20 shrink-0" />
              <p className="text-sm text-white/85 text-pretty">{t("{n} da scoprire. Nessuno ti dice come: si trovano giocando.", { n: nascosti })}</p>
            </li>
          )}
        </ul>
      </div>

      <Dialog open={scelta !== null} onOpenChange={(si) => !si && setAperta(null)}>
        <DialogContent className="velluto-bg max-w-sm rounded-3xl border-white/15 text-center text-white">
          {scelta && (
            <>
              <MedagliaViva key={scelta.slug} slug={scelta.slug} presa={scelta.earned} etichetta={t("Medaglia {nome}. Trascinala o toccala per girarla.", { nome: t(scelta.name) })} className="mx-auto h-72 w-full" />
              <DialogTitle className="font-display text-2xl font-bold">{t(scelta.name)}</DialogTitle>
              <DialogDescription className="text-base text-white/85">
                {t(scelta.desc)}
                {!scelta.earned && scelta.soglia ? <span className="mt-1 block tabular-nums">{quanto(scelta)}</span> : null}
              </DialogDescription>
              {scelta.earned && (
                <button type="button" onClick={() => onShareBadge(t(scelta.name))} className="mx-auto flex h-12 items-center gap-2 rounded-full bg-white px-6 font-bold text-figb-dark transition-transform active:scale-[0.98]">
                  {sharedBadge ? <Check className="size-5" aria-hidden="true" /> : <Share2 className="size-5" aria-hidden="true" />}
                  <span aria-live="polite">{sharedBadge ? t("Badge condiviso!") : t("Condividi")}</span>
                </button>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
