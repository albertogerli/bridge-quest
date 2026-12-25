"use client";

import { useState, useRef } from "react";
import { motion } from "motion/react";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";
import { MiniCard } from "../mini-card";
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

const trickCards = [
  { label: "Q", player: "Ovest", delay: 0.1 },
  { label: "A", player: "Nord", delay: 0.3 },
  { label: "7", player: "Est", delay: 0.5 },
  { label: "10", player: "Sud", delay: 0.7 },
];

export function StepPresa({ onComplete, playSound }: StepProps) {
  const t = useT();
  const [choice, setChoice] = useState<"ace" | "queen" | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);
  const firstTry = useRef(true);

  const handleChoice = (c: "ace" | "queen") => {
    if (choice === "ace") return;
    setChoice(c);
    if (c === "ace") {
      playSound("correct");
      setShowConfetti(true);
    } else {
      playSound("wrong");
      firstTry.current = false;
    }
  };

  return (
    <StepShell
      kicker="La Prima Regola"
      title={t("Qui conta una sola cosa.")}
      body="Ogni giro si giocano 4 carte, una per giocatore. Chi gioca la carta più alta del seme comandato vince la presa."
    >
      <ConfettiBurst trigger={showConfetti} count={25} />

      <div className="mt-6 space-y-4">
        <div className="panno-bg rounded-2xl p-4 sm:p-5">
          <p className="text-base font-bold text-white">
            {t("Chi vince questa presa?")}
          </p>
          <div className="mt-4 grid grid-cols-4 gap-3">
            {trickCards.map((card) => (
              <motion.div
                key={card.label}
                initial={{ opacity: 0, y: 30, rotate: -5 }}
                animate={{
                  opacity: 1,
                  y: 0,
                  rotate: 0,
                }}
                transition={{ delay: card.delay, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                className="text-center"
              >
                <MiniCard card={{ rank: card.label, suit: "spade" }} selected={choice === "ace" && card.label === "A"} correct disabled={choice === "ace" && card.label !== "A"} fissa />
                <p className="mt-2 text-sm font-semibold text-white/90">{t(card.player)}</p>
              </motion.div>
            ))}
          </div>
        </div>

        <div className="grid gap-3">
          <ChoiceCard
            label={t("Asso di picche")}
            description={t("È la carta più alta del seme giocato.")}
            selected={choice === "ace"}
            correct
            onClick={() => handleChoice("ace")}
            disabled={choice === "ace"}
          />
          <ChoiceCard
            label={t("Donna di picche")}
            description={t("È alta, ma non abbastanza.")}
            selected={choice === "queen"}
            correct={false}
            onClick={() => handleChoice("queen")}
            disabled={choice === "ace"}
          />
        </div>

        {choice && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            className={`rounded-2xl border px-4 py-3 text-base leading-6 ${
              choice === "ace"
                ? "border-emerald-600/40 bg-emerald-600/10 text-foreground"
                : "border-rose-600/40 bg-rose-600/10 text-foreground"
            }`}
          >
            <GlossaryText>{choice === "ace"
              ? t("Giusto! La presa la vince la carta più alta del seme giocato.")
              : t("Quasi. Qui vince l'Asso di picche, perché nel seme giocato è la carta più alta.")}</GlossaryText>
          </motion.div>
        )}

        {choice === "ace" && (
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
