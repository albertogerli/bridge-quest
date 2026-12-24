"use client";

import { GrigliaAsta } from "@/components/bridge/asta";
import { ManoScena } from "@/components/giochi/carte-scena";
import { SerieDomande, premia } from "@/components/giochi/serie-domande";
import { useT } from "@/contexts/traduzioni-provider";
import { biddingScenarios } from "@/data/bidding-practice-data";
import { useGameResults } from "@/hooks/use-game-results";
import { useTestoSA } from "@/hooks/use-testo-sa";
import { CONTRO, PASSO, type Posto } from "@/lib/asta";
import type { Vulnerability } from "@/lib/catalog";
import { handHcp } from "@/lib/deal-generator";
import { carteDaTesto } from "@/lib/mani-testo";
import { casuale, mescola, pesca } from "@/lib/serie-domande";

const LIVELLI = {
  facile: { nome: "Facile", quante: 7, difficolta: [1], xp: 0.8 },
  medio: { nome: "Medio", quante: 10, difficolta: [1, 2], xp: 1 },
  difficile: { nome: "Difficile", quante: 10, difficolta: [2, 3], xp: 1.5 },
};
type Id = keyof typeof LIVELLI;

const POSTO: Record<string, Posto> = { N: "north", E: "east", S: "south", W: "west" };
const ZONA: Record<string, Vulnerability> = { Nessuna: "none", NS: "ns", EW: "ew", Tutti: "both" };
const inAsta = (b: string) => (b === "Passo" ? PASSO : b === "Contro" ? CONTRO : b.replace("NT", "SA"));

/** «Pratica licita»: l'asta è già cominciata, tocca a te. */
export default function PraticaLicitaPage() {
  const t = useT();
  const sa = useTestoSA();
  const { saveGameResult } = useGameResults();
  return (
    <SerieDomande
      gioco="pratica-licita"
      titolo={t("Pratica Licita")}
      livelli={Object.entries(LIVELLI).map(([id, l]) => ({ ...l, id, nome: t(l.nome) }))}
      prepara={({ livello, indice, seme }) => {
        const { difficolta } = LIVELLI[livello as Id];
        const s = pesca(biddingScenarios, (v) => difficolta.includes(v.difficulty), seme, indice);
        const mano = s && carteDaTesto(s.handDisplay)?.[0];
        if (!s || !mano) return;
        const io = POSTO[s.position];
        const giuste = [s.correctBid, ...(s.alsoCorrect ?? [])];
        return {
          occhiello:
            s.system === "due-deboli"
              ? t("Accordo dell'esercizio: due deboli e 2♣ artificiale forte. Variante rispetto al corso Fiori 2022.")
              : s.topic === "Texas Transfer"
                ? t("Accordo dell'esercizio: transfer a livello due, non risposte naturali del corso Fiori 2022.")
                : undefined,
          scena: (
            <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
              {s.biddingHistory.length > 0 && (
                <div className="mx-auto w-full max-w-md px-3">
                  <GrigliaAsta dealer={POSTO[s.biddingHistory[0].seat]} bids={s.biddingHistory.map((b) => inAsta(b.bid))} ioSono={io} zona={ZONA[s.vulnerability]} />
                </div>
              )}
              <ManoScena carte={mano} nota={t("{n} punti", { n: handHcp(mano) })} />
            </div>
          ),
          testo: t("Che cosa dichiari?"),
          risposte: mescola([...giuste, ...s.wrongBids], casuale(seme + indice)).map((b) => ({ id: b, etichetta: t(sa(b)) })),
          giuste,
          spiegazione: sa(s.explanation),
          ripasso: `${s.handDisplay} · ${s.biddingHistory.map((b) => t(sa(b.bid))).join(", ")}`,
        };
      }}
      aFine={(e) => {
        const xp = Math.floor((20 + e.giuste * 5) * LIVELLI[e.livello as Id].xp);
        saveGameResult({ gameType: "pratica-licita", score: xp, details: { correctAnswers: e.giuste, totalScenarios: e.quante, difficulty: e.livello } });
        return premia(xp);
      }}
    />
  );
}
