"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import Link from "@/components/link";
import { useRouter } from "@/hooks/use-router-lingua";
import { PartitaAlTavolo } from "@/components/bridge/partita-al-tavolo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ReferenceCardsButton } from "@/components/bridge/reference-cards";
import { useBridgeGame } from "@/hooks/use-bridge-game";
import { WBF_DEALS, type WbfDeal } from "@/data/wbf-deals";
import {
  analyzeDeal,
  suggestStrain,
  strainChoices,
  buildContract,
  STRAIN_LABEL,
  type Strain,
  type DealAnalysis,
} from "@/lib/minibridge";
import { scoreContract } from "@/lib/scoring";
import { parseContract, getDummy, rankValue, type Position, type Card } from "@/lib/bridge-engine";
import { useSound } from "@/hooks/use-sound";
import { awardPracticeXp } from "@/lib/xp-utils";
import { useGameResults } from "@/hooks/use-game-results";
import { ArrowLeft, Play } from "lucide-react";
import { useT } from "@/contexts/traduzioni-provider";
import { contrattoLeggibile } from "@/lib/contratto-leggibile";
import { useTestoSA } from "@/hooks/use-testo-sa";

type Role = "declare" | "defend";
type Step = "reveal" | "decide" | "play";

const POS_LABEL: Record<Position, string> = {
  north: "Nord", south: "Sud (tu)", east: "Est", west: "Ovest",
};
const SUIT_SYMBOL: Record<string, string> = { spade: "♠", heart: "♥", diamond: "♦", club: "♣" };
const SUIT_COLOR: Record<string, string> = {
  spade: "text-[#1a1a2e]", heart: "text-[#B91C1C]", diamond: "text-[#B91C1C]", club: "text-[#1a1a2e]",
};
const SUIT_ORDER: Card["suit"][] = ["spade", "heart", "diamond", "club"];

interface Prepared {
  deal: WbfDeal;
  analysis: DealAnalysis;
  role: Role;       // determined by the deal: does South's side have the majority?
  declarer: Position; // South when declaring; the AI's higher hand when defending
}

/** The human always sits South. The role follows the deal. */
function prepare(deal: WbfDeal): Prepared {
  const analysis = analyzeDeal(deal.hands);
  // analyzeDeal: declaringSide "ns" means South's side. South is always the human.
  const role: Role = analysis.declaringSide === "ns" ? "declare" : "defend";
  // When the human's side declares, the human (South) declares (keeps them active).
  // When defending, the declarer is the AI's higher hand (analysis.declarer in EW).
  const declarer: Position = role === "declare" ? "south" : analysis.declarer;
  return { deal, analysis, role, declarer };
}

export default function MiniBridgePage() {
  const router = useRouter();
  const t = useT();
  const [prepared, setPrepared] = useState<Prepared | null>(null);
  const [step, setStep] = useState<Step>("reveal");
  const [chosenContract, setChosenContract] = useState<string | null>(null);
  const [chosenStrain, setChosenStrain] = useState<Strain | null>(null);
  const [round, setRound] = useState(0);

  function newDeal() {
    const deal = WBF_DEALS[Math.floor(Math.random() * WBF_DEALS.length)];
    setPrepared(prepare(deal));
    setChosenContract(null);
    setChosenStrain(null);
    setStep("reveal");
    setRound((r) => r + 1);
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- la smazzata iniziale usa Math.random: deve essere generata solo sul client dopo il mount (SSR-safe)
    newDeal();
  }, []);

  if (!prepared) {
    return (
      <div className="flex justify-center py-20">
        <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-border border-t-primary" />
      </div>
    );
  }

  const { analysis, role, deal } = prepared;

  function startAsDefender() {
    const strain = suggestStrain(analysis.fits, analysis.expectedTricks);
    setChosenStrain(strain);
    setChosenContract(buildContract(analysis.expectedTricks, strain));
    setStep("play");
  }
  function chooseStrain(strain: Strain) {
    setChosenStrain(strain);
    setChosenContract(buildContract(analysis.expectedTricks, strain));
    setStep("play");
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6">
      <div className="mb-4 flex items-center justify-between">
        <Link href="/gioca" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:underline">
          <ArrowLeft className="h-4 w-4" /> {t("Gioca")}
        </Link>
        <div className="flex items-center gap-2">
          <Badge variant="outline">{t("MiniBridge")}</Badge>
          <ReferenceCardsButton />
        </div>
      </div>

      {/*
        NIENTE DISSOLVENZA FRA UN PASSO E L'ALTRO. Con `AnimatePresence
        mode="wait"` il passo vecchio spariva del tutto prima che comparisse il
        nuovo: a ogni comando lo schermo si svuotava e si riempiva, e su un
        telefono si vedeva come uno sfarfallio (segnalato nel forum il
        28/09/2026; misurato: opacità a zero e pagina vuota a ogni tocco). Ora
        il passo nuovo sostituisce subito il vecchio, con un piccolo scorrimento.
      */}
      <>
        {step === "reveal" && (
          <motion.div key={`reveal-${round}`} initial={{ y: 6 }} animate={{ y: 0 }} transition={{ duration: 0.15 }}>
            <RevealStep analysis={analysis} southHand={deal.hands.south} onNext={() => setStep("decide")} />
          </motion.div>
        )}
        {step === "decide" && (
          <motion.div key={`decide-${round}`} initial={{ y: 6 }} animate={{ y: 0 }} transition={{ duration: 0.15 }}>
            <DecideStep analysis={analysis} role={role} southHand={deal.hands.south} onDeclare={chooseStrain} onDefend={startAsDefender} />
          </motion.div>
        )}
        {step === "play" && chosenContract && chosenStrain && (
          <motion.div key={`play-${round}`}>
            <PlayStep prepared={prepared} contract={chosenContract} strain={chosenStrain} review={deal.review} onNext={newDeal} onExit={() => router.push("/gioca")} />
          </motion.div>
        )}
      </>
    </div>
  );
}

// ─── A static, read-only hand grouped by suit (rows) ────────────────────────

function HandBySuit({ hand }: { hand: Card[] }) {
  return (
    <div className="mx-auto inline-block rounded-xl border border-border bg-card px-4 py-3 text-left">
      {SUIT_ORDER.map((suit) => {
        const cards = hand
          .filter((c) => c.suit === suit)
          .sort((a, b) => rankValue(b.rank) - rankValue(a.rank));
        return (
          <div key={suit} className="flex items-center gap-2 py-0.5">
            <span className={`w-4 text-base ${SUIT_COLOR[suit]}`}>{SUIT_SYMBOL[suit]}</span>
            <span className="font-mono text-base font-semibold tracking-wide">
              {cards.length ? cards.map((c) => c.rank).join(" ") : "—"}
            </span>
          </div>
        );
      })}
    </div>
  );
}

// ─── Step 1: reveal the points (and show your hand) ─────────────────────────

function RevealStep({ analysis, southHand, onNext }: { analysis: DealAnalysis; southHand: Card[]; onNext: () => void }) {
  const t = useT();
  const seats: Position[] = ["north", "east", "south", "west"];
  return (
    <div className="mx-auto max-w-6xl text-center">
      <h1 className="font-display text-2xl font-bold">{t("Conta i punti")}</h1>
      <p className="mt-1 mb-4 text-sm text-muted-foreground">
        {t("Ogni giocatore annuncia i suoi punti onori (A=4, K=3, Q=2, J=1).")}
      </p>

      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("La tua mano")}</p>
      <HandBySuit hand={southHand} />

      <div className="mt-5 grid grid-cols-2 gap-3">
        {seats.map((pos, i) => (
          <motion.div
            key={pos}
            initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.06, duration: 0.15 }}
            className={`rounded-xl border p-3 ${pos === "south" ? "border-primary bg-primary/5" : "border-border bg-card"}`}
          >
            <p className="text-xs text-muted-foreground">{POS_LABEL[pos]}</p>
            <p className="font-display text-3xl font-bold">{analysis.hcp[pos]}</p>
          </motion.div>
        ))}
      </div>
      {/* Il pulsante c'è subito: prima compariva dopo quasi un secondo. */}
      <Button className="mt-6" onClick={onNext}>{t("Continua →")}</Button>
    </div>
  );
}

// ─── Step 2: who declares + (if declaring) choose the contract ──────────────

function DecideStep({
  analysis, role, southHand, onDeclare, onDefend,
}: {
  analysis: DealAnalysis; role: Role; southHand: Card[];
  onDeclare: (s: Strain) => void; onDefend: () => void;
}) {
  const t = useT();
  const youDeclare = role === "declare";
  const yourHcp = analysis.partnershipHcp.ns; // human is always South (N/S)
  const oppHcp = analysis.partnershipHcp.ew;
  const suggested = suggestStrain(analysis.fits, analysis.expectedTricks);
  const choices = strainChoices(analysis.fits);

  return (
    <div className="mx-auto max-w-6xl">
      <div className="rounded-xl border border-border bg-card p-5 text-center">
        <p className="text-sm text-muted-foreground">{t("La tua coppia (Nord-Sud) ha")}</p>
        <p className="font-display text-4xl font-bold text-primary">{yourHcp} punti</p>
        <p className="mt-1 text-sm text-muted-foreground">avversari (Est-Ovest): {oppHcp}</p>
        <p className="mt-3 font-semibold">
          {youDeclare
            ? "La tua coppia ha la maggioranza: giochi tu il contratto! 🎯"
            : "Gli avversari hanno la maggioranza: tu difendi! 🛡️"}
        </p>
      </div>

      {youDeclare ? (
        <div className="mt-5">
          <div className="rounded-xl border border-border bg-muted/30 p-4 text-center">
            <p className="text-sm text-muted-foreground">{t("La Decision Table dice che potete puntare a")}</p>
            <p className="font-display text-3xl font-bold">{analysis.expectedTricks} prese</p>
          </div>
          {analysis.fits.length > 0 && (
            <p className="mt-3 text-center text-xs text-muted-foreground">
              Fit (8+ carte): {analysis.fits.map((f) => `${STRAIN_LABEL[f.suit]} (${f.count})`).join(", ")}
            </p>
          )}
          <p className="mt-4 mb-2 text-sm font-medium">{t("Scegli il contratto:")}</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {choices.map((strain) => {
              const contract = buildContract(analysis.expectedTricks, strain);
              const isSuggested = strain === suggested;
              return (
                <button
                  key={strain}
                  onClick={() => onDeclare(strain)}
                  className={`rounded-lg border p-3 text-center transition-colors ${
                    isSuggested ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border hover:bg-muted/50"
                  }`}
                >
                  <p className="font-display text-xl font-bold">{contrattoLeggibile(contract)}</p>
                  <p className="text-xs text-muted-foreground">{STRAIN_LABEL[strain]}</p>
                  {isSuggested && <p className="mt-0.5 text-xs font-semibold text-primary">consigliato</p>}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="mt-5 text-center">
          <p className="mb-4 text-sm text-muted-foreground">
            Gli avversari giocheranno{" "}
            <span className="font-semibold text-foreground">{contrattoLeggibile(buildContract(analysis.expectedTricks, suggested))}</span>.
            Il tuo obiettivo: farli cadere!
          </p>
          <div className="mb-4">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("La tua mano")}</p>
            <HandBySuit hand={southHand} />
          </div>
          <Button onClick={onDefend}><Play className="mr-2 h-4 w-4" /> {t("Inizia a difendere")}</Button>
        </div>
      )}
    </div>
  );
}

// ─── Step 3: play the hand (declarer or defender) ───────────────────────────

function PlayStep({
  prepared, contract, strain, review, onNext, onExit,
}: {
  prepared: Prepared; contract: string; strain: Strain; review: string; onNext: () => void; onExit: () => void;
}) {
  const sa = useTestoSA();
  const t = useT();
  const { deal, declarer } = prepared;
  const anchor: Position = "south"; // human is always South -> bottom of the table
  const dummy = getDummy(declarer);
  const isDeclarer = declarer === "south";
  const { play } = useSound();
  const { saveGameResult } = useGameResults();
  const saved = useRef(false);
  const [xpEarned, setXpEarned] = useState(0);

  const playerPositions = isDeclarer ? [declarer, dummy] : [anchor];

  const game = useBridgeGame({
    hands: deal.hands, contract, declarer, playerPositions, vulnerability: "none",
  });

  const contractLevel = parseContract(contract).level;

  // Has the opening lead been played yet? (dummy stays hidden until then)
  const leadDone =
    !!game.gameState && (game.gameState.tricks.length > 0 || game.gameState.currentTrick.length > 0);

  useEffect(() => {
    if (game.phase === "finished" && game.result && !saved.current) {
      saved.current = true;
      const res = game.result;
      const declarerMade = res.result >= 0;
      const humanWon = isDeclarer ? declarerMade : !declarerMade;
      play(humanWon ? "contractMade" : "contractFailed");

      const sc = scoreContract({ level: contractLevel, strain, tricksMade: res.tricksMade });
      const xp = 30 + (humanWon ? 25 : 0) + (isDeclarer ? Math.max(0, res.result) * 8 : 0);
      // Repeatable practice XP: paid every game, capped per day (anti-grind).
      const awarded = awardPracticeXp("minibridge", xp, 250);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reazione a evento asincrono di fine partita (con guard anti-doppio): non derivabile durante il render
      setXpEarned(awarded);
      try { localStorage.setItem("bq_minibridge_played", "1"); } catch {}

      saveGameResult({
        gameType: "smazzata",
        score: xp,
        details: {
          mode: "minibridge", role: isDeclarer ? "declarer" : "defender", contract,
          tricks: res.tricksMade, tricksNeeded: res.tricksNeeded, result: res.result,
          points: sc.score, humanWon, dealId: deal.id,
        },
      });
    }
  }, [game.phase, game.result, isDeclarer, contractLevel, strain, contract, deal.id, play, saveGameResult]);

  const esito = game.result;
  const punteggio = esito ? scoreContract({ level: contractLevel, strain, tricksMade: esito.tricksMade }).score : 0;
  const vinta = esito ? (isDeclarer ? esito.result >= 0 : esito.result < 0) : false;
  const punti = Math.abs(isDeclarer ? punteggio : Math.min(0, punteggio));

  return (
    <PartitaAlTavolo
      game={game}
      mano={{ hands: deal.hands, contract, declarer, vulnerability: "none" }}
      inBasso="south"
      coperta={(posto) => (posto === dummy ? !leadDone : posto !== "south")}
      reclamo={false}
      indietro={onExit}
      etichettaIndietro={t("Torna ai giochi")}
      occhiello={t("MiniBridge")}
      titolo={isDeclarer ? t("Giochi tu il contratto") : t("Difendi: fai cadere il contratto")}
      inizio={isDeclarer ? t("Gioca il contratto") : t("Inizia la difesa")}
      azioniFine={[
        { etichetta: t("Nuova mano"), onClick: onNext },
        { etichetta: t("Altri giochi"), onClick: onExit },
      ]}
      notaFine={
        esito && (
          <span className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-lg font-bold">
            {vinta && punti > 0 && <span>{t("{n} punti", { n: punti })}</span>}
            {xpEarned > 0 && <span className="text-[#ffd873]">+{xpEarned} XP</span>}
          </span>
        )
      }
    >
      {esito && review && (
        <section className="mx-auto max-w-2xl rounded-2xl border border-border bg-card p-5">
          <h2 className="mb-2 font-display text-lg font-bold">{t("Spiegazione della mano")}</h2>
          <p className="text-base leading-relaxed">{sa(review)}</p>
        </section>
      )}
    </PartitaAlTavolo>
  );
}
