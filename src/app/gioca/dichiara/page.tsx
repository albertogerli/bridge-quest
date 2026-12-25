"use client";

import { ManoScena } from "@/components/giochi/carte-scena";
import { SerieDomande, premia } from "@/components/giochi/serie-domande";
import { useT } from "@/contexts/traduzioni-provider";
import { openingScenarios } from "@/data/opening-scenarios";
import { useGameResults } from "@/hooks/use-game-results";
import { useTestoSA } from "@/hooks/use-testo-sa";
import { carteDaTesto } from "@/lib/mani-testo";
import { casuale, mescola, pesca } from "@/lib/serie-domande";

const LIVELLI = {
  facile: { nome: "Facile", quante: 10, xp: 0.8 },
  medio: { nome: "Medio", quante: 10, tempo: 40, xp: 1 },
  difficile: { nome: "Difficile", quante: 10, tempo: 25, xp: 1.5 },
};
type Id = keyof typeof LIVELLI;

/**
 * «Dichiara!»: l'apertura giusta, su mani scritte a mano dagli insegnanti (e
 * qui il passo è fra le risposte). Più si sale di livello meno è già contato.
 */
export default function DichiaraPage() {
  const t = useT();
  const sa = useTestoSA();
  const { saveGameResult } = useGameResults();
  return (
    <SerieDomande
      gioco="dichiara"
      titolo={t("Dichiara!")}
      livelli={Object.entries(LIVELLI).map(([id, l]) => ({ ...l, id, nome: t(l.nome) }))}
      prepara={({ livello, indice, seme }) => {
        const s = pesca(openingScenarios, () => true, seme, indice);
        const mano = s && carteDaTesto(s.hand)?.[0];
        if (!s || !mano) return;
        const punti = t("{n} punti", { n: s.hcp });
        return {
          occhiello: t("Sei Sud e parli per primo"),
          scena: <ManoScena carte={mano} nota={livello === "facile" ? `${punti} · ${s.distribution}` : livello === "medio" ? punti : undefined} />,
          testo: t("Che cosa dichiari?"),
          risposte: mescola(s.options, casuale(seme + indice * 31 + 7)).map((o) => ({ id: o, etichetta: t(sa(o)) })),
          giuste: [s.correctBid],
          spiegazione: `${sa(s.explanation)}. ${t("Riferimento: FIGB Fiori 2022, quinta maggiore e quadri quarto. 2SA 21–23; 2♣ bilanciata da 24.")}`,
          ripasso: s.hand,
        };
      }}
      aFine={(e) => {
        const xp = Math.floor((20 + e.giuste * 5) * LIVELLI[e.livello as Id].xp);
        saveGameResult({ gameType: "dichiara", score: xp, details: { correctBids: e.giuste, totalHands: e.quante, difficulty: e.livello } });
        return premia(xp);
      }}
    />
  );
}
