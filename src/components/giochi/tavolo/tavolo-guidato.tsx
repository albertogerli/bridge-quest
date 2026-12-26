"use client";

import { useMemo, type ReactNode } from "react";
import { BridgeTable } from "@/components/bridge/bridge-table";
import { SegnoSeme } from "@/components/bridge/faccia-carta";
import type { CardData } from "@/components/bridge/playing-card";
import { useT } from "@/contexts/traduzioni-provider";
import { useContrattoLeggibile } from "@/hooks/use-contratto-leggibile";
import type { TavoloGuidatoHook } from "@/hooks/use-tavolo-guidato";
import { getValidCards, parseContract, partnershipOf, type Position } from "@/lib/bridge-engine";

const LETTERA: Record<Position, string> = { north: "N", south: "S", east: "E", west: "W" };

/**
 * Il contratto nell'angolo del tavolo, grande e col colore del suo seme. Stava
 * solo in piccolo nell'intestazione: chi non lo notava non sapeva di avere un
 * atout, e il finale gli sembrava sbagliato (26/12/2026).
 */
function CartellinoContratto({ contratto }: { contratto: string }) {
  const t = useT();
  const leggibile = useContrattoLeggibile();
  const atout = parseContract(contratto).trumpSuit;
  return (
    <p className="pointer-events-none absolute left-1.5 top-1 z-[125] flex items-center gap-1.5 rounded-lg bg-[var(--carta-fondo)] px-2 py-0.5 text-[13px] font-semibold leading-tight text-[var(--carta-spade)] shadow-md sm:left-3 sm:top-3 sm:px-3 sm:py-1.5 sm:text-base">
      <strong className="flex items-center font-display text-lg leading-none sm:text-2xl" style={atout ? { color: `var(--carta-${atout})` } : undefined}>
        {atout ? <>{contratto[0]}<SegnoSeme seme={atout} className="ml-px size-[0.9em]" /><span className="sr-only">{leggibile(contratto).slice(1)}</span></> : leggibile(contratto)}
      </strong>
      {atout ? t("atout") : t("senza atout")}
    </p>
  );
}

/** Il tavolo di sempre, sotto un gioco breve: chi gioca è Sud, e i posti sono quelli veri. */
export function TavoloGuidato({ tavolo, contratto, coperti = [], messaggio, evidenzia }: {
  tavolo: TavoloGuidatoHook;
  contratto: string;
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
    <div className="relative min-h-0 flex-1">
      <CartellinoContratto contratto={contratto} />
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
