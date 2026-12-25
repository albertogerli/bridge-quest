"use client";

/**
 * FIGB BridgeLab - Weekly Challenge Page
 * 5 hands per week, played directly in-page with progress tracking
 */

import { useState, useEffect, useRef } from "react";
import { motion } from "motion/react";
import Link from "@/components/link";
import { Button } from "@/components/ui/button";
import { PartitaAlTavolo } from "@/components/bridge/partita-al-tavolo";
import { ConsiglioPrima, DopoLaMano, PuntiMano, stelleDi } from "@/components/bridge/fine-mano";
import { useCommento } from "@/hooks/use-commento";
import { useBridgeGame } from "@/hooks/use-bridge-game";
import { usePlayableSmazzate, useSmazzate } from "@/store/use-smazzate-store";
import type { Smazzata } from "@/lib/catalog";
import { getLessonDisplayNumber } from "@/data/lesson-meta";
import { useCurrentWeeklyChallenge, useWeeklyChallengesStore } from "@/store/use-weekly-challenges-store";
import { getIsoWeekId, getTimeRemainingInWeek, type WeeklyChallenge } from "@/lib/catalog";
import {
  getWeeklyChallengeProgress,
  updateWeeklyChallengeProgress,
} from "@/lib/weekly-challenge-progress";
import { parseContract, toGamePosition } from "@/lib/bridge-engine";
import { saveGameForAnalysis } from "@/lib/save-analysis-data";
import { CelebrationCombo } from "@/components/celebration-effects";
import { useSound } from "@/hooks/use-sound";
import { useProfile } from "@/hooks/use-profile";
import { updateLastActivity } from "@/hooks/use-notifications";
import { awardGameXp } from "@/lib/xp-utils";
import { useGameResults } from "@/hooks/use-game-results";
import { Trophy, Zap, Clock, Play, CheckCircle2 } from "lucide-react";
import { useT } from "@/contexts/traduzioni-provider";
import { TestataPagina } from "@/components/testata-pagina";
import { useContrattoLeggibile } from "@/hooks/use-contratto-leggibile";

const HANDS_PER_WEEK = 5;

/** Deterministic: pick 5 hands for this week based on the shared ISO week id. */
function getWeeklySmazzate(pool: Smazzata[]): Smazzata[] {
  if (pool.length === 0) return [];
  const weekId = getIsoWeekId();
  const result: Smazzata[] = [];
  for (let i = 0; i < HANDS_PER_WEEK; i++) {
    const hash = ((weekId * 31 + i * 7919) % pool.length + pool.length) % pool.length;
    result.push(pool[hash]);
  }
  return result;
}

export default function SfidaSettimanale() {
  const contrattoLeggibile = useContrattoLeggibile();
  const t = useT();
  const challenge = useCurrentWeeklyChallenge();
  const sfideCaricate = useWeeklyChallengesStore((st) => st.isLoaded);
  const [mounted, setMounted] = useState(false);
  const [timeRemaining, setTimeRemaining] = useState({ days: 0, hours: 0, minutes: 0 });
  const [currentHandIndex, setCurrentHandIndex] = useState<number | null>(null);
  const [progress, setProgress] = useState(() => getWeeklyChallengeProgress(challenge));

  const { isLoaded: isSmazzateLoaded } = useSmazzate();
  const playable = usePlayableSmazzate();
  const weeklyHands = getWeeklySmazzate(playable);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- stato client-only (localStorage) letto dopo il mount per evitare hydration mismatch SSR: pattern intenzionale
    setMounted(true);
    setProgress(getWeeklyChallengeProgress(challenge));
    const updateTimer = () => setTimeRemaining(getTimeRemainingInWeek());
    updateTimer();
    const interval = setInterval(updateTimer, 60000);
    return () => clearInterval(interval);
  }, [challenge]);

  // Find next unplayed hand
  const nextUnplayed = progress.completedHands.length < HANDS_PER_WEEK
    ? progress.completedHands.length
    : null;

  if (!mounted) return null;

  // Nessuna sfida questa settimana (o il caricamento è fallito): prima la
  // pagina restava bianca, senza dire niente né offrire una strada (18/11/2026).
  if (!challenge) {
    if (!sfideCaricate) {
      return (
        <div className="min-h-screen bg-background flex items-center justify-center pb-24" role="status">
          <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" aria-hidden="true" />
          <span className="sr-only">{t("Caricamento...")}</span>
        </div>
      );
    }
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-balance">{t("Questa settimana non c'è una sfida")}</h1>
        <p className="mt-2 text-muted-foreground text-pretty">{t("La prossima comincia lunedì. Intanto c'è la Mano del giorno.")}</p>
        <Link
          href="/gioca/mano-del-giorno"
          className="mt-6 inline-flex min-h-12 items-center justify-center rounded-xl bg-primary px-6 font-bold text-primary-foreground transition-colors hover:bg-primary/90"
        >
          {t("Gioca la Mano del Giorno")}
        </Link>
      </div>
    );
  }

  if (!isSmazzateLoaded) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center pb-24">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground font-medium">{t("Caricamento sfida in corso...")}</p>
        </div>
      </div>
    );
  }

  const progressPercent = (progress.played / progress.target) * 100;

  // If playing a hand, show the game
  if (currentHandIndex !== null && currentHandIndex < weeklyHands.length) {
    return (
      <WeeklyHandGame
        smazzata={weeklyHands[currentHandIndex]}
        handNumber={currentHandIndex + 1}
        challenge={challenge}
        onFinish={(score, xpGained) => {
          updateWeeklyChallengeProgress(
            challenge,
            `weekly-${challenge.id}-hand-${currentHandIndex}`,
            score,
            xpGained
          );
          setProgress(getWeeklyChallengeProgress(challenge));
          setCurrentHandIndex(null);
        }}
        onBack={() => setCurrentHandIndex(null)}
      />
    );
  }

  // Overview page
  return (
    <div className="min-h-screen bg-background pb-24">
      {/* Header */}
      <div className="mx-auto max-w-6xl px-4 pt-5">
        <TestataPagina titolo={t(challenge.name)} sotto={t(challenge.description)} gettone="obiettivi" fondo="quadri" indietro={{ href: "/gioca", testo: t("Gioca") }}>
          <div className="flex flex-wrap gap-2 text-base font-semibold tabular-nums">
            <span className="flex items-center gap-2 rounded-full bg-black/25 px-3.5 py-1.5"><Clock className="size-4" aria-hidden="true" />{t("Scade tra {g}g {h}h {m}m", { g: timeRemaining.days, h: timeRemaining.hours, m: timeRemaining.minutes })}</span>
            <span className="flex items-center gap-1.5 rounded-full bg-black/25 px-3.5 py-1.5"><Zap className="size-4" aria-hidden="true" />{challenge.xpMultiplier}x XP</span>
          </div>
          <div className="mt-4 h-3 overflow-hidden rounded-full bg-black/25">
            <motion.div initial={{ width: 0 }} animate={{ width: `${progressPercent}%` }} transition={{ duration: 0.6 }} className="h-full rounded-full bg-white" />
          </div>
          <p className="mt-2 text-base text-white/90 tabular-nums">
            {t("{n} mani giocate su {m}", { n: progress.played, m: progress.target })}
            {progress.completed && ` · ${t("Sfida completata!")}`}
          </p>
        </TestataPagina>
      </div>

      {/* Hands list */}
      <div className="px-4 mt-5">
        <div className="mx-auto max-w-6xl space-y-3">
          {weeklyHands.map((hand, i) => {
            const isPlayed = i < progress.completedHands.length;
            const isNext = i === nextUnplayed;
            const completedData = progress.completedHands[i];

            return (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className={`bg-card rounded-2xl p-4 shadow-sm border transition-all ${
                  isPlayed
                    ? "border-emerald-200"
                    : isNext
                      ? "border-figb/30 dark:border-primary/40 shadow-md"
                      : "border-border opacity-60"
                }`}
              >
                <div className="flex items-center gap-3">
                  {/* Status icon */}
                  <div className={`flex h-11 w-11 items-center justify-center rounded-xl shrink-0 ${
                    isPlayed
                      ? "bg-emerald-100 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400"
                      : isNext
                        ? `bg-primary text-white`
                        : "bg-muted text-muted-foreground"
                  }`}>
                    {isPlayed ? (
                      <CheckCircle2 className="w-5 h-5" />
                    ) : (
                      <span className="text-sm font-bold">{i + 1}</span>
                    )}
                  </div>

                  {/* Hand info */}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-foreground truncate">
                      {t("Mano {n}", { n: i + 1 })}: {t(hand.title)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {t("Contratto")} {contrattoLeggibile(hand.contract)} · {t("Lezione {n}", { n: getLessonDisplayNumber(hand.lesson) })}
                    </p>
                    {isPlayed && completedData && (
                      <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold mt-0.5">
                        +{completedData.xpGained} XP · {t("Punteggio")}: {completedData.score}
                      </p>
                    )}
                  </div>

                  {/* CTA */}
                  {isNext && (
                    <Button
                      onClick={() => setCurrentHandIndex(i)}
                      size="sm"
                      className="rounded-xl bg-figb text-white hover:bg-figb-dark font-bold text-xs h-9 px-4 shrink-0"
                    >
                      <Play className="w-3.5 h-3.5 mr-1" />
                      {t("Gioca")}
                    </Button>
                  )}
                  {isPlayed && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">{t("Giocata")}</span>
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Tips */}
      <div className={challenge.tips.length ? "px-4 mt-6" : "hidden"}>
        <div className="mx-auto max-w-6xl">
          <div className="bg-card rounded-2xl p-5 shadow-sm border border-border">
            <h2 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
              {t("Suggerimenti per questa settimana")}
            </h2>
            <ul className="space-y-2">
              {challenge.tips.map((tip, i) => (
                <li key={i} className="flex gap-2 text-sm text-muted-foreground">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-figb text-white text-xs font-bold">{i + 1}</span>
                  {t(tip)}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Badge section */}
      {progress.completed && (
        <div className="px-4 mt-6">
          <div className="mx-auto max-w-6xl">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className={`rounded-2xl p-6 text-center bg-primary text-white`}
            >
              <Trophy className="h-12 w-12 mx-auto mb-3 text-yellow-300" />
              <h2 className="text-xl font-bold mb-1">{t("Sfida Completata!")}</h2>
              <p className="text-white/80 text-base mb-2">{t("Badge \"{n}\" sbloccato", { n: t(challenge.badgeName) })}</p>
              <p className="text-sm text-white/60">
                {t("XP totali: {n} XP", { n: progress.xpEarned })}
              </p>
            </motion.div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Inline game component ──────────────────────────────────────────────

interface WeeklyHandGameProps {
  smazzata: Smazzata;
  handNumber: number;
  challenge: WeeklyChallenge;
  onFinish: (score: number, xpGained: number) => void;
  onBack: () => void;
}

function WeeklyHandGame({ smazzata, handNumber, challenge, onFinish, onBack }: WeeklyHandGameProps) {
  const t = useT();
  /**
   * Il commento della mano non viaggia più con il catalogo: lo si chiede, e
   * arriva solo se spetta. Vedi `src/lib/commenti-smazzate.ts`.
   */
  const commento = useCommento(smazzata);
  const declarer = smazzata.declarer;
  const dummyGamePos = toGamePosition("north", declarer);
  const xpSaved = useRef(false);
  const profile = useProfile();
  const { saveGameResult } = useGameResults();
  const { play } = useSound();
  const [showCelebration, setShowCelebration] = useState(false);

  const game = useBridgeGame({
    hands: smazzata.hands,
    contract: smazzata.contract,
    declarer,
    playerPositions: [declarer, dummyGamePos],
    openingLead: smazzata.openingLead,
    dealer: smazzata.bidding?.dealer,
    vulnerability: smazzata.vulnerability,
    bidding: smazzata.bidding,
  });

  // Save XP when game finishes
  useEffect(() => {
    if (game.phase === "finished" && game.result && !xpSaved.current) {
      xpSaved.current = true;
      play(game.result.result >= 0 ? "contractMade" : "contractFailed");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reazione a evento asincrono di fine partita (con guard anti-doppio): non derivabile durante il render
      setShowCelebration(true);

      const baseXp = 30 + (game.result.result >= 0 ? 20 : 0) + Math.max(0, game.result.result) * 10;
      const multipliedXp = Math.round(baseXp * challenge.xpMultiplier);

      awardGameXp(`weekly-${challenge.id}-hand-${handNumber}`, multipliedXp);
      try { updateLastActivity(); } catch {}

      // Save for AI analysis
      const parsed = parseContract(smazzata.contract);
      saveGameForAnalysis(smazzata.hands, game.gameState?.tricks || [], { level: parsed.level, suit: parsed.trumpSuit, declarer: smazzata.declarer }, game.result, { tipo: "sfida-settimanale", chiave: `${challenge.name}#${handNumber}` }, undefined, smazzata.bidding, smazzata.vulnerability);

      saveGameResult({
        gameType: "sfida-settimanale",
        score: multipliedXp,
        details: {
          tricks: game.result.tricksMade,
          tricksNeeded: game.result.tricksNeeded,
          result: game.result.result,
          made: game.result.result >= 0,
          contract: smazzata.contract,
          weekChallenge: challenge.name,
          handNumber,
        },
      });

      // Notify parent after a short delay
      setTimeout(() => onFinish(game.result!.result, multipliedXp), 2500);
    }
  }, [game.phase, game.result, game.gameState?.tricks, challenge, handNumber, saveGameResult, onFinish, play, smazzata.contract, smazzata.declarer, smazzata.hands, smazzata.bidding, smazzata.vulnerability]);

  const esito = game.result;
  const punti = esito
    ? Math.round((30 + (esito.result >= 0 ? 20 : 0) + Math.max(0, esito.result) * 10) * challenge.xpMultiplier)
    : 0;

  return (
    <PartitaAlTavolo
      game={game}
      mano={smazzata}
      soloUltima
      reclamo={false}
      indietro={onBack}
      etichettaIndietro={t("Torna alla Sfida")}
      occhiello={`${t(challenge.name)} · ${t("Mano {n} di {m}", { n: handNumber, m: 5 })}`}
      titolo={t(smazzata.title)}
      voci={[{ nome: profile.xpLabel, valore: `${challenge.xpMultiplier}x` }]}
      inizio={t("Gioca la mano {n}", { n: handNumber })}
      prima={<ConsiglioPrima testo={commento} />}
      azioniFine={[
        { etichetta: t("Torna alla Sfida"), onClick: onBack },
        { etichetta: t("Rigioca"), onClick: () => { xpSaved.current = false; game.startGame(); } },
      ]}
      notaFine={esito && <PuntiMano punti={punti} nome={profile.xpLabel} stelle={stelleDi(esito.result)} />}
    >
      {esito && (
        <>
          <CelebrationCombo trigger={showCelebration} type={esito.result >= 0 ? (esito.result >= 2 ? "epic" : "medium") : "small"} />
          <DopoLaMano contratto={smazzata.contract} risultato={esito} stelle={stelleDi(esito.result)} analisi={false} />
        </>
      )}
    </PartitaAlTavolo>
  );
}
