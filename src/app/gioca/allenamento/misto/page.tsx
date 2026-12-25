"use client";

import { useContaVeloce } from "@/components/giochi/esercizi/conta-veloce";
import { useCosaApri } from "@/components/giochi/esercizi/cosa-apri";
import { useImpasse } from "@/components/giochi/esercizi/impasse";
import { usePraticaLicita } from "@/components/giochi/esercizi/pratica-licita";
import { useQualeContratto } from "@/components/giochi/esercizi/quale-contratto";
import { useQuizLampo } from "@/components/giochi/esercizi/quiz-lampo";
import { useQuizPrese } from "@/components/giochi/esercizi/quiz-prese";
import { useSegnali } from "@/components/giochi/esercizi/segnali";
import { useTrovaErrore } from "@/components/giochi/esercizi/trova-errore";
import { SerieDomande, premia } from "@/components/giochi/serie-domande";
import { useT } from "@/contexts/traduzioni-provider";
import { useGameResults } from "@/hooks/use-game-results";
import { pariGrado, turno } from "@/lib/allenamento-misto";

const LIVELLI = {
  facile: { nome: "Facile", xp: 0.8 },
  medio: { nome: "Medio", xp: 1 },
  difficile: { nome: "Difficile", xp: 1.5 },
};
type Id = keyof typeof LIVELLI;

/**
 * ALLENAMENTO MISTO (25/12/2026): dieci domande, ognuna da un esercizio
 * diverso. Senza tempo: passare da un'asta a una fila di carte chiede già di
 * capire ogni volta che cosa si sta guardando.
 */
export default function AllenamentoMistoPage() {
  const t = useT();
  const { saveGameResult } = useGameResults();
  const esercizi = [
    useCosaApri(), useContaVeloce(), useImpasse(), useQuizLampo(), usePraticaLicita(),
    useSegnali(), useTrovaErrore(), useQualeContratto(), useQuizPrese(),
  ];
  return (
    <SerieDomande
      gioco="allenamento"
      titolo={t("Allenamento misto")}
      livelli={Object.entries(LIVELLI).map(([id, l]) => ({ id, nome: t(l.nome), quante: 10 }))}
      prepara={async ({ livello, indice, seme }) => {
        const grado = Object.keys(LIVELLI).indexOf(livello);
        // Chi non ha ancora i suoi dati (o non trova una domanda) cede il posto.
        for (let k = 0; k < esercizi.length; k++) {
          const e = esercizi[(turno(esercizi.length, indice, seme) + k) % esercizi.length];
          if (e.pronta === false) continue;
          const d = await e.prepara({ livello: pariGrado(e.livelli, grado).id, indice, seme });
          if (d) return { ...d, occhiello: d.occhiello ? `${e.titolo} · ${d.occhiello}` : e.titolo };
        }
      }}
      aFine={(e) => {
        const xp = Math.floor((20 + e.giuste * 8) * LIVELLI[e.livello as Id].xp);
        // La tabella dei risultati accetta un elenco chiuso di giochi: il misto
        // va con il Quiz lampo, e `misto` lo distingue.
        saveGameResult({
          gameType: "quiz-lampo",
          score: xp,
          details: { misto: true, correctAnswers: e.giuste, totalQuestions: e.quante, difficulty: e.livello, maxCombo: e.diFila },
        });
        return premia(xp);
      }}
    />
  );
}
