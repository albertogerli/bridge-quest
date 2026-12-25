"use client";

import { useContrattoLeggibile } from "@/hooks/use-contratto-leggibile";
import { ManoScena } from "@/components/giochi/carte-scena";
import { premia, type Domanda, type Esercizio } from "@/components/giochi/serie-domande";
import { useT } from "@/contexts/traduzioni-provider";
import { openingScenarios } from "@/data/opening-scenarios";
import { useGameResults } from "@/hooks/use-game-results";
import { useTestoSA } from "@/hooks/use-testo-sa";
import { aperturaConsigliata } from "@/lib/apertura";
import { DEAL_TEMPLATES, generateDeals, handHcp } from "@/lib/deal-generator";
import { carteDaTesto } from "@/lib/mani-testo";
import { casuale, mescola, pesca } from "@/lib/serie-domande";

/** Le risposte ai livelli alti: il passo e tutte le aperture che la regola può produrre. */
const RISPOSTE = ["Passo", "1♣", "1♦", "1♥", "1♠", "1SA", "2♣", "2♦", "2♥", "2♠", "2SA", "3♣", "3♦", "3♥", "3♠"];

const LIVELLI = {
  facile: { nome: "Facile", quante: 10 },
  medio: { nome: "Medio", quante: 10 },
  difficile: { nome: "Difficile", quante: 10, tempo: 25 },
};

/**
 * «Cosa apri?» — l'apertura giusta. Dal 25/12/2026 comprende «Dichiara!», che
 * era lo stesso esercizio su un'altra pagina.
 *
 * FACILE: le mani scritte dagli insegnanti, quattro risposte, punti e
 * distribuzione già contati. MEDIO: mani sempre nuove e tutte le aperture, con
 * i punti. DIFFICILE: punti da contare e tempo.
 *
 * Le mani nuove le fa il generatore e la risposta la deduce
 * `aperturaConsigliata`. Si scartano quelle su cui la regola tace: due aperture
 * difendibili, trasformate in esercizio, insegnerebbero che una è sbagliata. Il
 * generatore dà sempre mani d'apertura: perché «Passo» sia ogni tanto la
 * risposta, una domanda su tre viene dalle mani degli insegnanti.
 */
export function useCosaApri(): Esercizio {
  const t = useT();
  const sa = useTestoSA();
  const contrattoLeggibile = useContrattoLeggibile();
  const { saveGameResult } = useGameResults();
  const riferimento = t("Riferimento: FIGB Fiori 2022, quinta maggiore e quadri quarto. 2SA 21–23; 2♣ bilanciata da 24.");
  const tutte = RISPOSTE.map((id) => ({ id, etichetta: id === "Passo" ? t("Passo") : contrattoLeggibile(id) }));

  const scritta = (livello: string, indice: number, seme: number): Domanda | undefined => {
    const s = pesca(openingScenarios, () => true, seme, indice);
    const mano = s && carteDaTesto(s.hand)?.[0];
    if (!s || !mano) return;
    const facile = livello === "facile";
    const id = (b: string) => b.replace("NT", "SA");
    const punti = t("{n} punti", { n: s.hcp });
    return {
      occhiello: t("Sei Sud e parli per primo"),
      scena: <ManoScena carte={mano} nota={facile ? `${punti} · ${s.distribution}` : livello === "medio" ? punti : undefined} />,
      testo: t("Cosa apri?"),
      risposte: facile ? mescola(s.options, casuale(seme + indice * 31 + 7)).map((o) => ({ id: id(o), etichetta: t(sa(o)) })) : tutte,
      giuste: [id(s.correctBid)],
      colonne: facile ? 2 : 5,
      spiegazione: `${sa(s.explanation)}. ${riferimento}`,
      ripasso: s.hand,
    };
  };

  return {
    gioco: "cosa-apri",
    titolo: t("Cosa apri?"),
    livelli: Object.entries(LIVELLI).map(([id, l]) => ({ ...l, id, nome: t(l.nome) })),
    prepara: ({ livello, indice, seme }) => {
      if (livello === "facile" || indice % 3 === 2) return scritta(livello, indice, seme);
      // Si prova finché non esce una mano su cui la regola ha una risposta
      // sola. Il modello ruota, così l'esercizio non diventa monotono.
      for (let k = 0; k < 40; k++) {
        const { constraints } = DEAL_TEMPLATES[(indice + k) % DEAL_TEMPLATES.length];
        const mano = generateDeals(constraints, { count: 1, seed: seme + indice * 97 + k }).deals[0]?.south;
        const attesa = mano && aperturaConsigliata(mano, t);
        if (!attesa) continue;
        const punti = t("{n} punti", { n: handHcp(mano) });
        return {
          occhiello: t("Sei Sud e parli per primo"),
          scena: <ManoScena carte={mano} nota={livello === "medio" ? punti : undefined} />,
          testo: t("Cosa apri?"),
          risposte: tutte,
          giuste: [attesa.bid],
          colonne: 5,
          spiegazione: `${attesa.perche} ${riferimento}`,
          ripasso: `${t("Cosa apri?")} ${punti}`,
        };
      }
    },
    aFine: (e) => {
      saveGameResult({ gameType: "cosa-apri", score: e.giuste, details: { mani: e.quante, difficulty: e.livello } });
      return premia(20 + e.giuste * 5);
    },
  };
}
