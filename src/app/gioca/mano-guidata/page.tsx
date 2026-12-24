"use client";

import { useState, useEffect, useRef } from "react";
import { motion } from "motion/react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PartitaAlTavolo } from "@/components/bridge/partita-al-tavolo";
import { DopoLaMano, PuntiMano, stelleDi } from "@/components/bridge/fine-mano";
import { useGameStore } from "@/store/use-game-store";
import { useBridgeGame } from "@/hooks/use-bridge-game";
import { useGuidedHands } from "@/store/use-guided-hands-store";
import { awardActivityBadge } from "@/lib/activity-badges";
import type { GuidedHand } from "@/lib/catalog";
import { toGamePosition } from "@/lib/bridge-engine";
import Link from "@/components/link";
import { useProfile } from "@/hooks/use-profile";
import { updateLastActivity } from "@/hooks/use-notifications";
import { awardGameXp } from "@/lib/xp-utils";
import { useGameResults } from "@/hooks/use-game-results";
import { CelebrationCombo } from "@/components/celebration-effects";
import { useSound } from "@/hooks/use-sound";
import { ArrowLeft, Target, CheckCircle2, ChevronRight, Lightbulb, Swords } from "lucide-react";
import { useT } from "@/contexts/traduzioni-provider";
import { useContrattoLeggibile } from "@/hooks/use-contratto-leggibile";

function isHandCompleted(handId: number): boolean {
  try {
    return localStorage.getItem(`bq_guided_hand_${handId}`) === "1";
  } catch {
    return false;
  }
}

function markHandCompleted(handId: number) {
  try {
    localStorage.setItem(`bq_guided_hand_${handId}`, "1");
  } catch {}
  useGameStore.getState().recordHandPlayed();
}

// ─── Hand Selection ─────────────────────────────────────────────────────────

function HandSelector({
  onSelect,
  hands,
}: {
  onSelect: (hand: GuidedHand) => void;
  hands: GuidedHand[];
}) {
  const contrattoLeggibile = useContrattoLeggibile();
  const t = useT();
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 bg-background/80 backdrop-blur-xl border-b border-border">
        <div className="mx-auto max-w-6xl flex items-center gap-3 px-4 py-3.5">
          <Link
            href="/gioca"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-card border border-border shadow-sm"
          >
            <ArrowLeft className="w-4 h-4 text-muted-foreground" />
          </Link>
          <div className="flex-1">
            <h1 className="text-lg font-bold text-foreground">{t("Mano Guidata")}</h1>
            <p className="text-xs text-muted-foreground">{t("Pratica passo-passo")}</p>
          </div>
          <Target className="w-5 h-5 text-figb dark:text-primary" />
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-6 space-y-4">
        {/* Intro card */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl bg-figb/5 dark:bg-primary/10 border border-figb/15 dark:border-primary/20 p-4"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-figb/10 dark:bg-primary/15 shrink-0">
              <Target className="w-5 h-5 text-figb dark:text-primary" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">
                {t("Impara giocando")}
              </p>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                {t("Due mani progettate per consolidare le basi. La prima è facile con suggerimenti, la seconda più impegnativa senza aiuti.")}
              </p>
            </div>
          </div>
        </motion.div>

        {/* Hand cards */}
        {hands.map((hand, i) => {
          const completed = isHandCompleted(hand.id);
          return (
            <motion.div
              key={hand.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 + i * 0.1 }}
            >
              <button
                onClick={() => onSelect(hand)}
                className="w-full text-left rounded-2xl border border-border bg-card shadow-sm overflow-hidden hover:shadow-md hover:-translate-y-0.5 transition-all"
              >
                {/* Gradient header */}
                <div
                  className={`px-5 py-3 ${
                    hand.difficulty === "facile"
                      ? "bg-primary"
                      : "bg-primary"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {hand.difficulty === "facile" ? <Target className="size-6" aria-hidden="true" /> : <Swords className="size-6" aria-hidden="true" />}
                      <span className="text-sm font-bold text-white">Mano {hand.id}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className="bg-white/20 text-white text-xs font-bold border-0 backdrop-blur-sm">
                        {hand.difficulty === "facile" ? "Facile" : "Medio"}
                      </Badge>
                      {completed && (
                        <Badge className="bg-emerald-400/30 text-white text-xs font-bold border-0 backdrop-blur-sm">
                          <CheckCircle2 className="w-3 h-3 mr-1" />
                          {t("Completata")}
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>

                {/* Content */}
                <div className="px-5 py-4">
                  <h3 className="text-base font-bold text-foreground">
                    {hand.name}
                  </h3>
                  <p className="text-sm text-muted-foreground mt-1">
                    {hand.description}
                  </p>
                  <div className="mt-3 flex items-center justify-between">
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span>{t("Contratto:")} <span className="font-bold text-foreground/80">{contrattoLeggibile(hand.contract)}</span></span>
                      <span>{hand.tricksNeeded} prese</span>
                      {hand.hints.length > 0 && (
                        <span className="text-cyan-500 font-semibold">Con suggerimenti</span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 text-figb dark:text-primary font-bold text-xs">
                      {completed ? "Rigioca" : "Gioca"}
                      <ChevronRight className="w-3.5 h-3.5" />
                    </div>
                  </div>
                </div>
              </button>
            </motion.div>
          );
        })}

        {/* Back to path */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
          className="pt-2 text-center"
        >
          <Link href="/gioca" className="text-xs text-muted-foreground hover:text-muted-foreground transition-colors">
            ← Torna a Gioca
          </Link>
        </motion.div>
      </div>
    </div>
  );
}

// ─── Gameplay ────────────────────────────────────────────────────────────────

function GuidedGameplay({
  hand,
  allHands,
  onBack,
  onSelect,
}: {
  hand: GuidedHand;
  allHands: GuidedHand[];
  onBack: () => void;
  onSelect: (hand: GuidedHand) => void;
}) {
  const t = useT();
  const declarer = hand.declarer;
  const dummyGamePos = toGamePosition("north", declarer);
  const xpSaved = useRef(false);
  const [alreadyCompleted] = useState(() => isHandCompleted(hand.id));
  const profile = useProfile();
  const { saveGameResult } = useGameResults();
  const { play } = useSound();
  const [showCelebration, setShowCelebration] = useState(false);
  const [activeHint, setActiveHint] = useState<string | null>(null);
  const shownHints = useRef(new Set<number>());

  const game = useBridgeGame({
    hands: hand.hands,
    contract: hand.contract,
    declarer,
    playerPositions: [declarer, dummyGamePos],
    openingLead: hand.openingLead,
    allowUndo: true, // guided practice: take back the last card
  });

  // Show hints at specific trick numbers
  useEffect(() => {
    if (game.phase !== "playing" || !game.gameState) return;
    const trickNum = game.gameState.trickCount.ns + game.gameState.trickCount.ew + 1;
    const hint = hand.hints.find((h) => h.trick === trickNum);
    if (hint && !shownHints.current.has(trickNum)) {
      shownHints.current.add(trickNum);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- suggerimento mostrato in reazione all’avanzamento asincrono della partita (guard su ref)
      setActiveHint(hint.text);
    }
  }, [game.phase, game.gameState, hand.hints]);

  // Save XP on finish
  useEffect(() => {
    if (game.phase === "finished" && game.result && !xpSaved.current) {
      xpSaved.current = true;
      play(game.result.result >= 0 ? "contractMade" : "contractFailed");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reazione a evento asincrono di fine partita (con guard anti-doppio): non derivabile durante il render
      setShowCelebration(true);
      const xp = 25 + (game.result.result >= 0 ? 10 : 0);
      awardGameXp(`guided-hand-${hand.id}`, xp);
      if (!alreadyCompleted) markHandCompleted(hand.id);
      // The two guided activities have stable catalog IDs 2 and 3.
      if (isHandCompleted(2) && isHandCompleted(3)) awardActivityBadge("guided_master");
      try { updateLastActivity(); } catch {}
      saveGameResult({
        gameType: "mano-guidata",
        score: xp,
        details: {
          handId: hand.id,
          tricks: game.result.tricksMade,
          tricksNeeded: game.result.tricksNeeded,
          result: game.result.result,
          made: game.result.result >= 0,
          contract: hand.contract,
        },
      });
    }
  }, [game.phase, game.result, alreadyCompleted, hand.id, hand.contract, saveGameResult, play]);


  // Find the other hand for "Try next" CTA
  const otherHand = allHands.find((h) => h.id !== hand.id);

  const esito = game.result;
  const prossima = otherHand && !isHandCompleted(otherHand.id) ? otherHand : null;

  return (
    <PartitaAlTavolo
      game={game}
      mano={hand}
      indietro={onBack}
      etichettaIndietro={t("Scegli mano")}
      occhiello={`${t("Mano guidata")} ${hand.id}`}
      titolo={hand.name}
      inizio={alreadyCompleted ? t("Rigioca") : t("Inizia la mano")}
      prima={<p className="text-center text-base">{hand.description}</p>}
      extra={
        activeHint && (
          <div role="status" className="flex items-start gap-3 rounded-xl bg-card p-3 text-foreground">
            <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <p className="max-h-[22vh] flex-1 overflow-y-auto text-base leading-snug">{activeHint}</p>
            <Button variant="outline" className="h-11 shrink-0" onClick={() => setActiveHint(null)}>{t("Ho capito")}</Button>
          </div>
        )
      }
      azioniFine={[
        prossima
          ? { etichetta: t("Prova la mano {n}", { n: prossima.id }), onClick: () => onSelect(prossima) }
          : { etichetta: t("Scegli mano"), onClick: onBack },
        { etichetta: t("Rigioca"), onClick: () => { xpSaved.current = false; shownHints.current.clear(); game.startGame(); } },
      ]}
      notaFine={esito && <PuntiMano punti={25 + (esito.result >= 0 ? 10 : 0)} nome={profile.xpLabel} stelle={stelleDi(esito.result)} />}
    >
      {esito && (
        <>
          <CelebrationCombo trigger={showCelebration} type={esito.result >= 0 ? (esito.result >= 2 ? "epic" : "medium") : "small"} />
          <DopoLaMano contratto={hand.contract} risultato={esito} stelle={stelleDi(esito.result)} analisi={false} />
        </>
      )}
    </PartitaAlTavolo>
  );
}

// ─── Page ────────────────────────────────────────────────────────────────────

export default function ManoGuidataPage() {
  const t = useT();
  const { hands, isLoaded } = useGuidedHands();
  const [selectedHand, setSelectedHand] = useState<GuidedHand | null>(null);

  if (!isLoaded) {
    return (
      <div className="min-h-screen bg-background grid place-items-center">
        <div className="text-sm text-muted-foreground">{t("Caricamento mani...")}</div>
      </div>
    );
  }

  if (selectedHand) {
    return (
      <GuidedGameplay
        key={selectedHand.id}
        hand={selectedHand}
        allHands={hands}
        onBack={() => setSelectedHand(null)}
        onSelect={setSelectedHand}
      />
    );
  }

  return <HandSelector hands={hands} onSelect={setSelectedHand} />;
}
