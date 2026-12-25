"use client";

import { useLocale } from "@/hooks/use-lingua";
import { useProfile } from "@/hooks/use-profile";
import { useTournamentWeek } from "./_use-tournament-week";
import { MaestroTip } from "./_components/maestro-tip";
import { TestataPagina } from "@/components/testata-pagina";
import { formatDateShort } from "@/lib/tournament-stats";
import { TournamentHero } from "./_components/tournament-hero";
import { TournamentHistory } from "./_components/tournament-history";
import { TournamentLeaderboard } from "./_components/tournament-leaderboard";
import { TournamentPlayView } from "./_components/tournament-play-view";
import { TournamentResultCard } from "./_components/tournament-result-card";
import { useT } from "@/contexts/traduzioni-provider";

export default function TorneoSettimanale() {
  const t = useT();
  const locale = useLocale();
  const profile = useProfile();
  const week = useTournamentWeek();

  // ── Playing view ──
  if (week.isPlaying) {
    return (
      <TournamentPlayView
        weekNum={week.weekNum}
        hands={week.tournamentHands}
        alreadyPlayed={week.alreadyPlayed}
        onFinish={week.onTournamentFinished}
        onBack={() => week.setIsPlaying(false)}
        profile={profile}
      />
    );
  }

  return (
    <div className="pt-6 px-5 pb-10">
      <div className="mx-auto max-w-6xl">
        <TestataPagina
          titolo={t("Torneo Settimanale")}
          sotto={week.mounted ? t("Settimana {n} · {da} - {a}", { n: week.weekNum, da: formatDateShort(week.start, locale), a: formatDateShort(week.end, locale) }) : undefined}
          gettone="torneo" fondo="quadri" indietro={{ href: "/gioca", testo: t("Gioca") }} className="mb-5"
        />

        {/* Hero Card */}
        <TournamentHero
          mounted={week.mounted}
          alreadyPlayed={week.alreadyPlayed}
          totalNeeded={week.totalNeeded}
          countdown={week.countdown}
          tournamentHands={week.tournamentHands}
          existingResult={week.existingResult}
          inProgressCount={week.inProgressCount}
          xpLabel={profile.xpLabel}
          onPlay={() => week.setIsPlaying(true)}
        />

        {/* ── Result Card (after playing) ── */}
        <TournamentResultCard
          alreadyPlayed={week.alreadyPlayed}
          existingResult={week.existingResult}
          xpLabel={profile.xpLabel}
        />

        {/* ── Leaderboard ── */}
        <TournamentLeaderboard
          weekNum={week.weekNum}
          leaderboard={week.leaderboard}
          alreadyPlayed={week.alreadyPlayed}
          existingResult={week.existingResult}
        />

        {/* ── Le settimane già giocate ── */}
        <TournamentHistory
          entries={week.history}
          weekNumCorrente={week.weekNum}
          loading={week.historyLoading}
        />

        {/* ── Maestro Fiori Tip ── */}
        <MaestroTip />
      </div>
    </div>
  );
}
