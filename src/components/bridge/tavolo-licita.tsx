"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CassettoAsta, GrigliaAsta, toccaA } from "@/components/bridge/asta";
import { Stelle } from "@/components/bridge/stelle";
import { Ventaglio } from "@/components/bridge/ventaglio";
import { useSchermoPieno } from "@/hooks/use-schermo-pieno";
import { useT } from "@/contexts/traduzioni-provider";
import type { Posto } from "@/lib/asta";
import type { Card } from "@/lib/bridge-engine";
import type { Vulnerability } from "@/lib/catalog";
import { handHcp } from "@/lib/deal-generator";
import { ordinaManoAlternata } from "@/lib/ordine-semi";

/**
 * LA LICITA SUL TAVOLO (24/12/2026).
 *
 * Prima la mano era quattro righe di testo in cima a una pagina, l'asta stava
 * sotto e il cassetto sotto ancora: sul telefono, per premere una
 * dichiarazione, le proprie carte erano già uscite dallo schermo. Qui stanno
 * tutte e tre insieme — l'asta in alto, le carte in mezzo, i tasti sotto il
 * pollice — e a mano finita il risultato arriva nello stesso posto, con
 * l'analisi scorrendo in giù.
 */
export function TavoloLicita(p: {
  indietro: () => void;
  etichettaIndietro: string;
  occhiello?: ReactNode;
  titolo: ReactNode;
  mano: Card[] | null;
  dealer: Posto;
  zona: Vulnerability;
  bids: string[];
  ioSono: Posto;
  robot?: boolean;
  onDichiara: (bid: string) => void;
  /** I tasti ci sono ma aspettano: parla qualcun altro. */
  occupato?: boolean;
  /** Chi sta pensando, cosa manca: una riga sotto l'asta. */
  stato?: ReactNode;
  /** Un problema da risolvere al posto del cassetto. */
  avviso?: ReactNode;
  finita: boolean;
  /** Il voto e il contratto raggiunto, al posto delle carte. */
  esito?: ReactNode;
  azioniFine?: { etichetta: ReactNode; onClick: () => void; disabilitato?: boolean }[];
  children?: ReactNode;
}) {
  const t = useT();
  const pieno = useSchermoPieno();
  const asta = useRef<HTMLDivElement>(null);
  const scena = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!pieno) return;
    const prima = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prima; };
  }, [pieno]);
  // Un'asta lunga scorre da sola: l'ultima dichiarazione è quella che conta.
  useEffect(() => {
    asta.current?.scrollTo({ top: asta.current.scrollHeight });
  }, [p.bids.length]);
  useEffect(() => {
    scena.current?.scrollTo({ top: 0 });
  }, [p.finita]);

  const mioTurno = toccaA(p.dealer, p.bids, p.ioSono);
  const cassetto = p.avviso || (!p.finita && p.mano && (
    <CassettoAsta dealer={p.dealer} bids={p.bids} onDichiara={p.onDichiara} attivo={mioTurno && !p.occupato} />
  ));
  const azioni = p.finita && p.azioniFine && (
    <div className="mx-auto flex w-full max-w-md flex-row-reverse gap-2">
      {p.azioniFine.map((a, i) => (
        <Button
          key={i}
          variant={i === 0 ? "default" : "outline"}
          onClick={a.onClick}
          disabled={a.disabilitato}
          className={`h-14 min-w-0 flex-1 whitespace-normal rounded-xl px-3 text-base font-bold leading-tight ${i === 0 ? "" : "bg-card text-foreground"}`}
        >
          {a.etichetta}
        </Button>
      ))}
    </div>
  );
  const panno = (
    <div className="panno-bg flex min-h-0 flex-1 flex-col text-white">
      <div ref={asta} className="min-h-0 flex-1 overflow-y-auto px-3 pt-3">
        <div className="mx-auto max-w-md">
          <GrigliaAsta dealer={p.dealer} bids={p.bids} ioSono={p.ioSono} zona={p.zona} robot={p.robot} />
          {p.stato && <div className="mt-2 text-center text-base [&_p]:!text-white/90" aria-live="polite">{p.stato}</div>}
        </div>
      </div>
      {p.finita && p.esito ? (
        <div className="shrink-0 px-4 py-4 text-center" role="status">{p.esito}</div>
      ) : (
        <div className="min-w-0 shrink-0 pb-2">
          <Ventaglio carte={p.mano && ordinaManoAlternata(p.mano)} larghezza={pieno ? 68 : 84} etichetta={t("Le tue carte")} />
          {p.mano && (
            <p className="mt-1 text-center text-sm font-semibold">
              {t(NOME[p.ioSono])} · {t("{n} punti", { n: handHcp(p.mano) })}
            </p>
          )}
        </div>
      )}
    </div>
  );

  if (pieno) {
    return createPortal(
      <div ref={scena} className="fixed inset-0 z-[55] flex flex-col overflow-y-auto overscroll-contain bg-[#0a3529] text-white" role="region" aria-label={t("Licita")}>
        <div className={`flex shrink-0 flex-col ${p.finita && p.children ? "h-[calc(100dvh-4.5rem)]" : "h-[100dvh]"}`}>
          <header className="flex shrink-0 items-center gap-2 bg-black/30 px-2 pb-1.5 pt-[calc(var(--margine-alto)+0.375rem)]">
            <button type="button" onClick={p.indietro} aria-label={p.etichettaIndietro} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-white/10">
              <X className="h-6 w-6" aria-hidden="true" />
            </button>
            <div className="min-w-0 flex-1">
              {p.occhiello && <p className="truncate text-[13px] text-white/80">{p.occhiello}</p>}
              <h1 className="truncate font-display text-base font-bold leading-tight">{p.titolo}</h1>
            </div>
          </header>
          <div className="flex min-h-0 flex-1 flex-col [@media(max-height:520px)]:flex-row">
            {panno}
            {(cassetto || azioni) && (
              <footer className="shrink-0 bg-black/30 px-3 pb-[calc(var(--margine-basso)+0.5rem)] pt-2 [@media(max-height:520px)]:w-[19rem] [@media(max-height:520px)]:content-center [@media(max-height:520px)]:overflow-y-auto [@media(max-height:520px)]:grid">
                {cassetto}
                {azioni}
              </footer>
            )}
          </div>
        </div>
        {p.finita && p.children && (
          <div className="min-h-[50dvh] shrink-0 rounded-t-3xl bg-background px-3 pb-[calc(var(--margine-basso)+1.5rem)] pt-3 text-foreground">
            <p className="mb-2 text-center text-sm font-semibold text-muted-foreground">{t("Rivediamo la mano")}</p>
            <div className="mx-auto max-w-2xl">{p.children}</div>
          </div>
        )}
      </div>,
      document.body,
    );
  }

  return (
    <div className="px-4 pt-4">
      <div className="mx-auto max-w-6xl">
        <div className="mb-3 flex items-center gap-3">
          <button type="button" onClick={p.indietro} aria-label={p.etichettaIndietro} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground hover:bg-muted/70">
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <div className="min-w-0 flex-1">
            {p.occhiello && <p className="truncate text-sm text-muted-foreground">{p.occhiello}</p>}
            <h1 className="truncate font-display text-xl font-bold">{p.titolo}</h1>
          </div>
        </div>
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="flex h-[34rem] flex-col overflow-hidden rounded-2xl shadow-lg">{panno}</div>
          <aside className="grid gap-4 rounded-2xl border border-border bg-card p-4">
            {cassetto}
            {azioni}
          </aside>
        </div>
        {p.finita && p.children && <div className="mx-auto mt-6 max-w-3xl">{p.children}</div>}
      </div>
    </div>
  );
}

const NOME: Record<Posto, string> = { north: "Nord", east: "Est", south: "Sud", west: "Ovest" };

/** Le stelle, il contratto e una frase: la fine dell'asta, sul panno. */
export function EsitoAsta({ stelle, contratto, commento }: { stelle: number | null; contratto: string; commento: string }) {
  return (
    <div className="mx-auto max-w-md">
      {stelle !== null && (
        <div className="mb-2 flex justify-center">
          <Stelle quante={stelle} className="[&_svg]:h-10 [&_svg]:w-10" />
        </div>
      )}
      <p className="text-balance font-display text-2xl font-bold">{contratto}</p>
      <p className="mt-1 text-pretty text-base text-white/90">{commento}</p>
    </div>
  );
}

/** Qualcosa non ha funzionato: cosa è successo e cosa si può fare, al posto dei tasti. */
export function AvvisoLicita({ titolo, testo, azione }: { titolo: string; testo: string; azione?: { etichetta: string; onClick: () => void; disabilitato?: boolean } }) {
  return (
    <div role="alert" className="mx-auto w-full max-w-md rounded-2xl bg-card p-4 text-foreground">
      <p className="text-lg font-bold">{titolo}</p>
      <p className="mt-1 text-base text-muted-foreground">{testo}</p>
      {azione && (
        <Button onClick={azione.onClick} disabled={azione.disabilitato} className="mt-3 h-12 w-full rounded-xl text-base font-bold">{azione.etichetta}</Button>
      )}
    </div>
  );
}
