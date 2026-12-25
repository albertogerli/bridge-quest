"use client";

import { useEffect, useMemo, useRef, useState, use, type ReactNode } from "react";
import { Briciole } from "@/components/briciole";
import dynamic from "next/dynamic";
import { motion, AnimatePresence } from "motion/react";
import Link from "@/components/link";
import { useSearchParams } from "next/navigation";
import { useRouter } from "@/hooks/use-router-lingua";
import { Button } from "@/components/ui/button";
import { PartitaAlTavolo } from "@/components/bridge/partita-al-tavolo";
import { ConsiglioPrima } from "@/components/bridge/fine-mano";
import { useBridgeGame } from "@/hooks/use-bridge-game";
import { useCommento } from "@/hooks/use-commento";
import { useSmazzate, useValidatedSmazzate } from "@/store/use-smazzate-store";
import type { BiddingData, Smazzata } from "@/lib/catalog";
import { getLessonDisplayNumber } from "@/data/lesson-meta";
import type { GameState, Position } from "@/lib/bridge-engine";
import { parseContract, toGamePosition, partnershipOf, partnerOf } from "@/lib/bridge-engine";
import { classifyPlayErrors, presePerse } from "@/lib/play-error-classifier";
import { analyseReplay } from "@/lib/dds-replay";
import { soloObiettivo } from "@/lib/gioco-della-carta";
import { PannelloMinibridge } from "@/components/bridge/pannello-minibridge";
import { PulsanteSegnalazione } from "@/components/pulsante-segnalazione";
import { Cronometro, ripulisci } from "@/lib/tempi";
import { commentiDelCompito, commentiPerMano, type CommentoCompito } from "@/lib/commenti-compito";
import { createClient } from "@/lib/supabase/client";
import { maniConNovita, scrittiPerAllievo, segnaVisto, vistoFinoA } from "@/lib/novita-insegnante";
import { ConfrontoClasse } from "@/components/bridge/confronto-classe";
import { ProvaDaQui } from "@/components/bridge/prova-da-qui";
// Il gioco carta per carta di una mano finita: solo quando l'allievo lo chiede.
const HandReplay = dynamic(
  () => import("@/components/bridge/hand-replay").then((m) => m.HandReplay),
  { ssr: false },
);
import { CelebrationCombo } from "@/components/celebration-effects";
import { useSound } from "@/hooks/use-sound";
import { awardGameXp } from "@/lib/xp-utils";
import {
  getAssignment,
  getMyAssignmentProgress,
  getMyAssignmentResults,
  recordAssignmentResult,
  type Assignment,
  type HandResult,
} from "@/lib/instructors";
import { Play, CheckCircle2, XCircle, Lightbulb, RotateCcw, MessageSquareText, Eye, EyeOff } from "lucide-react";
import { useT } from "@/contexts/traduzioni-provider";
import { TestataPagina } from "@/components/testata-pagina";
import { useContrattoLeggibile } from "@/hooks/use-contratto-leggibile";
import { CompitoLicitaMano, type ContrattoDaGiocare } from "@/components/classi/compito-licita-mano";
import { licitaInAscii, stelleScritte } from "@/lib/compito-licita";
import { segnalaSalvoRete } from "@/lib/report-error";
import { stelleAssegnate, stelleDelCompito, votoMano, type StelleAssegnate } from "@/lib/stelle-compito";
import { filoDellaMano, messaggiDelCompito, type MessaggioCompito } from "@/lib/messaggi-compito";
import { ConversazioneMano } from "@/components/classi/conversazione-mano";
import { RivediLicita } from "@/components/classi/rivedi-licita";
import { leggiEsercizi, type EsercizioPerAllievo } from "@/lib/esercizi-posizione";
import { RiepilogoDomande } from "@/components/classi/riepilogo-domande";

export default function CompitoPage({
  params,
}: {
  params: Promise<{ classId: string; assignmentId: string }>;
}) {
  const contrattoLeggibile = useContrattoLeggibile();
  const t = useT();
  const { classId, assignmentId } = use(params);

  const { isLoaded: smazzateLoaded } = useSmazzate();
  const validated = useValidatedSmazzate();

  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [doneIds, setDoneIds] = useState<Set<string>>(new Set());
  const [results, setResults] = useState<Map<string, HandResult>>(new Map());
  /** Le domande del compito, per scriverne il testo nell'elenco invece di «Cosa faresti qui?». */
  const [domande, setDomande] = useState<Map<string, EsercizioPerAllievo>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  /** Cresce a ogni «Rigioca»: la mano riparte da capo. */
  const [giro, setGiro] = useState(0);
  const [currentIndex, setCurrentIndex] = useState<number | null>(null);
  /** I commenti dell'insegnante sulle mani: i propri e quelli per tutta la classe. */
  const [commenti, setCommenti] = useState<CommentoCompito[]>([]);
  const [utenteId, setUtenteId] = useState<string | null>(null);
  /** Le stelle che l'insegnante ha dato alle proprie mani, al posto di quelle del programma. */
  const [stelleInsegnante, setStelleInsegnante] = useState<StelleAssegnate[]>([]);
  /** Domande e risposte con l'insegnante; `null` finché lo script SQL non c'è. */
  const [messaggi, setMessaggi] = useState<MessaggioCompito[] | null>(null);
  /** Le mani già dichiarate aperte per rivederle. */
  const [aperte, setAperte] = useState<Set<string>>(new Set());
  /**
   * Le mani con un commento o una risposta dell'insegnante non ancora visti.
   * Si calcolano all'apertura e restano per tutta la visita: segnarle come
   * viste subito non deve far sparire l'etichetta prima che la si legga.
   */
  const [nuove, setNuove] = useState<Set<string>>(new Set());
  /** La mano di cui l'allievo sta rivedendo il gioco, senza rigiocarla. */
  const [rivedi, setRivedi] = useState<{ gameState: GameState; inBasso: Position } | null>(null);
  useEffect(() => {
    let vivo = true;
    void Promise.all([
      commentiDelCompito(assignmentId),
      stelleDelCompito(assignmentId),
      messaggiDelCompito(assignmentId),
      createClient().auth.getUser(),
    ]).then(([c, s, m, { data }]) => {
      if (!vivo) return;
      setCommenti(c ?? []);
      setStelleInsegnante(s ?? []);
      setMessaggi(m);
      setUtenteId(data.user?.id ?? null);
      if (data.user) {
        const scritti = scrittiPerAllievo(c ?? [], m ?? [], data.user.id);
        setNuove(new Set(maniConNovita(scritti, vistoFinoA(assignmentId))));
        segnaVisto(assignmentId, scritti);
      }
    });
    return () => {
      vivo = false;
    };
  }, [assignmentId]);
  /** Compito di licita: il contratto appena dichiarato, mentre lo si gioca. */
  const [giocoLicita, setGiocoLicita] = useState<{
    index: number;
    gioco: ContrattoDaGiocare;
    dopoLicita: { contract: string; declarer: Position; bidding: BiddingData };
  } | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const a = await getAssignment(assignmentId);
        const [prog, res] = await Promise.all([
          getMyAssignmentProgress([assignmentId]),
          getMyAssignmentResults([assignmentId]),
        ]);
        if (active) {
          setAssignment(a);
          setDoneIds(prog.get(assignmentId) ?? new Set());
          setResults(res.get(assignmentId) ?? new Map());
        }
        if (a.esercizio_ids.length > 0) {
          const lette = await leggiEsercizi(a.esercizio_ids);
          if (active) setDomande(new Map(lette.map((e) => [e.id, e])));
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : t("Errore nel caricamento"));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [assignmentId, t]);

  // Ordered playable hands for this assignment: from the global catalog or,
  // for ids not found there, from the assignment's own PBN-imported hands.
  const hands: Smazzata[] = assignment
    ? assignment.smazzata_ids
        .map(
          (id) =>
            validated.find((s) => s.id === id) ??
            assignment.custom_hands?.find((s) => s.id === id)
        )
        .filter((s): s is Smazzata => s !== undefined)
    : [];

  /*
   * UN COMPITO DI SOLE DOMANDE SI APRE SULLA DOMANDA DA FARE. L'elenco con
   * «Continua dalla domanda n» era una pagina in più da attraversare ogni volta
   * (Trevisaoi, 21/11/2026). Ci si torna da «Gli esercizi» e «Tutte le domande»
   * della domanda, che passano `?elenco=1`. Resta l'elenco quando il test è
   * finito (lì c'è il punteggio) e quando l'insegnante ha scritto una nota,
   * che altrimenti non si leggerebbe mai.
   */
  const router = useRouter();
  const vuoleElenco = useSearchParams().get("elenco") === "1";
  const daAprire =
    !loading && smazzateLoaded && assignment && !vuoleElenco && hands.length === 0 && !assignment.instructor_note
      ? (assignment.esercizio_ids.find((id) => !doneIds.has(id)) ?? null)
      : null;
  useEffect(() => {
    if (daAprire) router.replace(`/classi/${classId}/esercizio/${daAprire}?compito=${assignmentId}`);
  }, [daAprire, classId, assignmentId, router]);

  if (loading || !smazzateLoaded || daAprire) {
    return (
      <div className="flex justify-center py-20">
        <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-border border-t-primary" />
      </div>
    );
  }

  if (error || !assignment) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10">
        <p className="text-sm text-destructive">{error ?? t("Compito non trovato")}</p>
      </div>
    );
  }

  // Compito di licita, seconda parte: si gioca il contratto dichiarato. La
  // riga della licita è già registrata; questa la sostituisce aggiungendo il
  // gioco, con lo stesso `score` — la classifica di classe resta sulla licita.
  if (assignment.licita && giocoLicita && currentIndex === giocoLicita.index) {
    const smazzata = hands[currentIndex];
    const { riga } = giocoLicita.gioco;
    return (
      <CompitoHandGame
        key={`${smazzata.id}-gioco`}
        smazzata={smazzata}
        dopoLicita={giocoLicita.dopoLicita}
        handNumber={currentIndex + 1}
        totalHands={hands.length}
        onFinish={async (_score, gioco) => {
          const details = {
            ...riga.details,
            play: gioco.play,
            errors: gioco.errors,
            gioco: {
              contract: gioco.contract,
              tricksMade: gioco.tricksMade,
              tricksNeeded: gioco.tricksNeeded,
              result: gioco.result,
              difesa: gioco.difesa === true,
              durationMs: gioco.durationMs,
              tempi: gioco.tempi,
            },
          };
          try {
            await recordAssignmentResult({ assignmentId, smazzataId: smazzata.id, score: riga.score, details });
            setResults((prev) => {
              const r = prev.get(smazzata.id);
              return r ? new Map(prev).set(smazzata.id, { ...r, details }) : prev;
            });
            setAperte((prev) => new Set(prev).add(smazzata.id));
          } catch (err) {
            segnalaSalvoRete("compito-licita:gioco", err);
          }
        }}
        onBack={() => {
          setGiocoLicita(null);
          setCurrentIndex(null);
        }}
      />
    );
  }

  // Compito di licita: la mano si dichiara invece di giocarsi.
  if (assignment.licita && currentIndex !== null && currentIndex < hands.length) {
    const smazzata = hands[currentIndex];
    return (
      <CompitoLicitaMano
        key={smazzata.id}
        smazzata={smazzata}
        stelleDallInsegnante={assignment.stelle_insegnante === true}
        handNumber={currentIndex + 1}
        totalHands={hands.length}
        onRegistra={async (score, details) => {
          await recordAssignmentResult({ assignmentId, smazzataId: smazzata.id, score, details });
          setDoneIds((prev) => new Set(prev).add(smazzata.id));
          setResults((prev) =>
            new Map(prev).set(smazzata.id, {
              made: details.made === true,
              result: score,
              stelle: typeof details.stelle === "number" ? details.stelle : undefined,
              contratto: typeof details.contratto === "string" ? details.contratto : null,
              details,
            }),
          );
          setAperte((prev) => new Set(prev).add(smazzata.id));
        }}
        onEsci={() => setCurrentIndex(null)}
        // «Solo licita»: l'insegnante ha scelto che la mano finisca con l'asta.
        onGioca={
          assignment.licita_gioca === false
            ? undefined
            : (gioco) =>
                setGiocoLicita({
                  index: currentIndex,
                  gioco,
                  dopoLicita: {
                    contract: gioco.contract,
                    declarer: gioco.declarer,
                    bidding: { dealer: gioco.dealer, bids: licitaInAscii(gioco.bids) },
                  },
                })
        }
      />
    );
  }

  // Playing a hand
  if (currentIndex !== null && currentIndex < hands.length) {
    const smazzata = hands[currentIndex];
    // La prima ancora da fare: si passa di mano in mano senza tornare all'elenco.
    const prossima = hands.findIndex((h, i) => i !== currentIndex && !doneIds.has(h.id));
    return (
      <CompitoHandGame
        key={`${smazzata.id}-${giro}`}
        smazzata={smazzata}
        minibridge={assignment.minibridge}
        soloObiettivoCompito={assignment.solo_obiettivo}
        handNumber={currentIndex + 1}
        totalHands={hands.length}
        onFinish={async (score, details) => {
          try {
            await recordAssignmentResult({
              assignmentId,
              smazzataId: smazzata.id,
              score,
              details,
            });
          } catch {
            // best-effort; the local state still advances so the student isn't stuck
          }
          setDoneIds((prev) => new Set(prev).add(smazzata.id));
          // Con il gioco registrato: «Rivedi» c'è subito, senza ricaricare.
          setResults((prev) => new Map(prev).set(smazzata.id, { made: score >= 0, result: score, details }));
        }}
        onBack={() => setCurrentIndex(null)}
        onNext={prossima >= 0 ? () => setCurrentIndex(prossima) : undefined}
        onRigioca={() => setGiro((g) => g + 1)}
        dopo={results.has(smazzata.id) && <SoluzioneMano smazzata={smazzata} ricarica={results} assignmentId={assignmentId} />}
      />
    );
  }

  /**
   * Compito di licita: il voto che vale su una mano — quello dell'insegnante
   * se c'è, altrimenti quello del programma, o nessuno se il compito ha le
   * stelle «le assegna l'insegnante».
   */
  const votoDi = (id: string) => {
    const r = results.get(id);
    return votoMano({
      automatiche: r?.stelle,
      insegnante: stelleAssegnate(stelleInsegnante, id, utenteId),
      soloInsegnante: assignment.stelle_insegnante === true,
    });
  };
  /** Riuscita della mano; `null` se non c'è ancora un voto. */
  const riuscitaDi = (id: string): boolean | null => {
    const r = results.get(id);
    if (!r) return null;
    return assignment.licita ? votoDi(id).riuscita : r.made;
  };

  const completedCount = hands.filter((h) => doneIds.has(h.id)).length;
  const downCount = hands.filter((h) => riuscitaDi(h.id) === false).length;
  const nextIndex = hands.findIndex((h) => !doneIds.has(h.id));
  const allDone = completedCount === hands.length && hands.length > 0;

  /*
   * UN COMPITO DI SOLE DOMANDE (un test della Commissione). Prima la pagina lo
   * trattava come un compito di mani senza mani: «0/0 mani completate», «le
   * smazzate non sono disponibili» e sedici righe uguali «Cosa faresti qui?»
   * da aprire una a una. Ora conta le domande e porta alla prima senza
   * risposta.
   */
  const ids = assignment.esercizio_ids;
  const soloDomande = hands.length === 0 && ids.length > 0;
  const risposte = ids.filter((id) => doneIds.has(id)).length;
  const giuste = ids.filter((id) => results.get(id)?.made === true).length;
  const primaSenza = ids.find((id) => !doneIds.has(id)) ?? null;

  // Overview
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-8 sm:px-6">
      <PulsanteSegnalazione
        zona="compito"
        contestoExtra={{ classId, assignmentId }}
      />

      <Briciole
        percorso={[
          { etichetta: "Le mie classi", href: "/classi" },
          { etichetta: t("La classe"), href: `/classi/${classId}` },
          { etichetta: assignment.title },
        ]}
      />

      <div className="mb-2">
        <TestataPagina compatta titolo={assignment.title} gettone="esercizi" fondo="fiori" />
        {assignment.instructor_note && (
          <p className="mt-3 rounded-2xl border border-border bg-card p-4 text-base">
            {assignment.instructor_note}
          </p>
        )}
      </div>

      {soloDomande && (
        <div className="mb-6 mt-4 rounded-2xl border border-border bg-card p-4">
          <div className="h-3 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${(risposte / ids.length) * 100}%` }} />
          </div>
          {/* Finito il test, il punteggio grande qui sotto dice già tutto. */}
          {primaSenza && (
            <p className="mt-2 text-sm text-muted-foreground">
              {t("{n} domande su {m}", { n: risposte, m: ids.length })}
              {risposte > 0 && <> · {t("{g} giuste", { g: giuste })}</>}
            </p>
          )}
          {primaSenza ? (
            <Button asChild size="lg" className="mt-3 w-full">
              <Link href={`/classi/${classId}/esercizio/${primaSenza}?compito=${assignmentId}`}>
                <Play className="h-4 w-4" aria-hidden="true" />
                {risposte === 0 ? t("Comincia") : t("Continua dalla domanda {n}", { n: ids.indexOf(primaSenza) + 1 })}
              </Link>
            </Button>
          ) : (
            <div className="mt-3 flex items-baseline gap-3">
              <p className="font-display text-4xl font-bold tabular-nums">
                {giuste}<span className="text-2xl text-muted-foreground">/{ids.length}</span>
              </p>
              <p className="text-sm font-semibold text-pretty">{t("Hai risposto a tutte le domande. Sotto trovi ognuna con la risposta giusta.")}</p>
            </div>
          )}
        </div>
      )}

      {/* Progress */}
      {!soloDomande && (
      <div className="mb-6 mt-4">
        <div className="h-3 overflow-hidden rounded-full bg-muted">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${hands.length ? (completedCount / hands.length) * 100 : 0}%` }}
            transition={{ duration: 0.6 }}
            className="h-full rounded-full bg-primary"
          />
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("{n}/{m} mani completate", { n: completedCount, m: hands.length })}
          {downCount > 0 && !assignment.licita && (
            <span className="font-bold text-red-600">{" "}{downCount === 1 ? t("· 1 caduta da rigiocare") : t("· {n} cadute da rigiocare", { n: downCount })}</span>
          )}
          {allDone && downCount === 0 && ` ${t("— Compito completato!")}`}
        </p>
      </div>
      )}

      {hands.length === 0 && ids.length === 0 && (
        <p className="py-8 text-center text-sm text-muted-foreground">
          {t("Le smazzate di questo compito non sono al momento disponibili nel catalogo.")}
        </p>
      )}

      {soloDomande && !primaSenza && (
        <RiepilogoDomande ids={ids} domande={domande} results={results} classId={classId} assignmentId={assignmentId} />
      )}

      {/* Hands list */}
      {assignment.esercizio_ids.length > 0 && !(soloDomande && !primaSenza) && (
        <div className="mb-6">
          <p className="mb-2 text-sm font-semibold">{soloDomande ? t("Le domande") : t("Posizioni da risolvere")}</p>
          <div className="space-y-2">
            {assignment.esercizio_ids.map((id, i) => {
              const d = domande.get(id);
              const fatta = doneIds.has(id);
              const giusta = results.get(id)?.made;
              return (
                <Link
                  key={id}
                  href={`/classi/${classId}/esercizio/${id}?compito=${assignmentId}`}
                  className={`flex items-center gap-3 rounded-xl border p-3 transition-colors hover:bg-muted/50 ${
                    !fatta ? "border-border" : giusta === false ? "border-red-200 dark:border-red-900" : "border-emerald-200 dark:border-emerald-900"
                  }`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-sm font-bold ${
                      !fatta ? "bg-muted" : giusta === false ? "bg-red-100 text-red-600 dark:bg-red-950/50" : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50"
                    }`}
                    aria-label={!fatta ? undefined : giusta === false ? t("Sbagliata") : t("Giusta")}
                  >
                    {!fatta ? i + 1 : giusta === false ? "✗" : "✓"}
                  </span>
                  <span className="min-w-0 flex-1 text-sm">
                    {d?.consegna === "scelta" ? (
                      <>
                        <span className="font-semibold">{d.titolo}</span>
                        {d.domanda && <span className="block truncate text-muted-foreground">{d.domanda}</span>}
                      </>
                    ) : (
                      <span className="font-medium">{fatta ? t("Risolta — rivedila") : t("Cosa faresti qui?")}</span>
                    )}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      <div className="space-y-3">
        {hands.map((hand, i) => {
          const r = results.get(hand.id);
          const isPlayed = doneIds.has(hand.id) || !!r;
          const isDown = riuscitaDi(hand.id) === false;
          const isMade = riuscitaDi(hand.id) === true;
          const voto = assignment.licita && r ? votoDi(hand.id) : null;
          const isNext = i === nextIndex;
          return (
            <motion.div
              key={hand.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className={`rounded-2xl border bg-card p-4 transition-all ${
                isDown
                  ? "border-red-300 bg-red-50/50 dark:border-red-900 dark:bg-red-950/20"
                  : isMade
                    ? "border-emerald-200 dark:border-emerald-900"
                    : isNext
                      ? "border-primary/40 shadow-md"
                      : "border-border opacity-70"
              }`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                    isDown
                      ? "bg-red-100 text-red-600 dark:bg-red-950/50 dark:text-red-400"
                      : isMade
                        ? "bg-emerald-100 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400"
                        : isNext
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground"
                  }`}
                >
                  {isDown ? <XCircle className="h-5 w-5" /> : isMade ? <CheckCircle2 className="h-5 w-5" /> : <span className="text-sm font-bold">{i + 1}</span>}
                </div>
                <div className="min-w-0 flex-1">
                  {nuove.has(hand.id) && (
                    <span className="mb-1 inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground">
                      <MessageSquareText className="h-3 w-3" aria-hidden="true" />
                      {t("Nuovo dall'insegnante")}
                    </span>
                  )}
                  <p className="truncate text-sm font-bold">
                    {t("Mano {n}: {m}", { n: i + 1, m: t(hand.title) })}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {assignment.licita
                      ? t("Da dichiarare: sei Sud")
                      : soloObiettivo(assignment.solo_obiettivo, hand.lesson)
                      ? t("Obiettivo {n} prese", { n: parseContract(hand.contract).tricksNeeded })
                      : t("Contratto {c}", { c: contrattoLeggibile(hand.contract) })} ·{" "}
                    {hand.lesson > 0
                      ? t("Lezione {n}", { n: getLessonDisplayNumber(hand.lesson) })
                      : t("Mano dell'insegnante")}
                  </p>
                  {assignment.licita && r && voto && (
                    <p
                      className={`mt-0.5 text-xs font-semibold ${
                        voto.stelle === null ? "text-muted-foreground" : isDown ? "text-red-600" : "text-emerald-600"
                      }`}
                    >
                      {voto.stelle === null
                        ? r.contratto
                          ? t("{contratto} — in attesa delle stelle dell'insegnante", { contratto: contrattoLeggibile(r.contratto) })
                          : t("Passo generale — in attesa delle stelle dell'insegnante")
                        : r.contratto
                          ? t("{contratto} — {stelle} stelle su 3", { contratto: contrattoLeggibile(r.contratto), stelle: stelleScritte(voto.stelle) })
                          : t("Passo generale — {stelle} stelle su 3", { stelle: stelleScritte(voto.stelle) })}
                      {voto.dallInsegnante && ` · ${t("le ha date l'insegnante")}`}
                    </p>
                  )}
                  {!assignment.licita && isDown && (
                    <p className="mt-0.5 text-xs font-bold text-red-600">
                      {soloObiettivo(assignment.solo_obiettivo, hand.lesson)
                        ? t("Obiettivo mancato — rigioca questa mano")
                        : <>{t("Caduto{n} — rigioca questa mano", { n: r ? ` ${t("di {n}", { n: Math.abs(r.result) })}` : "" })}</>}
                    </p>
                  )}
                  {!assignment.licita && isMade && (
                    <p className="mt-0.5 text-xs font-semibold text-emerald-600">{t("Mantenuto ✓")}</p>
                  )}
                </div>
                {/* Nel compito di licita una mano dichiarata non si rifà: si rivede. */}
                {assignment.licita && isPlayed && r?.details ? (
                  <Button
                    onClick={() =>
                      setAperte((prev) => {
                        const n = new Set(prev);
                        if (n.has(hand.id)) n.delete(hand.id);
                        else n.add(hand.id);
                        return n;
                      })
                    }
                    size="sm"
                    variant="outline"
                    className="shrink-0"
                    aria-expanded={aperte.has(hand.id)}
                  >
                    {aperte.has(hand.id) ? (
                      <EyeOff className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Eye className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {aperte.has(hand.id) ? t("Chiudi") : t("Rivedi")}
                  </Button>
                ) : (isNext || (isPlayed && !assignment.licita)) && (
                  <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
                    {!assignment.licita && isPlayed && (() => {
                      const gioco = giocoRegistrato(r?.details, hand);
                      if (!gioco) return null;
                      return (
                        <Button
                          onClick={() => setRivedi(gioco)}
                          size="sm"
                          variant="outline"
                        >
                          <Eye className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                          {t("Rivedi")}
                        </Button>
                      );
                    })()}
                    <Button
                      onClick={() => setCurrentIndex(i)}
                      size="sm"
                      variant={isDown ? "default" : isPlayed ? "outline" : "default"}
                      className={`shrink-0 ${isDown ? "bg-red-600 text-white hover:bg-red-700" : ""}`}
                    >
                      <Play className="mr-1 h-3.5 w-3.5" />
                      {assignment.licita
                        ? isPlayed ? t("Ridichiara") : t("Dichiara")
                        : isPlayed ? t("Rigioca") : t("Gioca")}
                    </Button>
                  </div>
                )}
              </div>
              <CommentiInsegnante {...commentiPerMano(commenti, hand.id, utenteId)} />
              {assignment.licita && r?.details && aperte.has(hand.id) && (
                <RivediLicita
                  smazzata={hand}
                  details={r.details}
                  score={r.result}
                  onGioca={
                    assignment.licita_gioca === false
                      ? undefined
                      : (gioco) => {
                          setGiocoLicita({
                            index: i,
                            gioco,
                            dopoLicita: {
                              contract: gioco.contract,
                              declarer: gioco.declarer,
                              bidding: { dealer: gioco.dealer, bids: licitaInAscii(gioco.bids) },
                            },
                          });
                          setCurrentIndex(i);
                        }
                  }
                />
              )}
              {/* Il dubbio si chiede qui, sulla mano, invece di aspettare la lezione dopo. */}
              {assignment.licita && isPlayed && messaggi !== null && utenteId && (() => {
                const filo = filoDellaMano(messaggi, hand.id, utenteId);
                const { perTe, perTutti } = commentiPerMano(commenti, hand.id, utenteId);
                if (filo.length === 0 && !perTe && !perTutti && !aperte.has(hand.id)) return null;
                return (
                  <div className="mt-3">
                    <ConversazioneMano
                      assignmentId={assignmentId}
                      smazzataId={hand.id}
                      studentId={utenteId}
                      filo={filo}
                      daInsegnante={false}
                      onScritto={(m) => setMessaggi((prev) => [...(prev ?? []), m])}
                    />
                  </div>
                );
              })()}
              {isPlayed && (
                <SoluzioneMano smazzata={hand} ricarica={doneIds.size} assignmentId={assignmentId} licita={assignment.licita} />
              )}
            </motion.div>
          );
        })}
      </div>
      {rivedi && (
        <HandReplay gameState={rivedi.gameState} inBasso={rivedi.inBasso} onClose={() => setRivedi(null)} />
      )}
    </div>
  );
}

/**
 * Il gioco registrato di una mano finita, da rivedere carta per carta senza
 * rigiocarla. È lo stesso che l'insegnante rivede dalla sua pagina; l'allievo
 * vede il suo ultimo tentativo. `null` per le righe vecchie senza il gioco.
 *
 * Al tavolo l'allievo stava al posto del dichiarante, o a Sud quando
 * difendeva: la mano si rivede dallo stesso posto.
 */
function giocoRegistrato(
  details: Record<string, unknown> | undefined,
  mano: Smazzata,
): { gameState: GameState; inBasso: Position } | null {
  const play = details?.play as { hands?: unknown; tricks?: unknown } | undefined;
  if (!play?.hands || !Array.isArray(play.tricks)) return null;
  const contract = typeof details?.contract === "string" ? details.contract : mano.contract;
  const difesa = details?.difesa === true;
  const declarer =
    difesa && typeof details?.declarer === "string" ? (details.declarer as Position) : mano.declarer;
  return {
    gameState: {
      hands: play.hands,
      tricks: play.tricks,
      contract,
      declarer,
      trumpSuit: parseContract(contract).trumpSuit,
    } as unknown as GameState,
    inBasso: difesa ? "south" : declarer,
  };
}

/**
 * La correzione dell'insegnante su questa mano: quella scritta per l'allievo e
 * quella per tutta la classe. Sempre aperta: è stata scritta per essere letta,
 * e prima arrivava su WhatsApp come screenshot.
 */
function CommentiInsegnante({ perTe, perTutti }: { perTe: string | null; perTutti: string | null }) {
  const t = useT();
  if (!perTe && !perTutti) return null;
  return (
    <div className="mt-3 space-y-2 rounded-xl border border-primary/30 bg-primary/5 p-3">
      <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-primary">
        <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />
        {t("Il commento dell'insegnante")}
      </p>
      {perTe && (
        <div>
          <p className="text-xs font-semibold text-muted-foreground">{t("Per te")}</p>
          <p className="whitespace-pre-line text-sm">{perTe}</p>
        </div>
      )}
      {perTutti && (
        <div>
          <p className="text-xs font-semibold text-muted-foreground">{t("Per tutta la classe")}</p>
          <p className="whitespace-pre-line text-sm">{perTutti}</p>
        </div>
      )}
    </div>
  );
}

/**
 * La soluzione di una mano già giocata.
 *
 * PRIMA STAVA SOLO PRIMA DELLA MANO, e con le soluzioni protette non si sarebbe
 * più vista mai: il suggerimento compariva alla schermata di partenza — proprio
 * il momento in cui ora il commento non arriva — e alla fine della mano si
 * torna qui all'elenco senza passare da nessuna schermata che lo mostri. Il
 * posto giusto per il commento, quando è una soluzione e non un aiuto, è
 * accanto alla mano finita.
 *
 * Se il commento non arriva non si mostra niente: può non esserci, o può non
 * spettare ancora (compito «dopo la scadenza»), e all'allievo le due cose
 * devono somigliare.
 */
function SoluzioneMano({
  smazzata,
  ricarica,
  assignmentId,
  licita = false,
}: {
  smazzata: Smazzata;
  ricarica: unknown;
  assignmentId?: string;
  /**
   * Compito di licita: il confronto («l'hanno mantenuto») e la prova col
   * contratto di riserva parlano del gioco della carta, che qui non c'è.
   * Resta la spiegazione dell'insegnante.
   */
  licita?: boolean;
}) {
  const t = useT();
  const [aperta, setAperta] = useState(false);
  const [prova, setProva] = useState(false);
  const commento = useCommento(smazzata, ricarica);

  return (
    <div className="mt-3 space-y-3 border-t border-border pt-3">
      {/*
        Il confronto e la prova stanno QUI, sulla mano già giocata, e non nella
        schermata di fine mano: una cosa che si vuole guardare con calma va
        messa dove si può tornare.
      */}
      {assignmentId && !licita && (
        <ConfrontoClasse assignmentId={assignmentId} smazzataId={smazzata.id} />
      )}

      {smazzata.contract && !licita && (
        prova ? (
          <ProvaDaQui
            hands={smazzata.hands}
            contract={smazzata.contract}
            declarer={smazzata.declarer}
            onChiudi={() => setProva(false)}
          />
        ) : (
          <button
            onClick={() => setProva(true)}
            className="flex items-center gap-2 text-xs font-semibold text-primary hover:underline"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {t("Studiala a carte scoperte — non conta")}
          </button>
        )
      )}

      {commento && <SpiegazioneMano commento={commento} aperta={aperta} onApri={setAperta} />}
    </div>
  );
}

function SpiegazioneMano({
  commento,
  aperta,
  onApri,
}: {
  commento: string;
  aperta: boolean;
  onApri: (v: boolean) => void;
}) {
  const t = useT();
  const setAperta = onApri;
  return (
    <div>
      <button
        onClick={() => setAperta(!aperta)}
        className="flex items-center gap-2 text-xs font-semibold text-primary hover:underline"
      >
        <Lightbulb className="h-3.5 w-3.5" />
        {aperta ? t("Nascondi la soluzione") : t("Vedi la soluzione")}
      </button>
      <AnimatePresence>
        {aperta && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{commento}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Inline game component (adapted from the weekly challenge engine) ──────

interface CompitoHandGameProps {
  smazzata: Smazzata;
  handNumber: number;
  totalHands: number;
  onFinish: (score: number, details: Record<string, unknown>) => void;
  onBack: () => void;
  onNext?: () => void;
  onRigioca?: () => void;
  /** Il confronto con la classe e la spiegazione, sotto l'esito. */
  dopo?: ReactNode;
  /** Il compito si gioca senza dichiarazione. */
  minibridge?: boolean;
  /** La scelta dell'insegnante: contratto o solo «almeno X prese». Vedi `soloObiettivo`. */
  soloObiettivoCompito?: boolean | null;
  /**
   * Compito di licita: si gioca il contratto che l'allievo ha appena
   * dichiarato, non quello scritto sulla mano. L'attacco lo sceglie il
   * motore — quello registrato era pensato per un altro contratto.
   *
   * Se il contratto è di Est-Ovest l'allievo lo CONTROGIOCA da Sud: il
   * compagno a Nord è il motore e resta coperto, il morto si scopre dopo
   * l'attacco (Allievi Mondello, 23/10/2026: «la giocano gli avversari e non
   * mi fa controgiocare»).
   */
  dopoLicita?: { contract: string; declarer: Position; bidding: BiddingData };
}

function CompitoHandGame({ smazzata, handNumber, totalHands, onFinish, onBack, onNext, onRigioca, dopo, minibridge, dopoLicita, soloObiettivoCompito }: CompitoHandGameProps) {
  const t = useT();
  const contratto = dopoLicita?.contract ?? smazzata.contract;
  const bidding = dopoLicita?.bidding ?? smazzata.bidding;
  /**
   * Lezioni del gioco della carta (Fiori 1–6): il contratto non è ancora stato
   * spiegato. Si dice solo l'obiettivo in prese, e l'esito è «obiettivo
   * raggiunto / mancato» (Trevissoi, feedback 5).
   */
  const soloGioco = !dopoLicita && soloObiettivo(soloObiettivoCompito, smazzata.lesson);
  const declarer = dopoLicita?.declarer ?? smazzata.declarer;
  const difesa = !!dopoLicita && partnershipOf(declarer) === "ew";
  /**
   * Il posto che si mette in basso. Da dichiarante il tavolo ruota sul
   * dichiarante; in difesa non ruota: l'allievo è Sud, come nell'asta.
   */
  const vista: Position = difesa ? "south" : declarer;
  const dummyGamePos = toGamePosition("north", declarer);
  const giocatori = useMemo<Position[]>(() => (difesa ? ["south"] : [declarer, dummyGamePos]), [difesa, declarer, dummyGamePos]);
  const mortoReale = partnerOf(declarer);
  const saved = useRef(false);
  // eslint-disable-next-line react-hooks/purity -- timestamp di inizio catturato una sola volta (init del ref) per il tiebreak di velocità
  const startRef = useRef<number>(Date.now()); // for the speed tiebreak in the class leaderboard
  /**
   * Il tempo di ogni singola decisione, non solo della mano intera.
   *
   * `durationMs` diceva già quanto è durata la mano, ma non distingue «ci ha
   * pensato molto su una carta» da «ha giocato con calma tutte e tredici», che
   * per un insegnante sono due cose diverse. Il cronometro parte da quando la
   * mano compare a schermo: è quando si comincia a pensare, non quando si tocca
   * la prima carta.
   */
  // eslint-disable-next-line react-hooks/purity -- stesso motivo del ref qui sopra: istante di partenza catturato una volta sola
  const cronometro = useRef<Cronometro>(new Cronometro(Date.now()));
  const { play } = useSound();
  const [showCelebration, setShowCelebration] = useState(false);
  /**
   * Con `soluzioni = 'subito'` il commento arriva e il suggerimento c'è, come
   * prima. Negli altri casi il database non lo manda, `commento` resta vuoto e
   * il pulsante non compare: la mano si gioca e la soluzione si legge dopo,
   * nell'elenco.
   */
  const commento = useCommento(smazzata);

  const game = useBridgeGame({
    hands: smazzata.hands,
    contract: contratto,
    declarer,
    playerPositions: giocatori,
    openingLead: dopoLicita ? undefined : smazzata.openingLead,
    dealer: bidding?.dealer,
    vulnerability: smazzata.vulnerability,
    bidding,
  });

  // Record result + XP when the game finishes.
  useEffect(() => {
    if (game.phase === "finished" && game.result && !saved.current) {
      saved.current = true;
      const res = game.result;
      // In difesa si vince quando il contratto cade.
      const riuscito = difesa ? res.result < 0 : res.result >= 0;
      play(riuscito ? "contractMade" : "contractFailed");
      setShowCelebration(true);

      const xp = difesa
        ? 30 + (riuscito ? 20 : 0) + Math.max(0, -res.result - 1) * 10
        : 30 + (res.result >= 0 ? 20 : 0) + Math.max(0, res.result) * 10;
      awardGameXp(`compito-${smazzata.id}`, xp);

      // Fissati ora: il calcolo a carte viste qui sotto richiede qualche secondo
      // e non deve finire nei tempi dell'allievo.
      const durationMs = Date.now() - startRef.current;
      const tempi = ripulisci(cronometro.current.grezzi());
      const statoFinale = game.gameState;

      // Classify the student's play errors (rule-based, best-effort) so the
      // instructor portal can aggregate them into a per-student taxonomy.
      //
      // CON IL FILTRO A CARTE VISTE, come nella smazzata. Senza, uno sblocco o
      // uno scarto perdente su perdente da manuale finivano negli «errori
      // tipici» dell'allievo che l'insegnante vede (revisione 26/11/2026).
      // Se il calcolo non riesce si torna alle sole regole, come prima.
      const classifica = async (): Promise<{ category: string; trick?: number }[]> => {
        if (!statoFinale) return [];
        const trumpSuit = parseContract(contratto).trumpSuit;
        let ddTricks: number | null = null;
        let perse: Set<number> | undefined;
        try {
          const analisi = await analyseReplay(
            smazzata.hands,
            statoFinale.tricks.map((tr) => ({
              cards: tr.plays.map((p) => ({ player: p.position, card: p.card })),
              winner: tr.winner ?? tr.plays[0].position,
            })),
            trumpSuit,
            declarer,
          );
          ddTricks = analisi.initialPotential;
          perse = presePerse(analisi.points, giocatori.includes(declarer));
        } catch (err) {
          segnalaSalvoRete("compito:analisi-prese", err);
        }
        try {
          return classifyPlayErrors({
            tricks: statoFinale.tricks,
            originalHands: smazzata.hands,
            trumpSuit,
            playerPositions: giocatori,
            declarer,
            ddTricks,
            tricksMade: res.tricksMade,
            presePerse: perse,
          }).map((e) => ({ category: e.category, trick: e.trickNumber }));
        } catch {
          return [];
        }
      };

      // score = bridge result (e.g. +1, 0, -2); details power the heatmap.
      // Si registra SUBITO e chi ha giocato resta sull'esito finché vuole:
      // prima la schermata tornava da sola all'elenco dopo due secondi.
      void classifica().then((errors) => onFinish(res.result, {
            tricksMade: res.tricksMade,
            tricksNeeded: res.tricksNeeded,
            result: res.result,
            made: res.result >= 0,
            contract: contratto,
            ...(difesa ? { difesa: true, declarer } : {}),
            durationMs,
            // I tempi già ripuliti: il difetto da evitare è che un intervallo
            // di quaranta minuti — scheda in secondo piano, telefono in tasca —
            // entri nelle medie di classe come se fosse riflessione.
            tempi,
            errors,
            // Full card-by-card play so the instructor can replay the hand.
            play: statoFinale
              ? { hands: statoFinale.hands, tricks: statoFinale.tricks }
              : undefined,
          }));
    }
  }, [game.phase, game.result, game.gameState, declarer, difesa, giocatori, smazzata, contratto, onFinish, play]);

  /** In difesa il morto si scopre solo dopo l'attacco, come al tavolo. */
  const mortoScoperto =
    !!game.gameState && (game.gameState.tricks.length > 0 || game.gameState.currentTrick.length > 0);
  // Nel gioco della carta (Fiori 1–6) e nel minibridge la licita non si mostra.
  const licitaVisibile = !minibridge && !soloGioco ? bidding ?? null : null;
  const esito = game.result;
  const riuscita = !!esito && (difesa ? esito.result < 0 : esito.result >= 0);

  return (
    <>
    <CelebrationCombo trigger={showCelebration} type={riuscita ? (Math.abs(esito?.result ?? 0) >= 2 ? "epic" : "medium") : "small"} />
    <PartitaAlTavolo
      game={{
        ...game,
        handleCardPlay: (carta) => {
          cronometro.current.segna(Date.now());
          game.handleCardPlay(carta);
        },
      }}
      mano={{ hands: smazzata.hands, contract: contratto, declarer, vulnerability: smazzata.vulnerability }}
      inBasso={vista}
      coperta={(posto) => (difesa ? posto !== "south" && (posto !== mortoReale || !mortoScoperto) : posto !== declarer && posto !== dummyGamePos)}
      licita={licitaVisibile}
      soloObiettivo={soloGioco}
      indietro={onBack}
      etichettaIndietro={t("Torna al compito")}
      occhiello={`${t("Mano {n} di {m}", { n: handNumber, m: totalHands })}${smazzata.lesson > 0 ? ` · ${t("Lezione")} ${getLessonDisplayNumber(smazzata.lesson)}` : ""}`}
      titolo={t(smazzata.title)}
      inizio={t("Gioca la mano")}
      prima={<ConsiglioPrima testo={commento} />}
      // In minibridge la cassetta non si mostra: l'allievo della prima lezione
      // non l'ha ancora vista, ed è la cosa che il minibridge serve a evitare.
      alCentro={minibridge ? <PannelloMinibridge mani={smazzata.hands} compatto /> : undefined}
      azioniFine={[
        ...(!riuscita && onRigioca ? [{ etichetta: t("Rigioca"), onClick: onRigioca }] : []),
        ...(onNext ? [{ etichetta: t("Prossima mano"), onClick: onNext }] : []),
        ...(riuscita || !onNext ? [{ etichetta: t("Torna al compito"), onClick: onBack }] : []),
      ]}
    >
      {dopo && <div className="mx-auto max-w-2xl rounded-2xl border border-border bg-card px-4 pb-4 text-base">{dopo}</div>}
    </PartitaAlTavolo>
    </>
  );
}
