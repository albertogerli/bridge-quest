"use client";

import { useMemo } from "react";
import { CarteDaTesto } from "@/components/giochi/carte-scena";
import { SerieDomande, premia } from "@/components/giochi/serie-domande";
import { useContrattoLeggibile } from "@/hooks/use-contratto-leggibile";
import { useT } from "@/contexts/traduzioni-provider";
import { useGameResults } from "@/hooks/use-game-results";
import type { ContentBlock, Course } from "@/lib/catalog";
import { manoNelTesto } from "@/lib/mani-testo";
import { casuale, mescola, pesca } from "@/lib/serie-domande";
import { useCatalog } from "@/store/use-catalog-store";

const LIVELLI = {
  facile: { nome: "Facile", quante: 8, xp: 0.8 },
  medio: { nome: "Medio", quante: 12, tempo: 45, xp: 1 },
  difficile: { nome: "Difficile", quante: 16, tempo: 30, xp: 1.5 },
};
type Id = keyof typeof LIVELLI;

interface Voce { blocco: ContentBlock; corso: string }

/** Le domande delle lezioni che stanno in piedi da sole, fuori dalla loro lezione. */
function domandeDei(corsi: Course[]): Voce[] {
  return corsi.flatMap((c) => c.worlds.flatMap((w) => w.lessons.flatMap((l) => l.modules.flatMap((m) =>
    m.content
      .filter((b) => !b.soloLezione && (
        b.type === "true-false" ? b.correctAnswer !== undefined
        : b.type === "hand-eval" ? b.correctValue !== undefined
        : (b.type === "quiz" || b.type === "bid-select") && !!b.options && b.correctAnswer !== undefined
      ))
      .map((blocco) => ({ blocco, corso: c.name })),
  ))));
}

/** Quattro numeri intorno al valore giusto, mescolati. */
function numeriIntorno(giusto: number, caso: () => number): number[] {
  const vicini = mescola([-3, -2, -1, 1, 2, 3].map((d) => giusto + d).filter((n) => n >= 0 && n <= 40), caso);
  return mescola([giusto, ...vicini.slice(0, 3)], caso);
}

/** «Quiz lampo»: le domande delle lezioni, pescate da tutti i corsi. */
export default function QuizLampoPage() {
  const t = useT();
  const contrattoLeggibile = useContrattoLeggibile();
  const { courses } = useCatalog();
  const { saveGameResult } = useGameResults();
  const voci = useMemo(() => domandeDei(courses), [courses]);
  return (
    <SerieDomande
      gioco="quiz-lampo"
      titolo={t("Quiz Lampo")}
      pronta={voci.length > 0}
      livelli={Object.entries(LIVELLI).map(([id, l]) => ({ ...l, id, nome: t(l.nome) }))}
      prepara={({ indice, seme }) => {
        const voce = pesca(voci, () => true, seme, indice);
        if (!voce) return;
        const { blocco: b, corso } = voce;
        const numeri = b.type === "hand-eval" ? numeriIntorno(b.correctValue!, casuale(seme + indice)) : null;
        const opzioni = numeri?.map(String) ?? (b.type === "true-false" ? [t("Vero"), t("Falso")] : b.options!);
        // Le dichiarazioni nei dati sono «1S», «2H»: a video 1♠, 2♥, come nella lezione.
        const risposte = opzioni.map((o, i) => ({ id: String(i), etichetta: contrattoLeggibile(o) }));
        const carte = b.cards || manoNelTesto(b.content);
        return {
          occhiello: corso,
          scena: carte ? <CarteDaTesto testo={carte} /> : null,
          testo: b.content,
          risposte: b.type === "true-false" ? risposte : mescola(risposte, casuale(seme + indice * 31 + 7)),
          giuste: [String(numeri ? numeri.indexOf(b.correctValue!) : b.correctAnswer)],
          spiegazione: b.explanation ?? "",
        };
      }}
      aFine={(e) => {
        // Il record vale una carta della collezione: si salva sui punti pieni.
        try {
          const record = Number(localStorage.getItem("bq_quiz_lampo_best") ?? 0);
          if (e.punti > record) localStorage.setItem("bq_quiz_lampo_best", String(e.punti));
        } catch {}
        const xp = Math.floor((e.giuste * 15 + (e.punti - e.giuste * 100)) * LIVELLI[e.livello as Id].xp);
        saveGameResult({
          gameType: "quiz-lampo",
          score: xp,
          details: { correctAnswers: e.giuste, totalQuestions: e.quante, difficulty: e.livello, maxCombo: e.diFila },
        });
        return premia(xp);
      }}
    />
  );
}
