"use client";

import { useT } from "@/contexts/traduzioni-provider";
import { motion } from "motion/react";
import { CardDisplay } from "@/components/bridge/card-display";
import type { ContentBlockProps } from "../_types";
import { CardsIcon } from "./block-icons";
import { EnrichedText } from "./enriched-text";

/** Esempio commentato, con la mano di carte quando c'è. */
export function ExampleBlock({ block, delay, ctx }: ContentBlockProps) {
  const t = useT();
  const { isJunior, glossaryTermMap } = ctx;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
      className={`rounded-2xl border p-4 mb-5 ${
        isJunior
          ? "bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900"
          : "bg-card border-figb/20 dark:border-primary/25"
      }`}
    >
      <div className="flex items-start gap-3">
        <div className={`flex shrink-0 items-center justify-center rounded-xl text-white shadow-sm ${
          isJunior ? "h-10 w-10 bg-gold-dark text-lg" : "h-8 w-8 bg-figb"
        }`}>
          {<CardsIcon className="h-4 w-4" />}
        </div>
        <div className="flex-1 min-w-0">
          <p className={`font-bold uppercase tracking-widest mb-1 ${
            isJunior ? "text-sm text-amber-600 dark:text-amber-400" : "text-sm text-figb dark:text-primary"
          }`}>{isJunior ? t("Guarda Qui!") : t("Esempio")}</p>
          <p className={`leading-relaxed mb-2 ${
            isJunior ? "text-[17px] text-amber-900 dark:text-amber-200" : "text-base text-primary dark:text-primary"
          }`}><EnrichedText text={block.content} termMap={glossaryTermMap} /></p>
          {block.cards && (
            <div className="mt-2">
              <CardDisplay cards={block.cards} size="md" />
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
