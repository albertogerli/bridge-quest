"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSerieCasuale } from "@/hooks/use-serie-casuale";
import Link from "@/components/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeftRight, Archive, Eye, EyeOff, FlaskConical, Percent, Printer, RotateCcw, Save, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SuitSymbol } from "@/components/bridge/suit-symbol";
import { useSharedAuth } from "@/contexts/auth-provider";
import { reportError } from "@/lib/report-error";
import type { Card, Position, Suit } from "@/lib/bridge-engine";
import { createGame, getValidCards, parseContract, playCard, type GameState } from "@/lib/bridge-engine";
import { PannelloMinibridge } from "@/components/bridge/pannello-minibridge";
import { SalvaEsercizio } from "@/components/istruttori/salva-esercizio";
import { giocateInOrdine } from "@/lib/esercizi-posizione";
import { DEAL_TEMPLATES, generateDeals } from "@/lib/deal-generator";
import { calcTableAndPar, cardOptions, type OpzioneCarta } from "@/lib/dds-table";
import { parAssignmentFromContracts } from "@/lib/par-contract";
import { PannelloRipartizioni } from "@/components/istruttori/pannello-ripartizioni";
import { apriStampaMano, licitaCheArrivaA } from "@/lib/stampa-mano";
import { getSavedHands, saveHand } from "@/lib/saved-hands";
import { useT } from "@/contexts/traduzioni-provider";
import { contrattoLeggibile } from "@/lib/contratto-leggibile";
import { Asta } from "@/components/bridge/asta";
import { astaFinita, ultimoContratto, dichiarante as dichiaranteAsta } from "@/lib/asta";
import { Briciole } from "@/components/briciole";

const SUITS: Suit[] = ["spade", "heart", "diamond", "club"];
const RANK_ORDER = ["A", "K", "Q", "J", "10", "9", "8", "7", "6", "5", "4", "3", "2"];
const SEATS: { key: Position; label: string }[] = [
  { key: "north", label: "Nord" },
  { key: "east", label: "Est" },
  { key: "south", label: "Sud" },
  { key: "west", label: "Ovest" },
];

const chiave = (c: Card) => `${c.suit}-${c.rank}`;

/** Il posto di ogni mano nella griglia del tavolo (vedi le aree nel tavolo). */
const AREA: Record<Position, string> = {
  north: "[grid-area:n]",
  west: "[grid-area:w]",
  east: "[grid-area:e]",
  south: "[grid-area:s]",
};

/**
 * Tavolo di studio: «e se giocassi quest'altra?»
 *
 * PERCHÉ NON BASTA IL REPLAY
 * Rivedere una mano dice cosa è successo. Qui si può cambiare una carta e
 * vedere cosa SAREBBE successo, e non per una variante alla volta: ogni carta
 * giocabile porta scritto quante prese fa: si vede in un colpo d'occhio dove
 * la scelta è indifferente e dove invece è il bivio della mano.
 *
 * A lezione la domanda non è «qual è la carta giusta», è QUANTO COSTANO LE
 * ALTRE. Un errore che regala una presa e uno che ne regala tre sono due
 * discorsi diversi, e messi accanto si distinguono senza spiegazioni.
 *
 * I NUMERI SI POSSONO SPEGNERE, ed è il punto.
 * Lasciati accesi diventano la risposta, e l'allievo smette di ragionare: si
 * mostrano dopo che la classe ha detto la sua. Per questo si parte con i
 * numeri COPERTI.
 */
export default function StudioPage() {
  return (
    <Suspense fallback={null}>
      <Studio />
    </Suspense>
  );
}

function Studio() {
  const t = useT();
  const { user, loading } = useSharedAuth();
  const params = useSearchParams();
  const manoSalvata = params.get("mano");

  const [modelloId, setModelloId] = useState(DEAL_TEMPLATES[0].id);
  const [seed, setSeed] = useSerieCasuale();
  const [numeri, setNumeri] = useState(false);
  const [storia, setStoria] = useState<GameState[]>([]);
  const [stato, setStato] = useState<GameState | null>(null);
  const [contratto, setContratto] = useState<{ contract: string; declarer: Position } | null>(null);
  const [licita, setLicita] = useState<string[]>([]);
  const [mazziere, setMazziere] = useState<Position>("north");
  const [astaAperta, setAstaAperta] = useState(false);
  /**
   * Modalità minibridge: niente par e niente contratto calcolato dal solver, il
   * contratto lo si sceglie con le regole del minibridge — chi ha più punti
   * gioca, il livello dalla tabella delle decisioni. Serve per le prime lezioni
   * del Corso Fiori, che si fanno senza dichiarazione.
   */
  const [minibridge, setMinibridge] = useState(false);
  // Le valutazioni si conservano INSIEME alla posizione per cui valgono: così
  // «sto calcolando» è una deduzione, non un altro stato da tenere in sincronia
  // — e mostrare per un istante i numeri della posizione precedente sarebbe
  // peggio che non mostrarli affatto.
  const [valutazione, setValutazione] = useState<{ posizione: string; lista: OpzioneCarta[] } | null>(null);
  const [titolo, setTitolo] = useState("");
  const [cartella, setCartella] = useState("");
  const [salvata, setSalvata] = useState("");
  const [daArchivio, setDaArchivio] = useState<{
    hands: Record<Position, Card[]>;
    contract: string;
    declarer: Position;
    played: { seat: Position; card: Card }[];
  } | null>(null);

  /**
   * Vero quando `?mano=` c'è ma quella mano non si è potuta caricare.
   *
   * Senza questa distinzione la pagina restava a metà: il primo effetto usciva
   * in silenzio (mano cancellata, o senza contratto), il secondo non calcolava
   * niente perché vedeva il parametro nell'indirizzo, e all'insegnante restava
   * un tavolo vuoto con i comandi morti. Un link vecchio bastava.
   */
  const [archivioMancante, setArchivioMancante] = useState(false);
  /**
   * Mano d'archivio SENZA contratto: generata in un set o importata da un PBN
   * senza dichiarazione. Prima la pagina la rifiutava; ora la tratta come una
   * mano nuova e ne calcola il par.
   */
  const [archivioSenzaContratto, setArchivioSenzaContratto] = useState<Record<Position, Card[]> | null>(null);

  /**
   * LE MANI RITOCCATE A MANO. «Questo sei di cuori non lo voglio, voglio il
   * singolo»: si scambiano due carte fra due mani e la lezione è pronta, senza
   * andare a cercare un'altra smazzata. Idea del tavolo di insegnamento di
   * BridgeChamp. Si fa prima della prima carta: a gioco iniziato la smazzata
   * è un fatto, e cambiarla sotto a una presa giocata la renderebbe impossibile.
   * Il contratto resta quello che era: l'insegnante ha scambiato una carta per
   * mostrare qualcosa DENTRO quel contratto, e vederlo cambiare da solo
   * disorienterebbe.
   */
  const [ritocchi, setRitocchi] = useState<Record<Position, Card[]> | null>(null);
  const [scambio, setScambio] = useState(false);
  const [primaCarta, setPrimaCarta] = useState<{ seat: Position; card: Card } | null>(null);
  /** Le carte già giocate restano al loro posto, in grigio: si vede la mano intera. */
  const [mostraGiocate, setMostraGiocate] = useState(false);
  /** Le percentuali delle divisioni: spente, all'inizio della mano, o adesso. */
  const [ripart, setRipart] = useState(false);

  // Mano ripresa dall'archivio: si riapre esattamente dov'era, carte già
  // giocate comprese. È il motivo per cui l'archivio serve.
  useEffect(() => {
    if (!manoSalvata) return;
    let vivo = true;
    getSavedHands()
      .then((tutte) => {
        const m = tutte.find((x) => x.id === manoSalvata);
        if (!vivo) return;
        if (!m) {
          setArchivioMancante(true);
          return;
        }
        if (!m.contract || !m.declarer) {
          setArchivioSenzaContratto(m.hands);
          return;
        }
        setDaArchivio({
          hands: m.hands, contract: m.contract, declarer: m.declarer, played: m.played ?? [],
        });
        // La posizione si ricostruisce qui, dentro la risposta: rifarlo in un
        // secondo effetto significherebbe un `setState` sincrono in effetto,
        // che il progetto vieta — e un render in più per nulla.
        let ricostruito = createGame(m.hands, m.contract, m.declarer);
        for (const g of m.played ?? []) ricostruito = playCard(ricostruito, g.seat, g.card);
        setContratto({ contract: m.contract, declarer: m.declarer });
        // Con la mano torna la licita che l'insegnante aveva scritto.
        if (m.licita?.bids?.length) {
          setMazziere(m.licita.dealer);
          setLicita(m.licita.bids);
        }
        setStato(ricostruito);
        setStoria([]);
      })
      .catch((err) => {
        reportError("studio:archivio", err);
        if (vivo) setArchivioMancante(true);
      });
    return () => { vivo = false; };
  }, [manoSalvata]);

  const modello = DEAL_TEMPLATES.find((t) => t.id === modelloId) ?? DEAL_TEMPLATES[0];
  const generata = useMemo(
    () => generateDeals(modello.constraints, { count: 1, seed }).deals[0],
    [modello, seed]
  );
  const deal = ritocchi ?? daArchivio?.hands ?? archivioSenzaContratto ?? generata;

  // Contratto: il par della mano, come nel resto della piattaforma — così lo
  // studio parte da una dichiarazione sensata invece che da una scelta a caso.
  useEffect(() => {
    // Mano dall'archivio: contratto e posizione sono già stati ricostruiti
    // quando è arrivata dall'archivio. Qui non c'è nulla da calcolare.
    // Se la mano dell'archivio non c'è più si prosegue con quella generata,
    // invece di restare fermi su un tavolo vuoto.
    if (ritocchi || daArchivio || (manoSalvata && !archivioMancante && !archivioSenzaContratto)) return;
    let vivo = true;
    calcTableAndPar(deal, "north", "none")
      .then(({ table, par }) => {
        const a = parAssignmentFromContracts(par.contracts, table, deal);
        if (!vivo) return;
        const scelto = a ?? { contract: "3SA", declarer: "south" as Position };
        setContratto(scelto);
        setStato(createGame(deal, scelto.contract, scelto.declarer));
        setStoria([]);
      })
      .catch((err) => reportError("studio:par", err));
    return () => { vivo = false; };
  }, [deal, ritocchi, daArchivio, manoSalvata, archivioMancante, archivioSenzaContratto]);

  const trump = contratto ? parseContract(contratto.contract).trumpSuit : null;

  // Le valutazioni si ricalcolano a ogni carta: è una chiamata al solver, e a
  // mano avanzata costa pochi millisecondi.
  const posizione = stato
    ? `${stato.tricks.length}-${stato.currentTrick.map((p) => chiave(p.card)).join(",")}`
    : "";

  useEffect(() => {
    // A mano finita la valutazione non serve — e chiederla mandava il solver
    // in errore. Il motore ora si difende da solo, ma la chiamata resta
    // inutile: qui si evita anche quella.
    if (!stato || stato.phase === "finished") return;
    let vivo = true;
    const leader = stato.currentTrick[0]?.position ?? stato.currentPlayer;
    cardOptions(stato.hands, trump, leader, stato.currentTrick.map((p) => p.card))
      .then((lista) => { if (vivo) setValutazione({ posizione, lista }); })
      .catch((err) => { reportError("studio:carte", err); });
    return () => { vivo = false; };
  }, [stato, trump, posizione]);

  const gioca = useCallback((carta: Card) => {
    if (!stato) return;
    setStoria((s) => [...s, stato]);
    setStato(playCard(stato, stato.currentPlayer, carta));
  }, [stato]);

  const indietro = () => {
    setStoria((s) => {
      if (s.length === 0) return s;
      setStato(s[s.length - 1]);
      return s.slice(0, -1);
    });
  };

  const ricomincia = () => {
    if (!contratto) return;
    setStato(createGame(deal, contratto.contract, contratto.declarer));
    setStoria([]);
  };

  const nessunaGiocata = !!stato && stato.tricks.length === 0 && stato.currentTrick.length === 0;

  const tocca_carta_scambio = (seat: Position, card: Card) => {
    if (!primaCarta) {
      setPrimaCarta({ seat, card });
      return;
    }
    // Stessa carta: si deseleziona. Stessa mano: si cambia scelta.
    if (primaCarta.seat === seat) {
      setPrimaCarta(chiave(primaCarta.card) === chiave(card) ? null : { seat, card });
      return;
    }
    const nuove: Record<Position, Card[]> = { ...deal };
    nuove[primaCarta.seat] = [...deal[primaCarta.seat].filter((c) => chiave(c) !== chiave(primaCarta.card)), card];
    nuove[seat] = [...deal[seat].filter((c) => chiave(c) !== chiave(card)), primaCarta.card];
    setRitocchi(nuove);
    setPrimaCarta(null);
    if (contratto) setStato(createGame(nuove, contratto.contract, contratto.declarer));
    setStoria([]);
  };

  if (loading) return null;
  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 text-center">
        <p className="text-sm text-muted-foreground">
          Riservato agli insegnanti.{" "}
          <Link href="/login?redirect=/istruttori/studio" className="underline">{t("Accedi")}</Link>.
        </p>
      </div>
    );
  }

  const opzioni = valutazione?.posizione === posizione ? valutazione.lista : null;
  const calcolo = opzioni === null;
  const perCarta = new Map((opzioni ?? []).map((o) => [chiave(o.card), o.tricks]));
  const migliore = opzioni && opzioni.length ? Math.max(...opzioni.map((o) => o.tricks)) : null;
  const tocca = stato?.currentPlayer;
  const legali = stato ? getValidCards(stato.hands[stato.currentPlayer], stato.currentTrick) : [];
  const legaliSet = new Set(legali.map(chiave));

  return (
    <div className="min-h-screen px-4 py-6 max-w-5xl mx-auto">
      <Briciole percorso={[{ etichetta: "Le tue classi", href: "/istruttori" }, { etichetta: "Tavolo di studio" }]} />
      <header className="mb-4">
        <h1 className="text-2xl font-bold font-display flex items-center gap-2">
          <FlaskConical className="w-6 h-6 text-figb" aria-hidden="true" />
          {t("Tavolo di studio")}
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          {t("Gioca qualsiasi carta e torna indietro. Ogni carta porta scritto quante prese fa — quando decidi tu di mostrarlo.")}
        </p>
      </header>

      {/*
        In minibridge il contratto non lo sceglie il solver: lo si legge dalle
        due mani con le regole del minibridge, e il tavolo riparte da lì. È
        sopra al tavolo perché in aula è il primo passo della lezione, non un
        dettaglio a lato.
      */}
      {minibridge && deal && (
        <div className="mb-4">
          {/*
            `deal`, non `stato.hands`: le mani nello stato si accorciano a ogni
            carta giocata, e a metà mano i punti onori sarebbero quelli delle
            carte rimaste — cioè un numero senza significato.
          */}
          <PannelloMinibridge
            mani={deal}
            contrattoScelto={contratto?.contract}
            onScelta={(c, dichiarante) => {
              setContratto({ contract: c, declarer: dichiarante });
              setStato(createGame(deal, c, dichiarante));
              setStoria([]);
            }}
          />
        </div>
      )}

      {/*
        LA LICITA AL TAVOLO DI STUDIO. Prima non c'era dove scriverla: il
        contratto si sceglieva da un menu, e la dichiarazione — che in aula si
        discute quanto il gioco — restava fuori (Trevissoi, ottobre 2026).
        L'insegnante la inserisce per tutti e quattro i posti; a fine asta può
        far giocare quel contratto.
      */}
      {deal && (
        <details className="mb-4 rounded-2xl border border-border bg-card p-4" open={astaAperta} onToggle={(e) => setAstaAperta((e.target as HTMLDetailsElement).open)}>
          <summary className="cursor-pointer text-sm font-semibold">{t("Licita")}</summary>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
            <label className="flex items-center gap-2">
              {t("Mazziere")}
              <select
                value={mazziere}
                onChange={(e) => { setMazziere(e.target.value as Position); setLicita([]); }}
                className="h-9 rounded-lg border border-border bg-card px-2"
              >
                {SEATS.map((x) => <option key={x.key} value={x.key}>{t(x.label)}</option>)}
              </select>
            </label>
            <Button size="sm" variant="outline" onClick={() => setLicita((b) => b.slice(0, -1))} disabled={!licita.length}>
              {t("Annulla l'ultima dichiarazione")}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setLicita([])} disabled={!licita.length}>
              {t("Ricomincia")}
            </Button>
          </div>
          <div className="mt-3 max-w-md">
            <Asta dealer={mazziere} bids={licita} onDichiara={(b) => setLicita((x) => [...x, b])} disabilitato={astaFinita(licita)} />
          </div>
          {astaFinita(licita) && (() => {
            const ultimo = ultimoContratto(licita);
            const chi = dichiaranteAsta(mazziere, licita);
            if (!ultimo || !chi) return <p className="text-sm text-muted-foreground">{t("Smazzata passata: nessun contratto.")}</p>;
            return (
              <Button
                className="mt-2"
                onClick={() => {
                  setContratto({ contract: ultimo.bid, declarer: chi });
                  setStato(createGame(deal, ultimo.bid, chi));
                  setStoria([]);
                }}
              >
                {t("Gioca {contratto} da {posto}", { contratto: ultimo.bid, posto: t(SEATS.find((x) => x.key === chi)!.label) })}
              </Button>
            );
          })()}
        </details>
      )}

      {archivioMancante && (
        <p className="rounded-2xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 p-4 mb-4 text-sm text-amber-900 dark:text-amber-200">
          {t("La mano dell'archivio non c'è più: forse è stata cancellata. Qui sotto c'è una mano nuova.")}
        </p>
      )}

      <div className="rounded-2xl border border-border bg-card p-4 mb-4 flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="argomento" className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wider">
            {t("Argomento")}
          </label>
          <select
            id="argomento"
            value={modelloId}
            onChange={(e) => { setModelloId(e.target.value); setRitocchi(null); setScambio(false); }}
            className="h-11 px-3 rounded-xl border border-border bg-card text-sm"
          >
            {DEAL_TEMPLATES.map((t) => (
              <option key={t.id} value={t.id}>{t.label}</option>
            ))}
          </select>
        </div>
        <Button variant="outline" onClick={() => { setSeed((s) => s + 1); setRitocchi(null); setScambio(false); }}>{t("Altra mano")}</Button>
        <Button variant={minibridge ? "default" : "outline"} onClick={() => setMinibridge((v) => !v)}>
          {t("Minibridge")}
        </Button>
        {/*
          Qui la posizione conta più che altrove: il tavolo di studio serve a
          fermarsi su una carta e ragionarci, e quel momento è già l'esercizio.
          Si salva com'è, carte giocate comprese.
        */}
        <SalvaEsercizio
          hands={deal}
          played={stato ? giocateInOrdine(stato) : []}
          contract={contratto?.contract ?? null}
          declarer={contratto?.declarer ?? null}
        />
        <Button variant="outline" onClick={indietro} disabled={storia.length === 0}>
          <Undo2 className="w-4 h-4 mr-1" aria-hidden="true" />
          {t("Indietro")}
        </Button>
        <Button variant="outline" onClick={ricomincia} disabled={storia.length === 0}>
          <RotateCcw className="w-4 h-4 mr-1" aria-hidden="true" />
          {t("Ricomincia")}
        </Button>
        <Link href="/istruttori/archivio">
          <Button variant="outline">
            <Archive className="w-4 h-4 mr-1" aria-hidden="true" />
            {t("Archivio")}
          </Button>
        </Link>
        <Button onClick={() => setNumeri((n) => !n)}>
          {numeri ? <EyeOff className="w-4 h-4 mr-1" aria-hidden="true" /> : <Eye className="w-4 h-4 mr-1" aria-hidden="true" />}
          {numeri ? t("Nascondi i numeri") : t("Mostra i numeri")}
        </Button>
        <Button
          variant={scambio ? "default" : "outline"}
          disabled={!nessunaGiocata}
          title={nessunaGiocata ? undefined : t("Si scambiano le carte prima della prima carta giocata")}
          onClick={() => { setScambio((v) => !v); setPrimaCarta(null); }}
        >
          <ArrowLeftRight className="w-4 h-4 mr-1" aria-hidden="true" />
          {t("Scambia carte")}
        </Button>
        <Button variant={mostraGiocate ? "default" : "outline"} onClick={() => setMostraGiocate((v) => !v)}>
          {t("Carte giocate")}
        </Button>
        <Button
          variant="outline"
          disabled={!stato || !contratto}
          onClick={() => {
            if (!stato || !contratto) return;
            // Le prese complete col loro vincitore, e quella in corso senza:
            // il foglio stampa esattamente il punto in cui si è arrivati.
            const prese = [
              ...stato.tricks.map((tr) => ({
                giocate: tr.plays.map((g) => ({ seat: g.position, card: g.card })),
                vincitore: tr.winner ?? null,
              })),
              ...(stato.currentTrick.length
                ? [{ giocate: stato.currentTrick.map((g) => ({ seat: g.position, card: g.card })), vincitore: null }]
                : []),
            ];
            apriStampaMano({
              titolo: titolo.trim() || modello.label,
              mani: deal,
              prese,
              contratto: contratto.contract,
              dichiarante: contratto.declarer,
              // Solo se l'asta scritta dall'insegnante porta proprio a questo
              // contratto: lo si può anche scegliere dal menu, e una licita
              // che finisce altrove sul foglio sarebbe un errore stampato.
              licita: licitaCheArrivaA({ dealer: mazziere, bids: licita }, contratto.contract),
            });
          }}
        >
          <Printer className="w-4 h-4 mr-1" aria-hidden="true" />
          {t("Stampa / PDF")}
        </Button>
        <Button variant={ripart ? "default" : "outline"} onClick={() => setRipart((v) => !v)}>
          <Percent className="w-4 h-4 mr-1" aria-hidden="true" />
          {t("Distribuzioni")}
        </Button>
      </div>

      {scambio && (
        <p className="mb-4 rounded-xl border border-figb/30 bg-figb/5 px-4 py-3 text-sm">
          {primaCarta
            ? t("Ora tocca la carta di un'altra mano con cui scambiarla.")
            : t("Tocca una carta, poi quella di un'altra mano: si scambiano di posto. Il contratto resta lo stesso.")}
        </p>
      )}

      {contratto && (
        <div className="flex flex-wrap items-center justify-center gap-3 mb-4">
          <Badge variant="secondary" className="text-base">
            {contrattoLeggibile(contratto.contract)} — dichiara {SEATS.find((s) => s.key === contratto.declarer)?.label}
          </Badge>
          {tocca && (
            <span className="text-sm font-semibold">
              {t("Gioca")} <strong>{SEATS.find((s) => s.key === tocca)?.label}</strong>
            </span>
          )}
          {calcolo && <span className="text-xs text-muted-foreground">calcolo…</span>}
        </div>
      )}

      {/*
        Il tavolo: Nord in alto, Sud in basso, Ovest ed Est ai lati.
        Sul telefono tre colonne lasciavano a ogni mano un dito di spazio e le
        carte andavano a capo due alla volta: «non si capisce niente» (Saccomanno,
        27/10/2026). Lì Ovest ed Est stanno affiancati e la presa scende sotto
        di loro, come nel riepilogo delle mani.
      */}
      <div className="grid grid-cols-2 items-start gap-2 [grid-template-areas:'n_n'_'w_e'_'p_p'_'s_s'] sm:grid-cols-3 sm:[grid-template-areas:'._n_.'_'w_p_e'_'._s_.']">
        {(["north", "west", "east", "south"] as const).map((seat) => (
          <div
            key={seat}
            className={`min-w-0 ${
              seat === "north" || seat === "south" ? "mx-auto w-full max-w-xs sm:max-w-none" : ""
            } ${AREA[seat]}`}
          >
            <Mano seat={seat} {...{ stato, tocca, legaliSet, perCarta, migliore, numeri, gioca, iniziali: deal[seat], mostraGiocate, scambio, primaCarta, onScambio: tocca_carta_scambio }} />
          </div>
        ))}
        <div className="mx-auto w-full max-w-xs [grid-area:p] sm:max-w-none">
          <PresaCorrente stato={stato} />
        </div>
      </div>

      {ripart && stato && contratto && (
        <section className="mt-5">
          <h2 className="mb-2 text-sm font-semibold">{t("Distribuzioni: come si dividono le carte che mancano")}</h2>
          <PannelloRipartizioni mani={deal} stato={stato} dichiarante={contratto.declarer} />
        </section>
      )}

      {/* Salvare la POSIZIONE, non solo la mano: è il momento che si vuole
          discutere alla lezione dopo. */}
      {stato && contratto && (
        <div className="rounded-2xl border border-border bg-card p-4 mt-5 flex flex-wrap items-end gap-2">
          <div className="flex-1 min-w-[12rem]">
            <label htmlFor="titolo-mano" className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wider">
              {t("Salva questa posizione")}
            </label>
            <input
              id="titolo-mano"
              value={titolo}
              maxLength={120}
              onChange={(e) => setTitolo(e.target.value)}
              placeholder={t("Taglio a scelta, quarta presa")}
              className="w-full h-11 px-3 rounded-xl border border-border bg-card text-sm"
            />
          </div>
          <div className="min-w-[10rem]">
            <label htmlFor="cartella-mano" className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wider">
              {t("Cartella")}
            </label>
            <input
              id="cartella-mano"
              value={cartella}
              maxLength={80}
              onChange={(e) => setCartella(e.target.value)}
              placeholder={t("facoltativa")}
              className="w-full h-11 px-3 rounded-xl border border-border bg-card text-sm"
            />
          </div>
          <Button
            disabled={!titolo.trim()}
            onClick={async () => {
              const played = [
                ...stato.tricks.flatMap((t) => t.plays.map((p) => ({ seat: p.position, card: p.card }))),
                ...stato.currentTrick.map((p) => ({ seat: p.position, card: p.card })),
              ];
              const esito = await saveHand({
                titolo,
                hands: deal,
                contract: contratto.contract,
                declarer: contratto.declarer,
                played,
                cartella,
                licita: licita.length ? { dealer: mazziere, bids: licita } : null,
              });
              setSalvata(esito.ok ? "Salvata nell'archivio." : (esito.errore ?? "Non riuscito."));
              if (esito.ok) setTitolo("");
            }}
          >
            <Save className="w-4 h-4 mr-1" aria-hidden="true" />
            {t("Salva")}
          </Button>
          {salvata && <span className="text-sm text-muted-foreground">{salvata}</span>}
        </div>
      )}

      <p className="text-center text-xs text-muted-foreground mt-5">
        {t("Il numero è quante prese fa ancora la linea di chi gioca, a carte scoperte. Al tavolo, senza vedere le mani avversarie, alcune di quelle prese non sarebbero trovabili: serve a capire dov'era il bivio, non a dire che qualcuno ha sbagliato.")}
      </p>
    </div>
  );
}

/**
 * Le carte giocate finora in questa presa, ciascuna davanti a chi l'ha giocata
 * (Nord in alto, Sud in basso, Ovest a sinistra, Est a destra). Prima erano
 * in fila: non si capiva chi avesse giocato cosa (Trevissoi, ottobre 2026).
 */
function PresaCorrente({ stato }: { stato: GameState | null }) {
  const t = useT();
  return (
    <div className="rounded-2xl border-2 border-dashed border-border min-h-[7rem] p-2">
      <div className="mx-auto grid w-fit grid-cols-3 grid-rows-3 place-items-center gap-1">
        <span />
        <CartaDellaPresa stato={stato} seat="north" />
        <span />
        <CartaDellaPresa stato={stato} seat="west" />
        <span className="text-center text-xs leading-tight text-muted-foreground">
          {stato && stato.tricks.length > 0 ? t("{n} prese giocate", { n: stato.tricks.length }) : t("inizio mano")}
        </span>
        <CartaDellaPresa stato={stato} seat="east" />
        <span />
        <CartaDellaPresa stato={stato} seat="south" />
        <span />
      </div>
    </div>
  );
}

function CartaDellaPresa({ stato, seat }: { stato: GameState | null; seat: Position }) {
  const t = useT();
  const c = stato?.currentTrick.find((p) => p.position === seat)?.card ?? null;
  const nome = SEATS.find((x) => x.key === seat)!.label;
  return (
    <span
      className={`flex h-12 w-10 flex-col items-center justify-center rounded-md border text-base font-bold ${
        c ? "border-border bg-card shadow-sm" : "border-dashed border-border/60 text-muted-foreground"
      }`}
      aria-label={c ? `${t(nome)}: ${c.rank}` : t(nome)}
    >
      {c ? (
        <>
          {c.rank}
          <SuitSymbol suit={c.suit} size="xs" />
        </>
      ) : (
        <span className="text-xs">{t(nome).charAt(0)}</span>
      )}
    </span>
  );
}

function Mano({
  seat, stato, tocca, legaliSet, perCarta, migliore, numeri, gioca,
  iniziali, mostraGiocate, scambio, primaCarta, onScambio,
}: {
  iniziali: Card[];
  mostraGiocate: boolean;
  scambio: boolean;
  primaCarta: { seat: Position; card: Card } | null;
  onScambio: (seat: Position, card: Card) => void;
  seat: Position;
  stato: GameState | null;
  tocca: Position | undefined;
  legaliSet: Set<string>;
  perCarta: Map<string, number>;
  migliore: number | null;
  numeri: boolean;
  gioca: (c: Card) => void;
}) {
  const etichetta = SEATS.find((s) => s.key === seat)!.label;
  const inMano = stato?.hands[seat] ?? [];
  const inManoSet = new Set(inMano.map(chiave));
  // Con «carte giocate» accese si mostra la mano di partenza e le giocate si
  // spengono al loro posto: il colore resta leggibile per intero.
  const cards = mostraGiocate ? iniziali : inMano;
  const suoTurno = tocca === seat;

  return (
    <div className={`rounded-2xl border-2 p-2 sm:p-3 ${suoTurno ? "border-figb bg-figb/5" : "border-border bg-card"}`}>
      <p className="font-bold text-sm mb-1">
        {etichetta}
        {suoTurno && <span className="ml-2 text-xs font-semibold text-figb">tocca a lui</span>}
      </p>
      {SUITS.map((suit) => {
        const delSeme = cards
          .filter((c) => c.suit === suit)
          .sort((a, b) => RANK_ORDER.indexOf(a.rank) - RANK_ORDER.indexOf(b.rank));
        if (delSeme.length === 0) return null;
        return (
          <div key={suit} className="mb-1 flex items-start gap-1">
            {/* Il seme resta in colonna: se le carte vanno a capo, ripartono dopo il simbolo. */}
            <span className="flex min-h-9 shrink-0 items-center">
              <SuitSymbol suit={suit} size="xs" />
            </span>
            <div className="flex min-w-0 flex-wrap items-center gap-0.5 sm:gap-1.5">
            {delSeme.map((c) => {
              if (!inManoSet.has(chiave(c))) {
                return (
                  <span key={chiave(c)} className="px-1 py-0.5 font-mono sm:px-1.5 text-base text-muted-foreground/50 line-through" title="già giocata">
                    {c.rank}
                  </span>
                );
              }
              if (scambio) {
                const scelta = primaCarta?.seat === seat && chiave(primaCarta.card) === chiave(c);
                return (
                  <button
                    key={chiave(c)}
                    onClick={() => onScambio(seat, c)}
                    aria-pressed={scelta}
                    className={`min-h-9 min-w-6 px-1 py-0.5 rounded-md font-mono text-base border sm:min-w-8 sm:px-1.5 ${
                      scelta ? "bg-figb text-white border-figb" : "border-border hover:bg-muted"
                    }`}
                  >
                    {c.rank}
                  </button>
                );
              }
              const giocabile = suoTurno && legaliSet.has(chiave(c));
              const prese = perCarta.get(chiave(c));
              // Il costo rispetto alla carta migliore: è il numero che conta,
              // più del totale assoluto.
              const costo = giocabile && migliore !== null && prese !== undefined ? migliore - prese : null;
              return (
                <button
                  key={chiave(c)}
                  disabled={!giocabile}
                  onClick={() => gioca(c)}
                  className={`min-h-9 min-w-6 px-1 py-0.5 rounded-md sm:min-w-8 sm:px-1.5 font-mono text-base ${
                    giocabile
                      ? costo === 0 && numeri
                        ? "bg-emerald-100 dark:bg-emerald-950/50 hover:bg-emerald-200"
                        : "hover:bg-muted border border-border"
                      : "opacity-60"
                  }`}
                >
                  {c.rank}
                  {numeri && giocabile && costo !== null && (
                    <span
                      className={`ml-1 text-xs font-bold ${
                        costo === 0 ? "text-emerald-700 dark:text-emerald-300" : "text-red-600 dark:text-red-400"
                      }`}
                    >
                      {costo === 0 ? "=" : `−${costo}`}
                    </span>
                  )}
                </button>
              );
            })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
