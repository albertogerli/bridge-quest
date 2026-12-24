"use client";

import { useState, useEffect, useMemo, useRef, Suspense } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "motion/react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PartitaAlTavolo } from "@/components/bridge/partita-al-tavolo";
import { DopoLaMano, PuntiMano } from "@/components/bridge/fine-mano";
import { useSuggerimento } from "@/hooks/use-suggerimento";
import { PlanningQuiz } from "@/components/bridge/planning-quiz";
import { useBridgeGame } from "@/hooks/use-bridge-game";
import { useCommento } from "@/hooks/use-commento";
import { useSmazzate } from "@/store/use-smazzate-store";
import type { Smazzata, CourseId } from "@/lib/catalog";
import { useCatalog } from "@/store/use-catalog-store";
import { lessonTitles as fallbackLessonTitles } from "@/lib/catalog";
import { getLessonDisplayNumber } from "@/data/lesson-meta";
import { updateLastActivity } from "@/hooks/use-notifications";
import { awardGameXp } from "@/lib/xp-utils";
import { useGameResults } from "@/hooks/use-game-results";
import type { Position } from "@/lib/bridge-engine";
import { parseContract, cardToString, getDummy, nextPlayer } from "@/lib/bridge-engine";

import { saveGameForAnalysis } from "@/lib/save-analysis-data";
import { ChevronRight } from "lucide-react";
// Replay della mano: si apre su richiesta a fine partita.
const HandReplay = dynamic(
  () => import("@/components/bridge/hand-replay").then((m) => m.HandReplay),
  { ssr: false },
);
import { useProfile } from "@/hooks/use-profile";
import { useDDS, type DDSAnalysis } from "@/hooks/use-dds";
import { addGameRecordDirect } from "@/hooks/use-game-history";
import { classifyPlayErrors, presePerse, type PlayError } from "@/lib/play-error-classifier";
import { analyseReplay } from "@/lib/dds-replay";
import { reportError } from "@/lib/report-error";
import { useSpacedReview } from "@/hooks/use-spaced-review";
import Link from "@/components/link";
import { useT } from "@/contexts/traduzioni-provider";
import { useContrattoLeggibile } from "@/hooks/use-contratto-leggibile";

export default function SmazzataBrowserPage() {
  const t = useT();
  return (
    <Suspense fallback={<div className="pt-10 text-center text-muted-foreground text-sm">{t("Caricamento...")}</div>}>
      <SmazzataBrowserContent />
    </Suspense>
  );
}

function SmazzataBrowserContent() {
  const contrattoLeggibile = useContrattoLeggibile();
  const t = useT();
  const { courses } = useCatalog();
  const { smazzate: allSmazzate } = useSmazzate();
  const searchParams = useSearchParams();
  const lessonParam = searchParams.get("lesson");
  const courseParam = searchParams.get("course");
  const randomParam = searchParams.get("random");

  // Derive course lesson IDs from the live catalog (was getCourseById().lessons)
  const courseLessonIds = useMemo<number[]>(() => {
    if (courseParam) {
      const course = courses.find((c) => c.id === (courseParam as CourseId));
      const ids = new Set(course?.lessons.map((l) => l.id) ?? []);
      return [...new Set(allSmazzate.filter((s) => ids.has(s.lesson)).map((s) => s.lesson))].sort((a, b) => a - b);
    }
    return [...new Set(allSmazzate.map((s) => s.lesson))].sort((a, b) => a - b);
  }, [courses, allSmazzate, courseParam]);

  const [selectedLesson, setSelectedLesson] = useState<number>(
    lessonParam ? parseInt(lessonParam) : (courseLessonIds[0] ?? 1)
  );
  const [selectedSmazzata, setSelectedSmazzata] = useState<Smazzata | null>(
    null
  );
  /**
   * Il commento della mano non viaggia più con il catalogo: lo si chiede, e
   * arriva solo se spetta. Vedi `src/lib/commenti-smazzate.ts`.
   */
  const commentoSelezionata = useCommento(selectedSmazzata);
  const [isPlaying, setIsPlaying] = useState(false);

  // Update when URL param changes
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync dello stato dal parametro URL: lo stato è modificabile anche dall’utente, non derivabile
    if (lessonParam) setSelectedLesson(parseInt(lessonParam));
  }, [lessonParam]);

  useEffect(() => {
    if (!lessonParam && courseLessonIds.length > 0 && !courseLessonIds.includes(selectedLesson)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- riallineamento della lezione selezionata al load asincrono del corso
      setSelectedLesson(courseLessonIds[0]);
    }
  }, [courseLessonIds, lessonParam, selectedLesson]);

  // Auto-play random smazzata
  useEffect(() => {
    if (randomParam) {
      const idx = parseInt(randomParam);
      if (idx >= 0 && idx < allSmazzate.length) {
        const hand = allSmazzate[idx];
        // eslint-disable-next-line react-hooks/set-state-in-effect -- avvio automatico da parametro URL dopo il load asincrono delle smazzate
        setSelectedLesson(hand.lesson);
        setSelectedSmazzata(hand);
        setIsPlaying(true);
      }
    }
  }, [randomParam, allSmazzate]);

  const lessonSmazzate = useMemo(
    () => allSmazzate.filter((s) => s.lesson === selectedLesson),
    [allSmazzate, selectedLesson],
  );

  // Title resolver: catalog → fallback hardcoded → "Lezione N"
  function titleFor(lessonId: number): string {
    for (const c of courses) {
      const l = c.lessons.find((l) => l.id === lessonId);
      if (l) return l.title;
    }
    return fallbackLessonTitles[lessonId] ?? `Lezione ${getLessonDisplayNumber(lessonId)}`;
  }

  const lessons = courseLessonIds.map((id) => ({
    id,
    title: titleFor(id),
    count: allSmazzate.filter((s) => s.lesson === id).length,
  }));
  const selectedLessonNumber = getLessonDisplayNumber(selectedLesson);

  const successiva = selectedSmazzata ? lessonSmazzate[lessonSmazzate.findIndex((s) => s.id === selectedSmazzata.id) + 1] : undefined;

  if (isPlaying && selectedSmazzata) {
    return (
      <PlayingView
        key={selectedSmazzata.id}
        smazzata={selectedSmazzata}
        onBack={() => setIsPlaying(false)}
        onNext={successiva && (() => setSelectedSmazzata(successiva))}
      />
    );
  }

  return (
    <div className="pt-6 px-4 sm:px-5">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-5"
        >
          <div className="flex items-center gap-2 text-xs text-muted-foreground mb-3">
            <Link href="/gioca" className="hover:text-primary transition-colors">
              {t("Gioca")}
            </Link>
            <span>/</span>
            <span className="text-primary font-semibold">{t("Smazzate")}</span>
          </div>
          <h1 className="text-2xl font-bold text-foreground font-display">
            {t("Smazzate del Corso")}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {allSmazzate.filter((s) => courseLessonIds.includes(s.lesson)).length} mani pratiche dalle lezioni FIGB
          </p>
        </motion.div>

        {/* Lesson tabs - grouped by course */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.1 }}
          /*
            Il rientro negativo deve valere ESATTAMENTE quanto il margine del
            contenitore, che è `px-4 sm:px-5`. Con `-mx-5` fisso, su telefono
            la riga sporgeva di quattro pixel per lato e trascinava l'intera
            pagina nello scorrimento orizzontale — misurato: documento 394 su
            una finestra da 390.
          */
          className="mb-5 -mx-4 space-y-2 px-4 sm:-mx-5 sm:px-5"
        >
          {(() => {
            // Group lessons by course
            const courseGroups: { courseName: string; lessons: typeof lessons }[] = [];
            const seen = new Set<string>();
            for (const lesson of lessons) {
              const course = courses.find((c) => c.lessons.some((l) => l.id === lesson.id));
              const name = course?.name ?? "Altro";
              if (!seen.has(name)) {
                seen.add(name);
                courseGroups.push({ courseName: name, lessons: [] });
              }
              courseGroups.find((g) => g.courseName === name)!.lessons.push(lesson);
            }
            return courseGroups.map((group) => (
              <div key={group.courseName}>
                {courseGroups.length > 1 && (
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1.5 ml-1">
                    {group.courseName}
                  </p>
                )}
                <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
                  {group.lessons.map((lesson) => (
                    <button
                      key={lesson.id}
                      onClick={() => {
                        setSelectedLesson(lesson.id);
                        setSelectedSmazzata(null);
                      }}
                      className={`shrink-0 rounded-xl px-3 py-2 text-xs font-bold transition-all ${
                        selectedLesson === lesson.id
                          ? "bg-primary text-primary-foreground shadow-md"
                          : "bg-muted text-muted-foreground hover:bg-muted/70"
                      }`}
                    >
                      Lez. {getLessonDisplayNumber(lesson.id)}
                    </button>
                  ))}
                </div>
              </div>
            ));
          })()}
        </motion.div>

        {/* Lesson title */}
        <motion.div
          key={selectedLesson}
          initial={{ opacity: 0, x: 10 }}
          animate={{ opacity: 1, x: 0 }}
          className="mb-4"
        >
          <h2 className="text-lg font-bold text-foreground">
            Lezione {selectedLessonNumber}
          </h2>
          <p className="text-sm text-muted-foreground">
            {titleFor(selectedLesson)} · {lessonSmazzate.length} mani
          </p>
        </motion.div>

        {/* Smazzate grid */}
        <div className="grid grid-cols-2 gap-3">
          {lessonSmazzate.map((smazzata, idx) => {
            const { tricksNeeded } = parseContract(smazzata.contract);
            const isSelected = selectedSmazzata?.id === smazzata.id;

            return (
              <motion.div
                key={smazzata.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05 }}
              >
                <button
                  onClick={() => setSelectedSmazzata(smazzata)}
                  className={`w-full text-left card-elevated rounded-2xl bg-card p-4 transition-all ${
                    isSelected
                      ? "ring-2 ring-primary shadow-lg"
                      : "hover:shadow-lg"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <Badge
                      variant="outline"
                      className="text-xs font-bold"
                    >
                      Board {smazzata.board}
                    </Badge>
                    <span className="text-lg font-bold text-emerald-dark">
                      {contrattoLeggibile(smazzata.contract)}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-foreground/80 leading-tight mt-1 mb-1 line-clamp-2">
                    {smazzata.title}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Dich: {smazzata.declarer === "north" ? "N" : smazzata.declarer === "south" ? "S" : smazzata.declarer === "east" ? "E" : "O"}
                    {" · "}
                    {tricksNeeded} prese
                  </p>
                </button>
              </motion.div>
            );
          })}
        </div>

        {/* Selected smazzata detail */}
        <AnimatePresence>
          {selectedSmazzata && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="mt-5 card-elevated rounded-2xl bg-card p-5"
            >
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="font-bold text-foreground">
                    Smazzata {selectedSmazzata.id}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {selectedSmazzata.title}
                  </p>
                </div>
                <Badge className="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 text-xs font-bold border-0">
                  {contrattoLeggibile(selectedSmazzata.contract)}
                </Badge>
              </div>

              {commentoSelezionata && (
                <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-100 dark:border-amber-900 p-3 mb-4">
                  <div className="flex items-start gap-2">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-700 text-white font-bold text-xs">
                      M
                    </div>
                    <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
                      {commentoSelezionata}
                    </p>
                  </div>
                </div>
              )}

              <Button
                onClick={() => setIsPlaying(true)}
                className="w-full rounded-xl bg-primary hover:bg-primary/90 text-sm font-bold h-12 shadow-lg"
              >
                {t("Gioca questa mano")}
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

// ===== Playing View Component =====
function PlayingView({
  smazzata,
  onBack,
  onNext,
}: {
  smazzata: Smazzata;
  onBack: () => void;
  /** La mano dopo, della stessa lezione. Manca sull'ultima. */
  onNext?: () => void;
}) {
  const contrattoLeggibile = useContrattoLeggibile();
  const t = useT();
  /**
   * Il commento della mano non viaggia più con il catalogo: lo si chiede, e
   * arriva solo se spetta. Vedi `src/lib/commenti-smazzate.ts`.
   */
  const commento = useCommento(smazzata);
  const { tricksNeeded } = parseContract(smazzata.contract);
  const declarer = smazzata.declarer;
  const { courses } = useCatalog();
  const lessonTitle = (() => {
    for (const c of courses) {
      const l = c.lessons.find((l) => l.id === smazzata.lesson);
      if (l) return l.title;
    }
    return fallbackLessonTitles[smazzata.lesson] ?? `Lezione ${getLessonDisplayNumber(smazzata.lesson)}`;
  })();
  const [xpSaved, setXpSaved] = useState(false);
  const [xpFatti, setXpFatti] = useState(0);
  const [showReplay, setShowReplay] = useState(false);
  const [ddsResult, setDdsResult] = useState<DDSAnalysis | null>(null);
  const [ddsLoading, setDdsLoading] = useState(false);
  const profile = useProfile();
  const dds = useDDS();
  const { saveGameResult } = useGameResults();
  const { addReviewItem } = useSpacedReview();

  // ── Mode: play as declarer (default) or defend the contract ──────────
  /**
   * Modalità iniziale.
   *
   * Alcune smazzate didattiche non si mantengono nemmeno a
   * carte scoperte: aprirle come dichiarante condanna l'allievo a «Caduto di
   * 1 — Da rivedere» per quanto bene giochi. Non sono contenuti sbagliati,
   * sono esercizi di controgioco proposti nel verso sbagliato. Quando il
   * contratto è battibile si apre in difesa, dove l'esercizio ha senso e si
   * può vincere. Resta commutabile a mano.
   */
  const contrattoBattibile =
    typeof smazzata.ddTricks === "number" && smazzata.ddTricks < tricksNeeded;
  const [mode, setMode] = useState<"declare" | "defend">(
    contrattoBattibile ? "defend" : "declare"
  );
  const dummy = getDummy(declarer);
  // Anchor = the seat shown at the bottom (the human). Declaring → declarer;
  // defending → the opening leader (the defender to declarer's left).
  const anchor: Position = mode === "declare" ? declarer : nextPlayer(declarer);
  const playerPositions = useMemo<Position[]>(
    () => (mode === "declare" ? [declarer, dummy] : [anchor]),
    [mode, declarer, dummy, anchor],
  );

  const game = useBridgeGame({
    hands: smazzata.hands,
    contract: smazzata.contract,
    declarer,
    playerPositions,
    // When defending, the human is the opening leader and makes the lead.
    openingLead: mode === "declare" ? smazzata.openingLead : undefined,
    dealer: smazzata.bidding?.dealer,
    vulnerability: smazzata.vulnerability,
    bidding: smazzata.bidding,
    allowUndo: true, // didactic free play: take back the last card
  });

  // Cumulative XP penalty from progressive hints (level 2: 5, level 3: 10)
  const hintPenaltyRef = useRef(0);
  const handleHintUsed = (level: number) => {
    if (level === 2) hintPenaltyRef.current = Math.min(30, hintPenaltyRef.current + 5);
    if (level === 3) hintPenaltyRef.current = Math.min(30, hintPenaltyRef.current + 10);
  };

  // Planning quiz (count your tricks before playing) — once per hand, declare mode
  const [planDismissed, setPlanDismissed] = useState(false);
  const planBonusRef = useRef(0);
  const showPlanQuiz =
    mode === "declare" &&
    !planDismissed &&
    game.phase === "playing" &&
    !!game.gameState &&
    game.gameState.tricks.length === 0 &&
    game.gameState.currentTrick.length === 1;

  /** Da capo davvero: anche analisi, aiuti e domanda sul piano sono di quella partita. */
  const rigioca = () => {
    setXpSaved(false);
    setDdsResult(null);
    setPlayErrors([]);
    setPlanDismissed(false);
    setShowReplay(false);
    errorsLoggedRef.current = false;
    hintPenaltyRef.current = 0;
    planBonusRef.current = 0;
    game.startGame();
  };

  const leadDone =
    !!game.gameState && (game.gameState.tricks.length > 0 || game.gameState.currentTrick.length > 0);

  // Save XP, track hands played, and record game history when game finishes
  useEffect(() => {
    if (game.phase === "finished" && game.result && !xpSaved) {
      setXpSaved(true);
      const r = game.result.result;
      // Declaring rewards making the contract; defending rewards setting it.
      const baseEarned =
        mode === "defend"
          ? 30 + (r < 0 ? 20 : 0) + Math.max(0, -r) * 10
          : 30 + (r >= 0 ? 20 : 0) + Math.max(0, r) * 10;
      // Progressive hints reduce the reward; a correct pre-play plan adds a bonus
      const earned = Math.max(10, baseEarned - hintPenaltyRef.current + planBonusRef.current);
      setXpFatti(earned);
      // Only award XP on first completion of this hand
      const gameId = `smazzata-${smazzata.id}`;
      awardGameXp(gameId, earned);
      try { updateLastActivity(); } catch {}

      // Record game in history for advanced stats
      try {
        addGameRecordDirect({
          date: new Date().toISOString(),
          contract: smazzata.contract,
          declarer: smazzata.declarer,
          tricksMade: game.result.tricksMade,
          tricksNeeded: game.result.tricksNeeded,
          result: game.result.result,
          course: `Lezione ${smazzata.lesson}`,
          lessonId: String(smazzata.lesson),
        });
      } catch {}

      // Save game data for AI analysis page
      const parsed = parseContract(smazzata.contract);
      saveGameForAnalysis(smazzata.hands, game.gameState?.tricks || [], { level: parsed.level, suit: parsed.trumpSuit, declarer: smazzata.declarer }, game.result, { tipo: "smazzata", chiave: smazzata.id }, playerPositions, smazzata.bidding, smazzata.vulnerability);

      // Sync to Supabase
      saveGameResult({
        gameType: "smazzata",
        lessonId: smazzata.lesson,
        score: earned,
        details: {
          tricks: game.result.tricksMade,
          tricksNeeded: game.result.tricksNeeded,
          result: game.result.result,
          made: game.result.result >= 0,
          contract: smazzata.contract,
          declarer: smazzata.declarer,
          smazzataId: smazzata.id,
          board: smazzata.board,
        },
      });
    }
  }, [game.phase, game.result, game.gameState?.tricks, mode, xpSaved, smazzata, saveGameResult, playerPositions]);

  /**
   * L'attacco davvero giocato. In difesa lo sceglie l'allievo: misurare il
   * gioco «ottimale» e le stelle sull'attacco registrato nella smazzata
   * confrontava la sua difesa con un'altra mano (revisione 26/11/2026).
   */
  const attaccoGiocato = game.gameState?.tricks?.[0]?.plays?.[0]?.card ?? smazzata.openingLead;

  // Run DDS analysis when game finishes
  useEffect(() => {
    if (game.phase === "finished" && !ddsResult && !ddsLoading) {
      setDdsLoading(true);
      dds.analyzeHand(
        smazzata.hands,
        smazzata.contract,
        smazzata.declarer,
        attaccoGiocato,
      ).then((result) => {
        setDdsResult(result);
        setDdsLoading(false);
      }).catch(() => {
        setDdsLoading(false);
      });
    }
  }, [game.phase, ddsResult, ddsLoading, dds, smazzata, attaccoGiocato]);

  // Classify the human's play errors and feed the spaced-repetition queue
  // (/ripasso). Runs once per hand, after the DD analysis is available.
  const errorsLoggedRef = useRef(false);
  const [playErrors, setPlayErrors] = useState<PlayError[]>([]);
  useEffect(() => {
    if (
      game.phase !== "finished" ||
      !game.result ||
      !game.gameState ||
      !ddsResult ||
      errorsLoggedRef.current
    )
      return;
    errorsLoggedRef.current = true;
    const tricks = game.gameState.tricks;
    const tricksMade = game.result.tricksMade;
    void (async () => {
      try {
        const { trumpSuit } = parseContract(smazzata.contract);
        // Which tricks really cost something, double dummy: the per-trick
        // rules then speak only about those. If the replay can't be solved
        // the rules run unfiltered, as before.
        let perse: Set<number> | undefined;
        try {
          const analisi = await analyseReplay(
            smazzata.hands,
            tricks.map((t) => ({
              cards: t.plays.map((p) => ({ player: p.position, card: p.card })),
              winner: t.winner ?? t.plays[0].position,
            })),
            trumpSuit,
            declarer,
          );
          perse = presePerse(analisi.points, playerPositions.includes(declarer));
        } catch (err) {
          reportError("smazzata:analisi-prese", err);
        }
        const errors = classifyPlayErrors({
          tricks,
          originalHands: smazzata.hands,
          trumpSuit,
          playerPositions,
          declarer,
          // Only grade against the DD optimum when the solver result is exact
          ddTricks: ddsResult.isExact ? ddsResult.ddTricks : null,
          tricksMade,
          presePerse: perse,
        }).slice(0, 2); // at most 2 review items per hand
        setPlayErrors(errors);
        for (const err of errors) {
          addReviewItem(err.lessonId, err.moduleId, err.description);
        }
      } catch {
        // Classification is best-effort: never block the end-of-hand flow
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.phase, game.result, game.gameState, ddsResult]);

  // Compute DDS-based star rating (1-5 scale)
  /**
   * UN NUMERO SOLO PER «A CARTE SCOPERTE».
   * Sulla stessa schermata c'erano «a carte scoperte ne fa 11» (il valore
   * salvato con la smazzata) e «13 prese ottimali» (l'analisi di fine mano).
   * Il secondo, quando il calcolo esatto non riesce, è una stima pari
   * all'obiettivo del contratto: non deve mai scavalcare un valore esatto.
   * Quando invece è esatto e diverso, è perché parte dall'attacco — e lo si
   * dice, invece di lasciare due cifre che si smentiscono (28/09/2026).
   */
  const ddSalvato = typeof smazzata.ddTricks === "number" ? smazzata.ddTricks : null;
  const ddTricks = ddsResult?.isExact ? ddsResult.ddTricks : ddSalvato ?? ddsResult?.ddTricks ?? null;
  const ddDopoAttacco = !!ddsResult?.isExact && ddSalvato !== null && ddsResult.ddTricks !== ddSalvato;
  const declared = mode === "declare";
  const ddsStars = (() => {
    if (!game.result) return 0;
    const r = game.result.result;
    if (ddTricks === null) {
      if (!declared) return r < 0 ? 3 : r === 0 ? 1 : 0; // defender: beat the contract
      return r > 0 ? 3 : r === 0 ? 2 : r === -1 ? 1 : 0;
    }
    const diff = game.result.tricksMade - ddTricks;
    if (!declared) {
      // Defender: holding declarer to (or below) the DD optimum is best defense.
      if (diff <= 0) return 5;
      if (diff === 1) return 4;
      if (diff === 2) return 3;
      if (diff === 3) return 2;
      return 1;
    }
    if (diff >= 0) return 5;       // Matched or exceeded DD
    if (diff === -1) return 4;     // DD - 1
    if (diff === -2) return 3;     // DD - 2
    if (diff === -3) return 2;     // DD - 3
    return 1;                      // Worse
  })();

  const suggerimento = useSuggerimento(game.gameState, game.phase === "playing" && game.isPlayerTurn && !showPlanQuiz, handleHintUsed);
  const esito = game.result;
  const raggiunte = !esito || ddTricks === null ? null
    : declared
      ? esito.tricksMade >= ddTricks
        ? esito.tricksMade === ddTricks
          ? t("Hai raggiunto il risultato ottimale!")
          : t("Hai superato il risultato ottimale di {n}: la difesa non ha trovato il gioco migliore.", { n: esito.tricksMade - ddTricks })
        : t("Ne hai fatte {n} su {m} possibili.", { n: esito.tricksMade, m: ddTricks })
      : esito.tricksMade <= ddTricks
        ? esito.tricksMade === ddTricks
          ? t("Difesa ottimale: il dichiarante ha fatto solo quelle.")
          : t("L'avete tenuto {n} sotto l'ottimale!", { n: ddTricks - esito.tricksMade })
        : t("Il dichiarante ne ha fatte {n}.", { n: esito.tricksMade });

  return (
    <>
      <PartitaAlTavolo
        game={game}
        mano={smazzata}
        // UNA SOLA ANCORA: tavolo, licita e replay chiamano i posti con i nomi
        // veri, e in basso c'è chi gioca — in difesa il difensore.
        inBasso={anchor}
        coperta={(posto) => posto !== anchor && (posto !== dummy || !leadDone)}
        indietro={onBack}
        etichettaIndietro={t("Torna alle smazzate")}
        occhiello={`${t("Lezione")} ${getLessonDisplayNumber(smazzata.lesson)} · ${t("Mano")} ${smazzata.board}`}
        titolo={smazzata.title}
        prima={
          <>
            {smazzata.biddingUnderReview && (
              <p className="text-center text-sm" role="status">
                {t("Asta in revisione editoriale. Contratto, carte e attacco dell'esercizio restano invariati.")}
              </p>
            )}
            <div role="radiogroup" aria-label={t("Gioca come")} className="grid grid-cols-2 gap-1 rounded-xl bg-card p-1 text-foreground">
              {(["declare", "defend"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={mode === m}
                  onClick={() => setMode(m)}
                  className={`min-h-11 rounded-lg text-base font-bold ${mode === m ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
                >
                  {m === "declare" ? t("Dichiarante") : t("Difesa")}
                </button>
              ))}
            </div>
          </>
        }
        suggerimento={suggerimento}
        extra={
          showPlanQuiz && (
            <PlanningQuiz
              hands={smazzata.hands}
              contract={smazzata.contract}
              declarer={declarer}
              openingLead={game.gameState!.currentTrick[0].card}
              onAnswer={(correct) => {
                if (correct) planBonusRef.current = 5;
              }}
              onDismiss={() => setPlanDismissed(true)}
            />
          )
        }
        azioniFine={[
          onNext ? { etichetta: t("Prossima mano"), onClick: onNext } : { etichetta: t("Altra mano"), onClick: onBack },
          { etichetta: t("Rigioca"), onClick: rigioca },
        ]}
        notaFine={esito && <PuntiMano punti={xpFatti} nome={profile.xpLabel} stelle={ddsStars} su={5} />}
      >
        {esito && (
          <div className="mx-auto grid max-w-3xl gap-4">
            <section className="rounded-2xl border border-border bg-card p-5">
              <h2 className="font-display text-xl font-bold">{t("A carte scoperte")}</h2>
              {ddTricks === null ? (
                <p className="mt-1 text-base text-muted-foreground" role="status">{t("Analisi in corso...")}</p>
              ) : (
                <>
                  {/* Il doppio morto vede tutte e 52 le carte: è un riferimento,
                      non un rimprovero. Una presa «possibile» poteva essere
                      invisibile al tavolo. */}
                  <p className="mt-1 text-base leading-relaxed">
                    {ddsResult && !ddsResult.isExact && ddSalvato === null
                      ? t("Vedendo tutte le carte, il dichiarante ne fa circa {n}.", { n: ddTricks })
                      : t("Vedendo tutte le carte, il dichiarante ne fa {n}.", { n: ddTricks })}{" "}
                    <strong>{raggiunte}</strong>
                  </p>
                  {ddDopoAttacco && (
                    <p className="mt-1 text-sm text-muted-foreground">
                      {t("Contando dall'attacco. Prima dell'attacco erano {n}: l'attacco ha cambiato il conto.", { n: ddSalvato ?? 0 })}
                    </p>
                  )}
                </>
              )}
              <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-4 text-base sm:grid-cols-4">
                {[
                  { nome: t("Contratto"), valore: contrattoLeggibile(smazzata.contract) },
                  { nome: t("Attacco"), valore: cardToString(attaccoGiocato) },
                  { nome: t("Vulnerabilità"), valore: smazzata.vulnerability === "none" ? t("Nessuna") : smazzata.vulnerability === "both" ? t("Tutti") : smazzata.vulnerability === "ns" ? "N-S" : t("E-O") },
                  { nome: t("Lezione"), valore: lessonTitle },
                ].map((d) => (
                  <div key={d.nome}>
                    <dt className="text-sm text-muted-foreground">{d.nome}</dt>
                    <dd className="font-bold leading-snug">{d.valore}</dd>
                  </div>
                ))}
              </dl>
            </section>

            {playErrors.length > 0 && (
              <section className="rounded-2xl border border-border bg-card p-5">
                <h2 className="font-display text-xl font-bold">{t("Su cosa lavorare")}</h2>
                <ul className="mt-2 list-disc space-y-2 pl-5 text-base leading-relaxed">
                  {playErrors.map((err, i) => <li key={i}>{err.description}</li>)}
                </ul>
                <Link href="/ripasso" className="mt-3 inline-flex min-h-11 items-center text-base font-bold text-primary hover:underline">
                  {t("Aggiunto al tuo ripasso →")}
                </Link>
              </section>
            )}

            {commento && (
              <section className="rounded-2xl border border-border bg-card p-5">
                <h2 className="font-display text-xl font-bold">{t("Analisi del Maestro")}</h2>
                <p className="mt-2 text-base leading-relaxed">{commento}</p>
              </section>
            )}

            {game.gameState && game.gameState.tricks.length > 0 && (
              <button
                type="button"
                onClick={() => setShowReplay(true)}
                className="flex min-h-14 items-center justify-between rounded-2xl border border-border bg-card px-4 text-left text-base font-bold hover:shadow-md"
              >
                {t("Rivedi la mano")}
                <ChevronRight className="h-5 w-5 text-primary" aria-hidden="true" />
              </button>
            )}
            <DopoLaMano contratto={smazzata.contract} risultato={esito} stelle={ddsStars} inDifesa={!declared} />
          </div>
        )}
      </PartitaAlTavolo>

      {showReplay && game.gameState && (
        <HandReplay
          gameState={game.gameState}
          // In difesa in basso c'era il difensore: riaprire il replay
          // dall'altro lato del tavolo costringe a ricostruire tutto a mente.
          inBasso={anchor}
          onClose={() => setShowReplay(false)}
        />
      )}
    </>
  );
}
