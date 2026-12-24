"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { CassettoAsta, GrigliaAsta, toccaA } from "@/components/bridge/asta";
import { ScenaPanno, type AzioneScena } from "@/components/bridge/scena-panno";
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
  azioniFine?: AzioneScena[];
  children?: ReactNode;
}) {
  const t = useT();
  const pieno = useSchermoPieno();
  const asta = useRef<HTMLDivElement>(null);
  // Un'asta lunga scorre da sola: l'ultima dichiarazione è quella che conta.
  useEffect(() => {
    asta.current?.scrollTo({ top: asta.current.scrollHeight });
  }, [p.bids.length]);

  const mioTurno = toccaA(p.dealer, p.bids, p.ioSono);
  const cassetto = p.avviso || (!p.finita && p.mano && (
    <CassettoAsta dealer={p.dealer} bids={p.bids} onDichiara={p.onDichiara} attivo={mioTurno && !p.occupato} />
  ));

  return (
    <ScenaPanno
      indietro={p.indietro}
      etichettaIndietro={p.etichettaIndietro}
      etichetta={t("Licita")}
      occhiello={p.occhiello}
      titolo={p.titolo}
      piede={cassetto}
      azioni={p.finita && p.azioniFine}
      sotto={p.finita && p.children}
      torna={p.finita}
      panno={
        <>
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
        </>
      }
    />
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
