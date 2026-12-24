"use client";

import { useEffect, useRef } from "react";
import { useBridgeGame, type BridgeGameHook } from "@/hooks/use-bridge-game";
import { toGamePosition } from "@/lib/bridge-engine";
import type { Smazzata } from "@/lib/catalog";
import type { CardData } from "@/components/bridge/playing-card";

/** Le quattro mani nell'orientamento di schermo (dichiarante sempre a sud). */
export interface DisplayHands {
  north: CardData[];
  south: CardData[];
  east: CardData[];
  west: CardData[];
}

export interface TournamentHand {
  game: BridgeGameHook;
}

/**
 * Partita di bridge di una singola mano del torneo, con le conversioni
 * posizione di gioco ↔ posizione a schermo.
 *
 * Estratta da `SingleHandView` in `src/app/gioca/torneo/page.tsx` senza cambi di
 * comportamento: `onFinish` viene notificato una volta sola per mano.
 */
export function useTournamentHand({
  smazzata,
  onFinish,
}: {
  smazzata: Smazzata;
  onFinish: (tricksMade: number, result: number) => void;
}): TournamentHand {
  const declarer = smazzata.declarer;
  const dummyGamePos = toGamePosition("north", declarer);
  const finishedRef = useRef(false);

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
    if (game.phase === "finished" && game.result && !finishedRef.current) {
      finishedRef.current = true;
      onFinish(game.result.tricksMade, game.result.result);
    }
  }, [game.phase, game.result, onFinish]);

  return { game };
}
