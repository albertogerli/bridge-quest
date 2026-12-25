"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import {
  type Card,
  type Position,
  type GameState,
  type TrickPlay,
  createGame,
  playCard,
  getValidCards,
  getResult,
  claimTricks,
  partnerOf,
  partnershipOf,
} from "@/lib/bridge-engine";
import { preseDelDichiarante } from "@/lib/dds-table";
import { useSounds } from "@/hooks/use-sounds";
import type { Vulnerability, BiddingData } from "@/lib/catalog";
import { checkBenHealth, benPlay } from "@/lib/ben-client";
import { misuraMano } from "@/lib/misura-mani";
import { reportError } from "@/lib/report-error";
import { leggiManoInCorso, salvaManoInCorso, scordaManoInCorso, firmaMano } from "@/lib/mano-in-corso";
import { leggiPreferenza } from "@/lib/preferenze-gioco";
import { useT } from "@/contexts/traduzioni-provider";
import {
  getAILevel,
  tagliaLaPresaDelCompagno,
  aiSelectRobotCard,
  type AILevel,
} from "@/lib/ai-difficulty";

/**
 * Selection used when BEN is not available (or failed): the robot that
 * samples the hidden cards (robot-pimc.ts), heuristic as last resort.
 */
async function selectAiCard(
  state: GameState,
  position: Position,
  level: AILevel
): Promise<Card> {
  return aiSelectRobotCard(state, position, level);
}

export type GamePhase = "ready" | "playing" | "trick-complete" | "finished";

export type ClaimStatus = null | "checking" | "rejected";

export interface BridgeGameHook {
  gameState: GameState | null;
  phase: GamePhase;
  validCards: Card[];
  lastTrick: TrickPlay[] | null;
  message: string;
  startGame: () => void;
  handleCardPlay: (card: Card) => void;
  result: ReturnType<typeof getResult> | null;
  isPlayerTurn: boolean;
  highlightedCards: Card[];
  benAvailable: boolean | null; // null = checking, true/false = result
  aiLevel: AILevel;
  /** Claim: "reclama le prese" — validated double-dummy before acceptance */
  canClaim: boolean;
  claimStatus: ClaimStatus;
  requestClaim: () => Promise<boolean>;
  /** Undo (didactic): take back the last card played by the human */
  canUndo: boolean;
  undoLastPlay: () => void;
  /** C'è questa stessa mano lasciata a metà su questo dispositivo. */
  ripresa: boolean;
  riprendi: () => void;
}

interface GameConfig {
  hands: Record<Position, Card[]>;
  contract: string;
  declarer: Position;
  playerPositions: Position[]; // positions the human controls (e.g. ["north", "south"])
  openingLead?: Card;
  // BEN integration fields
  dealer?: Position;
  vulnerability?: Vulnerability;
  bidding?: BiddingData;
  /** Enable the didactic undo (practice modes only — never challenges/tournaments) */
  allowUndo?: boolean;
  /** Enable claiming remaining tricks (default true; declarer side only) */
  allowClaim?: boolean;
}

/**
 * Max remaining tricks for showing the claim button. The claim is verified
 * exactly by the WebAssembly solver at any size; the old TypeScript solver
 * only solved up to six cards a hand, hence the former limit of 8.
 */
const CLAIM_MAX_REMAINING = 13;

const AI_DELAY = 600; // ms delay for AI plays (used when BEN not available)
const BEN_DELAY = 100; // ms delay before BEN call (BEN adds its own latency)
const TRICK_CLEAR_DELAY = 1000; // ms to show completed trick

/** «Velocità animazioni» delle impostazioni, applicata alle attese del tavolo. */
export const aTempo = (ms: number) => ms * { veloce: 0.55, normale: 1, lento: 1.6 }[leggiPreferenza("ritmo")];

export function useBridgeGame(config: GameConfig): BridgeGameHook {
  const [gameState, setGameState] = useState<GameState | null>(null);
  /**
   * Lo stato corrente, leggibile dai timer.
   *
   * Serve perché le giocate dell'AI partono da uno stato CATTURATO quando il
   * timer è stato armato: fra l'armamento e lo scatto quello stato può essere
   * già superato — il cane da guardia e il timer dell'AI possono scattare
   * insieme, e i due partono dalla stessa fotografia. Il secondo dei due
   * riuscirebbe (dalla sua fotografia è ancora il suo turno) e sovrascriverebbe
   * la giocata del primo, lasciando nella storia due carte per un solo turno.
   * Da lì la storia non corrisponde più allo stato, e chi la rigioca —
   * l'annulla — trova un turno che non torna.
   */
  const gameStateRef = useRef<GameState | null>(null);
  const [phase, setPhase] = useState<GamePhase>("ready");
  const [lastTrick, setLastTrick] = useState<TrickPlay[] | null>(null);
  const [message, setMessage] = useState(MESSAGGIO_INIZIALE);
  const [highlightedCards, setHighlightedCards] = useState<Card[]>([]);
  const [benAvailable, setBenAvailable] = useState<boolean | null>(null);
  const [aiLevel, setAiLevel] = useState<AILevel>(() => getAILevel());
  const [claimStatus, setClaimStatus] = useState<ClaimStatus>(null);

  const { playSound } = useSounds();
  const t = useT();
  useEffect(() => {
    tradFrase = t;
  }, [t]);

  const aiTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const trickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const claimTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  // Full play history (for undo): every card in play order
  const historyRef = useRef<TrickPlay[]>([]);
  const configRef = useRef(config);
  configRef.current = config;

  const isPlayerPosition = useCallback(
    (pos: Position) => config.playerPositions.includes(pos),
    [config.playerPositions]
  );

  const isPlayerTurn =
    gameState !== null &&
    phase === "playing" &&
    isPlayerPosition(gameState.currentPlayer);

  const validCards =
    gameState && isPlayerTurn
      ? getValidCards(
          gameState.hands[gameState.currentPlayer],
          gameState.currentTrick
        )
      : [];

  // Calculate result when finished
  const result = gameState?.phase === "finished" ? getResult(gameState) : null;

  // Check BEN availability on mount
  useEffect(() => {
    checkBenHealth().then((res) => setBenAvailable(res.available));
  }, []);

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
      if (trickTimerRef.current) clearTimeout(trickTimerRef.current);
      if (claimTimerRef.current) clearTimeout(claimTimerRef.current);
      // eslint-disable-next-line react-hooks/exhaustive-deps -- cleanup solo allo smontaggio: deve leggere il valore corrente del ref (abort), non una copia catturata al mount
      if (abortRef.current) abortRef.current.abort();
    };
  }, []);

  const executePlay = useCallback(
    (state: GameState, position: Position, card: Card) => {
      try {
        // Se lo stato di partenza non è più quello corrente, questa giocata
        // arriva da un timer superato: applicarla riscriverebbe indietro la
        // partita. Si lascia cadere, che è esattamente quello che si vuole.
        if (gameStateRef.current && gameStateRef.current !== state) return;

        const newState = playCard(state, position, card);
        historyRef.current = [...historyRef.current, { position, card }];
        if (newState.phase === "finished") scordaManoInCorso();
        else salvaManoInCorso(firmaMano(configRef.current), historyRef.current);
        gameStateRef.current = newState;
        setGameState(newState);

        // La carta si sente quando tocca il panno, non quando parte.
        playSound("cardPlay", 0.13);

        // Check if trick just completed
        if (newState.currentTrick.length === 0 && state.currentTrick.length === 3) {
          const completedTrick = newState.tricks[newState.tricks.length - 1];
          setLastTrick(completedTrick.plays);

          // Sound: trick won or lost (from the human side's perspective —
          // the declarer's, except when the human defends)
          if (completedTrick.winner) {
            const winnerSide = partnershipOf(completedTrick.winner);
            const humanSide = partnershipOf(configRef.current.playerPositions[0] ?? configRef.current.declarer);
            // Insieme alla carta vincente che si accende (.carta-vincente).
            playSound(winnerSide === humanSide ? "trickWon" : "trickLost", 0.36);
          }

          if (newState.phase === "finished") {
            const res = getResult(newState);
            // Mostra prima la 13ª presa completa (4 carte) come per tutte le altre,
            // poi passa a "finished". Senza questa pausa la 52ª carta non si vede.
            setPhase("trick-complete");
            setMessage(tradFrase("Ultima presa..."));
            trickTimerRef.current = setTimeout(() => {
              setLastTrick(null);
              if (res.result >= 0) {
                setMessage(
                  res.result === 0
                    ? tradFrase("Contratto mantenuto! {n} prese.", { n: res.tricksMade })
                    : tradFrase("Contratto fatto con {n} presa/e in più!", { n: res.result })
                );
              } else {
                setMessage(
                  tradFrase("Contratto caduto di {down}. Prese: {made}/{needed}", { down: Math.abs(res.result), made: res.tricksMade, needed: res.tricksNeeded })
                );
              }
              setPhase("finished");
            }, aTempo(TRICK_CLEAR_DELAY));
            return;
          }

          // Brief pause to show trick, then clear
          setPhase("trick-complete");
          setMessage(tradFrase("Presa a {seat}", { seat: positionName(completedTrick.winner ?? newState.currentPlayer) }));
          trickTimerRef.current = setTimeout(() => {
            setLastTrick(null);
            setPhase("playing");
            setHighlightedCards([]);

            // Update message for new trick
            const leader = newState.currentPlayer;
            if (isPlayerPosition(leader)) {
              const isDummyTurn = leader === partnerOf(configRef.current.declarer);
              setMessage(isDummyTurn
                ? tradFrase("Gioca dal morto ({seat}).", { seat: positionName(leader) })
                : tradFrase("È il tuo turno. Scegli una carta da giocare.")
              );
            } else {
              setMessage(tradFrase("{seat} sta giocando...", { seat: positionName(leader) }));
            }
          }, aTempo(TRICK_CLEAR_DELAY));
        } else {
          // Trick ongoing
          const next = newState.currentPlayer;
          if (isPlayerPosition(next) && newState.phase !== "finished") {
            const valid = getValidCards(
              newState.hands[next],
              newState.currentTrick
            );
            setHighlightedCards(valid);
            const isDummyTurn = next === partnerOf(configRef.current.declarer);
            setMessage(isDummyTurn
              ? tradFrase("Gioca dal morto ({seat}).", { seat: positionName(next) })
              : tradFrase("Scegli una carta da giocare.")
            );
          } else {
            setHighlightedCards([]);
            setMessage(tradFrase("{seat} sta giocando...", { seat: positionName(newState.currentPlayer) }));
          }
        }
      } catch (err) {
        console.error("Play error:", err);
        setMessage(tradFrase("Mossa non valida. Riprova."));
      }
    },
    [isPlayerPosition, playSound]
  );

  // AI auto-play logic (with BEN integration)
  useEffect(() => {
    if (!gameState || phase !== "playing") return;
    if (isPlayerPosition(gameState.currentPlayer)) return;
    if (gameState.phase === "finished") return;

    const currentState = gameState;
    const currentPlayer = gameState.currentPlayer;
    const cfg = configRef.current;
    const currentAiLevel = getAILevel();
    const useBen = benAvailable === true && currentAiLevel === "esperto";

    // For didactic smazzate: use specified opening lead if available AND valid
    const isOpeningLead =
      currentState.tricks.length === 0 && currentState.currentTrick.length === 0;
    if (isOpeningLead && cfg.openingLead) {
      const leaderHand = currentState.hands[currentPlayer];
      const hasCard = leaderHand.some(
        (c) => c.suit === cfg.openingLead!.suit && c.rank === cfg.openingLead!.rank
      );
      if (hasCard) {
        aiTimerRef.current = setTimeout(() => {
          executePlay(currentState, currentPlayer, cfg.openingLead!);
        }, aTempo(AI_DELAY));
        return () => {
          if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
        };
      }
      // Opening lead card not in leader's hand — fall through to AI selection
    }

    // AI's turn
    const delay = useBen ? BEN_DELAY : aTempo(AI_DELAY);
    aiTimerRef.current = setTimeout(async () => {
      try {
        let aiCard: Card;

        if (useBen && cfg.dealer && cfg.vulnerability !== undefined) {
          try {
            const response = await benPlay({
              gameState: currentState,
              position: currentPlayer,
              dealer: cfg.dealer,
              vulnerability: cfg.vulnerability,
              bidding: cfg.bidding,
            });

            if (!response.fallback && response.card) {
              // Tagliare la presa che il compagno sta vincendo vuole un
              // motivo: se BEN lo propone, decide il robot che conta le prese.
              aiCard = tagliaLaPresaDelCompagno(currentState, currentPlayer, response.card)
                ? await selectAiCard(currentState, currentPlayer, currentAiLevel)
                : response.card;
            } else {
              aiCard = await selectAiCard(currentState, currentPlayer, currentAiLevel);
            }
          } catch {
            aiCard = await selectAiCard(currentState, currentPlayer, currentAiLevel);
            setBenAvailable(false); // Stop trying after failure
          }
        } else {
          aiCard = await selectAiCard(currentState, currentPlayer, currentAiLevel);
        }

        executePlay(currentState, currentPlayer, aiCard);
      } catch (err) {
        console.error("AI play error:", err);
        // Fallback: play any valid card to avoid freezing
        try {
          const hand = currentState.hands[currentPlayer];
          const valid = getValidCards(hand, currentState.currentTrick);
          if (valid.length > 0) {
            executePlay(currentState, currentPlayer, valid[0]);
          }
        } catch (fallbackErr) {
          console.error("AI fallback also failed:", fallbackErr);
          setMessage(tradFrase("Errore AI. Tocca per riprovare."));
        }
      }
    }, delay);

    return () => {
      if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState?.currentPlayer, gameState?.currentTrick.length, phase]);

  // Watchdog: recover from stuck states (AI didn't play within 5s, or trick-complete stuck)
  useEffect(() => {
    if (!gameState || gameState.phase === "finished") return;

    const watchdog = setTimeout(() => {
      // If stuck in trick-complete, force transition to playing
      if (phase === "trick-complete") {
        console.warn("Watchdog: trick-complete stuck, forcing playing");
        setLastTrick(null);
        setPhase("playing");
        setHighlightedCards([]);
        return;
      }
      // If AI should play but hasn't, retry
      if (phase === "playing" && !isPlayerPosition(gameState.currentPlayer)) {
        console.warn("Watchdog: AI stuck, forcing play for", gameState.currentPlayer);
        try {
          const hand = gameState.hands[gameState.currentPlayer];
          const valid = getValidCards(hand, gameState.currentTrick);
          if (valid.length > 0) {
            executePlay(gameState, gameState.currentPlayer, valid[0]);
          }
        } catch (err) {
          console.error("Watchdog recovery failed:", err);
        }
      }
    }, 5000);

    return () => clearTimeout(watchdog);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState?.currentPlayer, gameState?.currentTrick.length, phase]);

  useEffect(() => {
    if (phase === "finished") misuraMano("finita");
  }, [phase]);

  const startGame = useCallback(() => {
    const state = createGame(
      config.hands,
      config.contract,
      config.declarer,
      config.openingLead
    );

    historyRef.current = [];
    scordaManoInCorso();
    setRipresa(null);
    misuraMano("iniziata");
    gameStateRef.current = state;
    setClaimStatus(null);
    setGameState(state);
    setPhase("playing");
    setLastTrick(null);
    setHighlightedCards([]);

    // Re-read AI level and re-check BEN on new game start
    setAiLevel(getAILevel());
    checkBenHealth().then((res) => setBenAvailable(res.available));

    const leader = state.currentPlayer;
    if (isPlayerPosition(leader)) {
      const isDummyTurn = leader === partnerOf(config.declarer);
      setMessage(isDummyTurn
        ? tradFrase("Gioca dal morto ({seat}).", { seat: positionName(leader) })
        : tradFrase("Sei il primo a giocare. Scegli una carta.")
      );
      setHighlightedCards(
        getValidCards(state.hands[leader], state.currentTrick)
      );
    } else {
      setMessage(tradFrase("{seat} attacca...", { seat: positionName(leader) }));
    }
  }, [config, isPlayerPosition]);

  /**
   * Chi esce a metà mano — una telefonata, l'uscita toccata per sbaglio —
   * ritrova la mano dov'era. Si rigioca la storia salvata, come fa l'annulla;
   * se non torna, la si scorda e si parte da capo.
   */
  const [ripresa, setRipresa] = useState<TrickPlay[] | null>(null);
  const firma = firmaMano(config);
  useEffect(() => {
    setRipresa(leggiManoInCorso(firma));
  }, [firma]);
  const riprendi = useCallback(() => {
    const cfg = configRef.current;
    if (!ripresa) return startGame();
    let state: GameState;
    try {
      state = createGame(cfg.hands, cfg.contract, cfg.declarer, cfg.openingLead);
      for (const play of ripresa) state = playCard(state, play.position, play.card);
    } catch (err) {
      reportError("bridge-game:riprendi", err);
      return startGame();
    }
    historyRef.current = ripresa;
    misuraMano("ripresa");
    gameStateRef.current = state;
    setRipresa(null);
    setClaimStatus(null);
    setGameState(state);
    setLastTrick(null);
    setPhase("playing");
    setAiLevel(getAILevel());
    const next = state.currentPlayer;
    const tocca = isPlayerPosition(next);
    setHighlightedCards(tocca ? getValidCards(state.hands[next], state.currentTrick) : []);
    setMessage(tocca ? tradFrase("Scegli una carta da giocare.") : tradFrase("{seat} sta giocando...", { seat: positionName(next) }));
  }, [ripresa, startGame, isPlayerPosition]);

  const handleCardPlay = useCallback(
    (card: Card) => {
      if (!gameState || phase !== "playing") return;
      if (claimStatus === "checking") return;
      if (!isPlayerPosition(gameState.currentPlayer)) return;

      executePlay(gameState, gameState.currentPlayer, card);
    },
    [gameState, phase, claimStatus, isPlayerPosition, executePlay]
  );

  // ── Claim: reclama le prese rimanenti (validato double-dummy) ──
  const remainingTricks = gameState
    ? Math.max(
        gameState.hands.north.length,
        gameState.hands.south.length,
        gameState.hands.east.length,
        gameState.hands.west.length
      )
    : 0;

  const canClaim =
    gameState !== null &&
    phase === "playing" &&
    claimStatus !== "checking" &&
    config.allowClaim !== false &&
    gameState.currentTrick.length === 0 &&
    isPlayerTurn &&
    config.playerPositions.includes(config.declarer) &&
    remainingTricks >= 1 &&
    remainingTricks <= CLAIM_MAX_REMAINING;

  const requestClaim = useCallback(async (): Promise<boolean> => {
    const state = gameState;
    if (!state || phase !== "playing" || claimStatus === "checking") return false;
    if (state.currentTrick.length > 0) return false;
    if (!isPlayerPosition(state.currentPlayer)) return false;

    const cfg = configRef.current;
    if (cfg.allowClaim === false) return false;
    if (!cfg.playerPositions.includes(cfg.declarer)) return false;

    const remaining = state.hands[state.currentPlayer].length;
    if (remaining < 1) return false;

    setClaimStatus("checking");
    setMessage(tradFrase("Verifica del reclamo…"));

    let fattibili: number | null = null;
    try {
      fattibili = await preseDelDichiarante(state.hands, state.trumpSuit, state.declarer, state.currentPlayer);
    } catch (err) {
      reportError("reclamo:dds", err);
    }

    if (fattibili !== null && fattibili >= remaining) {
      // Claim accepted: all remaining tricks to declarer's side
      if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
      if (trickTimerRef.current) clearTimeout(trickTimerRef.current);

      scordaManoInCorso();
      const claimed = claimTricks(state, partnershipOf(state.declarer));
      setGameState(claimed);
      setLastTrick(null);
      setHighlightedCards([]);
      setClaimStatus(null);

      const res = getResult(claimed);
      playSound("trickWon");
      if (res.result >= 0) {
        setMessage(
          res.result === 0
            ? tradFrase("Reclamo accettato! Contratto mantenuto: {n} prese.", { n: res.tricksMade })
            : tradFrase("Reclamo accettato! Contratto fatto con {n} presa/e in più.", { n: res.result })
        );
      } else {
        setMessage(tradFrase("Reclamo accettato. Prese: {made}/{needed}", { made: res.tricksMade, needed: res.tricksNeeded }));
      }
      setPhase("finished");
      return true;
    }

    // Claim rejected
    setClaimStatus("rejected");
    setMessage(
      fattibili === null
        ? tradFrase("Non è stato possibile verificare il reclamo: continua a giocare.")
        : // Le prese che la difesa fa con il suo miglior gioco: diceva sempre
          // «ancora una presa» anche quando erano di più (Trevissoi, 29/10/2026).
          remaining - fattibili === 1
          ? tradFrase("Reclamo rifiutato: con il loro miglior gioco gli avversari fanno ancora una presa.")
          : tradFrase("Reclamo rifiutato: con il loro miglior gioco gli avversari fanno ancora {n} prese.", {
              n: remaining - fattibili,
            })
    );
    if (claimTimerRef.current) clearTimeout(claimTimerRef.current);
    // Abbastanza a lungo da leggerlo: tre secondi sparivano prima.
    claimTimerRef.current = setTimeout(() => setClaimStatus(null), 8000);
    return false;
  }, [gameState, phase, claimStatus, isPlayerPosition, playSound]);

  // ── Undo didattico: ritira l'ultima carta giocata dal giocatore ──
  const canUndo =
    config.allowUndo === true &&
    (phase === "playing" || phase === "trick-complete") &&
    claimStatus !== "checking" &&
    historyRef.current.some(p => isPlayerPosition(p.position));

  const undoLastPlay = useCallback(() => {
    const cfg = configRef.current;
    if (cfg.allowUndo !== true) return;
    if (phase !== "playing" && phase !== "trick-complete") return;

    // Rewind to just before the human's last card (undoing later AI plays too)
    const hist = historyRef.current;
    let idx = hist.length - 1;
    while (idx >= 0 && !isPlayerPosition(hist[idx].position)) idx--;
    if (idx < 0) return;

    const newHist = hist.slice(0, idx);

    /**
     * Si ricostruisce rigiocando dall'inizio — ed è l'unico posto in cui una
     * storia incoerente diventa un'eccezione.
     *
     * Non deve MAI uscire da qui un errore: `playCard` lancia quando il turno
     * non torna, e in produzione (15/08/2026, /gioca/smazzata) quell'eccezione
     * è arrivata non gestita fino al browser, rompendo la pagina a chi voleva
     * solo ritirare una carta. La causa era a monte ed è stata corretta, ma
     * una ricostruzione che può fallire va comunque protetta: davanti a una
     * storia che non torna si rinuncia all'annulla e si lascia la partita
     * dov'è, che è il danno minore.
     */
    let state: GameState;
    try {
      state = createGame(cfg.hands, cfg.contract, cfg.declarer, cfg.openingLead);
      for (const play of newHist) {
        state = playCard(state, play.position, play.card);
      }
    } catch (err) {
      reportError("bridge-game:annulla", err);
      setMessage(tradFrase("Non è stato possibile ritirare la carta. La partita continua da qui."));
      return;
    }
    historyRef.current = newHist;

    if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
    if (trickTimerRef.current) clearTimeout(trickTimerRef.current);

    gameStateRef.current = state;
    setGameState(state);
    setLastTrick(null);
    setClaimStatus(null);
    setPhase("playing");
    setHighlightedCards(
      getValidCards(state.hands[state.currentPlayer], state.currentTrick)
    );
    setMessage(tradFrase("Carta ritirata. Scegli di nuovo."));
  }, [phase, isPlayerPosition]);

  return {
    gameState,
    phase,
    validCards,
    lastTrick,
    // Il messaggio iniziale nasce in italiano nello stato: lo si traduce qui, gli
    // altri sono già tradotti nel momento in cui vengono scritti.
    message: message === MESSAGGIO_INIZIALE ? t(MESSAGGIO_INIZIALE) : message,
    startGame,
    handleCardPlay,
    result,
    isPlayerTurn,
    highlightedCards,
    benAvailable,
    aiLevel,
    canClaim,
    claimStatus,
    requestClaim,
    canUndo,
    undoLastPlay,
    ripresa: ripresa !== null,
    riprendi,
  };
}

// Il nome vero del posto. Il tavolo (`BridgeTable ancora=…`) scrive i nomi veri,
// e un messaggio che dice «Gioca dal morto (Nord)» sopra un tavolo che scrive
// «SUD · MORTO» fa credere all'allievo di aver sbagliato posto.
const MESSAGGIO_INIZIALE = "Preparazione della mano…";

// I messaggi di turno vengono scritti dentro callback che non si rifanno a ogni
// cambio di lingua: la traduzione corrente sta qui, aggiornata dall'hook.
let tradFrase: (frase: string, valori?: Record<string, string | number>) => string = (frase, valori) =>
  valori ? frase.replace(/\{(\w+)\}/g, (_, k) => String(valori[k] ?? `{${k}}`)) : frase;

function positionName(pos: Position): string {
  const names: Record<Position, string> = {
    north: "Nord",
    south: "Sud",
    east: "Est",
    west: "Ovest",
  };
  return tradFrase(names[pos]);
}
