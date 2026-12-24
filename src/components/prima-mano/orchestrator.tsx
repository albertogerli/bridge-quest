"use client";

import { useState, useCallback } from "react";
import { useRouter } from "@/hooks/use-router-lingua";
import { motion, AnimatePresence } from "motion/react";
import { BookOpen } from "lucide-react";
import { useSounds } from "@/hooks/use-sounds";
import { awardGameXp } from "@/lib/xp-utils";
import { awardActivityBadge } from "@/lib/activity-badges";
import { SuitSymbol } from "@/components/bridge/suit-symbol";
import { ProgressSidebar } from "./progress-sidebar";
import { STEPS, type StepId, type HandResult } from "./types";

import { StepBenvenuto } from "./steps/step-benvenuto";
import { StepTavolo } from "./steps/step-tavolo";
import { StepPresa } from "./steps/step-presa";
import { StepObbligo } from "./steps/step-obbligo";
import { StepRuoli } from "./steps/step-ruoli";
import { StepAtout } from "./steps/step-atout";
import { StepMiniPrese } from "./steps/step-mini-prese";
import { StepManoVera } from "./steps/step-mano-vera";
import { StepVittoria } from "./steps/step-vittoria";
import { useT } from "@/contexts/traduzioni-provider";
import { CHIAVE_AVVIATO, CHIAVE_PASSO, CHIAVE_PROGRESSI, dimenticaPresaFatta, passoSuccessivo, presaGiaFatta } from "@/lib/prima-mano-avvio";

const STORAGE_KEY = CHIAVE_AVVIATO;
const STEP_KEY = CHIAVE_PASSO;
const PROGRESS_KEY = CHIAVE_PROGRESSI;
const GAME_ID = "prima-mano-v2";
const QUIZ_STEPS = new Set<StepId>(["presa", "obbligo", "ruoli", "atout"]);

interface SavedProgress {
  xp: number;
  quizCorrect: number;
  quizTotal: number;
  miniWon: number;
}

function loadProgress(): SavedProgress {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { xp: 0, quizCorrect: 0, quizTotal: 0, miniWon: 0 };
}

function saveProgress(p: SavedProgress) {
  try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(p)); } catch {}
}

export function PrimaManoV2({
  onDismiss,
  returnHref,
  conAccount = false,
}: {
  onDismiss?: () => void;
  returnHref?: string;
  /** Chi ha già un account può chiedere da qui il Portale Insegnanti. */
  conAccount?: boolean;
}) {
  const t = useT();
  const router = useRouter();
  const { playSound } = useSounds();

  const [currentStep, setCurrentStep] = useState(() => {
    if (typeof window === "undefined") return 0;
    try {
      const saved = parseInt(localStorage.getItem(STEP_KEY) || "0", 10);
      // Resume progress; cap at mano-vera (gameplay state is fresh each time)
      if (saved > 0 && saved < STEPS.length) {
        const manoVeraIdx = STEPS.length - 2; // mano-vera is second to last
        return Math.min(saved, manoVeraIdx);
      }
    } catch {}
    return 0;
  });
  const [totalXp, setTotalXp] = useState(() => loadProgress().xp);
  const [quizCorrect, setQuizCorrect] = useState(() => loadProgress().quizCorrect);
  const [quizTotal, setQuizTotal] = useState(() => loadProgress().quizTotal);
  const [miniPreseScore, setMiniPreseScore] = useState(() => ({ won: loadProgress().miniWon, total: 4 }));
  const [handResult, setHandResult] = useState<HandResult | null>(null);

  const stepId = STEPS[currentStep].id;
  const isManoVera = stepId === "mano-vera";

  const persistOnboarding = useCallback(() => {
    try {
      localStorage.setItem(STORAGE_KEY, "1");
      localStorage.removeItem(STEP_KEY);
      localStorage.removeItem(PROGRESS_KEY);
      dimenticaPresaFatta();
      if (!localStorage.getItem("bq_onboarded_date")) {
        localStorage.setItem("bq_onboarded_date", new Date().toISOString().slice(0, 10));
      }
      if (!localStorage.getItem("bq_profile")) {
        localStorage.setItem("bq_profile", "adulto");
      }
    } catch {}
  }, []);

  const handleSkip = useCallback(() => {
    persistOnboarding();
    onDismiss?.();
    if (returnHref) router.push(returnHref);
  }, [persistOnboarding, onDismiss, returnHref, router]);

  const vaiAlPortaleInsegnanti = useCallback(() => {
    persistOnboarding();
    onDismiss?.();
    router.push("/diventa-istruttore");
  }, [persistOnboarding, onDismiss, router]);

  const handleStepComplete = useCallback(
    (xpEarned: number) => {
      const sid = STEPS[currentStep].id;
      const newTotalXp = totalXp + xpEarned;

      // Track quiz scores
      if (QUIZ_STEPS.has(sid)) {
        setQuizTotal((t) => t + 1);
        if (xpEarned >= 10) setQuizCorrect((c) => c + 1);
      }

      // Track mini-prese
      if (sid === "mini-prese") {
        setMiniPreseScore({ won: Math.round(xpEarned / 5), total: 4 });
      }

      setTotalXp(newTotalXp);

      // Persist progress for resume on reload
      const newQuizCorrect = QUIZ_STEPS.has(sid) && xpEarned >= 10 ? quizCorrect + 1 : quizCorrect;
      const newQuizTotal = QUIZ_STEPS.has(sid) ? quizTotal + 1 : quizTotal;
      const newMiniWon = sid === "mini-prese" ? Math.round(xpEarned / 5) : miniPreseScore.won;
      saveProgress({ xp: newTotalXp, quizCorrect: newQuizCorrect, quizTotal: newQuizTotal, miniWon: newMiniWon });

      // Advance to next step
      if (currentStep < STEPS.length - 1) {
        // Chi ha risposto alla domanda della pagina d'ingresso non la rifà.
        const nextIdx = passoSuccessivo(currentStep, STEPS.map((s) => s.id), presaGiaFatta());
        setCurrentStep(nextIdx);
        try { localStorage.setItem(STEP_KEY, String(nextIdx)); } catch {}

        // Reaching vittoria — persist and award total XP
        if (STEPS[nextIdx].id === "vittoria") {
          awardActivityBadge("prima_mano");
          awardGameXp(GAME_ID, newTotalXp);
          persistOnboarding();
        }
      } else {
        // vittoria completed
        persistOnboarding();
      }
    },
    [currentStep, totalXp, quizCorrect, quizTotal, miniPreseScore.won, persistOnboarding],
  );

  const handleHandResult = useCallback((result: HandResult) => {
    setHandResult(result);
  }, []);

  const renderStep = () => {
    const props = { onComplete: handleStepComplete, playSound };
    switch (stepId) {
      case "benvenuto":
        return <StepBenvenuto {...props} />;
      case "tavolo":
        return <StepTavolo {...props} />;
      case "presa":
        return <StepPresa {...props} />;
      case "obbligo":
        return <StepObbligo {...props} />;
      case "ruoli":
        return <StepRuoli {...props} />;
      case "atout":
        return <StepAtout {...props} />;
      case "mini-prese":
        return <StepMiniPrese {...props} />;
      case "mano-vera":
        return <StepManoVera {...props} onHandResult={handleHandResult} onEsci={handleSkip} />;
      case "vittoria":
        return (
          <StepVittoria
            {...props}
            totalXp={totalXp}
            handResult={handResult}
            quizScore={{ correct: quizCorrect, total: quizTotal }}
            miniPreseScore={miniPreseScore}
          />
        );
    }
  };

  return (
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-[radial-gradient(circle_at_top,_#ffffff_0%,_#f7f1e5_42%,_#eee2c8_100%)]">
      {/* Decorative floating suits */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {(
          [
            { suit: "club" as const, top: "12%", left: "8%" },
            { suit: "diamond" as const, top: "22%", right: "10%" },
            { suit: "heart" as const, bottom: "22%", left: "9%" },
            { suit: "spade" as const, bottom: "14%", right: "12%" },
          ] as const
        ).map((item, i) => {
          const { suit, ...pos } = item;
          return (
            <motion.div
              key={suit}
              className="absolute opacity-[0.08]"
              style={pos}
              animate={{ y: [0, -10, 0], rotate: [0, 6, 0] }}
              transition={{
                duration: 5 + i,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            >
              <SuitSymbol suit={suit} size="xl" />
            </motion.div>
          );
        })}
      </div>

      {/*
        L'USCITA STA IN ALTO E RESTA FERMA. Prima «Salta» era sotto il passo,
        ma la colonna dei nove passi a sinistra allunga la griglia e lo
        spingeva in fondo alla pagina: su un portatile non si vedeva senza
        scorrere, e chi non scorre resta chiuso dentro (Trevissoi, 14/10/2026).
      */}
      {/*
        UNA RIGA SOLA IN ALTO, come in ogni app che insegna a passi: quanto
        manca e l'uscita. Prima al telefono erano due cose separate — «Salta»
        fermo in alto e, più giù, un riquadro con il nome del passo, «2/9» e
        la barra — e scorrendo il primo finiva sopra il secondo, coprendo i
        punti guadagnati (10/12/2026). Il nome del passo non serve qui: è già
        scritto nella scheda sotto.
      */}
      {stepId !== "vittoria" && (
        <div className="sticky top-0 z-10 flex flex-wrap items-center justify-end gap-x-3 gap-y-2 bg-[#fdfbf5]/90 px-4 py-2.5 backdrop-blur-sm sm:px-6 lg:bg-transparent lg:backdrop-blur-none">
          {!isManoVera && (
            <div
              className={`flex min-w-0 flex-1 items-center gap-3 lg:hidden ${conAccount ? "order-last basis-full" : ""}`}
              role="progressbar"
              aria-valuemin={1}
              aria-valuemax={STEPS.length}
              aria-valuenow={currentStep + 1}
              aria-label={t("Passo {n} di {totale}", { n: currentStep + 1, totale: STEPS.length })}
            >
              <div className="h-2.5 min-w-0 flex-1 rounded-full bg-[#d8d0c0]/50">
                <motion.div
                  className="h-full rounded-full bg-gold-dark"
                  initial={false}
                  animate={{ width: `${((currentStep + 1) / STEPS.length) * 100}%` }}
                />
              </div>
              <span className="shrink-0 text-sm font-semibold tabular-nums text-[#5c677d]">
                {currentStep + 1}/{STEPS.length}
              </span>
              {totalXp > 0 && (
                <motion.span
                  key={totalXp}
                  initial={{ scale: 1.4 }}
                  animate={{ scale: 1 }}
                  className="shrink-0 text-sm font-bold tabular-nums text-[#7a5a0f]"
                >
                  +{totalXp} XP
                </motion.span>
              )}
            </div>
          )}
          {conAccount && (
            <button
              onClick={vaiAlPortaleInsegnanti}
              className="min-h-11 rounded-[22px] border border-gray-200 bg-white/90 px-4 text-sm font-semibold text-[#12305f] transition-colors hover:bg-white"
            >
              {t("Sono un insegnante")}
            </button>
          )}
          <button
            onClick={handleSkip}
            className="min-h-11 rounded-[22px] border border-gray-200 bg-white/90 px-5 text-sm font-semibold text-[#5c677d] transition-colors hover:text-[#12305f]"
          >
            {t("Salta")}
          </button>
        </div>
      )}

      {/* Al telefono il passo parte dall'alto: centrato lasciava 150 punti
          vuoti sopra e spingeva il pulsante in fondo. Al centro dal portatile. */}
      <div className="relative mx-auto flex w-full max-w-6xl items-start px-4 pb-8 pt-2 sm:px-6 lg:min-h-screen lg:items-center lg:px-8 lg:py-8">
        <div className="w-full">
          <div
            className={`grid w-full gap-6 ${
              isManoVera
                ? "grid-cols-[auto_1fr]"
                : "lg:grid-cols-[1.05fr_0.95fr]"
            }`}
          >
            {/* Sidebar */}
            {isManoVera ? (
              <ProgressSidebar
                steps={STEPS}
                currentStep={currentStep}
                xpEarned={totalXp}
                collapsed
              />
            ) : (
              <div className="hidden lg:block">
                <ProgressSidebar
                  steps={STEPS}
                  currentStep={currentStep}
                  xpEarned={totalXp}
                />
              </div>
            )}

            {/* Step content */}
            <div className="flex flex-col justify-between">
              <AnimatePresence mode="wait">
                <motion.div
                  key={stepId}
                  initial={{ opacity: 0, y: 18, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -18, scale: 0.98 }}
                  transition={{
                    duration: 0.28,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                >
                  {renderStep()}
                </motion.div>
              </AnimatePresence>

              {/* FIGB footer — hidden on vittoria; «Salta» sta in alto */}
              {stepId !== "vittoria" && (
                <div className="mt-4 hidden items-center gap-2 text-xs text-[#6b7280] sm:flex">
                  <BookOpen className="h-4 w-4 text-[#8f6b16]" />
                  <span>{t("Ispirato alla logica FIGB dell'ingresso morbido al tavolo.")}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
