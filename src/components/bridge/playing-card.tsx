"use client";

import { motion } from "motion/react";
import { useShopCosmetics } from "@/hooks/use-shop-cosmetics";
import { hapticTap } from "@/lib/native-bridge";
import { cardAriaLabel } from "@/lib/card-labels";
import { useT } from "@/contexts/traduzioni-provider";
import { DorsoCarta, FacciaCarta } from "./faccia-carta";

export type Suit = "spade" | "heart" | "diamond" | "club";
export type Rank = "A" | "K" | "Q" | "J" | "10" | "9" | "8" | "7" | "6" | "5" | "4" | "3" | "2";

export interface CardData {
  suit: Suit;
  rank: Rank;
}

export function PlayingCard({
  card,
  faceDown = false,
  onClick,
  selected = false,
  disabled = false,
  highlighted = false,
  size = "md",
  noHover = false,
  cardWidth,
  angolo = false,
}: {
  card: CardData;
  faceDown?: boolean;
  onClick?: () => void;
  selected?: boolean;
  disabled?: boolean;
  highlighted?: boolean;
  size?: "xs" | "sm" | "md" | "lg";
  noHover?: boolean;
  /** When set, overrides size prop with exact pixel width (height auto-calculated) */
  cardWidth?: number;
  /**
   * Valore e seme nell'angolo in alto a sinistra invece che al centro: per le
   * mani a ventaglio, dove ogni carta è coperta dalla successiva e del centro
   * resta visibile solo metà (il «10» diventava «1(»).
   */
  angolo?: boolean;
}) {
  const t = useT();
  const dimensions = {
    xs: "w-8 h-[46px]",
    sm: "w-11 h-[63px]",
    md: "w-[72px] h-[104px]",
    lg: "w-24 h-[138px]",
  };

  const cosmetics = useShopCosmetics();

  // Dynamic inline style when cardWidth is set
  const dynamicStyle = cardWidth
    ? { width: cardWidth, height: Math.round(cardWidth * 1.4375) }
    : undefined;

  const dimClass = cardWidth ? "" : dimensions[size];

  if (faceDown) {
    return (
      <div role="img" aria-label={t("Carta coperta")} className={`${dimClass} cursor-default rounded-md shadow-sm`} style={dynamicStyle}>
        <DorsoCarta gradiente={cosmetics.cardBackGradient} />
      </div>
    );
  }

  const larga = cardWidth ?? { xs: 32, sm: 44, md: 72, lg: 96 }[size];

  return (
    <motion.button
      onClick={disabled ? undefined : () => { hapticTap(); onClick?.(); }}
      disabled={disabled}
      type="button"
      aria-label={onClick ? t("Gioca {n}", { n: cardAriaLabel(card, t) }) : cardAriaLabel(card, t)}
      className={`
        ${dimClass} relative block min-h-0 rounded-md p-0 shadow-sm transition-shadow touch-manipulation
        ${selected ? "ring-3 ring-amber-400" : highlighted ? "ring-2 ring-amber-400/80" : ""}
        ${disabled && !highlighted ? "cursor-not-allowed brightness-90" : "cursor-pointer"}
      `}
      style={dynamicStyle}
      animate={{ y: selected && !noHover ? -12 : 0 }}
      whileHover={noHover || disabled ? undefined : { y: selected ? -12 : -6 }}
      whileTap={disabled ? undefined : { scale: 0.96 }}
    >
      {/* Le carte piccole da sole mostrano valore e seme grandi al centro; a
          ventaglio serve l'angolo, che è la parte che resta scoperta. */}
      <FacciaCarta seme={card.suit} rango={card.rank} variante={!angolo && larga < 52 ? "centro" : "angolo"} />
    </motion.button>
  );
}
