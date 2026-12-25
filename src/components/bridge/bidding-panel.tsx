"use client";

import { SegnoSeme } from "@/components/bridge/faccia-carta";
import { useContrattoLeggibile } from "@/hooks/use-contratto-leggibile";
import { useEtichettaDichiarazione } from "@/hooks/use-etichetta-dichiarazione";
import { normalizeSuit, positionAriaLabel } from "@/lib/card-labels";
import { useT } from "@/contexts/traduzioni-provider";

export interface BiddingData {
  dealer: "north" | "south" | "east" | "west";
  bids: string[]; // Sequential bids starting from dealer, e.g. ["1NT", "P", "3NT", "P", "P", "P"]
}

const POS_ORDER = ["west", "north", "east", "south"] as const;
const POS_LABELS: Record<string, string> = {
  west: "O",
  north: "N",
  east: "E",
  south: "S",
};

const CHIAMATE: Record<string, { testo: string; classe: string }> = {
  P: { testo: "P", classe: "text-muted-foreground" },
  Passo: { testo: "P", classe: "text-muted-foreground" },
  X: { testo: "X", classe: "text-red-700 dark:text-red-300" },
  Contre: { testo: "X", classe: "text-red-700 dark:text-red-300" },
  XX: { testo: "XX", classe: "text-blue-700 dark:text-blue-300" },
  Surcontro: { testo: "XX", classe: "text-blue-700 dark:text-blue-300" },
};

/** Una dichiarazione, con il seme disegnato e i colori del mazzo. */
function BidCell({ bid }: { bid: string }) {
  const etichetta = useEtichettaDichiarazione();
  const contrattoLeggibile = useContrattoLeggibile();
  if (bid === "—") return <span className="text-muted-foreground/50" aria-hidden="true">—</span>;
  const chiamata = CHIAMATE[bid];
  const seme = chiamata ? null : normalizeSuit(bid.slice(1));
  return (
    <span className={`inline-flex items-center justify-center text-lg font-extrabold leading-none ${chiamata?.classe ?? ""}`} role="img" aria-label={etichetta(bid)}>
      <span aria-hidden="true">{chiamata?.testo ?? bid[0]}</span>
      {!chiamata && (seme
        ? <span style={{ color: `var(--seme-${seme})` }} aria-hidden="true"><SegnoSeme seme={seme} className="h-[0.95em] w-[0.95em]" /></span>
        : <span className="ml-px text-[0.85em]" aria-hidden="true">{contrattoLeggibile(bid).slice(1)}</span>)}
    </span>
  );
}

/**
 * Gira le colonne perché chi sta in basso al tavolo finisca sotto la "S".
 *
 * IL PARAMETRO NON È IL DICHIARANTE, ed è il motivo per cui questo file aveva
 * un difetto: si chiamava `declarer`, e chi scriveva la chiamata passava il
 * dichiarante — giustamente, visto il nome. Ma in DIFESA in basso non c'è il
 * dichiarante: c'è il difensore. La griglia restava girata di un posto rispetto
 * al tavolo che le stava a fianco, e sulla stessa schermata la lettera "S"
 * indicava due giocatori diversi. Chi rileggeva l'asta attribuiva ogni
 * dichiarazione al posto sbagliato.
 */
function rotateBidding(bidding: BiddingData, inBasso?: string): { displayOrder: readonly string[]; dealer: string; bids: string[] } {
  if (!inBasso || inBasso === "south") {
    return { displayOrder: POS_ORDER, dealer: bidding.dealer, bids: bidding.bids };
  }

  // Rotation map: game position → display position
  const ROTATIONS: Record<string, Record<string, string>> = {
    north: { north: "south", south: "north", east: "west", west: "east" },
    east:  { north: "east",  south: "west",  east: "south", west: "north" },
    west:  { north: "west",  south: "east",  east: "north", west: "south" },
  };
  const rot = ROTATIONS[inBasso];

  // Rotate the dealer position
  const rotatedDealer = rot[bidding.dealer];

  // Build a mapping from original column index to rotated column index
  // Original order: W N E S (indices 0 1 2 3)
  // Each original position maps to a display position, find its new column
  const originalBidsByPos: string[][] = [[], [], [], []]; // W, N, E, S
  const dealerIdx = POS_ORDER.indexOf(bidding.dealer);
  let posIdx = dealerIdx;
  for (const bid of bidding.bids) {
    originalBidsByPos[posIdx].push(bid);
    posIdx = (posIdx + 1) % 4;
  }

  // Map each original position's bids to its rotated display column
  const rotatedBidsByCol: string[][] = [[], [], [], []]; // columns in POS_ORDER display
  for (let i = 0; i < 4; i++) {
    const origPos = POS_ORDER[i];
    const displayPos = rot[origPos];
    const displayCol = POS_ORDER.indexOf(displayPos as typeof POS_ORDER[number]);
    rotatedBidsByCol[displayCol] = originalBidsByPos[i];
  }

  // Reconstruct sequential bids starting from rotated dealer
  const rotatedDealerIdx = POS_ORDER.indexOf(rotatedDealer as typeof POS_ORDER[number]);
  const maxRounds = Math.max(...rotatedBidsByCol.map((c) => c.length));
  const rotatedBids: string[] = [];
  for (let round = 0; round < maxRounds; round++) {
    for (let col = 0; col < 4; col++) {
      const actualCol = (rotatedDealerIdx + col) % 4;
      if (round < rotatedBidsByCol[actualCol].length) {
        rotatedBids.push(rotatedBidsByCol[actualCol][round]);
      }
    }
  }

  return {
    displayOrder: POS_ORDER,
    dealer: rotatedDealer,
    bids: rotatedBids,
  };
}

export function BiddingPanel({
  bidding,
  compact = false,
  inBasso,
}: {
  bidding: BiddingData;
  compact?: boolean;
  /** Il posto mostrato in basso al tavolo: il dichiarante se attacchi tu, il difensore se difendi. */
  inBasso?: string;
}) {
  const t = useT();
  const { dealer, bids } = rotateBidding(bidding, inBasso);

  // Build the grid: figure out which column the dealer is in
  const dealerIdx = POS_ORDER.indexOf(dealer as typeof POS_ORDER[number]);

  // Build rows of 4 cells each
  const rows: string[][] = [];
  let currentRow: string[] = [];

  // Fill dashes before dealer
  for (let i = 0; i < dealerIdx; i++) {
    currentRow.push("—");
  }

  // Add bids
  for (const bid of bids) {
    currentRow.push(bid);
    if (currentRow.length === 4) {
      rows.push(currentRow);
      currentRow = [];
    }
  }
  if (currentRow.length > 0) {
    rows.push(currentRow);
  }

  return (
    <div
      className={`rounded-xl bg-card/95 backdrop-blur-sm border border-border shadow-sm ${
        compact ? "p-2" : "p-3"
      }`}
    >
      {!compact && (
        <p className="mb-1.5 text-center text-sm font-bold text-muted-foreground" aria-hidden="true">
          {t("Licita")}
        </p>
      )}
      <table className="w-full">
        <caption className="sr-only">
          {t("Sequenza di licita, una colonna per posizione (Ovest, Nord, Est, Sud)")}
        </caption>
        <thead>
          <tr>
            {POS_ORDER.map((pos) => (
              <th
                key={pos}
                scope="col"
                className={`pb-1 text-center text-sm font-bold ${
                  pos === dealer
                    ? "text-foreground underline decoration-2 underline-offset-4"
                    : "text-muted-foreground"
                }`}
              >
                <span aria-hidden="true">{POS_LABELS[pos]}</span>
                <span className="sr-only">
                  {positionAriaLabel(pos, t)}
                  {pos === dealer ? ` (${t("dichiarante di mano")})` : ""}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIdx) => (
            <tr key={rowIdx} className="border-t border-border/50">
              {row.map((bid, colIdx) => (
                <td
                  key={colIdx}
                  className={`px-1 text-center ${compact ? "py-1" : "py-1.5"}`}
                >
                  <BidCell bid={bid} />
                </td>
              ))}
              {/* Fill remaining cells if last row is incomplete */}
              {row.length < 4 &&
                Array.from({ length: 4 - row.length }).map((_, i) => (
                  <td key={`empty-${i}`} className="py-1 px-1" />
                ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
