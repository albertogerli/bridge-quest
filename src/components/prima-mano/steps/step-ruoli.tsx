"use client";

import { useState, useRef } from "react";
import { motion } from "motion/react";
import { Button } from "@/components/ui/button";
import { ArrowRight, Play, Shield, Swords } from "lucide-react";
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

const roles = [
  {
    icon: Play,
    title: "Dichiarante",
    description: "Ha vinto la licita e gestisce la strategia. Gioca anche le carte del morto.",
    color: "text-primary",
    bg: "bg-blue-50",
    border: "border-blue-200",
    delay: 0.15,
  },
  {
    icon: Shield,
    title: "Morto",
    description: "Il compagno del dichiarante. Scopre le sue carte sul tavolo e non decide nulla.",
    color: "text-amber-600",
    bg: "bg-amber-50",
    border: "border-amber-200",
    delay: 0.3,
  },
  {
    icon: Swords,
    title: "Difensori",
    description: "I due avversari. Collaborano per impedire al dichiarante di fare le prese necessarie.",
    color: "text-rose-600",
    bg: "bg-rose-50",
    border: "border-rose-200",
    delay: 0.45,
  },
];

export function StepRuoli({ onComplete, playSound }: StepProps) {
  const t = useT();
  const [choice, setChoice] = useState<"declarer" | "defender" | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);
  const firstTry = useRef(true);

  const handleChoice = (c: "declarer" | "defender") => {
    if (choice === "defender") return;
    setChoice(c);
    if (c === "defender") {
      playSound("correct");
      setShowConfetti(true);
    } else {
      playSound("wrong");
      firstTry.current = false;
    }
  };

  return (
    <StepShell
      kicker="I Protagonisti"
      title={t("Al tavolo siete in quattro, ma giocano in tre.")}
      body="Il dichiarante decide la strategia e controlla anche le carte del morto. I due difensori cercano di battere il contratto."
    >
      <ConfettiBurst trigger={showConfetti} count={25} />

      <div className="mt-6 space-y-4">
        {/* Role cards */}
        <div className="grid gap-3">
          {roles.map((role) => {
            const Icon = role.icon;
            return (
              <motion.div
                key={role.title}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: role.delay }}
                className={`rounded-2xl border ${role.border} ${role.bg} p-4`}
              >
                <div className="flex items-center gap-3">
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-card shadow-sm ${role.border} border`}>
                    <Icon className={`h-5 w-5 ${role.color}`} />
                  </div>
                  <div>
                    <p className="text-base font-bold text-foreground">{t(role.title)}</p>
                    <p className="text-base leading-6 text-muted-foreground"><GlossaryText>{t(role.description)}</GlossaryText></p>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Quiz */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.65 }}
          className="rounded-2xl border border-border bg-card p-5"
        >
          <p className="text-base font-bold text-foreground mb-3">
            {t("Chi gioca la prima carta della mano?")}
          </p>
          <div className="grid gap-3">
            <ChoiceCard
              label={t("Il dichiarante")}
              description={t("Ha vinto la licita, quindi inizia lui.")}
              selected={choice === "declarer"}
              correct={false}
              onClick={() => handleChoice("declarer")}
              disabled={choice === "defender"}
            />
            <ChoiceCard
              label={t("Il difensore a sinistra del dichiarante")}
              description={t("L'attacco parte dalla difesa.")}
              selected={choice === "defender"}
              correct
              onClick={() => handleChoice("defender")}
              disabled={choice === "defender"}
            />
          </div>
        </motion.div>

        {/* Explanation */}
        {choice && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            className={`rounded-2xl border px-4 py-3 text-base leading-6 ${
              choice === "defender"
                ? "border-emerald-600/40 bg-emerald-600/10 text-foreground"
                : "border-rose-600/40 bg-rose-600/10 text-foreground"
            }`}
          >
            <GlossaryText>{choice === "defender"
              ? t("Esatto! La prima carta (apertura) la gioca il difensore alla sinistra del dichiarante. Solo dopo il morto scopre le sue carte.")
              : t("No, il dichiarante non gioca per primo. La prima carta la gioca il difensore alla sua sinistra.")}</GlossaryText>
          </motion.div>
        )}

        {/* Continue button */}
        {choice === "defender" && (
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
