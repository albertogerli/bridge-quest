"use client";

import { useState, useEffect } from "react";
import type { LucideIcon } from "lucide-react";
import { useT } from "@/contexts/traduzioni-provider";
import { AvvisoRichiesteAmicizia } from "@/components/avviso-richieste-amicizia";
import Link from "@/components/link";
import { useSmazzate } from "@/store/use-smazzate-store";
import { useProfile } from "@/hooks/use-profile";
import { getWeekNum } from "@/lib/tournament-stats";
import { useNascosti } from "@/hooks/use-permessi";
import { ManoDelGiornoTessera } from "@/components/home/mano-del-giorno-tessera";
import { BarChart3, Brain, Calculator, CheckCircle2, FileCheck2, Flame, Gavel, GraduationCap, Handshake, Hash, LayoutGrid, Lightbulb, Link2, ListOrdered, Megaphone, MessageCircle, MessageSquare, MessagesSquare, Radio, Search, Spade, Split, Swords, Trophy, UserPlus, Users, UsersRound, Zap } from "lucide-react";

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
  Icona: LucideIcon;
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
        { href: `/gioca/smazzata?random=${randomIdx}`, Icona: Spade, titolo: t("Una mano a caso"), descrizione: t("Gioca una mano casuale dalle {n} disponibili", { n: allSmazzate.length }) },
        { href: "/gioca/smazzata", Icona: LayoutGrid, titolo: t("Scegli la mano"), descrizione: t("Sfoglia e gioca le {n} mani per lezione", { n: allSmazzate.length }) },
        { href: "/gioca/licita", Icona: Gavel, titolo: t("Licita e vediamo"), descrizione: t("Vedi solo la tua mano: dichiara col compagno e prendi le stelle") },
        { href: "/gioca/minibridge", Icona: GraduationCap, titolo: t("MiniBridge"), descrizione: t("Gioca senza licita: conta i punti e scegli il contratto") },
        ...(onboarded ? [{ href: "/gioca/mano-guidata", Icona: Lightbulb, titolo: t("Mano Guidata"), descrizione: t("Pratica passo-passo con suggerimenti") }] : []),
        { href: "/gioca/analisi", Icona: BarChart3, titolo: t("Rivedi le tue mani"), descrizione: t("Rivedi le tue mani con commenti dell'AI carta per carta") },
      ],
    },
    {
      titolo: t("Allenati"),
      voci: [
        { href: "/gioca/cosa-apri", Icona: Megaphone, titolo: t("Cosa apri?"), descrizione: t("Mani sempre nuove: scegli l'apertura giusta") },
        { href: "/gioca/quiz-prese", Icona: Calculator, titolo: t("Quante prese?"), descrizione: t("Vedi tutte le mani e conta le prese di Nord-Sud") },
        { href: "/gioca/quale-contratto", Icona: FileCheck2, titolo: t("Che contratto giocate?"), descrizione: t("Vedi le due mani: fin dove potete arrivare?") },
        { href: "/gioca/impasse", Icona: Split, titolo: t("Impasse o Drop?"), descrizione: t("Decidi in 5 secondi: impasse o caduta?") },
        { href: "/gioca/segnali", Icona: Radio, titolo: t("Segnali in Difesa"), descrizione: t("In difesa si parla con le carte: dai e leggi i segnali") },
        { href: "/gioca/trova-errore", Icona: Search, titolo: t("Trova l'Errore"), descrizione: t("Trova l'errore nella dichiarazione o giocata") },
        { href: "/gioca/conta-veloce", Icona: Hash, titolo: t("Conta Veloce"), descrizione: t("Conta i Punti Onore a tempo! Quanto sei veloce?") },
        { href: "/gioca/dichiara", Icona: MessageSquare, titolo: t("Dichiara!"), descrizione: t("Scegli l'apertura giusta per ogni mano") },
        { href: "/gioca/pratica-licita", Icona: MessageCircle, titolo: t("Pratica Licita"), descrizione: t("Esercitati nella dichiarazione: Texas, Stayman e altro") },
        { href: "/gioca/quiz-lampo", Icona: Zap, titolo: t("Quiz Lampo"), descrizione: t("Domande brevi su tutto il programma") },
        { href: "/gioca/memory", Icona: Brain, titolo: t("Memory Bridge"), descrizione: t("Abbina carte e concetti. Allena la memoria!") },
      ],
    },
    {
      titolo: t("Sfida"),
      voci: [
        {
          href: "/gioca/sfida", Icona: Flame, titolo: t("Sfida del Giorno"), fatta: dailyDone,
          descrizione: dailyDone ? t("Sfida completata! Torna domani per una nuova mano.") : t("Una nuova mano ogni giorno."),
          etichetta: dailyDone ? undefined : `+40 ${xp}`,
        },
        {
          href: "/gioca/torneo", Icona: Trophy, titolo: t("Torneo Settimanale"), fatta: tournamentDone,
          descrizione: tournamentDone ? t("Torneo completato! Nuove mani la prossima settimana.") : t("5 mani, stessa sfida per tutti. Entra in classifica!"),
          etichetta: tournamentDone ? undefined : `+150 ${xp}`,
        },
        { href: "/gioca/torneo-licita", Icona: Gavel, titolo: t("Tornei di licita"), descrizione: t("8 mani al giorno, 24 a settimana: stesse smazzate per tutti") },
        { href: "/classifica", Icona: ListOrdered, titolo: t("Classifica"), descrizione: t("Come vai rispetto agli altri") },
      ],
    },
    {
      titolo: t("Con gli amici"),
      voci: [
        { href: "/gioca/licita-amico", Icona: Users, titolo: t("Licita con un amico"), descrizione: t("Ognuno vede la sua mano e dichiara quando può") },
        { href: "/gioca/sfida-amico", Icona: Swords, titolo: t("Sfida un Amico"), descrizione: t("Gioca la stessa mano e confronta i risultati") },
        { href: "/gioca/sfida-coppie", Icona: UsersRound, titolo: t("Sfida 2 contro 2"), descrizione: t("Voi due contro un'altra coppia, sulle stesse smazzate") },
        { href: "/gioca/sfida-link", Icona: Link2, titolo: t("Sfida via Link"), descrizione: t("Condividi un link, giocate la stessa mano e confrontate!") },
        { href: "/amici", Icona: UserPlus, titolo: t("Amici e sfide IMP"), descrizione: t("Sfida un amico a 1, 4 o 8 mani con punteggio IMP") },
        { href: "/trova-compagno", Icona: Handshake, titolo: t("Trova un compagno"), descrizione: t("Cerca qualcuno con cui giocare") },
        { href: "/forum", Icona: MessagesSquare, titolo: t("Forum"), descrizione: t("Domande e discussioni") },
      ],
    },
  ];
  /** Le pagine sociali che l'insegnante non ha aperto: assenti, non chiuse. */
  const sociali = new Set(["/classifica", "/amici", "/forum"].filter((h) => nascosti.has(h)));

  return (
    <div className="px-4 pb-24 pt-5 sm:px-6 lg:px-8 lg:pt-10">
      <h1 className="mb-3 font-display text-3xl font-bold lg:mb-6 lg:text-4xl">{t("Gioca")}</h1>
      <AvvisoRichiesteAmicizia className="mb-4" />
      <div className="lg:max-w-2xl"><ManoDelGiornoTessera pool={playableSmazzate} /></div>
      {gruppi.map((g) => <Gruppo key={g.titolo} titolo={g.titolo} voci={g.voci.filter((v) => !sociali.has(v.href))} />)}
    </div>
  );
}

function Gruppo({ titolo, voci }: { titolo: string; voci: Voce[] }) {
  return (
    <section className="mt-6 lg:mt-10">
      <h2 className="mb-2 font-display text-xl font-bold">{titolo}</h2>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-3 lg:gap-3">
        {voci.map((v) => <Tessera key={v.href} voce={v} />)}
      </div>
    </section>
  );
}

/** Sul telefono icona e nome; la riga che spiega compare dove c'è spazio, e a chi usa lo screen reader. */
function Tessera({ voce }: { voce: Voce }) {
  const t = useT();
  const Icona = voce.fatta ? CheckCircle2 : voce.Icona;
  return (
    <Link
      href={voce.href}
      className="flex min-h-[3.75rem] items-center gap-2.5 rounded-xl border border-border bg-card px-3 py-2 transition-[transform,border-color] hover:border-primary/40 active:scale-[0.98] lg:items-start lg:gap-3 lg:p-4"
    >
      <span
        className={`flex size-9 shrink-0 items-center justify-center rounded-lg lg:size-10 ${voce.fatta ? "bg-emerald-600/10 text-emerald-700 dark:text-emerald-400" : "bg-primary/10 text-primary"}`}
        aria-hidden="true"
      >
        <Icona className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold leading-tight text-foreground text-balance">{voce.titolo}</span>
        {voce.fatta && <span className="block text-sm text-emerald-700 dark:text-emerald-400">{t("Fatta")}</span>}
        {voce.etichetta && <span className="block text-sm text-muted-foreground tabular-nums">{voce.etichetta}</span>}
        <span className="mt-0.5 hidden text-sm text-muted-foreground text-pretty lg:block">{voce.descrizione}</span>
      </span>
    </Link>
  );
}
