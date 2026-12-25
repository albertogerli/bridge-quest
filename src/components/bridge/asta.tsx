"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { SegnoSeme } from "@/components/bridge/faccia-carta";
import type { Suit } from "@/lib/bridge-engine";
import { useEtichettaDichiarazione } from "@/hooks/use-etichetta-dichiarazione";
import {
  CONTRO, DENOMINAZIONI, PASSO, SURCONTRO,
  astaFinita, dichiarazioniLecite, righeAsta, turno,
  type Posto,
} from "@/lib/asta";
import { useT } from "@/contexts/traduzioni-provider";
import type { Vulnerability } from "@/lib/catalog";
import { significatoDichiarazione } from "@/lib/significato-dichiarazione";

const ETICHETTA: Record<Posto, string> = {
  north: "Nord", east: "Est", south: "Sud", west: "Ovest",
};
const COLONNE: Posto[] = ["north", "east", "south", "west"];

/**
 * In zona o in prima, per posto. Si legge sui punti cardinali come sulle
 * scatole d'asta del circolo: rosso chi è in zona, verde chi è in prima
 * (richiesta dell'utente, 18/11/2026). La zona cambia quanto costa cadere e
 * quanto vale la manche, quindi va vista mentre si dichiara, non letta in
 * una riga di testo sopra la mano.
 */
function inZona(p: Posto, zona: Vulnerability): boolean {
  if (zona === "both") return true;
  if (zona === "none") return false;
  const ns = p === "north" || p === "south";
  return zona === "ns" ? ns : !ns;
}

/**
 * Il tono di ogni colonna del cassetto, come nella scatola di BridgeChamp: si
 * trova il colore prima del numero, e a colpo d'occhio si distingue una riga
 * di cuori da una di quadri. Le classi stanno in `globals.css`, ricavate dai
 * colori dei semi del resto del sito.
 */
const TONO: Record<string, string> = {
  "♣": "tono-seme-club",
  "♦": "tono-seme-diamond",
  "♥": "tono-seme-heart",
  "♠": "tono-seme-spade",
  SA: "tono-seme-sa",
};

const SEME_DI: Record<string, Suit | null> = {
  "♣": "club", "♦": "diamond", "♥": "heart", "♠": "spade", SA: null,
};

/**
 * La griglia d'asta e il cassetto delle dichiarazioni.
 *
 * PERCHÉ UN COMPONENTE SOLO
 * Prima ogni schermata disegnava una griglia piatta 5×7 e mandava al server
 * qualunque cosa venisse premuta. Il server rifiutava, e l'utente si vedeva
 * negare una dichiarazione che l'interfaccia gli aveva appena offerto: non
 * capiva se aveva sbagliato lui o se era rotto qualcosa.
 *
 * Qui le dichiarazioni illecite non si possono premere — le decide
 * `dichiarazioniLecite`, che è testata — e l'asta si legge come su carta:
 * quattro colonne fisse, le caselle prima del dealer vuote.
 *
 * «DEALER» e non «mazziere» né «apertore»: è la parola dei diagrammi, la stessa
 * che si legge su qualunque bollettino di gara. «Apertore» direbbe un'altra
 * cosa — chi fa l'APERTURA, cioè la prima dichiarazione diversa da passo — che
 * quando il dealer passa è un altro giocatore.
 *
 * Il contro e il surcontro compaiono solo quando sono davvero possibili: sono
 * le due regole che si sbagliano più spesso, e mostrarle sempre insegnerebbe
 * che si può contrare il proprio compagno.
 */
export function Asta(p: {
  dealer: Posto;
  bids: string[];
  /** Il posto di chi guarda: la sua colonna viene evidenziata. */
  ioSono?: Posto;
  /** Assente = sola lettura (asta finita, o tocca a un altro). */
  onDichiara?: (bid: string) => void;
  disabilitato?: boolean;
  vulnerabilita?: string;
  /** Se c'è, i punti cardinali si colorano: rosso in zona, verde in prima. */
  zona?: Vulnerability;
  /** Dichiarano i robot (BEN): la spiegazione lo dice, perché è il loro standard. */
  robot?: boolean;
}) {
  const t = useT();
  const chiParla = turno(p.dealer, p.bids);
  const tocca = toccaA(p.dealer, p.bids, p.ioSono);

  return (
    <div>
      <div className="mb-3">
        <GrigliaAsta dealer={p.dealer} bids={p.bids} ioSono={p.ioSono} zona={p.zona} robot={p.robot} />
      </div>
      {p.vulnerabilita && (
        <p className="mb-3 text-center text-sm text-muted-foreground">
          {t("Vulnerabilità: {zona}", { zona: p.vulnerabilita })}
        </p>
      )}
      {/* Fuori turno il cassetto sparisce, e sparire senza dire perché è la
          metà sbagliata del rimedio: chi guarda deve sapere che sta aspettando
          qualcuno, non credere che la pagina si sia rotta. */}
      {Boolean(p.onDichiara) && !tocca && !astaFinita(p.bids) && (
        <p className="mb-3 text-center text-sm text-muted-foreground">
          {t("Tocca a {posto}.", { posto: t(ETICHETTA[chiParla]) })}
        </p>
      )}
      {p.onDichiara && !p.disabilitato && tocca && (
        <CassettoAsta dealer={p.dealer} bids={p.bids} onDichiara={p.onDichiara} />
      )}
    </div>
  );
}

/**
 * NON SI DICHIARA FUORI TURNO, e il controllo sta qui.
 *
 * Prima i pulsanti guardavano solo se la dichiarazione fosse LECITA, non se
 * toccasse a chi guarda. Se l'asta si fermava con la parola a un altro — il
 * compagno che non risponde, una chiamata ancora in volo — i pulsanti
 * restavano premibili, e la dichiarazione finiva scritta nella casella di
 * quell'altro: si dichiarava con le carte di un posto e il conto lo faceva
 * un altro posto. Chi lo subiva vedeva la propria mano che non c'entrava
 * niente con l'asta.
 */
export function toccaA(dealer: Posto, bids: readonly string[], ioSono?: Posto): boolean {
  return !astaFinita(bids) && (ioSono === undefined || turno(dealer, bids) === ioSono);
}

/** L'asta scritta come su carta, e il significato di una dichiarazione a chiederlo. */
export function GrigliaAsta({
  dealer,
  bids,
  ioSono,
  zona,
  robot = false,
}: {
  dealer: Posto;
  bids: string[];
  ioSono?: Posto;
  zona?: Vulnerability;
  robot?: boolean;
}) {
  const t = useT();
  const etichetta = useEtichettaDichiarazione();
  const righe = righeAsta(dealer, bids);
  /*
   * CHE COSA VUOL DIRE. Si tocca una dichiarazione e sotto la griglia compare
   * il significato: come sulle piattaforme di gioco, dove davanti a un 2♦ dei
   * robot si può chiedere se è debole o multicolor (Lillo Irrera,
   * 19/11/2026). L'indice si azzera quando l'asta va avanti, così non resta
   * aperta la spiegazione di una dichiarazione ormai lontana.
   */
  const [chiesta, setChiesta] = useState<{ i: number; lunghezza: number } | null>(null);
  const aperta = chiesta && chiesta.lunghezza === bids.length ? chiesta.i : null;
  const significato = aperta === null ? null : significatoDichiarazione(bids, aperta, t);
  const salto = COLONNE.indexOf(dealer);
  const finita = astaFinita(bids);
  /** La casella dove cadrà la prossima dichiarazione. */
  const prossima = salto + bids.length;

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card text-foreground">
      <div className={`grid grid-cols-4 bg-muted/60 text-center text-sm font-bold ${zona ? "divide-x divide-white/40" : ""}`}>
        {COLONNE.map((p) => (
          <div
            key={p}
            className={`py-1.5 leading-tight ${
              zona
                ? inZona(p, zona)
                  ? "bg-red-700 text-white"
                  : "bg-emerald-700 text-white"
                : p === ioSono ? "text-primary" : "text-muted-foreground"
            } ${zona && p === ioSono ? "underline decoration-2 underline-offset-4" : ""}`}
          >
            {t(ETICHETTA[p])}
            {zona && <span className="sr-only"> {inZona(p, zona) ? t("in zona") : t("in prima")}</span>}
          </div>
        ))}
      </div>

      {(righe.length ? righe : righeAsta(dealer, [""])).map((r, i) => (
        <div key={i} className="grid grid-cols-4 border-t border-border text-center first:border-t-0">
          {COLONNE.map((p, c) => {
            const bid = r[p] || null;
            const casella = i * 4 + c;
            const indice = casella - salto;
            const scelta = aperta === indice;
            return (
              <div key={p} className={p === ioSono ? "bg-primary/5" : ""}>
                {bid === null ? (
                  // La casella che aspetta: dice di chi è la parola senza una riga di testo.
                  <span className="flex min-h-10 items-center justify-center" aria-hidden="true">
                    {!finita && casella === prossima && <span className="h-2 w-6 rounded-full bg-primary/40" />}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setChiesta(scelta ? null : { i: indice, lunghezza: bids.length })}
                    aria-expanded={scelta}
                    aria-label={t("Che cosa vuol dire {bid} di {posto}?", { bid: etichetta(bid), posto: t(ETICHETTA[p]) })}
                    className={`flex min-h-10 w-full items-center justify-center text-lg font-extrabold hover:bg-primary/5 ${
                      scelta ? "bg-primary/10 ring-2 ring-inset ring-primary" : ""
                    }`}
                  >
                    <Dichiarazione bid={bid} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ))}
      {!finita && prossima > 0 && prossima % 4 === 0 && bids.length > 0 && (
        <div className="grid grid-cols-4 border-t border-border" aria-hidden="true">
          <span className="flex min-h-10 items-center justify-center"><span className="h-2 w-6 rounded-full bg-primary/40" /></span>
        </div>
      )}

      {significato ? (
        <div role="status" className="flex items-start gap-3 border-t border-primary/30 bg-primary/5 p-3 text-base">
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{significato.titolo}</p>
            <p className="mt-0.5 text-pretty">{significato.testo}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {robot
                ? t("Così dichiarano di solito i robot; nel tuo corso gli accordi possono essere diversi.")
                : t("È il significato più comune: gli accordi della coppia possono cambiarlo.")}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setChiesta(null)}
            aria-label={t("Chiudi")}
            className="-m-1 flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
      ) : bids.some((b) => b !== PASSO) ? (
        <p className="border-t border-border px-2 py-1.5 text-center text-[13px] leading-tight text-muted-foreground">{t("Tocca una dichiarazione per sapere che cosa vuol dire.")}</p>
      ) : null}
    </div>
  );
}

/**
 * Il cassetto delle dichiarazioni.
 *
 * SUL TELEFONO IN DUE TOCCHI (24/12/2026): prima il livello, poi il seme.
 * Trentacinque caselle da quaranta pixel coprivano mezza schermata e si
 * sbagliava casella; così i tasti sono grandi e l'asta resta sempre a vista.
 * Il livello più basso possibile è già scelto: la dichiarazione più comune
 * resta di un tocco. Al computer c'è posto per la griglia intera.
 */
export function CassettoAsta({ dealer, bids, onDichiara, attivo = true }: { dealer: Posto; bids: string[]; onDichiara: (bid: string) => void; attivo?: boolean }) {
  const t = useT();
  const etichetta = useEtichettaDichiarazione();
  const lecite = dichiarazioniLecite(dealer, bids);
  const minimo = lecite.contratti.length ? Number(lecite.contratti[0][0]) : 7;
  const [scelto, setScelto] = useState<{ livello: number; lunghezza: number } | null>(null);
  const livello = scelto && scelto.lunghezza === bids.length ? scelto.livello : minimo;

  const tasto = (bid: string, classe: string) => {
    const ok = attivo && lecite.contratti.includes(bid);
    const d = bid.slice(1);
    return (
      <button
        key={bid}
        type="button"
        disabled={!ok}
        onClick={() => onDichiara(bid)}
        aria-label={t("Dichiara {bid}", { bid: etichetta(bid) })}
        className={`flex items-center justify-center rounded-xl border font-extrabold transition-transform active:scale-95 ${classe} ${
          ok ? `bg-card ${TONO[d]} text-foreground` : "border-transparent bg-muted text-muted-foreground opacity-45"
        }`}
      >
        <Dichiarazione bid={bid} />
      </button>
    );
  };

  return (
    <div className="mx-auto w-full max-w-md text-foreground">
      <div className="lg:hidden">
        <div className="mb-2 grid grid-cols-7 gap-1.5" role="radiogroup" aria-label={t("Livello")}>
          {[1, 2, 3, 4, 5, 6, 7].map((n) => {
            const ok = attivo && n >= minimo && lecite.contratti.length > 0;
            return (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={n === livello}
                disabled={!ok}
                onClick={() => setScelto({ livello: n, lunghezza: bids.length })}
                className={`h-12 rounded-xl text-xl font-extrabold ${
                  !ok ? "bg-muted text-muted-foreground opacity-45" : n === livello ? "bg-primary text-primary-foreground ring-2 ring-white/70" : "bg-card"
                }`}
              >
                {n}
              </button>
            );
          })}
        </div>
        <div className="mb-2 grid grid-cols-5 gap-1.5">
          {DENOMINAZIONI.map((d) => tasto(`${livello}${d}`, "h-14 text-xl"))}
        </div>
      </div>
      <div className="mb-2 hidden grid-cols-5 gap-1.5 lg:grid">
        {[1, 2, 3, 4, 5, 6, 7].map((n) => DENOMINAZIONI.map((d) => tasto(`${n}${d}`, "h-11 text-lg")))}
      </div>

      {/* Contro e surcontro solo quando si possono dire davvero. */}
      <div className="flex gap-1.5">
        <button
          type="button"
          disabled={!attivo}
          onClick={() => onDichiara(PASSO)}
          className="h-12 flex-[2] rounded-xl bg-emerald-700 text-lg font-bold text-white hover:bg-emerald-800 disabled:opacity-45"
        >
          {t("Passo")}
        </button>
        {lecite.contro && (
          <button type="button" disabled={!attivo} onClick={() => onDichiara(CONTRO)} className="h-12 flex-1 rounded-xl bg-red-700 text-lg font-bold text-white hover:bg-red-800 disabled:opacity-45">
            {t("Contro")}
          </button>
        )}
        {lecite.surcontro && (
          <button type="button" disabled={!attivo} onClick={() => onDichiara(SURCONTRO)} className="h-12 flex-1 rounded-xl bg-blue-700 text-lg font-bold text-white hover:bg-blue-800 disabled:opacity-45">
            {t("Surcontro")}
          </button>
        )}
      </div>
    </div>
  );
}

/** Una dichiarazione con il simbolo del seme al posto della lettera. */
function Dichiarazione({ bid }: { bid: string }) {
  const t = useT();
  if (bid === PASSO) return <span className="text-base font-semibold text-muted-foreground">{t("Passo")}</span>;
  if (bid === CONTRO) return <span className="text-red-700 dark:text-red-300">X</span>;
  if (bid === SURCONTRO) return <span className="text-blue-700 dark:text-blue-300">{t("XX")}</span>;
  const seme = SEME_DI[bid.slice(1)];
  return (
    <span className="inline-flex items-center gap-px leading-none">
      {bid[0]}
      {seme
        ? <span style={{ color: `var(--seme-${seme})` }}><SegnoSeme seme={seme} className="h-[0.95em] w-[0.95em]" /></span>
        : <span className="text-[0.85em]">{t("SA")}</span>}
    </span>
  );
}
