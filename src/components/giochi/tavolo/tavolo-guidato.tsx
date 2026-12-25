"use client";

import { useMemo, type ReactNode } from "react";
import { BridgeTable } from "@/components/bridge/bridge-table";
import type { CardData } from "@/components/bridge/playing-card";
import type { TavoloGuidatoHook } from "@/hooks/use-tavolo-guidato";
import { getValidCards, partnershipOf, type Position } from "@/lib/bridge-engine";

const LETTERA: Record<Position, string> = { north: "N", south: "S", east: "E", west: "W" };

/** Il tavolo di sempre, sotto un gioco breve: chi gioca è Sud, e i posti sono quelli veri. */
export function TavoloGuidato({ tavolo, coperti = [], messaggio, evidenzia }: {
  tavolo: TavoloGuidatoHook;
  coperti?: Position[];
  messaggio?: ReactNode;
  /** Solo queste carte si accendono, fra quelle giocabili. */
  evidenzia?: CardData[];
}) {
  const { stato, ultima, tocca, gioca } = tavolo;
  const esiti = useMemo(() => stato.tricks.map((p) => !!p.winner && partnershipOf(p.winner) === "ns"), [stato.tricks]);
  const presa = useMemo(
    () => (ultima ?? stato.currentTrick).map((c) => ({ position: c.position, card: c.card as CardData })),
    [ultima, stato.currentTrick],
  );
  const valide = tocca ? getValidCards(stato.hands[stato.currentPlayer], stato.currentTrick) : [];
  return (
    <div className="min-h-0 flex-1">
      <BridgeTable
        pieno
        north={stato.hands.north as CardData[]}
        east={stato.hands.east as CardData[]}
        south={stato.hands.south as CardData[]}
        west={stato.hands.west as CardData[]}
        northFaceDown={coperti.includes("north")}
        eastFaceDown={coperti.includes("east")}
        southFaceDown={coperti.includes("south")}
        westFaceDown={coperti.includes("west")}
        declarer={LETTERA[stato.declarer]}
        dummy={LETTERA[stato.dummy]}
        currentTrick={presa}
        esiti={esiti}
        trumpSuit={stato.trumpSuit}
        activePosition={tocca ? stato.currentPlayer : undefined}
        disabled={!tocca}
        highlightedCards={(evidenzia ?? valide) as CardData[]}
        onPlayCard={(posto, i) => { const c = stato.hands[posto as Position][i]; if (c) gioca(c); }}
        messaggio={messaggio}
      />
    </div>
  );
}
