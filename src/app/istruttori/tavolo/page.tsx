"use client";

import { useLocale } from "@/hooks/use-lingua";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSerieCasuale } from "@/hooks/use-serie-casuale";
import Link from "@/components/link";
import { useSearchParams } from "next/navigation";
import { Eye, EyeOff, Play, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useContrattoLeggibile } from "@/hooks/use-contratto-leggibile";
import { CaricaSet, perIlTavolo } from "@/components/istruttori/carica-set";
import { getSmazzataById } from "@/lib/catalog";
import { useSharedAuth } from "@/contexts/auth-provider";
import { reportError } from "@/lib/report-error";
import type { Card, Position } from "@/lib/bridge-engine";
import { getValidCards, parseContract } from "@/lib/bridge-engine";
import { DEAL_TEMPLATES, generateDeals, satisfiesDeal } from "@/lib/deal-generator";
import { calcTableAndPar, preseDelDichiarante } from "@/lib/dds-table";
import { parAssignmentFromContracts } from "@/lib/par-contract";
import {
  ClasseNonTrovata,
  createAssignment,
  getAssignment,
  getClassDetail,
  getMyClasses,
  type ClassMember,
  type ClassRoom,
} from "@/lib/instructors";
import {
  closeLiveTable,
  getOpenLiveTable,
  getLiveTable,
  openLiveTable,
  setLiveHands,
  setRevealed,
  playLiveCard,
  setContract,
  registraManoVista,
  maniViste,
  CONTRATTI,
  setSeats,
  setShowContract,
  statoDelGioco,
  undoLiveCard,
  watchLiveTable,
  type LiveTable,
} from "@/lib/live-table";
import { ComandoProiezione } from "@/components/istruttori/comando-proiezione";
import { PannelloDivisioni } from "@/components/bridge/pannello-divisioni";
import { TavoloVerde } from "@/components/bridge/tavolo-verde";
import { TornaIndietro } from "@/components/torna-indietro";
import { sceltaDelComputer } from "@/lib/computer-al-tavolo";
import { VideoTavolo } from "@/components/bridge/video-tavolo";
import { PulsanteSegnalazione } from "@/components/pulsante-segnalazione";
import { SondaggioAula } from "@/components/istruttori/sondaggio-aula";
import { useT } from "@/contexts/traduzioni-provider";
import { TestataPagina } from "@/components/testata-pagina";
import { Briciole } from "@/components/briciole";
import { TavoliAula } from "@/components/istruttori/tavoli-aula";

const SEATS: { key: Position; label: string }[] = [
  { key: "north", label: "Nord" },
  { key: "east", label: "Est" },
  { key: "south", label: "Sud" },
  { key: "west", label: "Ovest" },
];

/**
 * Il tavolo condiviso, lato insegnante.
 *
 * Qui si vedono tutte e quattro le mani e si decide cosa vede la classe. Ogni
 * comando è una scrittura sul database: gli allievi collegati la ricevono
 * subito, senza dover ricaricare nulla.
 *
 * Le mani coperte non arrivano affatto ai loro browser — il filtro è dentro il
 * database, non qui. Vedi `src/lib/live-table.ts`.
 */
export default function TavoloPage() {
  return (
    <Suspense fallback={null}>
      <Tavolo />
    </Suspense>
  );
}

function Tavolo() {
  const locale = useLocale();
  const t = useT();
  const contrattoLeggibile = useContrattoLeggibile();
  const { user, loading } = useSharedAuth();
  const params = useSearchParams();

  const [classi, setClassi] = useState<ClassRoom[]>([]);
  const [classId, setClassId] = useState(params.get("classe") ?? "");
  const [tableId, setTableId] = useState<string | null>(params.get("tavolo"));
  /** Da dove si è arrivati: decide il ritorno (vedi `navigazione-indietro.ts`). */
  const daAula = params.get("da") === "aula";
  const tavoloRichiesto = params.get("tavolo");
  const [statoGrezzo, setStato] = useState<LiveTable | null>(null);
  const [modelloId, setModelloId] = useState(DEAL_TEMPLATES[0].id);
  const [seed, setSeed] = useSerieCasuale();
  const [indice, setIndice] = useState(0);
  const [occupato, setOccupato] = useState(false);
  const [divisioniVisibili, setDivisioniVisibili] = useState(false);
  const [assegnando, setAssegnando] = useState(false);
  const [assegnato, setAssegnato] = useState("");
  const [allievi, setAllievi] = useState<ClassMember[]>([]);

  useEffect(() => {
    getMyClasses()
      .then((c) => {
        setClassi(c);
        // SI PRESELEZIONA SOLO SE CE N'È UNA. Con quattordici corsi aperti
        // insieme — il caso vero in Puglia — scegliere la prima dell'elenco
        // vuol dire aprire il tavolo alla classe sbagliata senza accorgersene:
        // l'insegnante guarda le mani, non il menu che non ha toccato.
        setClassId((attuale) => attuale || (c.length === 1 ? c[0].id : ""));
      })
      .catch((err) => reportError("tavolo:classi", err));
  }, []);

  useEffect(() => {
    if (!classId) return;
    // Un tavolo preciso dell'aula vince sul «tavolo aperto della classe»: il
    // collegamento «Tavolo 3» deve aprire il tavolo 3, non il primo che c'è.
    if (!tavoloRichiesto) getOpenLiveTable(classId).then(setTableId);
    getClassDetail(classId)
      .then((d) => setAllievi(d.members.filter((m) => m.status === "active")))
      // Una classe eliminata nel frattempo non è un difetto da segnalare.
      .catch((err) => { if (!(err instanceof ClasseNonTrovata)) reportError("tavolo:allievi", err); });
  }, [classId, tavoloRichiesto]);

  useEffect(() => {
    if (!tableId) return;
    return watchLiveTable(tableId, setStato);
  }, [tableId]);

  // Chiuso il tavolo, lo stato precedente non va azzerato dentro un effetto:
  // si ignora e basta. Un `setState` in effetto qui produrrebbe un render in
  // più e il lint del progetto lo vieta, con ragione.
  const stato = tableId ? statoGrezzo : null;

  const nomeClasse = classi.find((c) => c.id === classId)?.name ?? "";
  /**
   * La telecamera c'è solo se l'insegnante l'ha accesa nelle impostazioni della
   * classe: è la stessa regola che vale per gli allievi al tavolo. L'insegnante
   * entra nella stessa maglia come quinto riquadro (il limite è sei).
   */
  const videoPermesso = classi.find((c) => c.id === classId)?.video_tavolo ?? false;
  const nomiVideo = new Map<string, string>(
    allievi.map((a) => [a.student_id, a.display_name ?? t("Allievo")] as [string, string]),
  );
  if (user) nomiVideo.set(user.id, t("Insegnante"));
  const modello = DEAL_TEMPLATES.find((t) => t.id === modelloId) ?? DEAL_TEMPLATES[0];
  const generate = useMemo(
    () => generateDeals(modello.constraints, { count: 8, seed }).deals,
    [modello, seed]
  );
  /**
   * Un set già pronto al posto delle mani generate: le smazzate di una lezione
   * (il materiale didattico) o una cartella dell'archivio dell'insegnante. Così
   * al tavolo si discutono le mani degli esercizi assegnati o quelle preparate
   * per la lezione (Trevissoi, ottobre 2026).
   */
  const [setCaricato, setSetCaricato] = useState<null | {
    etichetta: string;
    mani: { hands: Record<Position, Card[]>; titolo: string; contract: string | null; declarer: Position | null }[];
  }>(null);
  const elenco = useMemo(
    () =>
      setCaricato?.mani ??
      generate.map((h, i) => ({ hands: h, titolo: t("{n} — mano {m}", { n: t(modello.label), m: i + 1 }), contract: null, declarer: null })),
    [setCaricato, generate, modello.label, t],
  );
  const mani = useMemo(() => elenco.map((e) => e.hands), [elenco]);

  /*
   * DAL COMPITO AL TAVOLO. La tabella dei risultati di un compito porta qui
   * con `?compito=…&mano=…`: si carica il compito come set e si mette davanti
   * la mano scelta, quella su cui la classe è andata sotto. Le altre restano
   * nel set, per passare alla successiva senza tornare indietro.
   */
  const compitoRichiesto = params.get("compito");
  const manoRichiesta = Number(params.get("mano") ?? 0);
  useEffect(() => {
    if (!compitoRichiesto) return;
    let vivo = true;
    (async () => {
      try {
        const a = await getAssignment(compitoRichiesto);
        const smazzate = await Promise.all(
          a.smazzata_ids.map(async (id) => a.custom_hands?.find((h) => h.id === id) ?? (await getSmazzataById(id))),
        );
        if (!vivo) return;
        const mani = smazzate.flatMap((s, i) =>
          s ? [{
            hands: s.hands as Record<Position, Card[]>,
            titolo: `${a.title} — ${t("mano {n}", { n: i + 1 })}`,
            contract: perIlTavolo(s.contract),
            declarer: perIlTavolo(s.contract) ? s.declarer : null,
          }] : [],
        );
        if (!mani.length) return;
        setSetCaricato({ etichetta: a.title, mani });
        setIndice(Math.min(Math.max(0, manoRichiesta), mani.length - 1));
      } catch (err) {
        reportError("tavolo:compito", err);
      }
    })();
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- si carica una volta per indirizzo; t cambia solo con la lingua
  }, [compitoRichiesto, manoRichiesta]);

  /**
   * IL CONTRATTO DEL TAVOLO, che prima non veniva mai impostato.
   *
   * `openLiveTable` e `setLiveHands` accettano contratto e dichiarante da
   * sempre, e nessuno dei due call site li passava: restavano `NULL`. Da lì in
   * poi `statoDelGioco` non partiva, `gioco` era sempre `null`, tutte le carte
   * erano disabilitate e il pannello del turno non compariva mai. Il gioco
   * carta per carta era tutto scritto — database, funzioni, interfaccia — e
   * irraggiungibile per un parametro mai passato.
   *
   * Si propone il PAR della mano, cioè il contratto in cui la smazzata va
   * giocata: è la risposta giusta alla domanda «cosa si dichiara qui», ed è già
   * quello che fa il tavolo di studio. L'insegnante lo cambia se vuole far
   * giocare altro — al tavolo didattico capita spesso, «proviamo a giocarla a
   * 4 cuori e vediamo cosa succede».
   *
   * Se il solver non risponde si va su 3SA da Sud: un contratto qualunque ma
   * giocabile è meglio di un tavolo su cui non si può muovere una carta.
   */
  const contrattoDellaMano = useCallback(async (deal: Record<Position, Card[]>, dato?: { contract: string | null; declarer: Position | null }) => {
    if (dato?.contract && dato.declarer) return { contract: dato.contract, declarer: dato.declarer };
    try {
      const { table, par } = await calcTableAndPar(deal, "north", "none");
      const a = parAssignmentFromContracts(par.contracts, table, deal);
      if (a) return a;
    } catch (err) {
      reportError("tavolo:par", err);
    }
    return { contract: "3SA", declarer: "south" as Position };
  }, []);

  const apri = useCallback(async () => {
    if (!classId || !mani.length) return;
    setOccupato(true);
    // Si apre sulla mano davanti: la prima, o quella scelta dalla tabella del compito.
    const i = Math.min(indice, mani.length - 1);
    const scelto = await contrattoDellaMano(mani[i], elenco[i]);
    const id = await openLiveTable({
      classId,
      hands: mani[i],
      titolo: elenco[i].titolo,
      contract: scelto.contract,
      declarer: scelto.declarer,
    });
    setIndice(i);
    setTableId(id);
    if (id) {
      await registraManoVista(id, {
        hands: mani[i],
        titolo: elenco[i].titolo,
        contract: scelto.contract,
        declarer: scelto.declarer,
      });
    }
    setOccupato(false);
  }, [classId, mani, elenco, contrattoDellaMano, indice]);

  const mandaMano = async (i: number) => {
    if (!tableId || !mani[i]) return;
    setIndice(i);
    setOccupato(true);
    const scelto = await contrattoDellaMano(mani[i], elenco[i]);
    await setLiveHands(tableId, mani[i], {
      titolo: elenco[i].titolo,
      contract: scelto.contract,
      declarer: scelto.declarer,
    });
    await registraManoVista(tableId, {
      hands: mani[i],
      titolo: elenco[i].titolo,
      contract: scelto.contract,
      declarer: scelto.declarer,
    });
    setOccupato(false);
  };

  const cambiaContratto = async (contract: string, declarer: Position) => {
    if (!tableId) return;
    await setContract(tableId, contract, declarer);
  };

  // I posti già assegnati arrivano dal tavolo stesso, così due insegnanti sullo
  // stesso tavolo vedono la stessa cosa.
  const postoDi = stato?.seatOf ?? {};

  const assegnaPosto = async (studentId: string, seat: string) => {
    if (!tableId) return;
    const next: Record<string, Position> = { ...postoDi };
    if (seat) next[studentId] = seat as Position;
    else delete next[studentId];
    await setSeats(tableId, next);
  };

  const scopri = async (seat: Position) => {
    if (!tableId || !stato) return;
    const attuali = new Set(stato.revealed);
    if (attuali.has(seat)) attuali.delete(seat);
    else attuali.add(seat);
    await setRevealed(tableId, [...attuali]);
  };

  /**
   * I POSTI DEL COMPUTER. Si decidono qui e giocano da qui: è il browser
   * dell'insegnante a muovere per loro, con lo stesso motore dei giochi contro
   * il computer. Non servono tabelle nuove — le carte passano da
   * `playLiveCard` come quelle giocate a mano — e la scelta resta per tavolo
   * nel browser, perché riguarda questa lezione e questo schermo.
   */
  const chiaveComputer = tableId ? `bq_tavolo_computer_${tableId}` : null;
  const [computer, setComputer] = useState<Position[]>([]);
  useEffect(() => {
    if (!chiaveComputer) return;
    try {
      const salvati = JSON.parse(localStorage.getItem(chiaveComputer) ?? "[]") as Position[];
      setComputer(Array.isArray(salvati) ? salvati : []);
    } catch {
      setComputer([]);
    }
  }, [chiaveComputer]);
  const salvaComputer = (lista: Position[]) => {
    setComputer(lista);
    try { if (chiaveComputer) localStorage.setItem(chiaveComputer, JSON.stringify(lista)); } catch {}
  };

  // Il computer gioca quando tocca a lui, dopo una pausa: la classe deve fare in
  // tempo a vedere la carta uscire.
  // Calcolato qui, prima dei `return` anticipati: gli hook devono stare tutti
  // sopra, e il turno si ricava dalla sola lista delle carte giocate.
  const giocoBot = statoGrezzo?.declarer && statoGrezzo.contract
    ? statoDelGioco(statoGrezzo.played ?? [], statoGrezzo.declarer, parseContract(statoGrezzo.contract).trumpSuit)
    : null;
  const turnoComputer =
    tableId && giocoBot && giocoBot.prese.length < 13 && computer.includes(giocoBot.turno) ? giocoBot.turno : null;
  const firmaPosizione = `${statoGrezzo?.played?.length ?? 0}-${turnoComputer ?? ""}`;
  useEffect(() => {
    const st = statoGrezzo;
    if (!turnoComputer || !st?.declarer || !st.contract || !tableId) return;
    const t = setTimeout(() => {
      const carta = sceltaDelComputer(st.hands, st.played ?? [], st.contract!, st.declarer!, turnoComputer);
      // Dopo la carta si rilegge subito il tavolo invece di aspettare
      // l'aggiornamento in tempo reale: senza, il computer muoveva una carta
      // ogni cinque secondi circa.
      if (carta) void playLiveCard(tableId, carta, turnoComputer).then(() => getLiveTable(tableId)).then((nuovo) => { if (nuovo) setStato(nuovo); });
    }, 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- si muove a ogni carta giocata, non a ogni render
  }, [firmaPosizione]);

  /**
   * UN TAVOLO SENZA CARTE NON È UNA MANO. I tavoli dell'aula nascono vuoti e
   * ricevono le carte con «Manda a tutti i tavoli»: prima si mostrava quel
   * vuoto (trattini e zero punti) finché non si cambiava mano, e sembrava un
   * guasto (controllo esterno, 28/09/2026). Finché è vuoto si vede la mano
   * proposta.
   */
  const tavoloConCarte = !!stato && Object.values(stato.hands ?? {}).some((h) => (h?.length ?? 0) > 0);
  const manoCorrente = tavoloConCarte ? stato!.hands : mani[indice];

  /**
   * «Analisi doppio morto» sulla proiezione: le prese del dichiarante col
   * gioco migliore, calcolate a mano intera (prima di giocare la prima carta).
   * Fino al 19/10/2026 il tavolo condiviso non la passava, e la casella nel
   * pannello della proiezione non faceva niente.
   */
  const [analisiDd, setAnalisiDd] = useState<{ chiave: string; testo: string } | null>(null);
  const chiaveDd = manoCorrente && stato?.contract && stato.declarer && (stato.played?.length ?? 0) === 0
    ? `${stato.contract}|${stato.declarer}|${(["north", "east", "south", "west"] as Position[]).map((p) => (manoCorrente[p] ?? []).map((c) => c.suit[0] + c.rank).join("")).join("|")}`
    : null;
  useEffect(() => {
    if (!chiaveDd || !manoCorrente || !stato?.contract || !stato.declarer) return;
    const completa = (["north", "east", "south", "west"] as Position[]).every((p) => (manoCorrente[p]?.length ?? 0) === 13);
    if (!completa) return;
    let vivo = true;
    const dichiarante = stato.declarer;
    const contratto = stato.contract;
    const sinistra: Record<Position, Position> = { north: "east", east: "south", south: "west", west: "north" };
    preseDelDichiarante(manoCorrente as Record<Position, Card[]>, parseContract(contratto).trumpSuit, dichiarante, sinistra[dichiarante])
      .then((n) => {
        if (vivo) setAnalisiDd({ chiave: chiaveDd, testo: t("Col gioco migliore {contratto} fa {n} prese", { contratto: contrattoLeggibile(contratto), n }) });
      })
      .catch((err) => reportError("tavolo:analisi-dd", err));
    return () => { vivo = false; };
  }, [chiaveDd]); // eslint-disable-line react-hooks/exhaustive-deps -- la chiave riassume mani, contratto e dichiarante: ricalcolare solo quando cambia

  if (loading) return null;
  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 text-center">
        <p className="text-sm text-muted-foreground">
          {t("Riservato agli insegnanti.")}{" "}
          <Link href="/login?redirect=/istruttori/tavolo" className="underline">{t("Accedi")}</Link>.
        </p>
      </div>
    );
  }


  /**
   * LA MANO AL TAVOLO È DAVVERO DI QUESTO ARGOMENTO?
   *
   * La mano del tavolo aperto vince su quella generata qui — e deve vincere,
   * perché è quella che la classe sta guardando. Ma cambiando argomento nel
   * menu l'etichetta cambia e la mano no: si finisce a spiegare l'apertura di
   * 1NT davanti a una mano in cui Sud ha nove punti. È successo davvero, il
   * 26/09/2026, ed è il difetto peggiore di tutti — non rompe niente, toglie
   * credibilità davanti alla classe.
   *
   * Non si aggiorna da sé di proposito: sostituire le carte mentre la classe le
   * sta guardando sarebbe peggio del disallineamento. Si dice, e l'insegnante
   * decide con il pulsante che c'è già.
   *
   * Il controllo è sui VINCOLI e non sull'identità della mano: risponde alla
   * domanda vera — «quello che vedono è in tema?» — e prende anche le mani
   * arrivate da strade che oggi non esistono.
   */
  const alTavolo = stato?.hands;
  // Servono tutte e quattro: `hands` è parziale per costruzione, perché
  // all'allievo torna solo la propria. Lato insegnante ci sono tutte.
  const completa =
    !!alTavolo && (["north", "east", "south", "west"] as Position[]).every((p) => alTavolo[p]);
  const fuoriTema =
    !setCaricato &&
    completa &&
    Object.keys(modello.constraints).length > 0 &&
    !satisfiesDeal(alTavolo as Record<Position, Card[]>, modello.constraints);

  // Turno e presa in corso dalle carte giocate, con le stesse regole del resto
  // del gioco. L'insegnante gioca per CHIUNQUE: serve quando un allievo non sa
  // che fare o gli cade la connessione, ed è la differenza fra un tavolo
  // didattico e un tavolo da torneo.
  const trump = stato?.contract ? parseContract(stato.contract).trumpSuit : null;
  const gioco = stato?.declarer
    ? statoDelGioco(stato.played ?? [], stato.declarer, trump)
    : null;
  const giocabiliOra = gioco && stato
    ? getValidCards(stato.hands[gioco.turno] ?? [], gioco.presaCorrente)
    : [];
  const giocabiliSet = new Set(giocabiliOra.map((c) => `${c.suit}-${c.rank}`));

  /**
   * Le mani di oggi diventano il compito.
   *
   * IL CERCHIO SI CHIUDE QUI. Chi era in aula le rigioca a casa, e chi era
   * assente le riceve comunque — è il caso più frequente e oggi il meno
   * gestito: l'assente non perde la lezione, perde solo la spiegazione a voce.
   * Il compito va a TUTTA la classe, non ai presenti, e proprio per questo.
   *
   * Le mani vanno in `custom_hands` con un id proprio: non stanno nel catalogo,
   * sono quelle generate stasera per questa classe. Il commento è la nota che
   * l'insegnante ha già scritto sul titolo della mano.
   */
  const assegnaManiDiOggi = async () => {
    if (!tableId || !classId) return;
    setAssegnando(true);
    setAssegnato("");
    try {
      const viste = await maniViste(tableId);
      if (viste.length === 0) {
        setAssegnato(t("Non hai ancora mostrato nessuna mano."));
        return;
      }
      const oggi = new Date().toLocaleDateString(locale, { day: "numeric", month: "long" });
      const smazzate = viste.map((m, i) => ({
        id: `lezione-${tableId.slice(0, 8)}-${i}`,
        lesson: 0,
        board: i + 1,
        title: m.titolo ?? t("Mano {n}", { n: i + 1 }),
        contract: m.contract ?? "3SA",
        declarer: (m.declarer ?? "south") as Position,
        openingLead: m.hands.west?.[0] ?? m.hands.north[0],
        vulnerability: "none" as const,
        hands: m.hands,
      }));
      await createAssignment({
        classId,
        title: t("Le mani della lezione del {n}", { n: oggi }),
        smazzataIds: smazzate.map((s) => s.id),
        customHands: smazzate,
        instructorNote: t("Le mani che abbiamo visto insieme. Rigiocale quante volte vuoi."),
      });
      setAssegnato(t("Assegnate {n} mani a tutta la classe.", { n: smazzate.length }));
    } catch (err) {
      reportError("tavolo:assegna-oggi", err);
      setAssegnato(t("Non sono riuscito ad assegnarle."));
    } finally {
      setAssegnando(false);
    }
  };

  const giocaPer = async (seat: Position, carta: Card) => {
    if (!tableId) return;
    await playLiveCard(tableId, carta, seat);
  };

  const scegliPosto = async (
    seat: Position,
    scelta: { tipo: "io" } | { tipo: "computer" } | { tipo: "allievo"; id: string },
  ) => {
    if (!tableId) return;
    // Il posto si libera da chi c'era: un allievo solo per posto.
    const next: Record<string, Position> = {};
    for (const [id, posto] of Object.entries(postoDi)) {
      if (posto !== seat && !(scelta.tipo === "allievo" && id === scelta.id)) next[id] = posto;
    }
    if (scelta.tipo === "allievo") next[scelta.id] = seat;
    await setSeats(tableId, next);
    salvaComputer(
      scelta.tipo === "computer"
        ? [...new Set([...computer, seat])]
        : computer.filter((p) => p !== seat),
    );
  };

  /** «Computer ai posti liberi»: ogni posto senza un allievo lo prende il computer. */
  const computerAiLiberi = () => {
    const occupati = new Set(Object.values(postoDi));
    salvaComputer((["north", "east", "south", "west"] as Position[]).filter((p) => !occupati.has(p)));
  };


  return (
    <div className="min-h-screen px-4 py-6 max-w-5xl mx-auto">
      <TornaIndietro
        href={daAula && classId ? `/istruttori/${classId}/aula` : classId ? `/istruttori/${classId}` : "/istruttori"}
        etichetta={daAula ? t("Torna all'aula") : classId ? t("Torna alla classe") : t("Torna al portale")}
        className="mb-2 sm:hidden"
      />
      <div className="max-sm:hidden"><Briciole
        percorso={[
          { etichetta: "Le tue classi", href: "/istruttori" },
          ...(classId && nomeClasse ? [{ etichetta: nomeClasse, href: `/istruttori/${classId}` }] : []),
          ...(daAula && classId ? [{ etichetta: "Aula", href: `/istruttori/${classId}/aula` }] : []),
          { etichetta: "Tavolo condiviso" },
        ]}
      /></div>
      {daAula && classId && (
        <TavoliAula
          classId={classId}
          attuale={tableId}
          onScegli={(id) => {
            setTableId(id);
            // L'indirizzo segue il tavolo: ricaricando si resta su questo.
            window.history.replaceState(null, "", `?classe=${classId}&tavolo=${id}&da=aula`);
          }}
        />
      )}
      <TestataPagina compatta titolo={t("Tavolo condiviso")} sotto={t("Tu vedi tutte e quattro le mani. Gli allievi vedono solo la propria, e le altre quando le scopri tu.")} gettone="tavolo" fondo="panno" className="mb-5" />

      <div className="rounded-2xl border border-border bg-card p-5 mb-5 flex flex-wrap items-end gap-3">
        <div className="w-full min-w-0 sm:w-auto">
          <label htmlFor="classe" className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wider">
            {t("Classe")}
          </label>
          <select
            id="classe"
            value={classId}
            onChange={(e) => { setClassId(e.target.value); setTableId(null); }}
            className="h-11 px-3 rounded-xl border border-border bg-card text-sm w-full max-w-full sm:w-auto sm:min-w-[12rem]"
          >
            {classi.length === 0 && <option value="">{t("Nessuna classe")}</option>}
            {classi.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="argomento" className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wider">
            {t("Argomento")}
          </label>
          <select
            id="argomento"
            value={modelloId}
            onChange={(e) => setModelloId(e.target.value)}
            className="h-11 px-3 rounded-xl border border-border bg-card text-sm"
          >
            {DEAL_TEMPLATES.map((m) => (
              <option key={m.id} value={m.id}>{t(m.label)}</option>
            ))}
          </select>
        </div>

        <Button variant="outline" onClick={() => { setSetCaricato(null); setSeed((s) => s + 1); }}>{t("Altre mani")}</Button>

        <CaricaSet
          attuale={setCaricato?.etichetta ?? null}
          onCarica={(set) => {
            setSetCaricato(set);
            setIndice(0);
          }}
        />

        {/*
          L'AVVISO STA ACCANTO AL MENU che ha causato il disallineamento, non in
          fondo alla pagina: si legge nel momento in cui si è appena cambiato
          argomento, che è l'unico in cui serve.
        */}
        {fuoriTema && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
            <span>{t("Al tavolo c'è ancora una mano di un altro argomento.")}</span>
            <Button size="sm" disabled={occupato} onClick={() => void mandaMano(indice)}>
              {t("Manda una mano di")} {t(modello.label)}
            </Button>
          </div>
        )}

        {!tableId ? (
          // IL PULSANTE DICE COSA SUCCEDE, e a chi. «Apri il tavolo» suona
          // come aprire un foglio per sé: in realtà da quel momento ogni
          // allievo di quella classe lo vede. Il nome della classe sul
          // pulsante è più difficile da ignorare di una finestra di conferma,
          // che si chiude senza leggerla.
          <Button disabled={!classId || occupato} onClick={apri}>
            <Play className="w-4 h-4 mr-1" aria-hidden="true" />
            {occupato
              ? t("Apro…")
              : nomeClasse
                ? `${t("Apri per")} ${nomeClasse}`
                : t("Scegli una classe")}
          </Button>
        ) : (
          <Button
            variant="outline"
            onClick={async () => { await closeLiveTable(tableId); setTableId(null); }}
          >
            <Square className="w-4 h-4 mr-1" aria-hidden="true" />
            {t("Chiudi")}
          </Button>
        )}
      </div>

      {!tableId && classId && (
        <p className="mb-5 text-sm text-muted-foreground">
          {t("Appena apri, gli allievi di questa classe vedono il tavolo. Fino ad allora stai preparando in privato.")}
        </p>
      )}

      {tableId && (
        <div className="rounded-2xl border border-figb/30 bg-figb/5 p-4 mb-5">
          <p className="text-sm font-medium mb-2">
            {t("Il tavolo è aperto. Gli allievi lo trovano nella loro classe.")}
          </p>
          <div className="flex flex-wrap gap-2">
            {elenco.map((e, i) => (
              <Button
                key={i}
                variant={i === indice ? "default" : "outline"}
                onClick={() => mandaMano(i)}
                title={e.titolo}
              >
                {t("Mano {n}", { n: i + 1 })}
              </Button>
            ))}
          </div>
        </div>
      )}

      {tableId && stato && allievi.length > 0 && (
        <div className="rounded-2xl border border-border bg-card p-4 mb-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-1">
            {t("Chi siede dove")}
          </h2>
          <p className="text-xs text-muted-foreground mb-3">
            {t("Ogni allievo vede la mano del posto che gli assegni. Senza posto vede solo quello che scopri a tutti — ed è la situazione normale a inizio lezione, non un errore.")}
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {allievi.map((a) => (
              <div key={a.student_id} className="flex items-center gap-2">
                <span className="text-sm min-w-0 flex-1 truncate">
                  {a.display_name || t("Allievo")}
                </span>
                <select
                  aria-label={t("Posto di {n}", { n: a.display_name || t("allievo") })}
                  value={postoDi[a.student_id] ?? ""}
                  onChange={(e) => assegnaPosto(a.student_id, e.target.value)}
                  className="h-9 px-2 rounded-lg border border-border bg-card text-xs"
                >
                  <option value="">{t("nessun posto")}</option>
                  {SEATS.map((s) => (
                    <option key={s.key} value={s.key}>{t(s.label)}</option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Il tavolo verde: carte vere, la presa in corso al centro, e una barra
          sola per decidere quali mani vede la classe. */}
      <TavoloVerde
        mani={manoCorrente ?? {}}
        visibili={stato?.revealed ?? []}
        turno={gioco?.turno}
        giocabili={giocabiliSet}
        giocate={stato?.played ?? []}
        attivo={!!tableId}
        onGioca={giocaPer}
        onVisibilita={scopri}
        occupanti={Object.fromEntries([
          ...Object.entries(postoDi).map(([id, posto]) => [
            posto,
            { tipo: "allievo" as const, nome: allievi.find((a) => a.student_id === id)?.display_name ?? t("Allievo") },
          ]),
          ...computer.map((p) => [p, { tipo: "computer" as const, nome: t("Computer") }]),
        ])}
        allievi={allievi.map((a) => ({ id: a.student_id, nome: a.display_name ?? t("Allievo") }))}
        onScegliPosto={tableId ? (seat, scelta) => void scegliPosto(seat, scelta) : undefined}
        gioco={
          gioco && tableId
            ? {
                contratto: stato?.contract ? contrattoLeggibile(stato.contract) : null,
                dichiarante: stato?.declarer ?? null,
                presa: Math.min(13, gioco.prese.length + 1),
                preseNs: gioco.preseNs,
                preseEw: gioco.preseEw,
              }
            : undefined
        }
        onAnnulla={tableId ? () => void undoLiveCard(tableId) : undefined}
        sopra={tableId && videoPermesso && user ? <VideoTavolo tavoloId={tableId} io={user.id} nomi={nomiVideo} /> : undefined}
      />

      {tableId && stato && (
        <div className="flex flex-wrap justify-center gap-2 mt-5">
          <Button variant="outline" onClick={computerAiLiberi}>
            {t("Computer ai posti liberi")}
          </Button>
          <Button onClick={() => setRevealed(tableId, SEATS.map((s) => s.key))}>
            <Eye className="w-4 h-4 mr-1" aria-hidden="true" />
            {t("Scopri tutte alla classe")}
          </Button>
          <Button variant="outline" onClick={() => setRevealed(tableId, [])}>
            <EyeOff className="w-4 h-4 mr-1" aria-hidden="true" />
            {t("Ricopri")}
          </Button>
          <Button variant="outline" onClick={() => setShowContract(tableId, !stato.showContract)}>
            {stato.showContract ? t("Nascondi il contratto") : t("Mostra il contratto")}
          </Button>
          {classId && (
            <SondaggioAula
              classId={classId}
              giocabili={giocabiliOra}
              smazzataId={stato?.titolo ?? null}
            />
          )}
          <Button variant="outline" disabled={assegnando} onClick={() => void assegnaManiDiOggi()}>
            {assegnando ? t("Assegno…") : t("Assegna le mani di oggi")}
          </Button>
          <Button variant="outline" onClick={() => setDivisioniVisibili((v) => !v)}>
            {divisioniVisibili ? t("Nascondi le divisioni") : t("Divisioni dei semi")}
          </Button>
          {/*
            Alla proiezione va lo stato del tavolo, non quello del database: le
            mani che l'insegnante ha in mano sono le stesse, ma cosa la classe
            vede lo decide questo pannello e non `revealed`, che riguarda gli
            allievi collegati con il telefono.
          */}
          {/*
            Alla proiezione le STESSE mani che vede l'insegnante: il tavolo
            d'aula appena aperto è vuoto nel database, e mandarle quelle
            mostrava alla classe una finestra nera con il solo titolo
            (Trevissoi, feedback 5).
          */}
          <ComandoProiezione
            mani={manoCorrente ?? {}}
            doppioMorto={analisiDd && analisiDd.chiave === chiaveDd ? analisiDd.testo : null}
            titolo={stato.titolo}
            giocate={stato.played}
            contratto={stato.contract}
            dichiarante={stato.declarer}
            scopertiEsterni={stato.revealed}
          />
        </div>
      )}

      {assegnato && (
        <p className="mx-auto mt-3 max-w-2xl rounded-lg border border-border bg-card p-3 text-center text-sm">
          {assegnato}
        </p>
      )}

      <PulsanteSegnalazione
        zona="tavolo"
        contestoExtra={{
          classId,
          contratto: stato?.contract ?? null,
          dichiarante: stato?.declarer ?? null,
          carteGiocate: stato?.played?.length ?? 0,
        }}
      />

      {divisioniVisibili && stato && (
        <div className="mx-auto mt-4 max-w-2xl">
          {/* Cosa mostra, detto in una riga: il pannello senza spiegazione
              non si capiva (Trevissoi, feedback 5). */}
          <p className="mb-2 text-sm text-muted-foreground">
            {t("Come possono essere divise fra i due avversari le carte di ogni seme che non si vedono, con la probabilità di ciascuna divisione.")}
          </p>
          <PannelloDivisioni
            noti={stato.hands}
            giocate={stato.played}
            avversari={
              stato.declarer === "east" || stato.declarer === "west"
                ? ["north", "south"]
                : ["west", "east"]
            }
          />
        </div>
      )}

      {/*
        Il contratto si può cambiare in corsa: al tavolo didattico succede di
        continuo — «riproviamola a 4 cuori e vediamo cosa cambia». Il valore
        proposto è il par della mano, calcolato quando la mano è partita.
      */}
      {tableId && stato && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 rounded-xl border border-border bg-card p-3">
          <p className="w-full text-center text-xs text-muted-foreground">
            {t("Per rigiocare la stessa mano con un altro contratto o un altro dichiarante: «riproviamola a 4 cuori».")}
          </p>
          <span className="text-sm font-medium text-muted-foreground">{t("Si gioca")}</span>
          <select
            aria-label={t("Contratto")}
            value={stato.contract ?? ""}
            onChange={(e) => void cambiaContratto(e.target.value, stato.declarer ?? "south")}
            className="rounded-md border border-border bg-background px-2 py-1.5 text-sm"
          >
            {CONTRATTI.map((c) => (
              <option key={c} value={c}>{contrattoLeggibile(c)}</option>
            ))}
          </select>
          <span className="text-sm text-muted-foreground">{t("giocato da")}</span>
          <select
            aria-label={t("Dichiarante")}
            value={stato.declarer ?? "south"}
            onChange={(e) => void cambiaContratto(stato.contract ?? "3SA", e.target.value as Position)}
            className="rounded-md border border-border bg-background px-2 py-1.5 text-sm"
          >
            {SEATS.map((s) => (
              <option key={s.key} value={s.key}>{t(s.label)}</option>
            ))}
          </select>
          {gioco && (
            <span className="text-xs text-muted-foreground">
              {t("Tocca a")} {t(SEATS.find((s) => s.key === gioco.turno)?.label ?? "")}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

