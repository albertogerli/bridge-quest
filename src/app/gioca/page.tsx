"use client";

import { useState, useEffect } from "react";
import { useT } from "@/contexts/traduzioni-provider";
import { AvvisoRichiesteAmicizia } from "@/components/avviso-richieste-amicizia";
import { useSmazzate } from "@/store/use-smazzate-store";
import { useProfile } from "@/hooks/use-profile";
import { getWeekNum } from "@/lib/tournament-stats";
import { useNascosti } from "@/hooks/use-permessi";
import { ManoDelGiornoTessera } from "@/components/home/mano-del-giorno-tessera";
import { Gruppo, type Voce } from "@/components/giochi/tessere";

/**
 * GIOCA (24/12/2026): la mano di oggi già sul panno, poi quattro gruppi detti
 * con un verbo — gioca, allenati, sfida, con gli amici. Sul telefono stava in
 * cinque schermate, una riga per gioco con la sua spiegazione. Dal 25/12/2026
 * gli esercizi brevi hanno la loro pagina (`/gioca/allenamento`) e le quattro
 * sfide fra amici un ingresso solo (`/gioca/sfide`): prima erano ventotto
 * tessere, e tre giochi facevano quasi tutte le partite.
 */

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
      titolo: t("Mettiti alla prova"),
      voci: [
        { href: "/gioca/finale", icona: "finale", titolo: t("Il Finale"), descrizione: t("Le ultime carte, tutte scoperte: trova il modo di farcela") },
        { href: "/gioca/affondali", icona: "affondali", titolo: t("Affondali!"), descrizione: t("Sei in difesa: trova la carta che batte il contratto") },
        { href: "/gioca/detective", icona: "detective", titolo: t("Detective"), descrizione: t("Guarda giocare la mano e scopri chi ha la Dama") },
        { href: "/gioca/scalata", icona: "scalata", titolo: t("La Scalata"), descrizione: t("Da 1SA al grande slam con tre vite") },
      ],
    },
    {
      titolo: t("Allenati"),
      voci: [
        { href: "/gioca/allenamento/misto", icona: "lampo", titolo: t("Allenamento misto"), descrizione: t("Dieci domande, ognuna di un tipo diverso") },
        { href: "/gioca/allenamento", icona: "esercizi", titolo: t("Scegli l'esercizio"), descrizione: t("Aperture, prese, segnali, impasse: allena una cosa alla volta") },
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
        { href: "/gioca/sfide", icona: "sfida-amico", titolo: t("Sfida un amico"), descrizione: t("Le stesse mani per tutti e due: con un link, a IMP o a coppie") },
        { href: "/amici", icona: "amici", titolo: t("I tuoi amici"), descrizione: t("Le richieste e le sfide in corso") },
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
