"use client";

import { memo } from "react";
import { useT } from "@/contexts/traduzioni-provider";
import type { Traduttore } from "@/lib/traduzioni";
import { motion } from "motion/react";
import { rankAriaLabel, suitAriaLabel } from "@/lib/card-labels";

/**
 * CardDisplay - Renders card notation like "♠AQ854 ♥K9 ♦J87 ♣AKJ"
 * as visual mini-cards grouped by suit, with proper colors.
 */

interface SuitGroup {
  suit: string;
  symbol: string;
  color: string;
  bgColor: string;
  ranks: string[];
}

const SUIT_MAP: Record<string, { symbol: string; color: string; bgColor: string }> = {
  "\u2660": { symbol: "\u2660", color: "suit-spade", bgColor: "bg-[color-mix(in_srgb,var(--seme-spade)_8%,var(--card))]" },
  "\u2665": { symbol: "\u2665", color: "suit-heart", bgColor: "bg-[color-mix(in_srgb,var(--seme-heart)_8%,var(--card))]" },
  "\u2666": { symbol: "\u2666", color: "suit-diamond", bgColor: "bg-[color-mix(in_srgb,var(--seme-diamond)_8%,var(--card))]" },
  "\u2663": { symbol: "\u2663", color: "suit-club", bgColor: "bg-[color-mix(in_srgb,var(--seme-club)_8%,var(--card))]" },
};

/**
 * Un blocco `cards` può contenere più mani separate da "|" o "+", con un'etichetta
 * opzionale prima dei semi ("Ovest (morto): ♠Q74 ♥98 …"). Senza questo split
 * la "|" veniva letta come se fosse il rango di una carta.
 */
function splitHands(cards: string): { label?: string; cards: string }[] {
  let src = cards.trim();
  // Remove arrow and anything after it (like "→ 1♦")
  const arrowIdx = src.indexOf("→");
  if (arrowIdx >= 0) src = src.slice(0, arrowIdx).trim();

  return src
    .split(/[|+]/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
    .map((part) => ({ label: extractLabel(part), cards: part }));
}

/** Testo prima del primo simbolo di seme, ripulito dai due punti finali. */
function extractLabel(hand: string): string | undefined {
  const suitKeys = Object.keys(SUIT_MAP);
  const firstSuit = Math.min(
    ...suitKeys.map((s) => {
      const idx = hand.indexOf(s);
      return idx < 0 ? Number.POSITIVE_INFINITY : idx;
    })
  );
  if (!Number.isFinite(firstSuit) || firstSuit === 0) return undefined;
  const label = hand.slice(0, firstSuit).replace(/[:\-–—]\s*$/, "").trim();
  return label.length > 0 ? label : undefined;
}

function stripLabel(hand: string): string {
  const label = extractLabel(hand);
  return label ? hand.slice(hand.indexOf(label) + label.length) : hand;
}

function parseCardString(cards: string): SuitGroup[] {
  const groups: SuitGroup[] = [];
  const suitKeys = Object.keys(SUIT_MAP);

  // Split by suit symbols
  let remaining = stripLabel(cards).trim();
  // Remove arrow and anything after it (like "→ 1♦")
  const arrowIdx = remaining.indexOf("\u2192");
  if (arrowIdx >= 0) remaining = remaining.slice(0, arrowIdx).trim();

  for (let i = 0; i < remaining.length; i++) {
    const ch = remaining[i];
    if (suitKeys.includes(ch)) {
      const info = SUIT_MAP[ch];
      // Collect ranks until next suit symbol or end
      let ranks = "";
      let j = i + 1;
      while (j < remaining.length && !suitKeys.includes(remaining[j])) {
        if (remaining[j] !== " ") ranks += remaining[j];
        j++;
      }
      if (ranks.length > 0) {
        groups.push({
          suit: ch,
          symbol: info.symbol,
          color: info.color,
          bgColor: info.bgColor,
          ranks: splitRanks(ranks),
        });
      }
      i = j - 1;
    }
  }

  return groups;
}

function splitRanks(rankStr: string): string[] {
  const ranks: string[] = [];
  let i = 0;
  while (i < rankStr.length) {
    if (rankStr[i] === "1" && i + 1 < rankStr.length && rankStr[i + 1] === "0") {
      ranks.push("10");
      i += 2;
    } else if (rankStr[i] !== "," && rankStr[i] !== " ") {
      ranks.push(rankStr[i]);
      i++;
    } else {
      i++;
    }
  }
  return ranks;
}

/** "Picche: Asso, Donna, 8, 5, 4" — descrizione leggibile di un gruppo di seme. */
function groupAriaLabel(group: SuitGroup, t: Traduttore): string {
  const suit = suitAriaLabel(group.suit, t);
  const name = suit ? suit.charAt(0).toUpperCase() + suit.slice(1) : "";
  const ranks = group.ranks.map((r) => rankAriaLabel(r, t)).join(", ");
  return name ? `${name}: ${ranks}` : ranks;
}

/** Etichetta completa di una mano (o di un blocco di semi) parsata dal testo. */
function groupsAriaLabel(groups: SuitGroup[], t: Traduttore, label?: string): string {
  const body = groups.map((g) => groupAriaLabel(g, t)).join(". ");
  return label ? `${label}. ${body}` : body;
}

function CardDisplayImpl({
  cards,
  size = "md",
}: {
  cards: string;
  size?: "sm" | "md" | "lg";
}) {
  const t = useT();
  const hands = splitHands(cards).map((h) => ({
    label: h.label,
    groups: parseCardString(h.cards),
  }));

  if (hands.every((h) => h.groups.length === 0)) {
    // Fallback: show as text
    return (
      <span className="font-black text-foreground tracking-wide">{cards}</span>
    );
  }

  const sizeClasses = {
    sm: { card: "h-5 px-1 text-xs", symbol: "text-xs", gap: "gap-0.5" },
    md: { card: "h-7 px-1.5 text-xs", symbol: "text-xs", gap: "gap-1" },
    lg: { card: "h-8 px-2 text-sm", symbol: "text-sm", gap: "gap-1" },
  };

  const s = sizeClasses[size];

  return (
    <span className="inline-flex flex-wrap items-start gap-x-3 gap-y-2">
      {hands.map((hand, hIdx) => (
        <span key={hIdx} className="inline-flex items-start gap-x-3">
          {hIdx > 0 && (
            <span
              className="mt-1 h-6 w-px shrink-0 bg-border"
              aria-hidden="true"
            />
          )}
          <span
            className="inline-flex flex-col gap-1"
            role="img"
            aria-label={groupsAriaLabel(hand.groups, t, hand.label)}
          >
            {hand.label && (
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground" aria-hidden="true">
                {hand.label}
              </span>
            )}
            <span className={`inline-flex flex-wrap items-center ${s.gap}`} aria-hidden="true">
              {hand.groups.map((group, gIdx) => (
                <motion.span
                  key={gIdx}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: (hIdx * 4 + gIdx) * 0.08 }}
                  className={`inline-flex items-center ${s.gap} ${group.bgColor} rounded-lg px-1.5 py-0.5`}
                >
                  <span className={`${group.color} ${s.symbol} font-bold`}>
                    {group.symbol}
                  </span>
                  <span className={`inline-flex items-center ${s.gap}`}>
                    {group.ranks.map((rank, rIdx) => (
                      <span
                        key={rIdx}
                        className={`${group.color} ${s.card} font-black inline-flex items-center justify-center`}
                      >
                        {rank}
                      </span>
                    ))}
                  </span>
                </motion.span>
              ))}
            </span>
          </span>
        </span>
      ))}
    </span>
  );
}

/** Full hand display showing all 4 suits vertically */
export function HandDiagram({
  cards,
  label,
}: {
  cards: string;
  label?: string;
  position?: string;
}) {
  const t = useT();
  const groups = parseCardString(cards);

  return (
    <div
      className="rounded-xl bg-card border border-border shadow-sm p-3"
      role="img"
      aria-label={groupsAriaLabel(groups, t, label)}
    >
      {label && (
        <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2" aria-hidden="true">
          {label}
        </p>
      )}
      <div className="space-y-1" aria-hidden="true">
        {groups.map((group, gIdx) => (
          <motion.div
            key={gIdx}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: gIdx * 0.1 }}
            className="flex items-center gap-1.5"
          >
            <span className={`${group.color} text-base font-bold w-4 text-center`}>
              {group.symbol}
            </span>
            <div className="flex items-center gap-0.5">
              {group.ranks.map((rank, rIdx) => (
                <span
                  key={rIdx}
                  className={`inline-flex items-center justify-center w-6 h-6 rounded bg-muted border border-border text-xs font-black ${group.color}`}
                >
                  {rank}
                </span>
              ))}
              {group.ranks.length === 0 && (
                <span className="text-xs text-muted-foreground/40">—</span>
              )}
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

// memo: le props sono solo stringhe, ma a ogni render il componente ri-parsa la
// notazione delle carte. Nella pagina modulo (stato di quiz/video che cambia in
// continuazione) e nel glossario filtrato in ricerca decine di istanze si
// ri-renderizzavano identiche a ogni tasto premuto.
export const CardDisplay = memo(CardDisplayImpl);
