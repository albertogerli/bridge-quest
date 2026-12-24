"use client";

import { motion } from "motion/react";
import { Check, Star } from "lucide-react";
import type { StepConfig } from "./types";
import { useT } from "@/contexts/traduzioni-provider";

export function ProgressSidebar({
  steps,
  currentStep,
  xpEarned,
  collapsed,
}: {
  steps: StepConfig[];
  currentStep: number;
  xpEarned: number;
  collapsed?: boolean;
}) {
  const t = useT();
  if (collapsed) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-[20px] bg-black/25 px-2 py-4 shadow-lg">
        <div className="text-xs font-bold text-white/80">{currentStep + 1}/{steps.length}</div>
        <div className="flex flex-col gap-1.5">
          {steps.map((_, i) => (
            <div
              key={i}
              className={`h-2 w-2 rounded-full ${
                i < currentStep
                  ? "bg-gold"
                  : i === currentStep
                    ? "bg-white"
                    : "bg-white/20"
              }`}
            />
          ))}
        </div>
        {xpEarned > 0 && (
          <div className="mt-2 text-xs font-bold text-gold-light">{xpEarned}</div>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-3xl bg-black/25 p-6 text-white sm:p-8">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-white/85">
            {t("FIGB BridgeLab")}
          </p>
          <p className="mt-2 text-sm text-white/85">
            {t("Il Tuo Primo Torneo")}
          </p>
        </div>
        <div className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-sm font-semibold text-white/80">
          {currentStep + 1}/{steps.length}
        </div>
      </div>

      <div className="mt-8 h-2 rounded-full bg-white/10">
        <motion.div
          className="h-full rounded-full bg-white"
          initial={{ width: 0 }}
          animate={{ width: `${((currentStep + 1) / steps.length) * 100}%` }}
        />
      </div>

      <div className="mt-8 grid gap-3">
        {steps.map((item, index) => {
          const active = index === currentStep;
          const done = index < currentStep;
          return (
            <div
              key={item.id}
              className={`rounded-[24px] border px-4 py-3 transition-all ${
                active
                  ? "border-white/15 bg-white/10"
                  : done
                    ? "border-gold/40 bg-gold/15"
                    : "border-white/10 bg-white/[0.03]"
              }`}
            >
              <div className="flex items-center gap-2">
                {done && <Check className="h-3.5 w-3.5 text-gold-light" />}
                <p
                  className={`text-xs font-bold uppercase tracking-[0.18em] ${
                    active ? "text-white/85" : done ? "text-gold-light" : "text-white/85"
                  }`}
                >
                  {t(item.kicker)}
                </p>
              </div>
              <p
                className={`mt-1 text-sm font-semibold ${
                  active ? "text-white" : done ? "text-white/90" : "text-white/85"
                }`}
              >
                {t(item.title)}
              </p>
            </div>
          );
        })}
      </div>

      {/* XP counter */}
      <div className="mt-8 rounded-[28px] border border-white/10 bg-white/[0.04] p-5">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/85">
          {t("XP Guadagnati")}
        </p>
        <div className="mt-3 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gold/20">
            <Star className="h-5 w-5 text-gold-light" />
          </div>
          <motion.p
            key={xpEarned}
            initial={{ scale: 1.3, color: "#f0d37a" }}
            animate={{ scale: 1, color: "#ffffff" }}
            className="text-lg font-semibold text-white"
          >
            +{xpEarned} XP
          </motion.p>
        </div>
      </div>

    </div>
  );
}
