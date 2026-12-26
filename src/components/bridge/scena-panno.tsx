"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSchermoPieno } from "@/hooks/use-schermo-pieno";
import { useT } from "@/contexts/traduzioni-provider";

export interface AzioneScena {
  etichetta: ReactNode;
  onClick: () => void;
  disabilitato?: boolean;
}

/**
 * IL TELAIO DEL PANNO (24/12/2026): licita, esercizi brevi, MiniBridge.
 *
 * Sul telefono è lo schermo intero — in alto l'uscita, in mezzo il panno,
 * sotto il pollice i comandi — e quello che si legge dopo sta più giù. Sul
 * computer il panno resta nella pagina e i comandi gli stanno accanto. Una
 * schermata nuova riempie questi posti: non si costruisce la sua cornice.
 */
export function ScenaPanno({ indietro, etichettaIndietro, etichetta, occhiello, titolo, destra, panno, piede, azioni, sotto, titoloSotto, torna }: {
  indietro: () => void;
  etichettaIndietro: string;
  /** Il nome della schermata per chi usa uno screen reader. */
  etichetta: string;
  occhiello?: ReactNode;
  titolo: ReactNode;
  /** In alto a destra: un livello, un obiettivo. */
  destra?: ReactNode;
  /** Il contenuto del panno: decide da sé cosa si allunga e cosa no. */
  panno: ReactNode;
  piede?: ReactNode;
  /** I pulsanti grandi in fondo: il primo è quello blu, sotto il pollice destro. */
  azioni?: AzioneScena[] | false | null;
  /** Da leggere dopo, scorrendo. */
  sotto?: ReactNode;
  titoloSotto?: string;
  /** Quando cambia, la scena torna in cima. */
  torna?: unknown;
}) {
  const t = useT();
  const pieno = useSchermoPieno();
  const scena = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!pieno) return;
    const prima = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prima; };
  }, [pieno]);
  useEffect(() => {
    scena.current?.scrollTo({ top: 0 });
  }, [torna]);

  const pulsanti = azioni && (
    <div className="mx-auto flex w-full max-w-md flex-row-reverse gap-2">
      {azioni.map((a, i) => (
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
  const telo = <div className="panno-bg flex min-h-0 min-w-0 flex-1 flex-col text-white">{panno}</div>;

  if (pieno) {
    return createPortal(
      <div ref={scena} className="fixed inset-0 z-[55] flex flex-col overflow-y-auto overscroll-contain bg-[#0a3529] pb-[var(--avviso,0px)] text-white" role="region" aria-label={etichetta}>
        <div className={`flex shrink-0 flex-col ${sotto ? "h-[calc(100dvh-4.5rem-var(--avviso,0px))]" : "h-[calc(100dvh-var(--avviso,0px))]"}`}>
          <header className="flex shrink-0 items-center gap-2 bg-black/30 px-2 pb-1.5 pt-[calc(var(--margine-alto)+0.375rem)]">
            <button type="button" onClick={indietro} aria-label={etichettaIndietro} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-white/10">
              <X className="h-6 w-6" aria-hidden="true" />
            </button>
            <div className="min-w-0 flex-1">
              {occhiello && <div className="truncate text-[13px] text-white/80">{occhiello}</div>}
              <h1 className="truncate font-display text-base font-bold leading-tight">{titolo}</h1>
            </div>
            {destra}
          </header>
          <div className="flex min-h-0 flex-1 flex-col [@media(max-height:520px)]:flex-row">
            {telo}
            {(piede || pulsanti) && (
              <footer className="shrink-0 bg-black/30 px-3 pb-[calc(var(--margine-basso)+0.5rem)] pt-2 [@media(max-height:520px)]:grid [@media(max-height:520px)]:w-[19rem] [@media(max-height:520px)]:content-center [@media(max-height:520px)]:overflow-y-auto">
                {piede}
                {pulsanti}
              </footer>
            )}
          </div>
        </div>
        {sotto && (
          <div className="min-h-[50dvh] shrink-0 rounded-t-3xl bg-background px-3 pb-[calc(var(--margine-basso)+1.5rem)] pt-3 text-foreground">
            <p className="mb-2 text-center text-sm font-semibold text-muted-foreground">{titoloSotto ?? t("Rivediamo la mano")}</p>
            <div className="mx-auto max-w-2xl">{sotto}</div>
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
          <button type="button" onClick={indietro} aria-label={etichettaIndietro} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground hover:bg-muted/70">
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <div className="min-w-0 flex-1">
            {occhiello && <div className="truncate text-sm text-muted-foreground">{occhiello}</div>}
            <h1 className="truncate font-display text-xl font-bold">{titolo}</h1>
          </div>
          {destra}
        </div>
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="flex h-[34rem] flex-col overflow-hidden rounded-2xl shadow-lg">{telo}</div>
          <aside className="grid gap-4 rounded-2xl border border-border bg-card p-4">
            {piede}
            {pulsanti}
          </aside>
        </div>
        {sotto && <div className="mx-auto mt-6 max-w-3xl">{sotto}</div>}
      </div>
    </div>
  );
}
