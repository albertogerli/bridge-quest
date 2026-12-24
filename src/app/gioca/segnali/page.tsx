"use client";

import { FilaCarte } from "@/components/giochi/carte-scena";
import { SerieDomande, premia } from "@/components/giochi/serie-domande";
import { TestoSemi } from "@/components/bridge/testo-semi";
import { useT } from "@/contexts/traduzioni-provider";
import { useGameResults } from "@/hooks/use-game-results";
import type { Rank } from "@/lib/bridge-engine";
import { domandaSegnali, type SignalKind } from "@/lib/segnali";
import { casuale } from "@/lib/serie-domande";

const LIVELLI: Record<string, { nome: string; quante: number; temi: SignalKind[]; xp: number }> = {
  facile: { nome: "Gradimento", quante: 8, temi: ["gradimento"], xp: 0.8 },
  medio: { nome: "Gradimento e conto", quante: 10, temi: ["gradimento", "conto"], xp: 1 },
  difficile: { nome: "Tutti i segnali", quante: 12, temi: ["gradimento", "conto", "lettura"], xp: 1.5 },
};

/** «Segnali in difesa»: la carta si gioca toccandola, come al tavolo. */
export default function SegnaliPage() {
  const t = useT();
  const { saveGameResult } = useGameResults();
  return (
    <SerieDomande
      gioco="segnali"
      titolo={t("Segnali in Difesa")}
      livelli={Object.entries(LIVELLI).map(([id, l]) => ({ id, nome: t(l.nome), quante: l.quante }))}
      prepara={({ livello, indice, seme }) => {
        const d = domandaSegnali(LIVELLI[livello].temi, t, casuale(seme + indice * 53));
        const tieni = d.holding;
        return {
          scena: ({ scelta, svelata, rispondi }) => (
            <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
              <p className="mx-auto max-w-md px-4 text-center text-lg leading-snug"><TestoSemi panno testo={d.scenario.join(" ")} /></p>
              {d.viste && <FilaCarte carte={d.viste.carte} etichetta={d.viste.di} />}
              {tieni && (
                <FilaCarte
                  carte={tieni.ranks.map((rank) => ({ suit: tieni.suit, rank }))}
                  etichetta={t("Le tue carte")}
                  onGioca={svelata ? undefined : (c) => rispondi(c.rank)}
                  segna={(c) => (!svelata ? undefined : c.rank === d.correctRank ? "accesa" : c.rank === scelta ? undefined : "spenta")}
                />
              )}
            </div>
          ),
          testo: d.question,
          sulPanno: !!tieni,
          risposte: tieni
            ? tieni.ranks.map((r: Rank) => ({ id: r, etichetta: r }))
            : (d.textOptions ?? []).map((o, i) => ({ id: String(i), etichetta: o })),
          giuste: [d.correctRank ?? String(d.correctIdx)],
          spiegazione: d.explanation,
          ripasso: d.scenario.join(" "),
        };
      }}
      aFine={(e) => {
        const xp = Math.floor((Math.floor(e.punti / 50) + 20) * LIVELLI[e.livello].xp);
        saveGameResult({ gameType: "segnali", score: xp, details: { rounds: e.quante, correct: e.giuste, bestStreak: e.diFila, difficulty: e.livello } });
        return premia(xp);
      }}
    />
  );
}
