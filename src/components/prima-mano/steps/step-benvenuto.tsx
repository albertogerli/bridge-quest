"use client";

import { motion } from "motion/react";
import { Button } from "@/components/ui/button";
import { Sparkles, ArrowRight } from "lucide-react";
import { MANO_ESEMPIO, Ventaglio } from "@/components/bridge/ventaglio";
import { StepShell } from "../step-shell";
import type { StepProps } from "../types";
import { useT } from "@/contexts/traduzioni-provider";

export function StepBenvenuto({ onComplete, playSound }: StepProps) {
  const t = useT();
  return (
    <StepShell
      kicker={t("Arrivo al Club")}
      title={t("La tua prima mano.")}
      sopra={<Ventaglio carte={MANO_ESEMPIO} larghezza={68} etichetta={t("Una mano di bridge: tredici carte")} />}
      body={t("Tra 5 minuti giocherai la tua prima mano vera di bridge.")}
    >
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="rounded-2xl border border-border bg-card p-4"
        >
          <p className="text-base font-bold text-foreground">{t("Cosa NON facciamo")}</p>
          <p className="mt-2 text-base leading-6 text-muted-foreground">
            {t("Niente teoria pesante. Zero gergo.")}
          </p>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className="rounded-2xl border border-border bg-card p-4"
        >
          <div className="flex items-center gap-2 mb-2">
            <Sparkles className="h-4 w-4 text-amber-600" />
            <p className="text-base font-bold text-foreground">{t("Cosa facciamo")}</p>
          </div>
          <p className="mt-1 text-base leading-6 text-muted-foreground">
            {t("Quiz, mini-prese e poi una mano vera.")}
          </p>
        </motion.div>
      </div>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
        className="mt-6"
      >
        <Button
          onClick={() => {
            playSound("click");
            onComplete(5);
          }}
          size="lg"
          className="h-14 w-full rounded-full text-lg font-bold"
        >
          {t("Sono pronto")}
          <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      </motion.div>
    </StepShell>
  );
}
