"use client";

import { useState, useEffect, useRef, useCallback, useMemo, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useRouter } from "@/hooks/use-router-lingua";
import { Button } from "@/components/ui/button";
import { PartitaAlTavolo } from "@/components/bridge/partita-al-tavolo";
import { PuntiMano } from "@/components/bridge/fine-mano";
import { useBridgeGame } from "@/hooks/use-bridge-game";
import type { Position, Card } from "@/lib/bridge-engine";
import { parseContract, toGamePosition } from "@/lib/bridge-engine";
import { useProfile } from "@/hooks/use-profile";
import { awardGameXp } from "@/lib/xp-utils";
import { generateSeed, dealFromSeed, encodeChallengeUrl } from "@/lib/hand-encoder";
import { useT } from "@/contexts/traduzioni-provider";
import { useGameResults } from "@/hooks/use-game-results";
import { calcTableAndPar, type DdsTable } from "@/lib/dds-table";
import { contrattoDallaMano } from "@/lib/contratto-sfida";
import { calculateRawScore, type SuitChar } from "@/lib/bridge-scoring";
import { reportError } from "@/lib/report-error";

// ──────────────────────────────────────────────
// localStorage challenge results
// ──────────────────────────────────────────────

interface ChallengeResult {
  myTricks: number;
  myScore: number;
  timestamp: number;
}

type ChallengeResults = Record<string, ChallengeResult>;

function getChallengeResults(): ChallengeResults {
  try {
    const raw = localStorage.getItem("bq_challenge_results");
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveChallengeResult(seed: string, tricks: number, score: number) {
  try {
    const results = getChallengeResults();
    results[seed] = {
      myTricks: tricks,
      myScore: score,
      timestamp: Date.now(),
    };
    localStorage.setItem("bq_challenge_results", JSON.stringify(results));
  } catch {}
}

// ──────────────────────────────────────────────
// Main page content
// ──────────────────────────────────────────────

function SfidaLinkContent() {
  const t = useT();
  const searchParams = useSearchParams();
  const router = useRouter();
  const seedParam = searchParams.get("s");
  const profile = useProfile();
  const { saveGameResult } = useGameResults();
  const xpSaved = useRef(false);

  // State
  const [mode, setMode] = useState<"create" | "challenge" | "playing-create" | "playing-challenge" | "finished">("create");
  const [seed, setSeed] = useState<string | null>(null);
  const [deal, setDeal] = useState<ReturnType<typeof dealFromSeed> | null>(null);
  const [copied, setCopied] = useState(false);
  const [creatorResult, setCreatorResult] = useState<ChallengeResult | null>(null);

  const [giro, setGiro] = useState(0);

  // Determine mode on mount
  useEffect(() => {
    if (seedParam) {
      // Challenge mode: seed provided in URL
      // eslint-disable-next-line react-hooks/set-state-in-effect -- inizializzazione da parametro URL al mount (client-only, generazione deal dal seed)
      setSeed(seedParam);
      setDeal(dealFromSeed(seedParam));
      setMode("challenge");
      setCreatorResult(getChallengeResults()[seedParam] ?? null);
    } else {
      const newSeed = generateSeed();
      setSeed(newSeed);
      setDeal(dealFromSeed(newSeed));
      setMode("create");
      setCreatorResult(null);
    }
  }, [seedParam, giro]);

  // Da una sfida creata l'indirizzo è già questo: `push` non cambierebbe niente,
  // e «Nuova Sfida» restava ferma. Si pesca un altro seme.
  const nuovaSfida = () => {
    if (seedParam) router.push("/gioca/sfida-link");
    setGiro((n) => n + 1);
  };

  // Il contratto viene dalle CARTE, come nella sfida IMP: fino al 26/11/2026
  // era sempre 3SA, anche su mani da 15 punti in linea o con un colore lungo
  // degli avversari. Sud resta il dichiarante (la pagina mostra la sua mano):
  // si sceglie il miglior contratto che Sud può giocare. È deterministico
  // (doppio morto sul seme), quindi chi crea e chi accetta giocano lo stesso.
  const [contrattoCalcolato, setContrattoCalcolato] = useState<{ seed: string; contract: string } | null>(null);
  const declarer: Position = "south";
  const dummyGamePos = toGamePosition("north", declarer);

  // Create hands for game
  const hands = useMemo(() => {
    if (!deal) return null;
    return {
      north: deal.north as Card[],
      east: deal.east as Card[],
      south: deal.south as Card[],
      west: deal.west as Card[],
    };
  }, [deal]);

  useEffect(() => {
    if (!hands || !seed) return;
    let vivo = true;
    calcTableAndPar(hands, "south", "none")
      .then(({ table }) => {
        if (!vivo) return;
        // Solo le prese di Sud: si copia la sua colonna su Nord, così
        // `contrattoDallaMano` non sceglie Nord come dichiarante.
        const soloSud: DdsTable = { tricks: { ...table.tricks } };
        for (const k of Object.keys(soloSud.tricks) as (keyof DdsTable["tricks"])[]) {
          soloSud.tricks[k] = { ...table.tricks[k], north: table.tricks[k].south };
        }
        setContrattoCalcolato({ seed, contract: contrattoDallaMano(soloSud).contract });
      })
      .catch((err) => reportError("sfida-link:contratto", err));
    return () => { vivo = false; };
  }, [hands, seed]);

  const contrattoPronto = contrattoCalcolato?.seed === seed ? contrattoCalcolato.contract : null;
  const contract = contrattoPronto ?? "3NT";

  // Bridge game hook
  const game = useBridgeGame({
    hands: hands ?? { north: [], east: [], south: [], west: [] },
    contract,
    declarer,
    playerPositions: [declarer, dummyGamePos],
    dealer: deal?.dealer as Position,
    vulnerability: deal?.vulnerability,
  });

  const inPartita = useCallback(() => {
    xpSaved.current = false;
    setMode(seedParam ? "playing-challenge" : "playing-create");
  }, [seedParam]);
  const { startGame, riprendi } = game;
  const handleStartGame = useCallback(() => { inPartita(); startGame(); }, [inPartita, startGame]);
  const handleResume = useCallback(() => { inPartita(); riprendi(); }, [inPartita, riprendi]);

  // Handle game finish
  useEffect(() => {
    if (game.phase === "finished" && game.result && !xpSaved.current && seed) {
      xpSaved.current = true;

      const tricksMade = game.result.tricksMade;
      const contractMade = game.result.result >= 0;
      // Punteggio vero del bridge, con la zona della mano: prima era
      // «100 + 30 a presa», lo stesso per un parziale e per uno slam.
      const vul = deal?.vulnerability === "ns" || deal?.vulnerability === "both";
      const score = calculateRawScore({
        level: parseContract(contract).level,
        suitChar: contract.slice(1) as SuitChar,
        doubled: false,
        redoubled: false,
        vulnerable: vul,
        tricksMade,
      });

      // Save result
      // `saveChallengeResult` scrive in localStorage e basta: resta su un
      // dispositivo solo. Finora era l'unica traccia — l'XP veniva dato e la
      // partita non esisteva da nessuna parte, quindi non contava per la
      // classifica settimanale, non compariva nelle statistiche del profilo,
      // e sul cruscotto questa pagina sembrava non usata da nessuno.
      saveChallengeResult(seed, tricksMade, score);
      saveGameResult({
        gameType: "sfida-link",
        score,
        details: { prese: tricksMade, contrattoRealizzato: contractMade },
      });

      // Award XP
      const gameXp = 30 + (contractMade ? 20 : 0) + Math.max(0, game.result.result) * 10;
      awardGameXp(`sfida-link-${seed}`, gameXp);

      // eslint-disable-next-line react-hooks/set-state-in-effect -- reazione a evento asincrono di fine partita (con guard anti-doppio): non derivabile durante il render
      setMode("finished");
    }
    // `xpSaved` è il guard: l'effetto può rigirare quanto vuole, il corpo
    // entra una volta sola.
  }, [game.phase, game.result, seed, saveGameResult, contract, deal?.vulnerability]);

  // Copy challenge link
  const handleCopyLink = useCallback(async () => {
    if (!seed) return;
    const link = encodeChallengeUrl(seed);
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = link;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  }, [seed]);

  // Share via Web Share API
  const handleShare = useCallback(async () => {
    if (!seed) return;
    const link = encodeChallengeUrl(seed);
    const myTricks = game.result?.tricksMade ?? 0;
    const text = t("Ti sfido a Bridge! Ho fatto {n} prese. Riesci a fare meglio?\n{m}", { n: myTricks, m: link });

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: t("FIGB BridgeLab - Sfida via Link"),
          text,
        });
        return;
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") return;
      }
    }
    handleCopyLink();
  }, [seed, game.result, handleCopyLink, t]);

  // WhatsApp share
  const handleWhatsApp = useCallback(() => {
    if (!seed) return;
    const link = encodeChallengeUrl(seed);
    const myTricks = game.result?.tricksMade ?? 0;
    const text = t("Ti sfido a Bridge! Ho fatto {n} prese. Riesci a fare meglio?", { n: myTricks });
    const fullMessage = `${text}\n${link}`;
    const encoded = encodeURIComponent(fullMessage);
    window.open(`https://wa.me/?text=${encoded}`, "_blank");
  }, [seed, game.result, t]);

  // Get current result
  const myResult = seed ? getChallengeResults()[seed] : null;

  if (!deal || !hands || !seed) {
    return (
      <div className="pt-6 px-5 pb-10">
        <div className="mx-auto max-w-6xl text-center">
          <div className="animate-pulse space-y-4">
            <div className="h-8 bg-muted rounded-xl w-48 mx-auto" />
            <div className="h-40 bg-muted/60 rounded-2xl" />
          </div>
        </div>
      </div>
    );
  }

  const esito = game.result;
  const ricevuta = mode === "challenge" || mode === "playing-challenge";
  const verdetto = !(mode === "finished" && creatorResult && myResult)
    ? null
    : myResult.myTricks > creatorResult.myTricks
      ? t("Hai vinto la sfida!")
      : myResult.myTricks < creatorResult.myTricks
        ? t("Vince lo sfidante!")
        : t("Pareggio!");

  return (
    <PartitaAlTavolo
      game={{ ...game, startGame: handleStartGame, riprendi: handleResume }}
      mano={{ hands, contract, declarer, vulnerability: deal.vulnerability }}
      soloUltima
      reclamo={false}
      indietro={() => router.push("/gioca")}
      etichettaIndietro={t("Torna ai giochi")}
      occhiello={t("Sfida via Link")}
      titolo={ricevuta ? t("Un amico ti ha sfidato a questa mano") : t("Gioca questa mano e condividi il link")}
      // Il contratto si calcola dalle carte: finché non c'è, non si comincia.
      inizio={contrattoPronto ? (ricevuta ? t("Accetta la sfida") : t("Gioca questa mano")) : null}
      prima={
        !contrattoPronto ? (
          <p role="status" className="text-center text-base font-semibold">{t("Preparazione della mano...")}</p>
        ) : ricevuta && creatorResult ? (
          <p className="text-center text-base font-semibold">
            {t("Da battere: {n} prese", { n: creatorResult.myTricks })}
          </p>
        ) : undefined
      }
      azioniFine={[
        creatorResult
          ? { etichetta: t("Nuova Sfida"), onClick: nuovaSfida }
          : { etichetta: t("Condividi la sfida"), onClick: handleShare },
        { etichetta: t("Rigioca"), onClick: handleStartGame },
      ]}
      notaFine={
        esito && (
          <span className="grid gap-1">
            {verdetto && <span className="text-xl font-bold">{verdetto}</span>}
            <PuntiMano punti={30 + (esito.result >= 0 ? 20 : 0) + Math.max(0, esito.result) * 10} nome={profile.xpLabel} />
          </span>
        )
      }
    >
      {mode === "finished" && myResult && (
        <div className="mx-auto grid max-w-2xl gap-4">
          {creatorResult ? (
            <div className="grid grid-cols-2 gap-3">
              {[{ chi: t("Tu"), n: myResult.myTricks }, { chi: t("Sfidante"), n: creatorResult.myTricks }].map((r) => (
                <div key={r.chi} className="rounded-2xl border border-border bg-card p-4 text-center">
                  <p className="text-sm text-muted-foreground">{r.chi}</p>
                  <p className="font-display text-4xl font-extrabold tabular-nums">{r.n}</p>
                  <p className="text-sm text-muted-foreground">{t("prese")}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-border bg-card p-5 text-center">
              <h2 className="font-display text-xl font-bold">{t("Sfida Pronta!")}</h2>
              <p className="mb-4 mt-1 text-base text-muted-foreground">
                {t("Condividi il link e vedi se i tuoi amici riescono a fare meglio!")}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" onClick={handleWhatsApp} className="h-12 rounded-xl text-base font-bold">{t("WhatsApp")}</Button>
                <Button variant="outline" onClick={handleCopyLink} className="h-12 rounded-xl text-base font-bold">
                  {copied ? t("Link Copiato!") : t("Copia Link")}
                </Button>
              </div>
              <Button variant="ghost" onClick={nuovaSfida} className="mt-2 h-12 w-full rounded-xl text-base font-bold">{t("Nuova Sfida")}</Button>
            </div>
          )}
        </div>
      )}
    </PartitaAlTavolo>
  );
}

// ──────────────────────────────────────────────
// Page export with Suspense
// ──────────────────────────────────────────────

export default function SfidaLinkPage() {
  return (
    <Suspense
      fallback={
        <div className="pt-6 px-5 pb-10">
          <div className="mx-auto max-w-6xl text-center">
            <div className="animate-pulse space-y-4">
              <div className="h-8 bg-muted rounded-xl w-48 mx-auto" />
              <div className="h-40 bg-muted/60 rounded-2xl" />
            </div>
          </div>
        </div>
      }
    >
      <SfidaLinkContent />
    </Suspense>
  );
}
