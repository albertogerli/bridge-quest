"use client";

import { useEffect, useRef, useState } from "react";
import { useBridgeGame, type BridgeGameHook } from "@/hooks/use-bridge-game";
import { useSound } from "@/hooks/use-sound";
import { updateLastActivity } from "@/hooks/use-notifications";
import type { GameResult } from "@/hooks/use-game-results";
import {
  getDummy,
  parseContract,
} from "@/lib/bridge-engine";
import type { Smazzata } from "@/lib/catalog";
import { computeHandXp } from "@/lib/daily-hand";
import { saveGameForAnalysis } from "@/lib/save-analysis-data";
import { awardGameXp } from "@/lib/xp-utils";

export interface DailyPlay {
  game: BridgeGameHook;
  showCelebration: boolean;
  /** "Rigioca": riapre la mano riabilitando il salvataggio XP. */
  replay: () => void;
}

/**
 * Partita di bridge della mano del giorno (o di ieri), con le conversioni
 * posizione di gioco ↔ posizione a schermo e il salvataggio di fine partita.
 *
 * Estratta da `PlayingView` in `src/app/gioca/mano-del-giorno/page.tsx` senza
 * cambi di comportamento: l'esito viene registrato una volta sola per partita.
 */
export function useDailyPlay({
  smazzata,
  isDaily,
  onFinish,
  saveGameResult,
}: {
  smazzata: Smazzata;
  isDaily: boolean;
  onFinish: (tricks: number, result: number, made: boolean) => void;
  saveGameResult: (result: GameResult) => void;
}): DailyPlay {
  const declarer = smazzata.declarer;
  const dummyGamePos = getDummy(declarer);
  const xpSaved = useRef(false);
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

  // Report result when game finishes
  useEffect(() => {
    if (game.phase === "finished" && game.result && !xpSaved.current) {
      xpSaved.current = true;
      play(game.result.result >= 0 ? 'contractMade' : 'contractFailed');
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reazione a evento asincrono di fine partita (con guard anti-doppio): non derivabile durante il render
      setShowCelebration(true);
      // Save for AI analysis (both daily and yesterday)
      { const p = parseContract(smazzata.contract); saveGameForAnalysis(smazzata.hands, game.gameState?.tricks || [], { level: p.level, suit: p.trumpSuit, declarer: smazzata.declarer }, game.result, { tipo: "mano-del-giorno", chiave: smazzata.id }, undefined, smazzata.bidding, smazzata.vulnerability); }
      if (isDaily) {
        onFinish(
          game.result.tricksMade,
          game.result.result,
          game.result.result >= 0
        );
      } else {
        // Yesterday's hand: save XP (only first time)
        const earned = computeHandXp(game.result.result);
        awardGameXp(`mano-${smazzata.id}`, earned);
        try { updateLastActivity(); } catch {}
        // NB: la partita è già stata salvata per l'analisi qui sopra, fuori dal
        // ramo: ripeterlo qui la registrava due volte per la mano di ieri.
        // Sync to Supabase
        saveGameResult({
          gameType: "mano-del-giorno",
          score: earned,
          details: {
            tricks: game.result.tricksMade,
            result: game.result.result,
            made: game.result.result >= 0,
            contract: smazzata.contract,
            smazzataId: smazzata.id,
          },
        });
      }
    }
  }, [game.phase, game.result, game.gameState?.tricks, isDaily, onFinish, play, saveGameResult, smazzata.contract, smazzata.declarer, smazzata.hands, smazzata.id, smazzata.bidding, smazzata.vulnerability]);

  const replay = () => {
    xpSaved.current = false;
    // `CelebrationCombo` fa partire l'effetto sul fronte di salita di `trigger`:
    // lasciandolo a `true` la mano rigiocata finiva senza celebrazione.
    setShowCelebration(false);
    game.startGame();
  };

  return { game, showCelebration, replay };
}
