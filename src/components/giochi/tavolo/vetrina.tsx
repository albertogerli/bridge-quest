"use client";

import { useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { ChevronRight } from "lucide-react";
import Link from "@/components/link";
import { testiVetrina } from "@/components/giochi/tavolo/testi-vetrina";
import { useT } from "@/contexts/traduzioni-provider";
import { getTodayString } from "@/lib/daily-hand";
import { GIOCHI_TAVOLO, giocoDiOggi, haProvato, puntoDi, rottaDi, type GiocoTavolo, type Punto } from "@/lib/giochi-tavolo";
import type { Traduttore } from "@/lib/traduzioni";

const maiCambia = () => () => {};
/** Vero dopo il primo disegno: data e progressi stanno nel browser, il server non li sa. */
const useNelBrowser = () => useSyncExternalStore(maiCambia, () => true, () => false);

const leggi = (chiave: string) => { try { return localStorage.getItem(chiave); } catch { return null; } };
const detto = (t: Traduttore, p: Punto) =>
  p.tipo === "risolti" ? t("{n} su 100 risolti", { n: p.n })
    : p.tipo === "gradino" ? t("Riprendi dal gradino {n}", { n: p.n })
      : t("Il tuo record: {n}", { n: p.n });

/**
 * I MANIFESTI (26/12/2026). I quattro giochi al tavolo erano quattro tessere in
 * mezzo a venti, e sul telefono nemmeno dicevano cosa si fa. Qui ognuno ha la
 * sua scena, la domanda a cui rispondi e il punto a cui sei arrivato.
 */
export function VetrinaGiochi({ titolo, className = "", solo = GIOCHI_TAVOLO }: { titolo?: string; className?: string; solo?: readonly GiocoTavolo[] }) {
  const t = useT();
  const testi = testiVetrina(t);
  const qui = useNelBrowser();
  return (
    <section className={className}>
      {titolo && <h2 className="mb-3 font-display text-2xl font-bold lg:mb-4 lg:text-3xl">{titolo}</h2>}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-3 lg:grid-cols-4 lg:gap-4">
        {solo.map((g) => {
          const punto = qui ? puntoDi(g, leggi) : null;
          return (
            <Link
              key={g}
              href={rottaDi(g)}
              className="group relative isolate flex aspect-[4/5] min-h-fit flex-col justify-end overflow-hidden rounded-2xl bg-[#0a100d] text-white shadow-md transition-transform active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/60"
            >
              <Image src={`/3d/giochi/${g}.webp`} alt="" width={800} height={1000} unoptimized loading="lazy" className="absolute inset-0 -z-10 h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105 motion-reduce:transition-none" />
              <span className="absolute inset-0 -z-10 bg-gradient-to-t from-black/95 via-black/65 via-35% to-transparent to-65%" aria-hidden="true" />
              <span className="px-3 pb-3 pt-28 lg:px-5 lg:pb-5">
                <span className="block font-display text-xl font-bold leading-tight lg:text-3xl">{testi[g].nome}</span>
                <span className="mt-0.5 block text-pretty text-[15px] leading-snug text-white/90 lg:mt-1 lg:text-lg">{testi[g].promessa}</span>
                {punto && <span className="mt-1 block text-sm font-semibold tabular-nums text-[#ffd873]">{detto(t, punto)}</span>}
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/** Uno dei quattro, a rotazione, a tutta larghezza: per la home, dove quattro sarebbero troppi. */
export function GiocoDiOggi({ nascosti, seProvato = false }: {
  nascosti?: Set<string>;
  /** Solo per chi ne ha già giocato uno: il principiante vede un passo solo, ma chi è arrivato dal link di un amico deve ritrovare il gioco. */
  seProvato?: boolean;
}) {
  const t = useT();
  const qui = useNelBrowser();
  const ammessi = GIOCHI_TAVOLO.filter((g) => !nascosti?.has(rottaDi(g)));
  const [oggi] = useState(() => getTodayString(Date.now()));
  const g = qui ? giocoDiOggi(oggi, ammessi) : null;
  if (!ammessi.length || (seProvato && !(qui && haProvato(leggi)))) return null;
  if (!g) return <div className="aspect-[16/10] rounded-2xl bg-[#0a100d] sm:aspect-[3/1]" aria-hidden="true" />;
  const testo = testiVetrina(t)[g], punto = puntoDi(g, leggi);
  return (
    <Link
      href={g === "finale" ? `${rottaDi(g)}?giorno` : rottaDi(g)}
      className="group relative isolate flex min-h-fit flex-col justify-end overflow-hidden rounded-2xl bg-[#0a100d] p-5 pt-[46%] text-white shadow-md transition-transform active:scale-[0.99] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/60 sm:aspect-[3/1] sm:justify-center sm:pt-5 lg:p-10"
    >
      <Image src={`/3d/giochi/${g}-largo.jpg`} alt="" width={1200} height={630} unoptimized className="absolute inset-x-0 top-0 -z-10 h-auto w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] motion-reduce:transition-none sm:left-auto sm:right-0 sm:h-full sm:w-3/5" />
      <span className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0a100d] from-45% to-transparent to-75% sm:bg-gradient-to-r sm:to-100% sm:from-[#0a100d] sm:from-40% sm:via-[#0a100d]/60 sm:via-55%" aria-hidden="true" />
      <span className="text-sm font-semibold text-[#ffd873] lg:text-base">{t("Il gioco di oggi")}</span>
      <span className="font-display text-3xl font-bold leading-tight lg:text-5xl">{testo.nome}</span>
      <span className="text-pretty text-base text-white/90 sm:max-w-[45%] lg:mt-1 lg:text-xl">{testo.promessa}</span>
      <span className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="flex min-h-12 items-center gap-1 rounded-full bg-white px-6 text-lg font-bold text-[#17212b]">{t("Gioca")}<ChevronRight className="size-5" aria-hidden="true" /></span>
        {punto && <span className="text-sm font-semibold tabular-nums text-[#ffd873]">{detto(t, punto)}</span>}
      </span>
    </Link>
  );
}

/** Alla fine di un gioco: gli altri tre, senza tornare indietro a cercarli. */
export function AltriGiochi({ tranne }: { tranne: GiocoTavolo }) {
  const t = useT();
  const testi = testiVetrina(t);
  return (
    <nav aria-label={t("Prova anche")} className="mx-auto mt-8 w-full max-w-md">
      <p className="mb-2 text-base font-semibold">{t("Prova anche")}</p>
      <ul className="grid grid-cols-3 gap-2">
        {GIOCHI_TAVOLO.filter((g) => g !== tranne).map((g) => (
          <li key={g}>
            <Link href={rottaDi(g)} className="block rounded-xl transition-transform active:scale-[0.97]">
              <Image src={`/3d/giochi/${g}.webp`} alt="" width={800} height={1000} unoptimized className="aspect-square w-full rounded-xl object-cover object-top ring-1 ring-white/25" />
              <span className="mt-1 block text-[15px] font-semibold leading-tight">{testi[g].nome}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
