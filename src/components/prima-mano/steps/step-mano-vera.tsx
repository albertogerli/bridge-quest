"use client";

import { useEffect, useRef, useState } from "react";
import { PartitaAlTavolo } from "@/components/bridge/partita-al-tavolo";
import { useBridgeGame } from "@/hooks/use-bridge-game";
import { ONBOARDING_HAND } from "../onboarding-hand";
import { toGamePosition } from "@/lib/bridge-engine";
import { CelebrationCombo } from "@/components/celebration-effects";
import type { StepProps } from "../types";
import { useT } from "@/contexts/traduzioni-provider";

interface StepManoVeraProps extends StepProps {
  onHandResult: (result: { tricksMade: number; tricksNeeded: number; made: boolean }) => void;
  onEsci: () => void;
}

export function StepManoVera({ onComplete, playSound, onHandResult, onEsci }: StepManoVeraProps) {
  const t = useT();
  const declarer = ONBOARDING_HAND.declarer;
  const dummyGamePos = toGamePosition("north", declarer);
  const xpSaved = useRef(false);
  const [showCelebration, setShowCelebration] = useState(false);

  const game = useBridgeGame({
    hands: ONBOARDING_HAND.hands,
    contract: ONBOARDING_HAND.contract,
    declarer,
    playerPositions: [declarer, dummyGamePos],
    openingLead: ONBOARDING_HAND.openingLead,
  });

  // Auto-start the game when component mounts
  useEffect(() => {
    game.startGame();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Un consiglio per volta nelle prime tre prese, poi il tavolo parla da solo.
  const fatte = game.gameState?.tricks.length ?? 0;
  const dalMorto = game.gameState?.currentPlayer === dummyGamePos;
  const consiglio = fatte > 2
    ? undefined
    : dalMorto
      ? t("Ora gioca dal morto: le carte di Nord le scegli tu.")
      : fatte === 2
        ? t("In alto le tacche: devi arrivare a 10 prese.")
        : t("Le carte chiare si possono giocare. Scegline una.");

  // Handle game completion
  useEffect(() => {
    if (game.phase === "finished" && game.result && !xpSaved.current) {
      xpSaved.current = true;
      const made = game.result.result >= 0;
      const tricksMade = game.result.tricksMade;
      const tricksNeeded = game.result.tricksNeeded;

      onHandResult({ tricksMade, tricksNeeded, made });
      setShowCelebration(true);
      playSound("levelUp");

      setTimeout(() => {
        onComplete(30 + (made ? 20 : 0));
      }, 2500);
    }
  }, [game.phase, game.result, onComplete, onHandResult, playSound]);

  return (
    <>
      <CelebrationCombo trigger={showCelebration} type="epic" />
      <PartitaAlTavolo
        game={game}
        mano={{ ...ONBOARDING_HAND, bidding: null }}
        sopraTutto
        tutorial={false}
        reclamo={false}
        indietro={onEsci}
        etichettaIndietro={t("Esci dalla prima mano")}
        titolo={t("La tua prima mano")}
        inizio={null}
        messaggio={game.isPlayerTurn ? consiglio : undefined}
      />
    </>
  );
}
