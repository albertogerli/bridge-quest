"use client";

import { Diagramma } from "@/components/giochi/carte-scena";
import { SerieDomande, premia } from "@/components/giochi/serie-domande";
import { useT } from "@/contexts/traduzioni-provider";
import { useGameResults } from "@/hooks/use-game-results";
import { calcDdsTable, strainOf } from "@/lib/dds-table";
import { generateDeals } from "@/lib/deal-generator";
import { buildOptions, nextSeed, POINTS_EXACT, QUIZ_LEVELS, scoreAnswer, strainForRound, strainLabel } from "@/lib/trick-quiz";

/**
 * «Quante prese fa Nord-Sud?»
 *
 * Il primo quiz della piattaforma che non è scritto a mano: le mani vengono
 * dal generatore, la risposta dal double dummy. Gli altri 230 quiz sono
 * ciascuno il frutto di lavoro d'autore, e per questo coprono solo gli
 * argomenti che qualcuno ha avuto tempo di scrivere.
 *
 * Si vedono tutte e quattro le mani: è un esercizio di conteggio, non di
 * valutazione. Con le sole carte di Nord-Sud la risposta esatta sarebbe
 * indovinello anche per un campione.
 *
 * CHI GIOCA E CHI ATTACCA, DETTO. Il double dummy conta con Sud dichiarante e
 * Ovest all'attacco: gli avversari incassano per primi e possono togliere a
 * Nord-Sud prese che sembrano sicure. Senza dirlo, «come possono non esserci
 * le due prese a picche?» (Lillo Irrera, 19/11/2026: ♠AK in linea, risposta 1
 * perché Est-Ovest ne fanno 12 attaccando).
 */
export default function QuizPresePage() {
  const t = useT();
  const { saveGameResult } = useGameResults();
  return (
    <SerieDomande
      gioco="quiz-prese"
      titolo={t("Quante prese?")}
      livelli={QUIZ_LEVELS.map((l) => ({ id: l.id, nome: t(l.label), quante: 8 }))}
      prepara={async ({ livello, indice, seme }) => {
        const lv = QUIZ_LEVELS.find((l) => l.id === livello)!;
        const semeMano = nextSeed(seme, indice);
        const strain = strainForRound(lv, seme, indice);
        // Nessun vincolo sulle mani: una distribuzione qualsiasi è già un buon
        // esercizio, e vincolarla renderebbe le domande tutte simili.
        const deal = generateDeals({}, { count: 1, seed: semeMano }).deals[0];
        const giuste = (await calcDdsTable(deal)).tricks[strainOf(strain)].south;
        const testo = t("Sud gioca a {denominazione} e attacca Ovest. Quante prese fa Nord-Sud?", { denominazione: t(strainLabel(strain)) });
        return {
          scena: <Diagramma deal={deal} />,
          testo,
          risposte: buildOptions(giuste, semeMano).map((n) => ({ id: String(n), etichetta: String(n) })),
          giuste: [String(giuste)],
          commento: (scelta) => scoreAnswer(Number(scelta), giuste, t).message,
          spiegazione: t("Attacca Ovest: con gioco perfetto gli avversari incassano prima le loro prese, e alcune di quelle di Nord-Sud possono non arrivare mai, anche gli assi. Il conteggio è a carte scoperte: al tavolo, senza vedere le mani avversarie, non tutte queste prese sarebbero trovabili."),
        };
      }}
      aFine={(e) => {
        saveGameResult({ gameType: "quiz-prese", score: e.giuste * POINTS_EXACT, details: { mani: e.quante } });
        return premia(20 + e.giuste * 5);
      }}
    />
  );
}
