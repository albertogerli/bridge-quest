"use client";

import { ManoScena } from "@/components/giochi/carte-scena";
import { SerieDomande, premia } from "@/components/giochi/serie-domande";
import { useT } from "@/contexts/traduzioni-provider";
import { useGameResults } from "@/hooks/use-game-results";
import type { Card } from "@/lib/bridge-engine";
import { generateDeals, handHcp } from "@/lib/deal-generator";
import { casuale, mescola } from "@/lib/serie-domande";

const LIVELLI = {
  facile: { nome: "Facile", quante: 8, risposte: 4, scarto: 5, xp: 0.8 },
  medio: { nome: "Medio", quante: 10, tempo: 20, risposte: 4, scarto: 3, xp: 1 },
  difficile: { nome: "Difficile", quante: 12, tempo: 10, risposte: 6, scarto: 2, xp: 1.5 },
};
type Id = keyof typeof LIVELLI;

const VALORI = [["A", 4], ["K", 3], ["Q", 2], ["J", 1]] as const;

/** «4 + 4 + 3 + 1 = 12»: il conto scritto, non solo il totale. */
function conto(mano: Card[]): string {
  const punti = VALORI.flatMap(([r, v]) => mano.filter((c) => c.rank === r).map(() => v));
  return punti.length > 1 ? `${punti.join(" + ")} = ${handHcp(mano)}` : String(handHcp(mano));
}

/** «Conta veloce»: i punti onori di una mano. */
export default function ContaVelocePage() {
  const t = useT();
  const { saveGameResult } = useGameResults();
  return (
    <SerieDomande
      gioco="conta-veloce"
      titolo={t("Conta Veloce")}
      livelli={Object.entries(LIVELLI).map(([id, l]) => ({ ...l, id, nome: t(l.nome) }))}
      prepara={({ livello, indice, seme }) => {
        const l = LIVELLI[livello as Id];
        const semeMano = seme + indice * 101;
        const mano = generateDeals({}, { count: 1, seed: semeMano }).deals[0].south;
        const punti = handHcp(mano);
        const caso = casuale(semeMano);
        const vicini = Array.from({ length: l.scarto * 2 + 1 }, (_, i) => punti - l.scarto + i).filter((n) => n >= 0 && n !== punti);
        const altri = mescola(vicini, caso).slice(0, l.risposte - 1);
        // Vicino allo zero i vicini di sotto non esistono: si completa salendo.
        for (let n = punti + l.scarto + 1; altri.length < l.risposte - 1; n++) altri.push(n);
        return {
          occhiello: t("Asso 4, Re 3, Donna 2, Fante 1"),
          scena: <ManoScena carte={mano} />,
          testo: t("Quanti punti onori?"),
          risposte: [punti, ...altri].sort((a, b) => a - b).map((n) => ({ id: String(n), etichetta: String(n) })),
          giuste: [String(punti)],
          colonne: l.risposte > 4 ? 3 : 2,
          spiegazione: conto(mano),
        };
      }}
      aFine={(e) => {
        const xp = Math.floor((Math.floor(e.punti / 50) + 20) * LIVELLI[e.livello as Id].xp);
        saveGameResult({
          gameType: "conta-veloce",
          score: xp,
          details: { rounds: e.quante, correct: e.giuste, bestStreak: e.diFila, difficulty: e.livello },
        });
        return premia(xp);
      }}
    />
  );
}
