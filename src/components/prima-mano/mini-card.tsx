"use client";

import { useT } from "@/contexts/traduzioni-provider";
import { motion } from "motion/react";
import { Lock } from "lucide-react";
import { FacciaCarta } from "@/components/bridge/faccia-carta";
import { cardAriaLabel } from "@/lib/card-labels";
import type { Rank } from "@/components/bridge/playing-card";

export interface MiniCardData {
  rank: string;
  suit: "spade" | "heart" | "diamond" | "club";
}

/** La stessa carta del tavolo, grande quanto la colonna che la contiene (al più 72 px). */
export function MiniCard({
  card,
  onClick,
  selected,
  correct,
  disabled,
  locked,
  delay = 0,
  fissa = false,
}: {
  card: MiniCardData;
  onClick?: () => void;
  selected?: boolean;
  correct?: boolean;
  disabled?: boolean;
  locked?: boolean;
  delay?: number;
  /** Solo da guardare: non è un tasto. */
  fissa?: boolean;
}) {
  const t = useT();
  const spenta = locked || (disabled && !selected);
  const stile = `relative mx-auto block aspect-[64/92] w-full min-w-11 max-w-18 rounded-lg shadow-lg ${
    selected ? (correct ? "ring-4 ring-gold" : "ring-4 ring-rose-600") : ""
  } ${spenta ? "brightness-75" : ""}`;
  const nome = cardAriaLabel({ suit: card.suit, rank: card.rank as Rank }, t);
  const faccia = (
    <>
      <FacciaCarta seme={card.suit} rango={card.rank} />
      {locked && (
        <span className="absolute -right-1.5 -top-1.5 flex size-6 items-center justify-center rounded-full bg-foreground text-background" aria-hidden="true">
          <Lock className="size-3.5" />
        </span>
      )}
    </>
  );
  if (fissa) return <div role="img" aria-label={nome} className={stile}>{faccia}</div>;
  return (
    <motion.button
      type="button"
      initial={{ opacity: 0, y: 20, scale: 0.8 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      whileTap={spenta ? undefined : { scale: 0.95 }}
      onClick={onClick}
      disabled={disabled}
      aria-label={nome}
      className={`${stile} ${spenta ? "cursor-not-allowed" : "cursor-pointer"}`}
    >
      {faccia}
    </motion.button>
  );
}
