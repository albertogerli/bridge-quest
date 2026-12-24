"use client";

import { motion } from "motion/react";
import Link from "@/components/link";
import { Button } from "@/components/ui/button";
import type { ProfileConfig } from "@/hooks/use-profile";
import type { LessonModule } from "@/lib/catalog";
import { useT } from "@/contexts/traduzioni-provider";

/**
 * Barra di navigazione fissa in fondo: «Indietro», «Avanti» (sbloccato solo
 * dopo il tempo minimo di lettura, verificato dall'E2E) e, sull'ultimo passo,
 * il collegamento al modulo o alla lezione successiva.
 */
export function ModuleNav({
  lessonId,
  currentStep,
  isLastStep,
  canAdvance,
  nextModule,
  profile,
  onStepAdvance,
  onSaveAndExit,
}: {
  lessonId: string;
  currentStep: number;
  isLastStep: boolean;
  canAdvance: boolean;
  nextModule: LessonModule | null;
  profile: ProfileConfig;
  onStepAdvance: (nextStep: number) => void;
  onSaveAndExit: () => void;
}) {
  const t = useT();
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 0.3 }}
      className="fixed bottom-0 left-0 right-0 z-40 px-5 pb-[calc(var(--margine-basso)+0.75rem)] lg:sticky lg:pb-6"
    >
      <div className="mx-auto max-w-3xl">
        {currentStep > 0 && !isLastStep && (
          <div className="flex justify-center mb-1.5">
            <button
              onClick={onSaveAndExit}
              className="min-h-11 px-4 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              {t("Salva ed esci")}
            </button>
          </div>
        )}
        <div className="flex gap-3 rounded-full border border-border bg-card/95 p-2 shadow-lg backdrop-blur-md">
          {currentStep > 0 && (
            <Button
              variant="outline"
              onClick={() => onStepAdvance(currentStep - 1)}
              className={`flex-1 rounded-full text-lg font-bold ${profile.profile === "senior" ? "h-16" : "h-14"}`}
            >
              {t("Indietro")}
            </Button>
          )}
          {!isLastStep ? (
            <Button
              onClick={() => onStepAdvance(currentStep + 1)}
              disabled={!canAdvance}
              className={`flex-1 rounded-full text-lg font-bold shadow-lg ${
                canAdvance
                  ? "bg-primary hover:bg-primary/90"
                  : "bg-muted text-muted-foreground disabled:opacity-100 cursor-not-allowed shadow-none"
              } ${profile.profile === "senior" ? "h-16" : "h-14"}`}
            >
              {t("Avanti")}
            </Button>
          ) : (
            <Link
              href={
                nextModule
                  ? `/lezioni/${lessonId}/${nextModule.id}`
                  : `/lezioni/${lessonId}`
              }
              className="flex-1"
            >
              <Button className="w-full rounded-full bg-primary hover:bg-primary/90 h-14 text-lg font-bold">
                {nextModule ? t("Prossimo modulo") : t("Completa lezione")}
              </Button>
            </Link>
          )}
        </div>
      </div>
    </motion.div>
  );
}
