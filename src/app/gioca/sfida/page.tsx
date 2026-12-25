"use client";

import { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { PartitaAlTavolo } from "@/components/bridge/partita-al-tavolo";
import { ConsiglioPrima, DopoLaMano, PuntiMano, stelleDi } from "@/components/bridge/fine-mano";
import { useCommento } from "@/hooks/use-commento";
import { useBridgeGame } from "@/hooks/use-bridge-game";
import { usePlayableSmazzate } from "@/store/use-smazzate-store";
import type { Smazzata } from "@/lib/catalog";
import { getLessonDisplayNumber } from "@/data/lesson-meta";
import { parseContract, toGamePosition } from "@/lib/bridge-engine";
import { saveGameForAnalysis } from "@/lib/save-analysis-data";
import { useRouter } from "@/hooks/use-router-lingua";
// Unica fonte di @radix-ui/react-dialog in questa route: si apre solo dopo una
// mano riuscita, quindi il first load non deve pagarne il costo.
const BonusHandModal = dynamic(
  () => import("@/components/bonus-hand-modal").then((m) => m.BonusHandModal),
  { ssr: false },
);
import { useProfile } from "@/hooks/use-profile";
import { updateLastActivity } from "@/hooks/use-notifications";
import { awardGameXp } from "@/lib/xp-utils";
import { useGameResults } from "@/hooks/use-game-results";
import { CelebrationCombo } from "@/components/celebration-effects";
import { useSound } from "@/hooks/use-sound";
import { useT } from "@/contexts/traduzioni-provider";

// Deterministic daily hand: hash date string to index
function getDailySmazzata(pool: Smazzata[]): Smazzata | null {
  if (pool.length === 0) return null;
  const today = new Date().toISOString().slice(0, 10); // "2026-02-07"
  let hash = 0;
  for (let i = 0; i < today.length; i++) {
    hash = (hash * 31 + today.charCodeAt(i)) | 0;
  }
  const index = Math.abs(hash) % pool.length;
  return pool[index];
}

function isDailyChallengeCompleted(): boolean {
  try {
    const today = new Date().toISOString().slice(0, 10);
    return localStorage.getItem("bq_daily_completed") === today;
  } catch {
    return false;
  }
}

function markDailyCompleted() {
  try {
    const today = new Date().toISOString().slice(0, 10);
    localStorage.setItem("bq_daily_completed", today);
  } catch {}
}

export default function SfidaDelGiornoPage() {
  const t = useT();
  const playable = usePlayableSmazzate();
  const smazzata = getDailySmazzata(playable);
  if (!smazzata) {
    return (
      <div className="pt-10 text-center text-muted-foreground text-sm" role="status" aria-label={t("Caricamento sfida del giorno")}>
        {t("Caricamento sfida del giorno…")}
      </div>
    );
  }
  return <SfidaContent smazzata={smazzata} />;
}

function SfidaContent({ smazzata }: { smazzata: Smazzata }) {
  const t = useT();
  /**
   * Il commento della mano non viaggia più con il catalogo: lo si chiede, e
   * arriva solo se spetta. Vedi `src/lib/commenti-smazzate.ts`.
   */
  const commento = useCommento(smazzata);
  const router = useRouter();
  const declarer = smazzata.declarer;
  const dummyGamePos = toGamePosition("north", declarer);
  const xpSaved = useRef(false);
  const [alreadyCompleted] = useState(() => isDailyChallengeCompleted());
  const profile = useProfile();
  const { saveGameResult } = useGameResults();
  const { play } = useSound();
  const [showCelebration, setShowCelebration] = useState(false);
  const [showBonus, setShowBonus] = useState(false);
  // Resta montato dopo la prima apertura per non perdere l'animazione di chiusura.
  const [bonusArmed, setBonusArmed] = useState(false);

  const game = useBridgeGame({
    hands: smazzata.hands,
    contract: smazzata.contract,
    declarer,
    playerPositions: [declarer, dummyGamePos],
    openingLead: smazzata.openingLead,
    dealer: smazzata.bidding?.dealer,
    vulnerability: smazzata.vulnerability,
    bidding: smazzata.bidding,
  });

  // Save XP when game finishes (40 XP daily bonus + game XP)
  useEffect(() => {
    if (game.phase === "finished" && game.result && !xpSaved.current) {
      xpSaved.current = true;
      play(game.result.result >= 0 ? 'contractMade' : 'contractFailed');
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reazione a evento asincrono di fine partita (con guard anti-doppio): non derivabile durante il render
      setShowCelebration(true);
      const gameXp = 30 + (game.result.result >= 0 ? 20 : 0) + Math.max(0, game.result.result) * 10;
      const dailyBonus = alreadyCompleted ? 0 : 40;
      const totalEarned = gameXp + dailyBonus;
      const today = new Date().toISOString().slice(0, 10);
      awardGameXp(`sfida-${today}`, totalEarned);
      try { updateLastActivity(); } catch {}
      if (!alreadyCompleted) markDailyCompleted();
      // Mark bonus hand as available for today
      const bonusUsed = localStorage.getItem(`bq_bonus_used_${today}`) === "1";
      if (!bonusUsed) {
        localStorage.setItem(`bq_bonus_available_${today}`, "1");
        setTimeout(() => { setBonusArmed(true); setShowBonus(true); }, 1500);
      }
      // Save for AI analysis
      const parsed = parseContract(smazzata.contract);
      saveGameForAnalysis(smazzata.hands, game.gameState?.tricks || [], { level: parsed.level, suit: parsed.trumpSuit, declarer: smazzata.declarer }, game.result, { tipo: "sfida", chiave: today }, undefined, smazzata.bidding, smazzata.vulnerability);
      // Sync to Supabase
      saveGameResult({
        gameType: "sfida",
        score: totalEarned,
        details: {
          tricks: game.result.tricksMade,
          tricksNeeded: game.result.tricksNeeded,
          result: game.result.result,
          made: game.result.result >= 0,
          contract: smazzata.contract,
          date: today,
        },
      });
    }
  }, [game.phase, game.result, game.gameState?.tricks, alreadyCompleted, saveGameResult, play, smazzata.contract, smazzata.declarer, smazzata.hands, smazzata.bidding, smazzata.vulnerability]);

  const vinta = (game.result?.result ?? 0) >= 0;
  const punti = game.result ? 30 + (vinta ? 20 : 0) + Math.max(0, game.result.result) * 10 : 0;
  const bonusDisponibile = (() => {
    if (game.phase !== "finished") return false;
    try {
      const oggi = new Date().toISOString().slice(0, 10);
      return localStorage.getItem(`bq_bonus_available_${oggi}`) === "1" && localStorage.getItem(`bq_bonus_used_${oggi}`) !== "1";
    } catch {
      return false;
    }
  })();

  return (
    <>
      <PartitaAlTavolo
        game={game}
        mano={smazzata}
        soloUltima
        reclamo={false}
        indietro={() => router.push("/gioca")}
        etichettaIndietro={t("Torna ai giochi")}
        occhiello={`${t("Sfida del Giorno")}${alreadyCompleted ? ` · ${t("Completata")}` : ""} · ${t("Lezione")} ${getLessonDisplayNumber(smazzata.lesson)}`}
        titolo={t(smazzata.title)}
        inizio={t("Gioca la sfida")}
        prima={
          <>
            <ConsiglioPrima testo={commento} />
            {!alreadyCompleted && (
              <p className="text-center text-sm font-semibold">{t("Oggi vale {n} {punti} in più", { n: 40, punti: profile.xpLabel })}</p>
            )}
          </>
        }
        azioniFine={[
          bonusDisponibile
            ? { etichetta: t("Mano Bonus 2x"), onClick: () => { setBonusArmed(true); setShowBonus(true); } }
            : { etichetta: t("Altri giochi"), onClick: () => router.push("/gioca") },
          { etichetta: t("Rigioca"), onClick: () => { xpSaved.current = false; game.startGame(); } },
        ]}
        notaFine={
          game.result && (
            <PuntiMano
              punti={punti + (alreadyCompleted ? 0 : 40)}
              nome={profile.xpLabel}
              stelle={stelleDi(game.result.result)}
            />
          )
        }
      >
        {game.result && (
          <>
            <CelebrationCombo trigger={showCelebration} type={vinta ? (game.result.result >= 2 ? "epic" : "medium") : "small"} />
            <DopoLaMano contratto={smazzata.contract} risultato={game.result} stelle={stelleDi(game.result.result)} />
          </>
        )}
      </PartitaAlTavolo>
      {bonusArmed && (
        <BonusHandModal
          open={showBonus}
          onOpenChange={setShowBonus}
          onPlay={() => {
            localStorage.setItem("bq_bonus_mode", "1");
            router.push("/gioca/smazzata");
          }}
        />
      )}
    </>
  );
}
