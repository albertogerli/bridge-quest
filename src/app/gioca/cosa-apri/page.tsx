"use client";

import { useContrattoLeggibile } from "@/hooks/use-contratto-leggibile";
import { ManoScena } from "@/components/giochi/carte-scena";
import { SerieDomande, premia } from "@/components/giochi/serie-domande";
import { useT } from "@/contexts/traduzioni-provider";
import { useGameResults } from "@/hooks/use-game-results";
import { aperturaConsigliata } from "@/lib/apertura";
import { DEAL_TEMPLATES, generateDeals, handHcp } from "@/lib/deal-generator";

/** Le dichiarazioni fra cui scegliere: quelle che la regola può produrre. */
const RISPOSTE = ["1♣", "1♦", "1♥", "1♠", "1SA", "2♣", "2♦", "2♥", "2♠", "2SA", "3♣", "3♦", "3♥", "3♠"];

/**
 * «Cosa apri?» — esercizi di licita su mani generate.
 *
 * Gli esercizi di licita del catalogo sono scritti a mano, quindi finiscono.
 * Qui le mani le produce il generatore con vincoli e la risposta la deduce
 * `aperturaConsigliata` dalla mano stessa: non si esauriscono mai.
 *
 * Si scartano le mani su cui la regola tace. Sono i casi in cui due aperture
 * sono entrambe difendibili: trasformarli in esercizio insegnerebbe che una
 * delle due è sbagliata.
 */
export default function CosaApriPage() {
  const t = useT();
  const contrattoLeggibile = useContrattoLeggibile();
  const { saveGameResult } = useGameResults();
  return (
    <SerieDomande
      gioco="cosa-apri"
      titolo={t("Cosa apri?")}
      livelli={[{ id: "unico", nome: "", quante: 10 }]}
      prepara={({ indice, seme }) => {
        // Si prova finché non esce una mano su cui la regola ha una risposta
        // sola. Il modello ruota, così l'esercizio non diventa monotono.
        for (let k = 0; k < 40; k++) {
          const { constraints } = DEAL_TEMPLATES[(indice + k) % DEAL_TEMPLATES.length];
          const mano = generateDeals(constraints, { count: 1, seed: seme + indice * 97 + k }).deals[0]?.south;
          const attesa = mano && aperturaConsigliata(mano, t);
          if (!attesa) continue;
          return {
            occhiello: t("Sei Sud e parli per primo"),
            scena: <ManoScena carte={mano} nota={t("{n} punti", { n: handHcp(mano) })} />,
            testo: t("Cosa apri?"),
            risposte: RISPOSTE.map((id) => ({ id, etichetta: contrattoLeggibile(id) })),
            giuste: [attesa.bid],
            colonne: 5,
            spiegazione: `${attesa.perche} ${t("Riferimento: FIGB Fiori 2022, quinta maggiore e quadri quarto. 2SA 21–23; 2♣ bilanciata da 24.")}`,
            ripasso: `${t("Cosa apri?")} ${t("{n} punti", { n: handHcp(mano) })}`,
          };
        }
      }}
      aFine={(e) => {
        saveGameResult({ gameType: "cosa-apri", score: e.giuste, details: { mani: e.quante } });
        return premia(20 + e.giuste * 5);
      }}
    />
  );
}
