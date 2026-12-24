"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { motion } from "motion/react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PartitaAlTavolo } from "@/components/bridge/partita-al-tavolo";
import { ConsiglioPrima, PuntiMano } from "@/components/bridge/fine-mano";
import { ChevronRight } from "lucide-react";
import { useCommento } from "@/hooks/use-commento";
import { useBridgeGame } from "@/hooks/use-bridge-game";
import { usePlayableSmazzate, useSmazzateStore } from "@/store/use-smazzate-store";
import type { Smazzata } from "@/lib/catalog";
import { getLessonDisplayNumber } from "@/data/lesson-meta";
import { parseContract, toGamePosition } from "@/lib/bridge-engine";
import Link from "@/components/link";
import { useRouter } from "@/hooks/use-router-lingua";
import { useProfile } from "@/hooks/use-profile";
import { awardGameXp } from "@/lib/xp-utils";
import { saveGameForAnalysis } from "@/lib/save-analysis-data";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { useT } from "@/contexts/traduzioni-provider";

// ──────────────────────────────────────────────
// Challenge encoding/decoding
// ──────────────────────────────────────────────

interface ChallengePayload {
  s: string;  // smazzataId
  t: number;  // tricks made by challenger
  n: number;  // tricks needed
}

function encodeChallenge(smazzataId: string, tricksMade: number, tricksNeeded: number): string {
  const payload: ChallengePayload = { s: smazzataId, t: tricksMade, n: tricksNeeded };
  return btoa(JSON.stringify(payload));
}

function decodeChallenge(id: string): ChallengePayload | null {
  try {
    const decoded = JSON.parse(atob(id));
    if (decoded && typeof decoded.s === "string" && typeof decoded.t === "number") {
      return decoded as ChallengePayload;
    }
    return null;
  } catch {
    return null;
  }
}

// ──────────────────────────────────────────────
// localStorage challenge history
// ──────────────────────────────────────────────

interface SavedChallenge {
  id: string;
  smazzataId: string;
  myTricks: number;
  tricksNeeded: number;
  createdAt: string;
}

function getSavedChallenges(): SavedChallenge[] {
  try {
    const raw = localStorage.getItem("bq_challenges");
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveChallenge(challenge: SavedChallenge) {
  try {
    const existing = getSavedChallenges();
    // Keep last 50 challenges max
    const updated = [challenge, ...existing].slice(0, 50);
    localStorage.setItem("bq_challenges", JSON.stringify(updated));
  } catch {}
}

// ──────────────────────────────────────────────
// Main page content (needs useSearchParams)
// ──────────────────────────────────────────────

function SfidaAmicoContent() {
  const t = useT();
  const searchParams = useSearchParams();
  const challengeId = searchParams.get("id");
  const profile = useProfile();
  const playable = usePlayableSmazzate();
  const xpSaved = useRef(false);

  // Decode incoming challenge (if any)
  const incomingChallenge = useMemo(() => {
    if (!challengeId) return null;
    return decodeChallenge(challengeId);
  }, [challengeId]);

  // Pick smazzata: from challenge link or random
  const [smazzata, setSmazzata] = useState<Smazzata | null>(null);
  const [mode, setMode] = useState<"idle" | "creating" | "playing-challenge" | "finished-create" | "finished-challenge">("idle");
  const [challengeCode, setChallengeCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [challengerTricks, setChallengerTricks] = useState<number | null>(null);
  const [challengerNeeded, setChallengerNeeded] = useState<number | null>(null);

  // If we have an incoming challenge, set it up — but wait for smazzate to load.
  useEffect(() => {
    if (incomingChallenge) {
      const all = useSmazzateStore.getState().smazzate;
      const found = all.find((s) => s.id === incomingChallenge.s);
      if (found) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- setup della sfida in reazione al load asincrono delle smazzate dallo store
        setSmazzata(found);
        setChallengerTricks(incomingChallenge.t);
        setChallengerNeeded(incomingChallenge.n);
        setMode("playing-challenge");
      }
    }
  }, [incomingChallenge, playable]);

  // Start creating a challenge: pick random hand
  const startCreate = useCallback(() => {
    if (playable.length === 0) return;
    const randomIdx = Math.floor(Math.random() * playable.length);
    setSmazzata(playable[randomIdx]);
    setMode("creating");
    setChallengeCode(null);
    setChallengerTricks(null);
    setChallengerNeeded(null);
    xpSaved.current = false;
  }, [playable]);

  if (!smazzata) {
    // Show landing / choice screen
    return (
      <div className="pt-6 px-5 pb-24">
        <div className="mx-auto max-w-6xl">
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8"
          >
            <div className="flex items-center gap-2 text-xs text-muted-foreground mb-3">
              <Link href="/gioca" className="hover:text-primary transition-colors font-bold">
                {t("Gioca")}
              </Link>
              <span>/</span>
              <span className="text-figb dark:text-primary font-semibold">{t("Sfida un Amico")}</span>
            </div>
            <div className="flex items-center gap-3 mb-2">
              <Link
                href="/gioca"
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted text-muted-foreground hover:bg-muted/70"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
                  <polyline points="15,18 9,12 15,6" />
                </svg>
              </Link>
              <div>
                <h1 className="text-2xl font-bold text-foreground font-display">{t("Sfida un Amico")}</h1>
                <p className="text-sm text-muted-foreground mt-0.5">{t("Gioca la stessa mano e confronta i risultati")}</p>
              </div>
            </div>
          </motion.div>

          {/* Create Challenge Card */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mb-4"
          >
            <button onClick={startCreate} className="w-full text-left">
              <div className="relative overflow-hidden rounded-3xl p-6 cursor-pointer transition-all hover:shadow-xl bg-primary">
                <div className="relative flex items-center gap-5">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-3xl">
                    {"\u2694\uFE0F"}
                  </div>
                  <div className="flex-1">
                    <h2 className="text-xl font-bold text-white mb-1">{t("Crea una Sfida")}</h2>
                    <p className="text-sm text-white/70">
                      {t("Gioca una mano casuale, poi condividi il link con un amico per sfidarlo!")}
                    </p>
                  </div>
                  <svg
                    className="h-6 w-6 shrink-0 text-white/60"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2.5}
                  >
                    <polyline points="9,6 15,12 9,18" />
                  </svg>
                </div>
              </div>
            </button>
          </motion.div>

          {/* How it works */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <div className="rounded-2xl bg-card p-5 border-2 border-border">
              <h3 className="font-bold text-foreground mb-4">{t("Come funziona")}</h3>
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-figb/10 dark:bg-primary/15 text-sm font-bold text-figb dark:text-primary">
                    1
                  </div>
                  <div>
                    <p className="text-sm font-bold text-foreground">{t("Gioca una mano")}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{t("Ti viene assegnata una mano casuale. Giocala al meglio!")}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-figb/10 dark:bg-primary/15 text-sm font-bold text-figb dark:text-primary">
                    2
                  </div>
                  <div>
                    <p className="text-sm font-bold text-foreground">{t("Condividi il link")}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{t("Ricevi un link unico con il tuo risultato codificato.")}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-figb/10 dark:bg-primary/15 text-sm font-bold text-figb dark:text-primary">
                    3
                  </div>
                  <div>
                    <p className="text-sm font-bold text-foreground">{t("Confronta i risultati")}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{t("Il tuo amico gioca la stessa mano e confronta le prese!")}</p>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Past Challenges */}
          <PastChallenges />
        </div>
      </div>
    );
  }

  // ── Active game phase ──
  return (
    <ActiveChallenge
      smazzata={smazzata}
      mode={mode}
      setMode={setMode}
      challengeCode={challengeCode}
      setChallengeCode={setChallengeCode}
      challengerTricks={challengerTricks}
      challengerNeeded={challengerNeeded}
      copied={copied}
      setCopied={setCopied}
      profile={profile}
      xpSaved={xpSaved}
      onNewChallenge={() => {
        setSmazzata(null);
        setMode("idle");
        setChallengeCode(null);
        setChallengerTricks(null);
        setChallengerNeeded(null);
        xpSaved.current = false;
      }}
    />
  );
}

// ──────────────────────────────────────────────
// Active challenge game component
// ──────────────────────────────────────────────

interface ActiveChallengeProps {
  smazzata: Smazzata;
  mode: string;
  setMode: (m: "idle" | "creating" | "playing-challenge" | "finished-create" | "finished-challenge") => void;
  challengeCode: string | null;
  setChallengeCode: (c: string | null) => void;
  challengerTricks: number | null;
  challengerNeeded: number | null;
  copied: boolean;
  setCopied: (c: boolean) => void;
  profile: ReturnType<typeof useProfile>;
  xpSaved: React.RefObject<boolean>;
  onNewChallenge: () => void;
}

function ActiveChallenge({
  smazzata,
  mode,
  setMode,
  challengeCode,
  setChallengeCode,
  challengerTricks,
  challengerNeeded,
  copied,
  setCopied,
  profile,
  xpSaved,
  onNewChallenge,
}: ActiveChallengeProps) {
  const t = useT();
  const router = useRouter();
  /**
   * Il commento della mano non viaggia più con il catalogo: lo si chiede, e
   * arriva solo se spetta. Vedi `src/lib/commenti-smazzate.ts`.
   */
  const commento = useCommento(smazzata);
  const { tricksNeeded } = parseContract(smazzata.contract);
  const declarer = smazzata.declarer;
  const dummyGamePos = toGamePosition("north", declarer);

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

  // Save XP + generate challenge code when game finishes
  useEffect(() => {
    if (game.phase === "finished" && game.result && !xpSaved.current) {
      // eslint-disable-next-line react-hooks/immutability -- flag anti doppio-accredito: mutazione intenzionale del ref condiviso dal parent
      xpSaved.current = true;
      const gameXp = 30 + (game.result.result >= 0 ? 20 : 0) + Math.max(0, game.result.result) * 10;
      awardGameXp(`sfida-amico-${smazzata.id}`, gameXp);
      // Per «Rivedi la mano»: qui la mano finiva e non restava niente da
      // riguardare, né la licita né il gioco.
      {
        const p = parseContract(smazzata.contract);
        saveGameForAnalysis(
          smazzata.hands, game.gameState?.tricks || [],
          { level: p.level, suit: p.trumpSuit, declarer: smazzata.declarer },
          game.result, undefined, undefined, smazzata.bidding, smazzata.vulnerability,
        );
      }

      if (mode === "creating") {
        // Generate challenge code
        const code = encodeChallenge(smazzata.id, game.result.tricksMade, game.result.tricksNeeded);
        setChallengeCode(code);
        setMode("finished-create");

        // Save to local history
        saveChallenge({
          id: code,
          smazzataId: smazzata.id,
          myTricks: game.result.tricksMade,
          tricksNeeded: game.result.tricksNeeded,
          createdAt: new Date().toISOString(),
        });
      } else if (mode === "playing-challenge") {
        setMode("finished-challenge");
      }
    }
  }, [game.phase, game.result, game.gameState?.tricks, mode, smazzata, setChallengeCode, setMode, xpSaved]);

  // Copy challenge link
  const handleCopyLink = useCallback(async () => {
    if (!challengeCode) return;
    const link = `https://bridgelab.it/gioca/sfida-amico?id=${encodeURIComponent(challengeCode)}`;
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
  }, [challengeCode, setCopied]);

  // Share via Web Share API
  const handleShare = useCallback(async () => {
    if (!challengeCode) return;
    const link = `https://bridgelab.it/gioca/sfida-amico?id=${encodeURIComponent(challengeCode)}`;
    const myTricks = game.result?.tricksMade ?? 0;
    const text = `Ti sfido a Bridge! Ho fatto ${myTricks} prese su ${tricksNeeded} necessarie. Riesci a fare meglio?\n${link}`;

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: "FIGB BridgeLab - Sfida un Amico",
          text,
        });
        return;
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") return;
      }
    }
    handleCopyLink();
  }, [challengeCode, game.result, tricksNeeded, handleCopyLink]);

  const esito = game.result;
  const mie = esito?.tricksMade ?? 0;
  const ricevuta = mode === "playing-challenge" || mode === "finished-challenge";
  const confronto = mode === "finished-challenge" && challengerTricks !== null;
  const verdetto = !confronto
    ? null
    : mie > challengerTricks
      ? t("Hai vinto la sfida!")
      : mie < challengerTricks
        ? t("Vince lo sfidante!")
        : t("Pareggio!");
  const scartoDi = (fatte: number, servono: number) => (fatte === servono ? t("Fatto") : fatte > servono ? `+${fatte - servono}` : `${fatte - servono}`);

  return (
    <PartitaAlTavolo
      game={game}
      mano={smazzata}
      soloUltima
      reclamo={false}
      indietro={() => router.push("/gioca")}
      etichettaIndietro={t("Torna ai giochi")}
      occhiello={`${ricevuta ? t("Sfida Ricevuta") : t("Crea Sfida")} · ${t("Lezione")} ${getLessonDisplayNumber(smazzata.lesson)}`}
      titolo={smazzata.title}
      inizio={ricevuta ? t("Accetta la sfida") : t("Gioca la sfida")}
      prima={<ConsiglioPrima testo={commento} />}
      azioniFine={[
        confronto
          ? { etichetta: t("Crea la tua sfida"), onClick: onNewChallenge }
          : { etichetta: t("Condividi la sfida"), onClick: handleShare, disabilitato: !challengeCode },
        {
          etichetta: t("Rigioca"),
          onClick: () => {
            // eslint-disable-next-line react-hooks/immutability -- reset intenzionale del flag anti doppio-accredito (ref condiviso dal parent)
            xpSaved.current = false;
            game.startGame();
          },
        },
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
      {esito && (
        <div className="mx-auto grid max-w-2xl gap-4">
          {confronto && (
            <div className="grid grid-cols-2 gap-3">
              {[
                { chi: t("Tu"), fatte: mie, servono: tricksNeeded },
                { chi: t("Sfidante"), fatte: challengerTricks, servono: challengerNeeded ?? tricksNeeded },
              ].map((r) => (
                <div key={r.chi} className="rounded-2xl border border-border bg-card p-4 text-center">
                  <p className="text-sm text-muted-foreground">{r.chi}</p>
                  <p className="font-display text-4xl font-extrabold tabular-nums">{r.fatte}</p>
                  <p className="text-sm text-muted-foreground">{t("prese")} · {scartoDi(r.fatte, r.servono)}</p>
                </div>
              ))}
            </div>
          )}
          {mode === "finished-create" && challengeCode && (
            <div className="rounded-2xl border border-border bg-card p-5 text-center">
              <h2 className="font-display text-xl font-bold">{t("Sfida Pronta!")}</h2>
              <p className="mb-4 mt-1 text-base text-muted-foreground">
                {t("Condividi il link e vedi se il tuo amico riesce a fare meglio!")}
              </p>
              <Button variant="outline" onClick={handleCopyLink} className="h-12 w-full rounded-xl text-base font-bold">
                {copied ? t("Copiato!") : t("Copia Link")}
              </Button>
            </div>
          )}
          <Link href="/gioca/analisi" className="flex min-h-14 items-center justify-between rounded-2xl border border-border bg-card px-4 text-base font-bold hover:shadow-md">
            {t("Rivedi la mano")}
            <ChevronRight className="h-5 w-5 text-primary" aria-hidden="true" />
          </Link>
        </div>
      )}
    </PartitaAlTavolo>
  );
}

// ──────────────────────────────────────────────
// Past challenges list
// ──────────────────────────────────────────────

function PastChallenges() {
  const t = useT();
  const [challenges, setChallenges] = useState<SavedChallenge[]>([]);
  const allSmazzate = useSmazzateStore((s) => s.smazzate);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- stato client-only (localStorage) letto dopo il mount per evitare hydration mismatch SSR: pattern intenzionale
    setChallenges(getSavedChallenges());
  }, []);

  if (challenges.length === 0) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.3 }}
      className="mt-4"
    >
      <div className="rounded-2xl bg-card p-5 border-2 border-border">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-bold text-foreground">{t("Sfide Create")}</h3>
          <Badge variant="outline" className="text-xs font-bold text-muted-foreground border-border">
            {challenges.length} sfide
          </Badge>
        </div>
        <div className="space-y-2">
          {challenges.slice(0, 5).map((ch, i) => {
            const smz = allSmazzate.find((s) => s.id === ch.smazzataId);
            const result = ch.myTricks - ch.tricksNeeded;
            const date = new Date(ch.createdAt);
            const dateStr = `${date.getDate()}/${date.getMonth() + 1}`;

            return (
              <div
                key={ch.id + i}
                className="flex items-center gap-3 rounded-xl bg-muted/50 p-3"
              >
                <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-sm font-bold ${
                  result >= 0
                    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                    : "bg-red-100 text-red-600 dark:bg-red-950/40 dark:text-red-300"
                }`}>
                  {result >= 0 ? `+${result}` : result}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-foreground truncate">
                    {smz?.title ?? `Mano ${ch.smazzataId}`}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {ch.myTricks}/{ch.tricksNeeded} prese {"\u00B7"} {dateStr}
                  </p>
                </div>
                <CopyMiniButton challengeId={ch.id} />
              </div>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}

function CopyMiniButton({ challengeId }: { challengeId: string }) {
  const t = useT();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const link = `https://bridgelab.it/gioca/sfida-amico?id=${encodeURIComponent(challengeId)}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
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
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <button
      onClick={handleCopy}
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-card border border-border hover:bg-muted transition-colors"
      title={t("Copia link sfida")}
    >
      {copied ? (
        <svg className="h-3.5 w-3.5 text-emerald-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
          <polyline points="20 6 9 17 4 12" />
        </svg>
      ) : (
        <svg className="h-3.5 w-3.5 text-muted-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
          <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
      )}
    </button>
  );
}

// ──────────────────────────────────────────────
// Page export with Suspense for useSearchParams
// ──────────────────────────────────────────────

export default function SfidaAmicoPage() {
  return (
    <Suspense
      fallback={
        <div className="pt-6 px-5 pb-24">
          <div className="mx-auto max-w-6xl text-center">
            <div className="animate-pulse space-y-4">
              <div className="h-8 bg-muted rounded-xl w-48 mx-auto" />
              <div className="h-40 bg-muted/60 rounded-2xl" />
            </div>
          </div>
        </div>
      }
    >
      <SfidaAmicoContent />
    </Suspense>
  );
}
