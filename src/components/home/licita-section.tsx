"use client";

import { ChevronRight } from "lucide-react";

import { Gettone } from "@/components/tre/gettone";
import Link from "@/components/link";
import { useT } from "@/contexts/traduzioni-provider";

/**
 * La licita in prima pagina.
 *
 * PERCHÉ STA QUI E NON SOLO DENTRO /gioca. È la parte del prodotto su cui si
 * gioca davvero con gli altri — le stesse smazzate per tutti, il confronto col
 * campo, i tornei con la classifica — ed era raggiungibile solo scendendo di
 * un livello nell'hub. Tre voci nascoste dietro un tocco in più sono tre voci
 * che gli iscritti non sanno che esistono.
 *
 * TRE PORTE ALLA STESSA COSA, in ordine di quanto è facile cominciare: da soli
 * col compagno finto, con un amico vero, o nel torneo dove si finisce in
 * classifica. Il sottotitolo dice cosa succede davvero, non cosa promette.
 *
 * Un foglio solo con tre righe, non tre tessere: sono tre modi della stessa
 * cosa, e tre tessere uguali in fila si leggono come tre cose diverse
 * (18/11/2026).
 */
const PORTE = [
  {
    href: "/gioca/licita",
    icona: "licita" as const,
    titolo: "Licita e vediamo",
    desc: "Vedi solo la tua mano: dichiara col compagno e prendi le stelle",
    nuovo: true,
  },
  {
    href: "/gioca/licita-amico",
    icona: "licita-amico" as const,
    titolo: "Licita con un amico",
    desc: "Ognuno vede la sua mano e dichiara quando può",
    nuovo: true,
  },
  {
    href: "/gioca/torneo-licita",
    icona: "torneo-licita" as const,
    titolo: "Tornei di licita",
    desc: "8 mani al giorno, 24 a settimana: stesse smazzate per tutti",
    nuovo: false,
  },
];

export function LicitaSection() {
  const t = useT();
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="flex items-baseline justify-between gap-3 px-5 pt-5">
        <h2 className="font-display text-xl font-bold">{t("Dichiara con gli altri")}</h2>
        <Link href="/gioca" className="text-sm font-semibold text-primary hover:underline">
          {t("Tutti i giochi")}
        </Link>
      </div>
      <ul className="mt-3 divide-y divide-border border-t border-border xl:grid xl:grid-cols-3 xl:divide-x xl:divide-y-0">
        {PORTE.map((p) => (
          <li key={p.href}>
            <Link href={p.href} className="group flex min-h-16 items-center gap-4 px-4 py-2.5 transition-colors hover:bg-muted/40 xl:h-full xl:flex-col xl:gap-3 xl:px-5 xl:py-6 xl:text-center">
              <Gettone nome={p.icona} className="size-14 transition-transform duration-200 group-hover:-translate-y-1 motion-reduce:transition-none xl:size-28" />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 xl:flex-wrap xl:justify-center">
                  <span className="text-lg font-semibold leading-tight">{t(p.titolo)}</span>
                  {p.nuovo && (
                    <span className="rounded-full bg-gold/25 px-2 py-0.5 text-xs font-bold text-foreground">{t("Nuovo")}</span>
                  )}
                </span>
                <span className="block text-sm text-muted-foreground text-pretty">{t(p.desc)}</span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground xl:hidden" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
