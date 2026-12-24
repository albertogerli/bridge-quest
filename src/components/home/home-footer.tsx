"use client";

import Link from "@/components/link";
import { useT } from "@/contexts/traduzioni-provider";
import Image from "next/image";

export function HomeFooter() {
  const t = useT();
  return (
    <section className="px-4 sm:px-5 pb-6 lg:hidden">
      <div className="mx-auto max-w-lg">
        <div className="rounded-2xl bg-figb/5 dark:bg-primary/10 border border-figb/15 dark:border-primary/20 p-5 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element -- SVG: next/image non ottimizza gli SVG */}
          <img src="/logo-bridgelab.svg" alt={t("Logo BridgeLab")} className="dark:rounded-lg dark:bg-foreground dark:px-2 dark:py-1 h-10 mx-auto mb-4" />
          <div className="flex items-center justify-center gap-5 mb-3">
            <Image src="/icons/logo-figb.png" alt={t("Logo FIGB - Federazione Italiana Gioco Bridge")} width={400} height={355} className="h-12 w-auto" />
            <Image src="/icons/logo-coni.png" alt={t("Logo CONI - Comitato Olimpico Nazionale Italiano")} width={400} height={146} className="h-9 w-auto" />
          </div>
          <p className="text-xs font-bold text-figb/80 dark:text-primary/80 uppercase tracking-wider mb-1">
            {t("Un progetto della")}
          </p>
          <p className="text-lg font-bold text-figb dark:text-primary">
            {t("Federazione Italiana Gioco Bridge")}
          </p>
          <p className="mt-2 text-sm font-semibold text-figb dark:text-primary">
            {t("Contenuti tecnici a cura della Commissione del Settore Insegnamento")}
          </p>
          <p className="mt-2 text-xs text-figb dark:text-primary">
            {t("Sviluppo e hosting: Alberto Giovanni Gerli / Tourbillon Tech S.r.l.")}
          </p>
          <Link href="/privacy" className="mt-2 inline-block text-xs text-figb/50 dark:text-primary/60 underline">
            {t("Privacy e Cookie Policy")}
          </Link>
        </div>
      </div>
    </section>
  );
}
