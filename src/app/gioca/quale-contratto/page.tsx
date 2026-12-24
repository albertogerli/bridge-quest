"use client";

import { DueMani } from "@/components/giochi/carte-scena";
import { SerieDomande, premia } from "@/components/giochi/serie-domande";
import { TestoSemi } from "@/components/bridge/testo-semi";
import { useT } from "@/contexts/traduzioni-provider";
import { useGameResults } from "@/hooks/use-game-results";
import { useTestoSA } from "@/hooks/use-testo-sa";
import { useContrattoLeggibile } from "@/hooks/use-contratto-leggibile";
import { calcTableAndPar, strainOf } from "@/lib/dds-table";
import { DEAL_TEMPLATES, generateDeals, handHcp } from "@/lib/deal-generator";
import { preseNs, valutaScelte, type SceltaId } from "@/lib/quale-contratto";

/** Modelli che producono mani in cui la domanda «manche o slam?» ha senso. */
const MODELLI = ["invito-manche", "invito-slam", "manche-sicura", "apertura-1nt"];

/** Le risposte: le famiglie di contratto, valutate in `lib/quale-contratto`. */
const SCELTE: { id: SceltaId; etichetta: string }[] = [
  { id: "parziale", etichetta: "Parziale" },
  { id: "3sa", etichetta: "3SA" },
  { id: "nobile", etichetta: "4♥/4♠" },
  { id: "minore", etichetta: "5♦/5♣" },
  { id: "slam", etichetta: "Slam (6)" },
];

/**
 * «Che contratto giocate?»
 *
 * PERCHÉ NON UN TAVOLO DI LICITA COMPLETO
 * Simulare l'intera dichiarazione richiederebbe le regole di risposta del
 * sistema, e sono materia su cui due insegnanti litigano volentieri: una
 * regola scritta male qui non è un difetto tecnico, è una lezione sbagliata
 * data a mille persone.
 *
 * Qui si isola invece la domanda che conta di più e su cui la risposta è
 * VERIFICABILE: viste le due mani della linea, fin dove si può arrivare? Il
 * metro non è un'opinione, è il double dummy — quante prese fa davvero quella
 * combinazione, seme per seme. Giusta è la scelta che rende di più, non il
 * livello più alto: vedi `lib/quale-contratto.ts`.
 *
 * Gli avversari passano, come al tavolo di allenamento: l'esercizio è la
 * valutazione della propria forza, non l'interferenza.
 */
export default function QualeContrattoPage() {
  const contrattoLeggibile = useContrattoLeggibile();
  const t = useT();
  const sa = useTestoSA();
  const { saveGameResult } = useGameResults();
  return (
    <SerieDomande
      gioco="quale-contratto"
      titolo={t("Che contratto giocate?")}
      livelli={[{ id: "unico", nome: "", quante: 8 }]}
      prepara={async ({ indice, seme }) => {
        const modello = DEAL_TEMPLATES.find((m) => m.id === MODELLI[indice % MODELLI.length]) ?? DEAL_TEMPLATES[0];
        const deal = generateDeals(modello.constraints, { count: 1, seed: seme + indice * 131 }).deals[0];
        if (!deal) return;
        const { table, par } = await calcTableAndPar(deal, "south", "none");
        const { giuste, migliore } = valutaScelte(table);
        const punti = handHcp(deal.north) + handHcp(deal.south);
        const rendePiu = t("Il contratto che rende di più è {contratto}.", { contratto: sa(contrattoLeggibile(migliore).replace("SA", "NT")) });
        return {
          occhiello: `${t("Gli avversari passano")} · ${t("{n} punti in due", { n: punti })}`,
          scena: <DueMani nord={deal.north} sud={deal.south} />,
          testo: t("Fin dove potete arrivare?"),
          risposte: SCELTE.map((s) => ({ id: s.id, etichetta: t(s.etichetta) })),
          giuste,
          colonne: 3,
          spiegazione: rendePiu,
          ripasso: t("{n} punti in due", { n: punti }),
          dettaglio: (
            <>
              <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-base font-semibold">
                {([null, "spade", "heart", "diamond", "club"] as const).map((s) => (
                  <li key={s ?? "sa"}>
                    <TestoSemi testo={s ? { spade: "♠", heart: "♥", diamond: "♦", club: "♣" }[s] : t("SA")} /> {t("{n} prese", { n: preseNs(table, strainOf(s)) })}
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-sm text-muted-foreground">
                <TestoSemi testo={t("Par della mano: {par}. Il conteggio è a carte scoperte: al tavolo qualche presa in più o in meno dipende dall'attacco.", { par: par.contracts.map((c) => { const [contratto, linea] = c.split("-"); return `${sa(contrattoLeggibile(contratto).replace("SA", "NT"))} ${linea ?? ""}`.trim(); }).join(", ") })} />
              </p>
            </>
          ),
        };
      }}
      aFine={(e) => {
        saveGameResult({ gameType: "quale-contratto", score: e.giuste, details: { mani: e.quante } });
        return premia(20 + e.giuste * 5);
      }}
    />
  );
}
