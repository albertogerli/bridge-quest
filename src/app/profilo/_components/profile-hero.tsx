"use client";

import Image from "next/image";
import type { User } from "@supabase/supabase-js";
import { Flame, House, Settings } from "lucide-react";
import Link from "@/components/link";
import { VentaglioVivo } from "@/components/tre/ventaglio-vivo";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useT } from "@/contexts/traduzioni-provider";
import type { Profile } from "@/hooks/use-auth";
import { useLingua } from "@/hooks/use-lingua";
import type { ShopCosmetics } from "@/hooks/use-shop-cosmetics";
import { asdNameToSlug } from "@/lib/asd-utils";
import { rankAriaLabel, suitAriaLabel } from "@/lib/card-labels";
import { cartaDelLivello, facciaTre } from "@/lib/carta-livello";

/** Quante prese ha un livello: tredici, come una mano. */
const PRESE = 13;

/**
 * CHI SEI AL TAVOLO (24/12/2026). Il livello è una carta vera, in mano,
 * da sola: poche carte a ventaglio sembrano una mano di poker, e a bridge sono tredici. Si gira col dito: si parte dal 6 di fiori e si arriva all'Asso di picche.
 * Sotto, la strada verso la prossima carta è fatta di tredici prese.
 * Prima c'erano un anello con una percentuale e quattro riquadri di numeri.
 *
 * `profilo-stat-*` sono usati dai test E2E: non rinominarli.
 */
export function ProfileHero({ user, authProfile, cosmetics, level, levelName, nextLevelName, levelProgress, xpMancanti, streak, xp, moduli, mani, completato, conCarta }: {
  user: User | null;
  authProfile: Profile | null;
  cosmetics: ShopCosmetics;
  level: number;
  levelName: string;
  nextLevelName: string;
  levelProgress: number;
  xpMancanti: number;
  streak: number;
  xp: number;
  moduli: number;
  mani: number;
  completato: number;
  /** Solo nella vista dei progressi: nelle altre la testata resta bassa. */
  conCarta: boolean;
}) {
  const t = useT();
  const { lingua } = useLingua();
  const n = (v: number) => v.toLocaleString(lingua === "en" ? "en-US" : "it-IT");
  const carta = cartaDelLivello(level);
  const nome = (user && authProfile?.display_name) || t("Bridgista");
  const prese = levelProgress >= 100 ? PRESE : Math.floor((levelProgress / 100) * PRESE);
  const ultimo = xpMancanti <= 0;
  return (
    <section className="panno-bg relative overflow-hidden rounded-3xl text-white shadow-xl">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_70%_at_30%_10%,rgb(255_236_190/0.22),transparent)]" aria-hidden="true" />
      <Link href="/impostazioni" aria-label={t("Impostazioni")} className="absolute right-3 top-3 z-10 flex size-11 items-center justify-center rounded-full bg-black/20 text-white/90 transition-colors hover:bg-black/35">
        <Settings className="size-5" aria-hidden="true" />
      </Link>

      <div className={`relative grid gap-x-10 p-5 sm:p-8 ${conCarta ? "md:grid-cols-[21rem_minmax(0,1fr)] md:items-center" : ""}`}>
        {conCarta && (
          <VentaglioVivo
            key={level}
            facce={[facciaTre(carta.seme, carta.rango)]}
            etichetta={t("La tua carta: {carta}. Trascinala o toccala per girarla.", { carta: t("{rango} di {seme}", { rango: t(rankAriaLabel(carta.rango)), seme: t(suitAriaLabel(carta.seme)) }) })}
            className="mx-auto -mb-2 -mt-1 h-72 w-full max-w-88 md:h-92"
          />
        )}

        <div className="min-w-0">
          <div className="flex items-center gap-3 pr-12">
            <Avatar className={`size-14 shrink-0 ${cosmetics.avatarFrame || "ring-2 ring-white/40"}`}>
              {user && authProfile?.avatar_url ? (
                <Image src={authProfile.avatar_url} alt={t("Foto profilo")} width={56} height={56} className="size-14 rounded-full object-cover" />
              ) : (
                <AvatarFallback className="size-14 bg-figb text-xl font-bold text-white">{nome[0].toUpperCase()}</AvatarFallback>
              )}
            </Avatar>
            <div className="min-w-0">
              <h1 className="truncate font-display text-2xl font-bold leading-tight sm:text-3xl">{nome}</h1>
              {cosmetics.activeTitle && <p className="text-sm font-semibold text-gold">{t(cosmetics.activeTitle)}</p>}
              {user && authProfile?.asd_code && authProfile?.asd_name && (
                <Link href={`/circolo/${asdNameToSlug(authProfile.asd_name)}`} className="flex items-center gap-1.5 py-1 text-sm text-white/85 underline-offset-4 hover:underline">
                  <House className="size-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{authProfile.asd_name}</span>
                </Link>
              )}
              {user && authProfile?.bbo_username && <p className="text-sm text-white/75">BBO: {authProfile.bbo_username}</p>}
            </div>
          </div>

          {conCarta && (
            <>
              <h2 className="mt-6 font-display text-xl font-bold text-balance sm:text-2xl">{t("Livello {n} — {nome}", { n: level, nome: t(levelName) })}</h2>
              <div
                className="mt-3 flex gap-1"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={levelProgress}
                aria-label={t("Verso il prossimo livello")}
              >
                {Array.from({ length: PRESE }, (_, i) => (
                  <span key={i} className={`h-8 min-w-0 flex-1 rounded-[4px] sm:h-10 ${i < prese ? "bg-[#fffdf6] shadow-md" : "border border-white/25 bg-black/15"}`} />
                ))}
              </div>
              <p className="mt-2 text-sm text-white/85">
                {ultimo ? t("Hai in mano la carta più alta.") : t("Ancora {n} XP e diventi {nome}", { n: n(xpMancanti), nome: t(nextLevelName) })}
              </p>

              <dl className="mt-6 flex flex-wrap justify-between gap-x-3 gap-y-3 border-t sm:justify-start sm:gap-x-8 border-white/15 pt-4 [&_dd]:font-display [&_dd]:text-xl [&_dd]:font-bold [&_dd]:tabular-nums [&_dt]:text-sm [&_dt]:text-white/75 [&>div]:flex [&>div]:flex-col-reverse">
                <div data-testid="profilo-stat-moduli"><dt>{t("Moduli")}</dt><dd>{n(moduli)}</dd></div>
                <div data-testid="profilo-stat-mani"><dt>{t("Mani")}</dt><dd>{n(mani)}</dd></div>
                <div data-testid="profilo-stat-completato"><dt>{t("Completato")}</dt><dd>{completato}%</dd></div>
                <div><dt>XP</dt><dd>{n(xp)}</dd></div>
                <div><dt>{t("Streak")}</dt><dd className="flex items-center gap-1"><Flame className="size-5 text-gold" aria-hidden="true" />{t("{n} gg", { n: streak })}</dd></div>
              </dl>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
