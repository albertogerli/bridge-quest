"use client";

import { ChevronRight } from "lucide-react";
import Link from "@/components/link";
import { Gruppo, type Voce } from "@/components/giochi/tessere";
import { TestataPagina } from "@/components/testata-pagina";
import { useT } from "@/contexts/traduzioni-provider";

/**
 * Tutti gli esercizi brevi: in cima quello che non chiede di scegliere, sotto
 * uno per uno. Come in «Gioca», li vedono anche le classi «solo il corso».
 */
export default function AllenamentoPage() {
  const t = useT();
  const gruppi: { titolo: string; voci: Voce[] }[] = [
    {
      titolo: t("La licita"),
      voci: [
        { href: "/gioca/cosa-apri", icona: "apri", titolo: t("Cosa apri?"), descrizione: t("Scegli l'apertura giusta per ogni mano") },
        { href: "/gioca/pratica-licita", icona: "pratica", titolo: t("Pratica Licita"), descrizione: t("Esercitati nella dichiarazione: Texas, Stayman e altro") },
        { href: "/gioca/quale-contratto", icona: "contratto", titolo: t("Che contratto giocate?"), descrizione: t("Vedi le due mani: fin dove potete arrivare?") },
      ],
    },
    {
      titolo: t("Il gioco e la difesa"),
      voci: [
        { href: "/gioca/quiz-prese", icona: "prese", titolo: t("Quante prese?"), descrizione: t("Vedi tutte le mani e conta le prese di Nord-Sud") },
        { href: "/gioca/impasse", icona: "impasse", titolo: t("Impasse o Drop?"), descrizione: t("Decidi in 5 secondi: impasse o caduta?") },
        { href: "/gioca/segnali", icona: "segnali", titolo: t("Segnali in Difesa"), descrizione: t("In difesa si parla con le carte: dai e leggi i segnali") },
      ],
    },
    {
      titolo: t("Veloci"),
      voci: [
        { href: "/gioca/conta-veloce", icona: "conta", titolo: t("Conta Veloce"), descrizione: t("Conta i Punti Onore a tempo! Quanto sei veloce?") },
        { href: "/gioca/quiz-lampo", icona: "lampo", titolo: t("Quiz Lampo"), descrizione: t("Domande brevi su tutto il programma") },
        { href: "/gioca/trova-errore", icona: "errore", titolo: t("Trova l'Errore"), descrizione: t("Trova l'errore nella dichiarazione o giocata") },
        { href: "/gioca/memory", icona: "memory", titolo: t("Memory Bridge"), descrizione: t("Abbina carte e concetti. Allena la memoria!") },
      ],
    },
  ];
  return (
    <div className="px-4 pb-10 pt-5 sm:px-6 lg:px-8 lg:pt-10">
      <TestataPagina
        titolo={t("Allenamento")}
        sotto={t("Dieci domande, ognuna di un tipo diverso")}
        gettone="esercizi"
        fondo="panno"
        indietro={{ href: "/gioca", testo: t("Gioca") }}
      >
        <Link href="/gioca/allenamento/misto" className="inline-flex min-h-12 items-center gap-2 rounded-full bg-white px-6 text-base font-bold text-panno transition-transform active:scale-[0.98]">
          {t("Comincia")}
          <ChevronRight className="size-5" aria-hidden="true" />
        </Link>
      </TestataPagina>
      {gruppi.map((g) => <Gruppo key={g.titolo} titolo={g.titolo} voci={g.voci} />)}
    </div>
  );
}
