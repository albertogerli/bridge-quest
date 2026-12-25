"use client";

import { CarteDaTesto } from "@/components/giochi/carte-scena";
import { SerieDomande, premia } from "@/components/giochi/serie-domande";
import { TestoSemi } from "@/components/bridge/testo-semi";
import { useT } from "@/contexts/traduzioni-provider";
import { useGameResults } from "@/hooks/use-game-results";
import { useTestoSA } from "@/hooks/use-testo-sa";
import { useLingua } from "@/hooks/use-lingua";
import { casuale, mescola, pesca } from "@/lib/serie-domande";
import { useErrorScenarios } from "@/store/use-trova-errore-store";

const LIVELLI = {
  facile: { nome: "Facile", quante: 10, xp: 0.8 },
  medio: { nome: "Medio", quante: 10, tempo: 45, xp: 1 },
  difficile: { nome: "Difficile", quante: 10, tempo: 45, xp: 1.5 },
};
type Id = keyof typeof LIVELLI;
const CATEGORIA = { licita: "Licita", gioco: "Gioco", difesa: "Difesa" };

/** «Morto: ♠K82  Mano: ♠A94»: le carte non si traducono, le parole che le presentano sì. */
const traduciPosti = (testo: string, t: ReturnType<typeof useT>) =>
  testo
    .replace(/(Morto|Mano|Attacco|Apertore|Nord|Sud|Est|Ovest)(?=:)/g, (p) => t(p))
    .replace("(nessun altro ingresso)", () => t("(nessun altro ingresso)"))
    .replace("(Est gioca: 2♣ sull'Asso)", () => t("(Est gioca: 2♣ sull'Asso)"));

/** «Trova l'errore»: una situazione raccontata, e quattro cose che possono essere andate storte. */
export default function TrovaErrorePage() {
  const t = useT();
  const sa = useTestoSA();
  const inglese = useLingua().lingua === "en";
  const { saveGameResult } = useGameResults();
  const { scenarios, isLoaded, error } = useErrorScenarios();
  return (
    <SerieDomande
      gioco="trova-errore"
      titolo={t("Trova l'Errore")}
      pronta={isLoaded || !!error}
      livelli={Object.entries(LIVELLI).map(([id, l]) => ({ ...l, id, nome: t(l.nome) }))}
      prepara={({ livello, indice, seme }) => {
        const s = pesca(scenarios, (v) => v.difficulty === livello, seme, indice);
        if (!s) return;
        return {
          occhiello: t(CATEGORIA[s.category]),
          scena: (
            <>
              {s.cards && <CarteDaTesto testo={traduciPosti(sa(s.cards), t)} />}
              {!!s.sequence?.length && (
                <ol className="flex flex-wrap justify-center gap-1.5 px-4" aria-label={t("Sequenza di licita")}>
                  {s.sequence.map((b, i) => (
                    <li key={i} className="rounded-lg bg-[var(--carta-fondo)] px-2.5 py-1 text-base font-bold text-[#17212b]"><TestoSemi testo={sa(t(b))} /></li>
                  ))}
                </ol>
              )}
            </>
          ),
          testo: (inglese && s.situationEn) || sa(s.situation),
          risposte: mescola(s.options.map((o, i) => ({ id: String(i), etichetta: sa(t(o)) })), casuale(seme + indice * 31 + 7)),
          giuste: [String(s.correctAnswer)],
          colonne: 1,
          spiegazione: (inglese && s.explanationEn) || sa(s.explanation),
        };
      }}
      aFine={(e) => {
        const xp = Math.floor((e.giuste * 20 + 10) * LIVELLI[e.livello as Id].xp);
        saveGameResult({ gameType: "trova-errore", score: xp, details: { correctAnswers: e.giuste, totalRounds: e.quante, difficulty: e.livello } });
        return premia(xp);
      }}
    />
  );
}
