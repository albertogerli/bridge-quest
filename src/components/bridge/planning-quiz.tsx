"use client";

/**
 * Il piano prima di giocare: l'abitudine che conta di più. Dopo l'attacco,
 * prima di toccare il morto, il dichiarante conta le prese. Si chiede quante
 * se ne possono fare e si confronta con il doppio morto.
 */

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Card, Position } from "@/lib/bridge-engine";
import { useDDS } from "@/hooks/use-dds";
import { useT } from "@/contexts/traduzioni-provider";

export interface PlanningQuizProps {
  hands: Record<Position, Card[]>;
  contract: string;
  declarer: Position;
  openingLead: Card;
  /** Called when the user answers; correct → small XP bonus upstream */
  onAnswer?: (correct: boolean) => void;
  onDismiss: () => void;
}

export function PlanningQuiz({ hands, contract, declarer, openingLead, onAnswer, onDismiss }: PlanningQuizProps) {
  const t = useT();
  const dds = useDDS();
  const [ddTricks, setDdTricks] = useState<number | null>(null);
  const [isExact, setIsExact] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    dds.analyzeHand(hands, contract, declarer, openingLead).then((res) => {
      if (active) {
        setDdTricks(res.ddTricks);
        setIsExact(res.isExact);
      }
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Stable options around the DD value (clamped to 0..13)
  const options = useMemo(() => {
    if (ddTricks === null) return [];
    const base = Math.min(12, Math.max(1, ddTricks));
    const set = new Set([base - 1, base, base + 1]);
    set.add(base >= 7 ? base - 2 : base + 2);
    return [...set].filter((n) => n >= 0 && n <= 13).sort((a, b) => a - b);
  }, [ddTricks]);

  // With a full deal the solver may return an estimate: accept ±1 in that case
  const isCorrectPick = (n: number) =>
    ddTricks !== null && (isExact ? n === ddTricks : Math.abs(n - ddTricks) <= 1);
  const correct = picked !== null && isCorrectPick(picked);

  return (
    <section className="mx-auto w-full max-w-md rounded-2xl bg-card p-4 text-foreground shadow-lg" aria-label={t("Fai il piano prima di giocare")}>
      {picked === null ? (
        <>
          <p className="text-base font-bold leading-snug">{t("Quante prese puoi fare con il gioco migliore?")}</p>
          <p className="text-sm text-muted-foreground">{t("Guarda il morto e conta, prima di giocare.")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {ddTricks === null ? (
              <span role="status" className="flex min-h-12 flex-1 items-center text-sm text-muted-foreground">{t("Calcolo in corso…")}</span>
            ) : (
              options.map((n) => (
                <Button
                  key={n}
                  variant="outline"
                  className="h-12 min-w-11 flex-1 rounded-xl px-0 text-lg font-bold"
                  onClick={() => {
                    setPicked(n);
                    onAnswer?.(isCorrectPick(n));
                  }}
                >
                  {n}
                </Button>
              ))
            )}
            <Button variant="ghost" className="h-12 rounded-xl px-3 text-sm" onClick={onDismiss}>{t("Salta")}</Button>
          </div>
        </>
      ) : (
        <div className="flex items-center gap-3" role="status">
          <p className="flex-1 text-base font-semibold leading-snug">
            {correct
              ? t("Esatto! Col miglior gioco si fanno {n} prese. +5 XP", { n: ddTricks ?? 0 })
              : isExact
                ? t("Non proprio: col miglior gioco si fanno {n} prese.", { n: ddTricks ?? 0 })
                : t("Non proprio: col miglior gioco si fanno circa {n} prese.", { n: ddTricks ?? 0 })}
          </p>
          <Button className="h-12 rounded-xl px-4 font-bold" onClick={onDismiss}>{t("Gioca")}</Button>
        </div>
      )}
    </section>
  );
}
