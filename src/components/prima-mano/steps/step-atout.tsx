"use client";

import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";
import { MiniCard } from "../mini-card";
import { SuitSymbol } from "@/components/bridge/suit-symbol";
import { ConfettiBurst } from "@/components/celebration-effects";
import { StepShell } from "../step-shell";
import { InVista } from "../in-vista";
import { GlossaryText } from "@/components/beginner/glossary-text";
import type { StepProps } from "../types";
import { useT } from "@/contexts/traduzioni-provider";

function ChoiceCard({
  label,
  description,
  selected,
  correct,
  onClick,
  disabled,
}: {
  label: string;
  description: string;
  selected: boolean;
  correct?: boolean;
  onClick: () => void;
  disabled?: boolean;
}) {
  const t = useT();
  return (
    <motion.button
      onClick={onClick}
      disabled={disabled}
      animate={
        selected && !correct
          ? { x: [0, -6, 6, -4, 4, 0] }
          : selected && correct
            ? { scale: [1, 1.03, 1] }
            : {}
      }
      transition={{ duration: 0.4 }}
      className={`w-full rounded-2xl border p-4 text-left transition-all ${
        selected
          ? correct
            ? "border-emerald-600 bg-emerald-600/10"
            : "border-rose-600 bg-rose-600/10"
          : disabled
            ? "border-border bg-muted opacity-50"
            : "border-border bg-card hover:border-primary hover:shadow-md"
      }`}
    >
      <p className="text-base font-bold text-foreground"><GlossaryText>{t(label)}</GlossaryText></p>
      <p className="mt-1 text-base leading-6 text-muted-foreground"><GlossaryText>{t(description)}</GlossaryText></p>
    </motion.button>
  );
}

export function StepAtout({ onComplete, playSound }: StepProps) {
  const t = useT();
  const [animPhase, setAnimPhase] = useState<"idle" | "played" | "captured">("idle");
  const [choice, setChoice] = useState<"yes" | "no" | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);
  const firstTry = useRef(true);

  // Start the animation sequence on mount (after a brief delay)
  useEffect(() => {
    const t1 = setTimeout(() => setAnimPhase("played"), 800);
    const t2 = setTimeout(() => setAnimPhase("captured"), 2000);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  const handleChoice = (c: "yes" | "no") => {
    if (choice === "no") return;
    setChoice(c);
    if (c === "no") {
      playSound("correct");
      setShowConfetti(true);
    } else {
      playSound("wrong");
      firstTry.current = false;
    }
  };

  return (
    <StepShell
      kicker="L'Arma Segreta"
      title={t("Il taglio non è magia.")}
      body="Se non hai il seme giocato, puoi tagliare con l'atout. Ma non sei obbligato: puoi anche scartare."
    >
      <ConfettiBurst trigger={showConfetti} count={25} />

      <div className="mt-6 space-y-4">
        {/* Suit badges */}
        <div className="flex justify-center gap-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.15 }}
            className="inline-flex items-center gap-2 rounded-full border border-rose-600/40 bg-rose-600/10 px-4 py-2"
          >
            <SuitSymbol suit="heart" size="md" />
            <span className="text-base font-bold text-foreground">{t("Giocato")}</span>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.3 }}
            className="inline-flex items-center gap-2 rounded-full border border-gold bg-card px-4 py-2"
          >
            <SuitSymbol suit="spade" size="md" />
            <span className="text-sm font-bold text-amber-600">{t("Atout")}</span>
          </motion.div>
        </div>

        {/* Animation area */}
        <div className="rounded-2xl border border-border bg-card p-6">
          <p className="text-base font-bold text-foreground mb-4 text-center">
            {t("Il taglio in azione")}
          </p>

          <div className="relative flex items-center justify-center h-32">
            {/* Heart King (victim) */}
            <motion.div
              initial={{ opacity: 0, x: -40 }}
              animate={
                animPhase === "idle"
                  ? { opacity: 0, x: -40 }
                  : animPhase === "played"
                    ? { opacity: 1, x: -30 }
                    : { opacity: 0.4, x: -30, scale: 0.85 }
              }
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="w-18"
            >
              <MiniCard card={{ rank: "K", suit: "heart" }} fissa />
            </motion.div>

            {/* Spade card (trump) swoops in */}
            <AnimatePresence>
              {animPhase === "captured" && (
                <motion.div
                  initial={{ opacity: 0, x: 80, y: 40, rotate: 15 }}
                  animate={{ opacity: 1, x: 30, y: 0, rotate: -2 }}
                  transition={{ duration: 0.5, type: "spring", bounce: 0.3 }}
                  className="w-18"
                >
                  <MiniCard card={{ rank: "2", suit: "spade" }} fissa />
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {animPhase === "captured" && (
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.4 }}
              className="mt-3 text-center text-sm text-muted-foreground"
            >
              {t("Anche un 2 di atout batte il Re di cuori!")}
            </motion.p>
          )}
        </div>

        {/* Quiz */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          className="rounded-2xl border border-border bg-card p-5"
        >
          <p className="text-base font-bold text-foreground mb-3">
            {t("Il taglio è obbligatorio?")}
          </p>
          <div className="grid gap-3">
            <ChoiceCard
              label={t("Sì, devo per forza tagliare")}
              description={t("Se non ho il seme giocato, devo usare l'atout.")}
              selected={choice === "yes"}
              correct={false}
              onClick={() => handleChoice("yes")}
              disabled={choice === "no"}
            />
            <ChoiceCard
              label={t("No, posso tagliare oppure scartare")}
              description={t("Senza il seme giocato, scelgo io cosa fare.")}
              selected={choice === "no"}
              correct
              onClick={() => handleChoice("no")}
              disabled={choice === "no"}
            />
          </div>
        </motion.div>

        {/* Explanation */}
        {choice && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            className={`rounded-2xl border px-4 py-3 text-base leading-6 ${
              choice === "no"
                ? "border-emerald-600/40 bg-emerald-600/10 text-foreground"
                : "border-rose-600/40 bg-rose-600/10 text-foreground"
            }`}
          >
            <GlossaryText>{choice === "no"
              ? t("Giusto! Tagliare è un'opzione, non un obbligo. A volte conviene scartare una carta inutile piuttosto che sprecare un atout.")
              : t("No, il taglio non è mai obbligatorio. Puoi sempre scegliere di scartare una carta di un altro seme.")}</GlossaryText>
          </motion.div>
        )}

        {/* Continue */}
        {choice === "no" && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}>
            <InVista>
            <Button
              onClick={() => onComplete(firstTry.current ? 10 : 5)}
              size="lg"
              className="h-14 w-full rounded-full text-lg font-bold"
            >
              {t("Continua")}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
            </InVista>
          </motion.div>
        )}
      </div>
    </StepShell>
  );
}
