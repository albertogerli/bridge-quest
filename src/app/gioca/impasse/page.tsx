"use client";

import { FilaCarte } from "@/components/giochi/carte-scena";
import { SerieDomande, premia } from "@/components/giochi/serie-domande";
import { useT } from "@/contexts/traduzioni-provider";
import { useGameResults } from "@/hooks/use-game-results";
import { impasseScenarios } from "@/data/impasse-data";
import { carteDaTesto } from "@/lib/mani-testo";
import { pesca } from "@/lib/serie-domande";

const LIVELLI = {
  facile: { nome: "Facile", quante: 10, xp: 0.8 },
  medio: { nome: "Medio", quante: 12, tempo: 15, xp: 1 },
  difficile: { nome: "Difficile", quante: 15, tempo: 8, xp: 1.5 },
};
type Id = keyof typeof LIVELLI;

/** «Impasse o drop?»: le due mani in un colore, e un onore che manca. */
export default function ImpassePage() {
  const t = useT();
  const { saveGameResult } = useGameResults();
  return (
    <SerieDomande
      gioco="impasse"
      titolo={t("Impasse o Drop?")}
      livelli={Object.entries(LIVELLI).map(([id, l]) => ({ ...l, id, nome: t(l.nome) }))}
      prepara={({ livello, indice, seme }) => {
        const s = pesca(impasseScenarios, (v) => v.difficulty === livello, seme, indice);
        const morto = s && carteDaTesto(s.dummy)?.[0];
        const mano = s && carteDaTesto(s.yourHand)?.[0];
        if (!s || !morto || !mano) return;
        return {
          occhiello: t("In linea avete {n} carte, agli avversari ne restano {m}", { n: s.totalCards, m: s.missingCards }),
          scena: (
            <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
              <FilaCarte carte={morto} etichetta={t("Morto")} />
              <FilaCarte carte={mano} etichetta={t("La tua mano")} />
            </div>
          ),
          testo: t("Manca {onore}: impasse o drop?", { onore: s.missingHonor }),
          risposte: [{ id: "impasse", etichetta: t("Impasse") }, { id: "drop", etichetta: t("Drop") }],
          giuste: [s.correctAnswer],
          spiegazione: s.explanation,
          ripasso: `${s.dummy} + ${s.yourHand}`,
        };
      }}
      aFine={(e) => {
        const xp = Math.floor(e.giuste * 12 * LIVELLI[e.livello as Id].xp);
        saveGameResult({ gameType: "impasse", score: xp, details: { correctAnswers: e.giuste, total: e.quante, difficulty: e.livello } });
        return premia(xp);
      }}
    />
  );
}
