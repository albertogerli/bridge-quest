"use client";

import { useState, useEffect } from "react";
import { useT } from "@/contexts/traduzioni-provider";
import { AvvisoRichiesteAmicizia } from "@/components/avviso-richieste-amicizia";
import Link from "@/components/link";
import { useSmazzate } from "@/store/use-smazzate-store";
import { useProfile } from "@/hooks/use-profile";
import { getWeekNum } from "@/lib/tournament-stats";
import { useNascosti } from "@/hooks/use-permessi";
import { ManoDelGiornoTessera } from "@/components/home/mano-del-giorno-tessera";
import { Check } from "lucide-react";
import { Gettone, type NomeGettone } from "@/components/tre/gettone";

/**
 * GIOCA (24/12/2026): la mano di oggi già sul panno, poi quattro gruppi detti
 * con un verbo — gioca, allenati, sfida, con gli amici. Sul telefono stava in
 * cinque schermate, una riga per gioco con la sua spiegazione; adesso in due,
 * con due tessere per riga. Le spiegazioni restano sul computer.
 */

interface Voce {
  href: string;
  titolo: string;
  descrizione: string;
  icona: NomeGettone;
  /** Sotto il nome: i punti in palio. */
  etichetta?: string;
  fatta?: boolean;
}

export default function GiocaPage() {
  const t = useT();
  const profile = useProfile();
  const { nascosti } = useNascosti();
  const [dailyDone, setDailyDone] = useState(false);
  const [tournamentDone, setTournamentDone] = useState(false);
  const [onboarded, setOnboarded] = useState(false);
  const [randomIdx, setRandomIdx] = useState(0);
  const { smazzate: allSmazzate, playable: playableSmazzate, isLoaded } = useSmazzate();

  useEffect(() => {
    if (!isLoaded) return;
    try {
      const today = new Date().toISOString().slice(0, 10);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- stato client-only (localStorage) letto dopo il mount per evitare hydration mismatch SSR: pattern intenzionale
      setDailyDone(localStorage.getItem("bq_daily_completed") === today);
      // Pratica Libera: pesca da playable per evitare smazzate con HCP incoerenti.
      // Salviamo l'INDICE in playable, ma il routing usa allSmazzate: convertiamo.
      if (playableSmazzate.length > 0) {
        const picked = playableSmazzate[Math.floor(Math.random() * playableSmazzate.length)];
        const idxInAll = allSmazzate.findIndex((s) => s.id === picked.id);
        setRandomIdx(idxInAll >= 0 ? idxInAll : 0);
      }
      // Check tournament completion for current week (stesso calcolo della
      // pagina torneo: duplicarlo qui rischiava di far divergere le settimane)
      const weekNum = getWeekNum(Date.now());
      setTournamentDone(!!localStorage.getItem(`bq_tournament_week_${weekNum}`));
      setOnboarded(localStorage.getItem("bq_onboarded") === "1");
    } catch {}
  }, [isLoaded, allSmazzate, playableSmazzate]);

  const xp = profile.xpLabel;

  const gruppi: { titolo: string; voci: Voce[] }[] = [
    {
      titolo: t("Gioca"),
      voci: [
        { href: `/gioca/smazzata?random=${randomIdx}`, icona: "caso", titolo: t("Una mano a caso"), descrizione: t("Gioca una mano casuale dalle {n} disponibili", { n: allSmazzate.length }) },
        { href: "/gioca/smazzata", icona: "scegli", titolo: t("Scegli la mano"), descrizione: t("Sfoglia e gioca le {n} mani per lezione", { n: allSmazzate.length }) },
        { href: "/gioca/licita", icona: "licita", titolo: t("Licita e vediamo"), descrizione: t("Vedi solo la tua mano: dichiara col compagno e prendi le stelle") },
        { href: "/gioca/minibridge", icona: "minibridge", titolo: t("MiniBridge"), descrizione: t("Gioca senza licita: conta i punti e scegli il contratto") },
        ...(onboarded ? [{ href: "/gioca/mano-guidata", icona: "guidata" as const, titolo: t("Mano Guidata"), descrizione: t("Pratica passo-passo con suggerimenti") }] : []),
        { href: "/gioca/analisi", icona: "analisi", titolo: t("Rivedi le tue mani"), descrizione: t("Rivedi le tue mani con commenti dell'AI carta per carta") },
      ],
    },
    {
      titolo: t("Allenati"),
      voci: [
        { href: "/gioca/cosa-apri", icona: "apri", titolo: t("Cosa apri?"), descrizione: t("Mani sempre nuove: scegli l'apertura giusta") },
        { href: "/gioca/quiz-prese", icona: "prese", titolo: t("Quante prese?"), descrizione: t("Vedi tutte le mani e conta le prese di Nord-Sud") },
        { href: "/gioca/quale-contratto", icona: "contratto", titolo: t("Che contratto giocate?"), descrizione: t("Vedi le due mani: fin dove potete arrivare?") },
        { href: "/gioca/impasse", icona: "impasse", titolo: t("Impasse o Drop?"), descrizione: t("Decidi in 5 secondi: impasse o caduta?") },
        { href: "/gioca/segnali", icona: "segnali", titolo: t("Segnali in Difesa"), descrizione: t("In difesa si parla con le carte: dai e leggi i segnali") },
        { href: "/gioca/trova-errore", icona: "errore", titolo: t("Trova l'Errore"), descrizione: t("Trova l'errore nella dichiarazione o giocata") },
        { href: "/gioca/conta-veloce", icona: "conta", titolo: t("Conta Veloce"), descrizione: t("Conta i Punti Onore a tempo! Quanto sei veloce?") },
        { href: "/gioca/dichiara", icona: "dichiara", titolo: t("Dichiara!"), descrizione: t("Scegli l'apertura giusta per ogni mano") },
        { href: "/gioca/pratica-licita", icona: "pratica", titolo: t("Pratica Licita"), descrizione: t("Esercitati nella dichiarazione: Texas, Stayman e altro") },
        { href: "/gioca/quiz-lampo", icona: "lampo", titolo: t("Quiz Lampo"), descrizione: t("Domande brevi su tutto il programma") },
        { href: "/gioca/memory", icona: "memory", titolo: t("Memory Bridge"), descrizione: t("Abbina carte e concetti. Allena la memoria!") },
      ],
    },
    {
      titolo: t("Sfida"),
      voci: [
        {
          href: "/gioca/sfida", icona: "sfida", titolo: t("Sfida del Giorno"), fatta: dailyDone,
          descrizione: dailyDone ? t("Sfida completata! Torna domani per una nuova mano.") : t("Una nuova mano ogni giorno."),
          etichetta: dailyDone ? undefined : `+40 ${xp}`,
        },
        {
          href: "/gioca/torneo", icona: "torneo", titolo: t("Torneo Settimanale"), fatta: tournamentDone,
          descrizione: tournamentDone ? t("Torneo completato! Nuove mani la prossima settimana.") : t("5 mani, stessa sfida per tutti. Entra in classifica!"),
          etichetta: tournamentDone ? undefined : `+150 ${xp}`,
        },
        { href: "/gioca/torneo-licita", icona: "torneo-licita", titolo: t("Tornei di licita"), descrizione: t("8 mani al giorno, 24 a settimana: stesse smazzate per tutti") },
        { href: "/classifica", icona: "classifica", titolo: t("Classifica"), descrizione: t("Come vai rispetto agli altri") },
      ],
    },
    {
      titolo: t("Con gli amici"),
      voci: [
        { href: "/gioca/licita-amico", icona: "licita-amico", titolo: t("Licita con un amico"), descrizione: t("Ognuno vede la sua mano e dichiara quando può") },
        { href: "/gioca/sfida-amico", icona: "sfida-amico", titolo: t("Sfida un Amico"), descrizione: t("Gioca la stessa mano e confronta i risultati") },
        { href: "/gioca/sfida-coppie", icona: "coppie", titolo: t("Sfida 2 contro 2"), descrizione: t("Voi due contro un'altra coppia, sulle stesse smazzate") },
        { href: "/gioca/sfida-link", icona: "link", titolo: t("Sfida via Link"), descrizione: t("Condividi un link, giocate la stessa mano e confrontate!") },
        { href: "/amici", icona: "amici", titolo: t("Amici e sfide IMP"), descrizione: t("Sfida un amico a 1, 4 o 8 mani con punteggio IMP") },
        { href: "/trova-compagno", icona: "compagno", titolo: t("Trova un compagno"), descrizione: t("Cerca qualcuno con cui giocare") },
        { href: "/forum", icona: "forum", titolo: t("Forum"), descrizione: t("Domande e discussioni") },
      ],
    },
  ];
  /** Le pagine sociali che l'insegnante non ha aperto: assenti, non chiuse. */
  const sociali = new Set(["/classifica", "/amici", "/forum"].filter((h) => nascosti.has(h)));

  return (
    <div className="px-4 pb-10 pt-5 sm:px-6 lg:px-8 lg:pt-10">
      <h1 className="mb-3 font-display text-3xl font-bold lg:mb-6 lg:text-4xl">{t("Gioca")}</h1>
      <AvvisoRichiesteAmicizia className="mb-4" />
      <ManoDelGiornoTessera pool={playableSmazzate} scena />
      {gruppi.map((g) => <Gruppo key={g.titolo} titolo={g.titolo} voci={g.voci.filter((v) => !sociali.has(v.href))} />)}
    </div>
  );
}

/** Due colonne finché i nomi ci stanno: con il testo ingrandito su un telefono stretto diventa una. */
function Gruppo({ titolo, voci }: { titolo: string; voci: Voce[] }) {
  return (
    <section className="mt-8 lg:mt-12">
      <h2 className="mb-2 font-display text-2xl font-bold">{titolo}</h2>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(9.9rem,1fr))] gap-2 sm:grid-cols-2 lg:grid-cols-3 lg:gap-3">
        {voci.map((v) => <Tessera key={v.href} voce={v} />)}
      </div>
    </section>
  );
}

/** Sul telefono icona e nome; la riga che spiega compare dove c'è spazio, e a chi usa lo screen reader. */
function Tessera({ voce }: { voce: Voce }) {
  const t = useT();
  return (
    <Link
      href={voce.href}
      className="group flex min-h-20 items-center gap-2 rounded-2xl border border-border bg-card p-2 shadow-sm transition-[transform,border-color] hover:border-primary/40 active:scale-[0.98] lg:gap-4 lg:p-4"
    >
      <span className="relative shrink-0 transition-transform duration-200 ease-out group-hover:-translate-y-0.5 group-hover:-rotate-3 motion-reduce:transition-none">
        <Gettone nome={voce.icona} className="size-[48px] lg:size-18" />
        {voce.fatta && (
          <span className="absolute -bottom-1 -right-1 flex size-6 items-center justify-center rounded-full bg-emerald-700 text-white ring-2 ring-card" aria-hidden="true">
            <Check className="size-4" />
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold leading-tight text-foreground text-balance lg:text-lg">{voce.titolo}</span>
        {voce.fatta && <span className="block text-sm text-emerald-700 dark:text-emerald-400">{t("Fatta")}</span>}
        {voce.etichetta && <span className="block text-sm text-muted-foreground tabular-nums">{voce.etichetta}</span>}
        <span className="mt-0.5 hidden text-sm text-muted-foreground text-pretty lg:block">{voce.descrizione}</span>
      </span>
    </Link>
  );
}
