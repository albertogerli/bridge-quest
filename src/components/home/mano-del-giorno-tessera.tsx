"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, ChevronRight } from "lucide-react";
import Link from "@/components/link";
import { Ventaglio } from "@/components/bridge/ventaglio";
import { ScenaTavolo, TASTO_SCENA } from "@/components/home/scena-tavolo";
import { useT } from "@/contexts/traduzioni-provider";
import { useLingua } from "@/hooks/use-lingua";
import { getSmazzataForDate, getTodayString } from "@/lib/daily-hand";
import { getDailyResult } from "@/app/gioca/mano-del-giorno/_storage";
import { useContrattoLeggibile } from "@/hooks/use-contratto-leggibile";
import { ordinaManoAlternata } from "@/lib/ordine-semi";
import { toGamePosition } from "@/lib/bridge-engine";

/**
 * La Mano del giorno, già sul panno: le carte sono grandi quanto al tavolo e
 * sotto c'è un tasto solo. Sta in Gioca e nella home, con lo stesso aspetto.
 */
export function ManoDelGiornoTessera({ pool, scena = false }: {
  pool: Parameters<typeof getSmazzataForDate>[1];
  /** Sul computer: il tavolo di notte a tutta larghezza, con le carte grandi. */
  scena?: boolean;
}) {
  const contrattoLeggibile = useContrattoLeggibile();
  const t = useT();
  const { lingua } = useLingua();
  // La data si legge dopo il primo disegno: sul server sarebbe un altro giorno.
  const [oggi, setOggi] = useState<string | null>(null);
  const [fatta, setFatta] = useState(false);
  useEffect(() => {
    const giornoDiOggi = getTodayString(Date.now());
    // eslint-disable-next-line react-hooks/set-state-in-effect -- data locale letta dopo il mount: sul server il giorno può essere un altro, e il disegno non deve divergere
    setOggi(giornoDiOggi);
    setFatta(getDailyResult(giornoDiOggi) !== null);
  }, []);
  const mano = useMemo(() => (oggi ? getSmazzataForDate(oggi, pool) : null), [oggi, pool]);
  const contratto = mano ? contrattoLeggibile(mano.contract) : "";
  const contrattoMostrato = lingua === "en" ? contratto.replace("SA", "NT") : contratto;
  const giorno = oggi
    ? new Date(`${oggi}T12:00:00`).toLocaleDateString(lingua === "en" ? "en-US" : "it-IT", { weekday: "long", day: "numeric", month: "long" })
    : "";

  const carte = mano ? ordinaManoAlternata(mano.hands[toGamePosition("south", mano.declarer)]) : null;
  const tessera = (
    <section className={`panno-bg ${scena ? "lg:hidden" : ""} grid grid-cols-[minmax(0,1fr)] gap-1 overflow-hidden rounded-2xl pb-5 pt-4 text-white shadow-md`}>
      <p className="px-5 text-sm font-semibold text-white/80">{t("Mano del Giorno")}{giorno && ` · ${giorno}`}</p>
      <h2 className="px-5 font-display text-2xl font-bold text-balance">{mano?.title ? t(mano.title) : t("Una mano al giorno, uguale per tutti")}</h2>
      <Ventaglio carte={carte} larghezza={58} etichetta={t("La tua mano (Sud)")} />
      <div className="mt-1 flex items-center gap-3 px-5">
        <Link
          href="/gioca/mano-del-giorno"
          className="flex min-h-14 flex-1 items-center justify-center gap-2 rounded-xl bg-white px-5 text-lg font-bold text-[#0a4630] transition-transform active:scale-[0.98]"
        >
          {fatta ? t("Rivedi la mano di oggi") : t("Gioca la mano")}
          {fatta ? <Check className="size-5" aria-hidden="true" /> : <ChevronRight className="size-5" aria-hidden="true" />}
        </Link>
        <p role="img" className="shrink-0 text-center" aria-label={t("Contratto {c}", { c: contrattoMostrato })}>
          <span className="block text-sm text-white/80" aria-hidden="true">{t("Contratto")}</span>
          <span className="block font-display text-2xl font-bold leading-tight tabular-nums" aria-hidden="true">{contrattoMostrato || "–"}</span>
        </p>
      </div>
    </section>
  );
  if (!scena) return tessera;
  return (
    <>
      {tessera}
      <ScenaTavolo
        sopra={<>{t("Mano del Giorno")}{giorno && ` · ${giorno}`}</>}
        titolo={mano?.title ? t(mano.title) : t("Una mano al giorno, uguale per tutti")}
        carte={carte}
        etichetta={t("La tua mano (Sud)")}
      >
        <p className="text-xl">{t("Contratto")} <strong className="ml-1 font-display text-3xl tabular-nums">{contrattoMostrato || "–"}</strong></p>
        <Link href="/gioca/mano-del-giorno" className={TASTO_SCENA}>
          {fatta ? t("Rivedi la mano di oggi") : t("Gioca la mano")}
          {fatta ? <Check className="size-6" aria-hidden="true" /> : <ChevronRight className="size-6" aria-hidden="true" />}
        </Link>
      </ScenaTavolo>
    </>
  );
}
