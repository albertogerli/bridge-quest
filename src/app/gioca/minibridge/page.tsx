"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "@/hooks/use-router-lingua";
import { PartitaAlTavolo } from "@/components/bridge/partita-al-tavolo";
import { ScenaPanno } from "@/components/bridge/scena-panno";
import { TestoSemi } from "@/components/bridge/testo-semi";
import { Ventaglio } from "@/components/bridge/ventaglio";
import { ReferenceCardsButton } from "@/components/bridge/reference-cards";
import { useBridgeGame } from "@/hooks/use-bridge-game";
import { WBF_DEALS, type WbfDeal } from "@/data/wbf-deals";
import {
  analyzeDeal,
  suggestStrain,
  strainChoices,
  buildContract,
  type Strain,
  type DealAnalysis,
} from "@/lib/minibridge";
import { scoreContract } from "@/lib/scoring";
import { parseContract, getDummy, type Position } from "@/lib/bridge-engine";
import { useSound } from "@/hooks/use-sound";
import { awardPracticeXp } from "@/lib/xp-utils";
import { useGameResults } from "@/hooks/use-game-results";
import { useSchermoPieno } from "@/hooks/use-schermo-pieno";
import { ordinaManoAlternata } from "@/lib/ordine-semi";
import { useT } from "@/contexts/traduzioni-provider";
import { useContrattoLeggibile } from "@/hooks/use-contratto-leggibile";
import { useTestoSA } from "@/hooks/use-testo-sa";

type Role = "declare" | "defend";
type Step = "annuncio" | "play";

const POS_LABEL: Record<Position, string> = {
  north: "Nord", south: "Tu", east: "Est", west: "Ovest",
};
const SIMBOLO: Record<string, string> = { spade: "♠", heart: "♥", diamond: "♦", club: "♣" };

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
  const [prepared, setPrepared] = useState<Prepared | null>(null);
  const [step, setStep] = useState<Step>("annuncio");
  const [chosenContract, setChosenContract] = useState<string | null>(null);
  const [chosenStrain, setChosenStrain] = useState<Strain | null>(null);
  const [round, setRound] = useState(0);

  function newDeal() {
    const deal = WBF_DEALS[Math.floor(Math.random() * WBF_DEALS.length)];
    setPrepared(prepare(deal));
    setChosenContract(null);
    setChosenStrain(null);
    setStep("annuncio");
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

  const { analysis, deal } = prepared;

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

  const esci = () => router.push("/gioca");

  return step === "play" && chosenContract && chosenStrain ? (
    <PlayStep key={round} prepared={prepared} contract={chosenContract} strain={chosenStrain} review={deal.review} onNext={newDeal} onExit={esci} />
  ) : (
    <Annuncio key={round} prepared={prepared} onDeclare={chooseStrain} onDefend={startAsDefender} onExit={esci} />
  );
}

/**
 * I punti annunciati, chi gioca e quale contratto: tutto su un panno solo.
 *
 * Erano due schermate con quattro riquadri di numeri e la mano scritta a
 * righe. I passi del metodo ci sono ancora tutti e nell'ordine giusto — ogni
 * posto dice i suoi punti, la linea che ne ha di più gioca, la tabella delle
 * decisioni dice quante prese — ma si leggono insieme, dall'alto in basso.
 */
function Annuncio({ prepared, onDeclare, onDefend, onExit }: {
  prepared: Prepared;
  onDeclare: (s: Strain) => void;
  onDefend: () => void;
  onExit: () => void;
}) {
  const contrattoLeggibile = useContrattoLeggibile();
  const t = useT();
  const pieno = useSchermoPieno();
  const { analysis, role, deal, declarer } = prepared;
  const giochiTu = role === "declare";
  const consigliato = suggestStrain(analysis.fits, analysis.expectedTricks);
  const punti = (posto: Position) => (
    <div className={`min-w-20 justify-self-center rounded-xl px-3 py-1.5 text-center ${posto === declarer ? "bg-[#ffd873] text-[#17212b]" : "bg-black/25"}`}>
      <p className="text-sm font-semibold">{t(POS_LABEL[posto])}</p>
      <p className="font-display text-2xl font-bold leading-tight tabular-nums">{analysis.hcp[posto]}</p>
    </div>
  );

  return (
    <ScenaPanno
      indietro={onExit}
      etichettaIndietro={t("Torna ai giochi")}
      etichetta={t("MiniBridge")}
      occhiello={t("MiniBridge")}
      titolo={giochiTu ? t("Scegli il contratto") : t("Tocca a te difendere")}
      destra={<ReferenceCardsButton className="min-h-11 shrink-0 border-current/40 bg-transparent text-current" />}
      panno={
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden py-3">
          <div className="my-auto grid grid-cols-[minmax(0,1fr)] gap-3 text-center">
            <p className="px-4 text-base text-white/85">{t("Ognuno dice i suoi punti: Asso 4, Re 3, Donna 2, Fante 1.")}</p>
            <div className="mx-auto grid w-full max-w-xs grid-cols-3 items-center gap-y-1">
              <span />{punti("north")}<span />
              {punti("west")}<span />{punti("east")}
              <span />{punti("south")}<span />
            </div>
            <Ventaglio carte={ordinaManoAlternata(deal.hands.south)} larghezza={pieno ? 68 : 84} etichetta={t("Le tue carte")} />
            <h2 className="text-balance px-4 font-display text-xl font-bold leading-snug">
              {giochiTu
                ? t("Voi {n} punti, loro {m}: giochi tu", { n: analysis.partnershipHcp.ns, m: analysis.partnershipHcp.ew })
                : t("Loro {m} punti, voi {n}: giocano loro", { n: analysis.partnershipHcp.ns, m: analysis.partnershipHcp.ew })}
            </h2>
            <p className="text-balance px-4 text-base text-white/90">
              {giochiTu ? (
                <>
                  {t("Con questi punti si puntano {n} prese.", { n: analysis.expectedTricks })}{" "}
                  {analysis.fits.length > 0 && (
                    <TestoSemi panno testo={t("Insieme avete {colori}.", { colori: analysis.fits.map((f) => `${f.count} ${SIMBOLO[f.suit]}`).join(", ") })} />
                  )}
                </>
              ) : (
                <TestoSemi panno testo={t("Giocano {contratto}. Il tuo obiettivo: farli cadere.", { contratto: contrattoLeggibile(buildContract(analysis.expectedTricks, consigliato)) })} />
              )}
            </p>
          </div>
        </div>
      }
      piede={giochiTu && (
        <div className="mx-auto grid w-full max-w-md grid-cols-2 gap-2">
          {strainChoices(analysis.fits).map((strain, _, tutte) => (
            <button
              key={strain}
              type="button"
              onClick={() => onDeclare(strain)}
              className={`flex min-h-14 items-center justify-center gap-2 rounded-xl border px-3 text-lg font-bold active:scale-[0.97] ${
                strain === consigliato ? "border-transparent bg-primary text-primary-foreground [&_span]:!text-primary-foreground" : "border-border bg-card text-foreground"
              } ${tutte.length % 2 && strain === tutte[tutte.length - 1] ? "col-span-2" : ""}`}
            >
              <TestoSemi testo={contrattoLeggibile(buildContract(analysis.expectedTricks, strain))} />
              {strain === consigliato && <span className="text-sm font-semibold">{t("consigliato")}</span>}
            </button>
          ))}
        </div>
      )}
      azioni={!giochiTu && [{ etichetta: t("Inizia a difendere"), onClick: onDefend }]}
    />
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

  // Il contratto è appena stato scelto: la mano comincia, senza un altro tasto.
  const { startGame } = game;
  const cominciata = useRef(false);
  useEffect(() => {
    if (cominciata.current) return;
    cominciata.current = true;
    startGame();
  }, [startGame]);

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
