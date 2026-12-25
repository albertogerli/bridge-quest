"use client";

import { useEffect, useRef, useState } from "react";
import { DorsoCarta } from "@/components/bridge/faccia-carta";
import { Stelle } from "@/components/bridge/fine-mano";
import { ScenaPanno } from "@/components/bridge/scena-panno";
import { TestoSemi } from "@/components/bridge/testo-semi";
import { premia, SceltaLivello } from "@/components/giochi/serie-domande";
import { useT } from "@/contexts/traduzioni-provider";
import { useGameResults } from "@/hooks/use-game-results";
import { useProfile } from "@/hooks/use-profile";
import { useRouter } from "@/hooks/use-router-lingua";
import { useShopCosmetics } from "@/hooks/use-shop-cosmetics";
import { useSound } from "@/hooks/use-sound";
import { hapticSuccess, hapticTap } from "@/lib/native-bridge";
import { casuale, mescola } from "@/lib/serie-domande";

interface GamePair {
  card: string;
  concept: string;
}

// Revisione 26/11/2026: A-K-Q-J-10 sono 5 vincenti, non 2; il 2SA su 1SA
// (15-17) invita con 8-9, non 11-12; da K-J-10-9 si attacca col J.
const ALL_PAIRS: GamePair[] = [
  { card: "A♠ K♠ Q♠ J♠", concept: "100 d'onori con atout picche" },
  { card: "1SA", concept: "15-17 PC bilanciata" },
  { card: "2♣", concept: "Apertura forte" },
  { card: "4♠", concept: "Manche a colore M" },
  { card: "3SA", concept: "Manche a SA" },
  { card: "A K Q J 10", concept: "10 PC + 5 vincenti" },
  { card: "Stayman", concept: "Risposta 2♣ a 1SA" },
  { card: "x x x x x", concept: "Colore affrancabile" },
  { card: "A Q", concept: "Impasse" },
  { card: "Passo", concept: "Risposta con 0-5 PC" },
  { card: "1♥", concept: "Apertura 12+ PC 5+ cuori" },
  { card: "Contro", concept: "Punitivo o informativo" },
  { card: "6SA", concept: "Piccolo Slam" },
  { card: "7♠", concept: "Grande Slam" },
  { card: "K J 10 9", concept: "Sequenza interna: si attacca col J" },
  { card: "2SA", concept: "Invito su 1SA: 8-9 PC" },
];

interface Carta { id: number; testo: string; coppia: number; concetto: boolean }

const LIVELLI = [
  { id: "4", nome: "4 coppie", colonne: "grid-cols-2 lg:grid-cols-4" },
  { id: "6", nome: "6 coppie", colonne: "grid-cols-3 lg:grid-cols-4" },
  { id: "8", nome: "8 coppie", colonne: "grid-cols-4" },
];

function mazzo(coppie: number): Carta[] {
  const caso = casuale(Math.floor(Math.random() * 1_000_000));
  return mescola(
    mescola(ALL_PAIRS, caso).slice(0, coppie).flatMap((p, i) => [
      { id: i * 2, testo: p.card, coppia: i, concetto: false },
      { id: i * 2 + 1, testo: p.concept, coppia: i, concetto: true },
    ]),
    caso,
  );
}

function puntiMemory(coppie: number, mosse: number, secondi: number): number {
  const efficienza = Math.max(0, 1 - (mosse - coppie) / (coppie * 3));
  return coppie * 10 + Math.round(efficienza * 30) + (secondi < coppie * 8 ? 20 : secondi < coppie * 15 ? 10 : 0);
}

/** «Memory»: le carte sono coperte e si comincia subito; una coppia è una carta con il suo significato. */
export default function MemoryPage() {
  const t = useT();
  const router = useRouter();
  const { xpLabel } = useProfile();
  const { play } = useSound();
  const { saveGameResult } = useGameResults();
  const { cardBackGradient } = useShopCosmetics();
  const [livello, setLivello] = useState("6");
  const [carte, setCarte] = useState<Carta[]>([]);
  const [girate, setGirate] = useState<number[]>([]);
  const [trovate, setTrovate] = useState<number[]>([]);
  const [mosse, setMosse] = useState(0);
  const [fine, setFine] = useState<{ xp: number; secondi: number } | null>(null);
  const inizio = useRef(0);

  const ricomincia = (l = livello) => {
    setLivello(l);
    setCarte(mazzo(Number(l)));
    setGirate([]);
    setTrovate([]);
    setMosse(0);
    setFine(null);
    inizio.current = 0;
  };
  useEffect(() => {
    // A caso: si mescola solo nel browser, dopo il primo disegno.
    setCarte(mazzo(6));
  }, []);

  // Una coppia sbagliata resta scoperta il tempo di leggerla, poi si rigira.
  const sbagliate = girate.length === 2;
  useEffect(() => {
    if (!sbagliate) return;
    const id = setTimeout(() => setGirate([]), 1400);
    return () => clearTimeout(id);
  }, [sbagliate]);

  const coppie = carte.length / 2;
  const gira = (c: Carta) => {
    // Chi è veloce non aspetta: toccare una terza carta rigira le due di prima.
    const prima = sbagliate ? [] : girate;
    if (prima.includes(c.id) || trovate.includes(c.coppia)) return;
    inizio.current ||= Date.now();
    hapticTap();
    if (!prima.length) return setGirate([c.id]);
    setMosse(mosse + 1);
    if (carte.find((x) => x.id === prima[0])?.coppia !== c.coppia) {
      play("cardPlay");
      return setGirate([...prima, c.id]);
    }
    setGirate([]);
    const ora = [...trovate, c.coppia];
    setTrovate(ora);
    hapticSuccess();
    if (ora.length < coppie) return play("trickWon");
    play("contractMade");
    const secondi = Math.round((Date.now() - inizio.current) / 1000);
    const xp = puntiMemory(coppie, mosse + 1, secondi);
    try {
      const record = Number(localStorage.getItem("bq_memory_best") ?? 0);
      if (!record || secondi < record) localStorage.setItem("bq_memory_best", String(secondi));
    } catch {}
    saveGameResult({ gameType: "memory", score: xp, details: { pairs: coppie, moves: mosse + 1, time: secondi } });
    premia(xp);
    setTimeout(() => setFine({ xp, secondi }), 900);
  };

  const esci = () => router.push("/gioca/allenamento");
  return (
    <ScenaPanno
      indietro={esci}
      etichettaIndietro={t("Torna ai giochi")}
      etichetta={t("Memory Bridge")}
      occhiello={t("Memory Bridge")}
      titolo={fine ? t("Tutte le coppie trovate") : t("{n} coppie su {m} · mosse: {mosse}", { n: trovate.length, m: coppie, mosse })}
      destra={!fine && <SceltaLivello livelli={LIVELLI.map((l) => ({ id: l.id, nome: t(l.nome) }))} valore={livello} onScegli={ricomincia} />}
      torna={fine}
      panno={fine ? (
        <div role="status" className="m-auto px-4 text-center">
          <span className="text-[#ffd873] [&_svg]:h-11 [&_svg]:w-11"><Stelle n={mosse <= coppie + 2 ? 3 : mosse <= coppie * 2 ? 2 : 1} /></span>
          <p className="mt-4 font-display text-6xl font-bold tabular-nums text-[#ffd873]">{mosse}</p>
          <p className="mt-1 text-xl font-bold">{t("mosse per {n} coppie", { n: coppie })}</p>
          <p className="mt-2 text-base text-white/85">{t("{n} secondi", { n: fine.secondi })}</p>
          <p className="mt-3 text-lg font-bold text-[#ffd873]">+{fine.xp} {xpLabel}</p>
        </div>
      ) : (
        <div className={`mx-auto grid min-h-0 w-full max-w-2xl flex-1 auto-rows-fr gap-2 p-3 ${LIVELLI.find((l) => l.id === livello)!.colonne}`}>
          {carte.map((c, i) => {
            const presa = trovate.includes(c.coppia);
            const su = presa || girate.includes(c.id);
            return (
              <button
                key={`${livello}-${i}-${c.testo}`}
                type="button"
                onClick={() => gira(c)}
                aria-label={su ? c.testo : t("Carta coperta {n}", { n: i + 1 })}
                className="min-h-0 [perspective:700px]"
              >
                <span className={`relative block h-full w-full transition-transform duration-300 [transform-style:preserve-3d] motion-reduce:transition-none ${su ? "[transform:rotateY(180deg)]" : ""}`}>
                  <span className="absolute inset-0 [backface-visibility:hidden]"><DorsoCarta gradiente={cardBackGradient} className="!rounded-lg" /></span>
                  <span
                    className={`absolute inset-0 flex items-center justify-center rounded-lg bg-[var(--carta-fondo)] p-1.5 text-center leading-tight text-[#17212b] [backface-visibility:hidden] [transform:rotateY(180deg)] ${
                      c.concetto ? "text-[0.9375rem] font-semibold" : "text-xl font-bold"
                    } ${presa ? "ring-3 ring-[#ffd873]" : ""}`}
                  >
                    <span className="min-w-0 [overflow-wrap:break-word]"><TestoSemi testo={t(c.testo)} /></span>
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      )}
      piede={!fine && <p className="text-center text-base font-semibold">{t("Ogni carta fa coppia con il suo significato")}</p>}
      azioni={fine && [
        { etichetta: t("Un'altra partita"), onClick: () => ricomincia() },
        { etichetta: t("Altri giochi"), onClick: esci },
      ]}
    />
  );
}
