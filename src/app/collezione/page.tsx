"use client";

import { Sparkles } from "lucide-react";
import { useState, useEffect, useCallback, useRef } from "react";
import { useFocusTrap } from "@/hooks/use-focus-trap";
import { motion, AnimatePresence } from "motion/react";
import { Button } from "@/components/ui/button";
import { useGameStore, useHasHydrated } from "@/store/use-game-store";
import { useCollectibleCards } from "@/store/use-collectible-cards-store";
import {
  RARITY_CONFIG,
  CATEGORY_CONFIG,
  evaluateUnlock,
  type CollectibleCard,
  type PlayerStats,
} from "@/lib/catalog";
import { reportError } from "@/lib/report-error";
import { DorsoCarta } from "@/components/bridge/faccia-carta";
import { useShopCosmetics } from "@/hooks/use-shop-cosmetics";
import { useT } from "@/contexts/traduzioni-provider";

/* ────────────────────────────────────────────── */
/*  Types                                         */
/* ────────────────────────────────────────────── */

type CategoryFilter = "tutte" | CollectibleCard["category"];

/* ────────────────────────────────────────────── */
/*  Helpers                                       */
/* ────────────────────────────────────────────── */

function loadPlayerStats(): PlayerStats {
  const { xp, streak, handsPlayed, completedModules } = useGameStore.getState();
  return {
    xp,
    streak,
    handsPlayed,
    completedModules: Object.keys(completedModules).length,
    badges: JSON.parse(localStorage.getItem("bq_badges") || "[]"),
    quizLampoBest: parseInt(
      localStorage.getItem("bq_quiz_lampo_best") || "0",
      10
    ),
    memoryBest: parseInt(localStorage.getItem("bq_memory_best") || "0", 10),
    dailyHandsTotal: parseInt(
      localStorage.getItem("bq_daily_hand_total") || "0",
      10
    ),
  };
}

function loadSeenCards(): Set<string> {
  try {
    const raw = localStorage.getItem("bq_collection_seen");
    if (raw) return new Set(JSON.parse(raw) as string[]);
  } catch {}
  return new Set();
}

function persistSeenCards(seen: Set<string>) {
  try {
    localStorage.setItem("bq_collection_seen", JSON.stringify([...seen]));
  } catch {}
}

/* ────────────────────────────────────────────── */
/*  Main Page                                     */
/* ────────────────────────────────────────────── */

export default function CollezionePage() {
  const t = useT();
  const { cardBackGradient } = useShopCosmetics();
  /* state */
  const { cards: collectibleCards, isLoaded: cardsLoaded } = useCollectibleCards();
  const [stats, setStats] = useState<PlayerStats | null>(null);
  const [seenCards, setSeenCards] = useState<Set<string>>(new Set());
  const [unlockedIds, setUnlockedIds] = useState<Set<string>>(new Set());
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("tutte");
  const [selectedCard, setSelectedCard] = useState<CollectibleCard | null>(null);
  const cardDialogRef = useRef<HTMLDivElement>(null);
  const closeCardDetail = useCallback(() => setSelectedCard(null), []);
  useFocusTrap(cardDialogRef, selectedCard !== null, { onEscape: closeCardDetail });
  const [revealingNew, setRevealingNew] = useState(false);

  /* hydrate from store + localStorage */
  const hydrated = useHasHydrated();
  useEffect(() => {
    if (!hydrated || !cardsLoaded) return;
    try {
      const s = loadPlayerStats();
      // eslint-disable-next-line react-hooks/set-state-in-effect -- stato client-only (localStorage) letto dopo il mount per evitare hydration mismatch SSR: pattern intenzionale
      setStats(s);
      setSeenCards(loadSeenCards());

      const ids = new Set<string>();
      for (const card of collectibleCards) {
        if (evaluateUnlock(card.unlock, s)) ids.add(card.id);
      }
      setUnlockedIds(ids);
    } catch (e) {
      // Non è un puro accesso localStorage: c'è parsing + valutazione sblocchi.
      reportError("collezione:hydrate", e);
    }
  }, [hydrated, cardsLoaded, collectibleCards]);

  /* derived */
  const totalCards = collectibleCards.length;
  const unlockedCount = unlockedIds.size;

  const filteredCards = collectibleCards.filter((c) => {
    if (categoryFilter !== "tutte" && c.category !== categoryFilter) return false;
    return true;
  });

  /* Check if any full category is complete */
  const categories = Object.keys(CATEGORY_CONFIG) as CollectibleCard["category"][];
  const completedCategories = categories.filter((cat) => {
    const cardsInCat = collectibleCards.filter((c) => c.category === cat);
    return cardsInCat.length > 0 && cardsInCat.every((c) => unlockedIds.has(c.id));
  });

  /* mark card as seen */
  const markSeen = useCallback(
    (id: string) => {
      if (seenCards.has(id)) return;
      const next = new Set(seenCards);
      next.add(id);
      setSeenCards(next);
      persistSeenCards(next);
    },
    [seenCards]
  );

  /* handle card tap */
  const handleCardTap = useCallback(
    (card: CollectibleCard) => {
      const isUnlocked = unlockedIds.has(card.id);
      const isNew = isUnlocked && !seenCards.has(card.id);

      if (isNew) {
        setRevealingNew(true);
      } else {
        setRevealingNew(false);
      }

      setSelectedCard(card);

      if (isNew) {
        markSeen(card.id);
      }
    },
    [unlockedIds, seenCards, markSeen]
  );

  /* loading state */
  if (!stats || !cardsLoaded) {
    return (
      <div className="px-4 pb-28 pt-6 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <div className="h-8 w-40 bg-muted rounded-lg animate-pulse mb-6" />
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="aspect-[3/4] bg-muted rounded-2xl animate-pulse"
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 pb-28 pt-6 sm:px-6">
      <div className="mx-auto max-w-6xl">
        {/* ── Header ── */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between"
        >
          <div>
            <h1 className="text-2xl font-bold text-foreground font-display">
              {t("Collezione")}
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              {t("Ogni traguardo gira una carta")}
            </p>
          </div>
          <div className="flex items-center gap-1.5 bg-card card-clean rounded-xl px-3 py-2">
            
            <span className="text-sm font-bold text-foreground">
              {unlockedCount}
            </span>
            <span className="text-sm text-muted-foreground font-bold">
              /{totalCards}
            </span>
          </div>
        </motion.div>

        {/* ── Overall progress bar ── */}
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="mt-4 card-clean rounded-xl bg-card p-4"
        >
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-bold text-foreground/80">
              {t("Progresso collezione")}
            </p>
            <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
              {totalCards > 0 ? Math.round((unlockedCount / totalCards) * 100) : 0}%
            </p>
          </div>
          <div className="h-2.5 rounded-full bg-muted overflow-hidden">
            <motion.div
              className="h-full rounded-full bg-emerald-700"
              initial={{ width: 0 }}
              animate={{
                width: `${totalCards > 0 ? (unlockedCount / totalCards) * 100 : 0}%`,
              }}
              transition={{ delay: 0.3, duration: 0.8 }}
            />
          </div>
        </motion.div>

        {/* ── Category filters ── */}
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="mt-3"
        >
          <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 scrollbar-hide" role="group" aria-label={t("Categoria")}>
            <Button
              variant={categoryFilter === "tutte" ? "default" : "outline"}
              size="sm"
              onClick={() => setCategoryFilter("tutte")}
              className={`h-11 shrink-0 rounded-xl text-base font-semibold ${
                categoryFilter === "tutte"
                  ? "bg-foreground text-background shadow-sm"
                  : "bg-card text-muted-foreground border-border"
              }`}
            >
              {t("Tutte")}
            </Button>
            {categories.map((cat) => (
              <Button
                key={cat}
                variant={categoryFilter === cat ? "default" : "outline"}
                size="sm"
                onClick={() => setCategoryFilter(cat)}
                className={`h-11 shrink-0 rounded-xl text-base font-semibold ${
                  categoryFilter === cat
                    ? "bg-foreground text-background shadow-sm"
                    : "bg-card text-muted-foreground border-border"
                }`}
              >
                {t(CATEGORY_CONFIG[cat].label)}
              </Button>
            ))}
          </div>
        </motion.div>

        {/* ── Card Grid ── */}
        <div className="mt-4 grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
          {filteredCards.map((card, i) => {
            const isUnlocked = unlockedIds.has(card.id);
            const isNew = isUnlocked && !seenCards.has(card.id);
            const rarityConf = RARITY_CONFIG[card.rarity];

            return (
              <motion.button
                key={card.id}
                initial={{ opacity: 0, y: 16, scale: 0.92 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ delay: 0.12 + i * 0.03, type: "spring", stiffness: 260, damping: 22 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => handleCardTap(card)}
                className="relative text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {/* New card sparkle indicator */}
                {isNew && (
                  <motion.div
                    className="absolute -inset-1 rounded-[20px] z-0"
                    style={{
                      background:
                        "linear-gradient(135deg, #fbbf24, #f59e0b, #d97706, #fbbf24)",
                      backgroundSize: "300% 300%",
                    }}
                    animate={{
                      backgroundPosition: ["0% 0%", "100% 100%", "0% 0%"],
                    }}
                    transition={{
                      duration: 2,
                      repeat: Infinity,
                      ease: "linear",
                    }}
                  />
                )}

                <div
                  className={`relative z-10 aspect-[3/4] rounded-2xl overflow-hidden flex flex-col items-center justify-center transition-all ${
                    isUnlocked
                      ? `bg-gradient-to-br ${card.gradient} card-clean-lg`
                      : "opacity-55"
                  }`}
                >
                  {isUnlocked ? (
                    <>
                      {/* Subtle shine overlay */}
                      <div className="absolute inset-0  pointer-events-none" />

                      {/* Rarity badge top-right */}
                      <div className="absolute top-2 right-2">
                        <span
                          className={`inline-flex items-center px-1.5 py-0.5 rounded-md text-xs font-semibold uppercase tracking-wide ${rarityConf.bg} ${rarityConf.color} ${rarityConf.border} border`}
                        >
                          {rarityConf.label[0]}
                        </span>
                      </div>

                      {/* New sparkle badge */}
                      {isNew && (
                        <motion.div
                          className="absolute top-2 left-2"
                          animate={{ rotate: [0, 15, -15, 0], scale: [1, 1.2, 1] }}
                          transition={{ duration: 1.5, repeat: Infinity }}
                        >
                          <Sparkles className="size-5 shrink-0" aria-hidden="true" />
                        </motion.div>
                      )}

                      {/* Emoji */}
                      <motion.span
                        className="text-4xl mb-1.5 text-[#17212b] drop-shadow-sm relative z-10"
                        initial={false}
                        animate={isNew ? { scale: [1, 1.15, 1] } : {}}
                        transition={
                          isNew
                            ? { duration: 1.2, repeat: Infinity, ease: "easeInOut" }
                            : {}
                        }
                      >
                        {card.emoji}
                      </motion.span>

                      {/* Name */}
                      <p className="text-xs font-semibold text-gray-800 text-center px-2 leading-tight relative z-10">
                        {card.name}
                      </p>

                      {/* Category */}
                      <p className="text-xs text-gray-500/80 font-semibold mt-1 relative z-10">
                        {t(CATEGORY_CONFIG[card.category].label)}
                      </p>
                    </>
                  ) : (
                    <>
                      {/* Coperta, non chiusa: è una carta che si deve ancora girare. */}
                      <DorsoCarta gradiente={cardBackGradient} />
                    </>
                  )}
                </div>
              </motion.button>
            );
          })}
        </div>

        {/* Empty state */}
        {filteredCards.length === 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-center py-16"
          >
            <p className="text-sm text-muted-foreground font-medium">
              {t("Nessuna carta con questi filtri")}
            </p>
          </motion.div>
        )}

        {completedCategories.length < categories.length && (
          <p className="mt-6 text-center text-base text-muted-foreground text-pretty">
            {t("Completa tutte le carte di una categoria per +100 XP bonus!")}
          </p>
        )}
        {completedCategories.length > 0 && (
          <ul className="mt-4 grid gap-1 text-center text-base font-semibold text-emerald-700 dark:text-emerald-300">
            {completedCategories.map((cat) => (
              <li key={cat}>{t("{categoria}: categoria completa", { categoria: t(CATEGORY_CONFIG[cat].label) })}</li>
            ))}
          </ul>
        )}
      </div>

      {/* ── Detail Modal ── */}
      <AnimatePresence>
        {selectedCard && (
          <motion.div
            key="overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[75] flex items-center justify-center p-6"
            onClick={() => setSelectedCard(null)}
          >
            {/* Backdrop */}
            <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" aria-hidden="true" />

            {/* Card detail */}
            <motion.div
              key="card-detail"
              initial={
                revealingNew
                  ? { opacity: 0, scale: 0.3, rotateY: 180 }
                  : { opacity: 0, scale: 0.85, y: 30 }
              }
              animate={
                revealingNew
                  ? { opacity: 1, scale: 1, rotateY: 0 }
                  : { opacity: 1, scale: 1, y: 0 }
              }
              exit={{ opacity: 0, scale: 0.85, y: 20 }}
              transition={
                revealingNew
                  ? { type: "spring", stiffness: 200, damping: 18, duration: 0.7 }
                  : { type: "spring", stiffness: 300, damping: 24 }
              }
              onClick={(e) => e.stopPropagation()}
              className="relative z-10 w-full max-w-xs"
              ref={cardDialogRef}
              role="dialog"
              aria-modal="true"
              aria-label={`Dettaglio carta: ${selectedCard.name}`}
            >
              {(() => {
                const isUnlocked = unlockedIds.has(selectedCard.id);
                const rarityConf = RARITY_CONFIG[selectedCard.rarity];

                return (
                  <div
                    className={`rounded-3xl overflow-hidden ${
                      isUnlocked
                        ? `bg-gradient-to-br ${selectedCard.gradient}`
                        : "bg-muted"
                    }`}
                    style={{
                      boxShadow: isUnlocked
                        ? "0 20px 60px rgba(0,0,0,0.18), 0 8px 20px rgba(0,0,0,0.1)"
                        : "0 10px 30px rgba(0,0,0,0.1)",
                    }}
                  >
                    {/* Top section */}
                    <div className="relative pt-8 pb-6 flex flex-col items-center">
                      {/* Shine */}
                      {isUnlocked && (
                        <div className="absolute inset-0  pointer-events-none" />
                      )}

                      {/* New reveal sparkles */}
                      {revealingNew && isUnlocked && (
                        <>
                          {[...Array(6)].map((_, idx) => (
                            <motion.span
                              key={idx}
                              className="absolute text-lg pointer-events-none"
                              initial={{
                                opacity: 0,
                                x: 0,
                                y: 0,
                                scale: 0,
                              }}
                              animate={{
                                opacity: [0, 1, 0],
                                x: (Math.random() - 0.5) * 140,
                                y: (Math.random() - 0.5) * 100 - 20,
                                scale: [0, 1.2, 0],
                              }}
                              transition={{
                                duration: 1.2,
                                delay: 0.2 + idx * 0.12,
                                ease: "easeOut",
                              }}
                              style={{
                                top: "50%",
                                left: "50%",
                              }}
                            >
<Sparkles className="size-5 text-[#e0a92e]" aria-hidden="true" />
                            </motion.span>
                          ))}
                        </>
                      )}

                      {/* Rarity badge */}
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold uppercase tracking-wider ${rarityConf.bg} ${rarityConf.color} ${rarityConf.border} border mb-4 relative z-10`}
                      >
                        {rarityConf.label}
                      </span>

                      {/* Emoji or lock */}
                      {isUnlocked ? (
                        <motion.span
                          className="text-7xl drop-shadow-md relative z-10"
                          animate={
                            revealingNew
                              ? { scale: [0.5, 1.2, 1], rotate: [0, 10, -10, 0] }
                              : {}
                          }
                          transition={{ duration: 0.6, delay: 0.2 }}
                        >
                          {selectedCard.emoji}
                        </motion.span>
                      ) : (
                        <div className="relative z-10">
                          <svg
                            className="w-16 h-16 text-muted-foreground/40"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={1.5}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                          </svg>
                        </div>
                      )}

                      {/* Name */}
                      <h2
                        className={`text-xl font-semibold mt-3 relative z-10 ${
                          isUnlocked ? "text-gray-800" : "text-muted-foreground"
                        }`}
                      >
                        {isUnlocked ? selectedCard.name : "???"}
                      </h2>
                    </div>

                    {/* Info section */}
                    <div className="bg-card rounded-t-3xl px-5 pt-5 pb-6">
                      {isUnlocked ? (
                        <>
                          <p className="text-sm text-muted-foreground leading-relaxed">
                            {selectedCard.description}
                          </p>

                          <div className="flex items-center gap-2 mt-4">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold ${rarityConf.bg} ${rarityConf.color}`}
                            >
                              {t(rarityConf.label)}
                            </span>
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold bg-muted text-muted-foreground">
                              {t(CATEGORY_CONFIG[selectedCard.category].label)}
                            </span>
                          </div>

                          <div className="mt-4 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl p-3 flex items-center gap-2">
                            <p className="text-xs text-emerald-700 dark:text-emerald-300 font-semibold">
                              {selectedCard.unlockCondition}
                            </p>
                          </div>
                        </>
                      ) : (
                        <>
                          <p className="text-sm text-muted-foreground leading-relaxed">
                            {t("Questa carta non è ancora stata sbloccata.")}
                          </p>

                          <div className="mt-4 bg-amber-50 dark:bg-amber-950/40 rounded-xl p-3 flex items-center gap-2">
                            <p className="text-xs text-amber-700 dark:text-amber-300 font-semibold">
                              {selectedCard.unlockCondition}
                            </p>
                          </div>
                        </>
                      )}

                      <Button
                        onClick={() => setSelectedCard(null)}
                        className="w-full mt-4 h-11 rounded-xl bg-foreground text-background font-bold text-sm shadow-md"
                      >
                        {t("Chiudi")}
                      </Button>
                    </div>
                  </div>
                );
              })()}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
