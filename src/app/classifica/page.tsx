"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "@/components/link";
import { immagineMedaglia } from "@/components/tre/medaglia-viva";
import { useT } from "@/contexts/traduzioni-provider";
import { useLingua } from "@/hooks/use-lingua";
import { getProfileConfig, type UserProfile } from "@/hooks/use-profile";
import { asdNameToSlug } from "@/lib/asd-utils";
import type { CardSuit } from "@/lib/card-labels";
import type { CourseId } from "@/lib/catalog";
import { reportError, segnalaSalvoRete } from "@/lib/report-error";
import { immagineSeme } from "@/lib/seme-corso";
import { createClient } from "@/lib/supabase/client";
import { getLevel as getLevelFromXp } from "@/lib/xp-levels";
import { useCatalog } from "@/store/use-catalog-store";
import { useGameStore } from "@/store/use-game-store";
import { Elenco, type Riga } from "./_components/elenco";

function getLevel(xp: number) {
  const level = getLevelFromXp(xp);
  const profileKey = (typeof window !== "undefined" ? localStorage.getItem("bq_profile") : null) as UserProfile | null;
  const names = getProfileConfig(profileKey || "adulto").levelNames;
  return { level, name: names[Math.min(level - 1, names.length - 1)] };
}

/** Le leghe dipendono solo dagli XP: niente promossi né retrocessi a fine settimana. */
const leagues: { name: string; seme: CardSuit; minXp: number }[] = [
  { name: "Lega Fiori", seme: "club", minXp: 0 },
  { name: "Lega Quadri", seme: "diamond", minXp: 1000 },
  { name: "Lega Cuori", seme: "heart", minXp: 3000 },
  { name: "Lega Picche", seme: "spade", minXp: 6000 },
  { name: "Lega SA", seme: "spade", minXp: 10000 },
];

function getLeague(xp: number) {
  return leagues.findLast((l) => xp >= l.minXp) ?? leagues[0];
}

type TabId = "globale" | "settimanale" | "per-corso" | "per-asd" | "per-gioco";

const tabs: { id: TabId; label: string }[] = [
  { id: "globale", label: "Globale" },
  { id: "settimanale", label: "Settimanale" },
  { id: "per-corso", label: "Per Corso" },
  { id: "per-asd", label: "Per ASD" },
  { id: "per-gioco", label: "Per Gioco" },
];

const courseFilters: { id: CourseId; label: string }[] = [
  { id: "fiori", label: "Fiori" },
  { id: "quadri", label: "Quadri" },
  { id: "cuori-gioco", label: "Cuori Gioco" },
  { id: "cuori-licita", label: "Cuori Licita" },
];

type GameTypeFilter = "sfida" | "quiz-lampo" | "conta-veloce" | "impasse" | "memory" | "trova-errore" | "mano-del-giorno" | "cosa-apri" | "dichiara" | "pratica-licita";

const gameFilters: { id: GameTypeFilter; label: string }[] = [
  { id: "sfida", label: "Sfida" },
  { id: "quiz-lampo", label: "Quiz" },
  { id: "conta-veloce", label: "Conta" },
  { id: "impasse", label: "Impasse" },
  { id: "memory", label: "Memoria" },
  { id: "trova-errore", label: "Errori" },
  { id: "mano-del-giorno", label: "Mano" },
  { id: "cosa-apri", label: "Aperture" },
  { id: "dichiara", label: "Dichiara" },
  { id: "pratica-licita", label: "Licita" },
];

interface PlayerEntry {
  id: string;
  name: string;
  xp: number;
  updated_at: string;
  asd_name: string | null;
  /** Mani giocate negli ultimi 7 giorni. C'è solo nella scheda settimanale. */
  mani?: number;
}

interface AsdRanking {
  asd_name: string;
  total_xp: number;
  member_count: number;
}

export default function ClassificaPage() {
  const t = useT();
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [allPlayers, setAllPlayers] = useState<PlayerEntry[]>([]);
  const [playersLoading, setPlayersLoading] = useState(true);
  const [asdRankings, setAsdRankings] = useState<AsdRanking[]>([]);
  const [asdLoading, setAsdLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>("globale");
  const [selectedCourse, setSelectedCourse] = useState<CourseId>("fiori");
  const [selectedGame, setSelectedGame] = useState<GameTypeFilter>("sfida");
  const [userFullRank, setUserFullRank] = useState<number | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      // Safety timeout: never stay loading forever (max 8 seconds)
      const safetyTimer = setTimeout(() => {
        setPlayersLoading(false);
      }, 8000);
      try {
        const supabase = createClient();

        // Get current user (don't block on failure)
        let user: { id: string } | null = null;
        try {
          const { data: { user: authUser } } = await supabase.auth.getUser();
          user = authUser;
          if (user) setCurrentUserId(user.id);
        } catch (e) {
          segnalaSalvoRete("classifica:get-user", e);
        }

        // Fetch all profiles
        const { data, error } = await supabase
          .from("profiles")
          .select("id, display_name, xp, updated_at, asd_name")
          .order("xp", { ascending: false })
          .limit(100);

        if (error) {
          console.warn("Classifica fetch error:", error.message);
        }

        if (data && data.length > 0) {
          const mapped = data
            .filter((u: Record<string, unknown>) => u.display_name)
            .map((u: Record<string, unknown>) => ({
              id: u.id as string,
              name: u.display_name as string,
              xp: (u.xp as number) || 0,
              updated_at: u.updated_at as string,
              asd_name: (u.asd_name as string | null) || null,
            }));
          // Dedupe by id (the source can return a player more than once) so React
          // keys stay unique.
          const seen = new Set<string>();
          const players = mapped.filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true)));
          setAllPlayers(players);

          // Calculate user's full rank (even if not in top 100)
          if (user) {
            const userInList = players.findIndex((p: PlayerEntry) => p.id === user.id);
            if (userInList >= 0) {
              setUserFullRank(userInList + 1);
            } else {
              // User not in top 100, fetch their rank separately
              const { count } = await supabase
                .from("profiles")
                .select("id", { count: "exact", head: true })
                .not("display_name", "is", null);

              const userProfile = await supabase
                .from("profiles")
                .select("xp")
                .eq("id", user.id)
                .single();

              if (userProfile.data && count) {
                const { count: aboveCount } = await supabase
                  .from("profiles")
                  .select("id", { count: "exact", head: true })
                  .not("display_name", "is", null)
                  .gt("xp", userProfile.data.xp);

                setUserFullRank((aboveCount || 0) + 1);

                // Add user to the list for display
                const { data: fullUser } = await supabase
                  .from("profiles")
                  .select("id, display_name, xp, updated_at, asd_name")
                  .eq("id", user.id)
                  .single();

                if (fullUser) {
                  const fu = fullUser as Record<string, unknown>;
                  setAllPlayers(prev => [...prev, {
                    id: fu.id as string,
                    name: fu.display_name as string,
                    xp: (fu.xp as number) || 0,
                    updated_at: fu.updated_at as string,
                    asd_name: (fu.asd_name as string | null) || null,
                  }]);
                }
              }
            }
          }
        }
      } catch (e) {
        reportError("classifica:fetch-players", e);
      }
      clearTimeout(safetyTimer);
      setPlayersLoading(false);
    };
    fetchData();
  }, []);

  const fetchAsdRankings = async () => {
    if (asdRankings.length > 0) return;
    setAsdLoading(true);
    try {
      const supabase = createClient();
      const { data } = await supabase
        .from("profiles")
        .select("xp, asd_name")
        .not("asd_name", "is", null);

      if (data) {
        const asdMap = new Map<string, { total_xp: number; member_count: number }>();
        for (const row of data as unknown as Array<{ xp: number; asd_name: string | null }>) {
          const asdName = row.asd_name;
          if (!asdName) continue;
          const existing = asdMap.get(asdName) || { total_xp: 0, member_count: 0 };
          existing.total_xp += row.xp || 0;
          existing.member_count += 1;
          asdMap.set(asdName, existing);
        }
        const rankings = Array.from(asdMap.entries())
          .map(([name, stats]) => ({ asd_name: name, ...stats }))
          .sort((a, b) => b.total_xp - a.total_xp);
        setAsdRankings(rankings);
      }
    } catch (e) {
      segnalaSalvoRete("classifica:fetch-asd", e);
    }
    setAsdLoading(false);
  };

  const mioXp = allPlayers.find((p) => p.id === currentUserId)?.xp;

  // LA SETTIMANALE LA CALCOLA IL DATABASE, e misura le mani giocate negli
  // ultimi sette giorni.
  //
  // Prima prendeva la classifica globale, teneva chi aveva `updated_at`
  // recente e poi `LeaderboardList` la riordinava per XP TOTALE: non era una
  // classifica della settimana, era quella di sempre ristretta a chi si era
  // fatto vivo. Il cartello prometteva «chi gioca di più sale in cima» e chi
  // giocava di più restava sotto a un veterano passato di lì il martedì.
  //
  // Gli XP GUADAGNATI in una settimana non sono ricavabili: l'XP si assegna
  // nel browser e si somma in `profiles.xp`, senza che resti traccia di
  // quanto e quando. Le mani giocate invece ci sono, una riga per mano in
  // `game_results` — ed è alla lettera quello che il cartello prometteva.
  const [weeklyPlayers, setWeeklyPlayers] = useState<PlayerEntry[]>([]);
  useEffect(() => {
    const supabase = createClient();
    void supabase.rpc("classifica_settimanale", { p_quanti: 100 }).then(({ data, error }) => {
      if (error) {
        segnalaSalvoRete("classifica:settimanale", error);
        return;
      }
      const righe = (data ?? []) as {
        id: string; nome: string | null; asd: string | null; xp: number; mani: number;
      }[];
      setWeeklyPlayers(
        righe.map((r) => ({
          id: r.id,
          name: r.nome ?? "Giocatore",
          xp: r.xp,
          asd_name: r.asd,
          updated_at: "",
          mani: r.mani,
        })),
      );
    });
  }, []);

  const sottoDi = (p: PlayerEntry) => {
    const { level, name } = getLevel(p.xp);
    return [`${t("Livello {n}", { n: level })}, ${t(name)}`, p.asd_name].filter(Boolean).join(" · ");
  };
  const globale: Riga[] = [...allPlayers]
    .sort((a, b) => b.xp - a.xp)
    .map((p) => ({ id: p.id, nome: p.name, valore: p.xp, sotto: sottoDi(p), posto: p.id === currentUserId && userFullRank ? userFullRank : undefined }));
  const settimanale: Riga[] = [...weeklyPlayers]
    .sort((a, b) => (b.mani ?? 0) - (a.mani ?? 0) || b.xp - a.xp)
    .map((p) => ({ id: p.id, nome: p.name, valore: p.mani ?? 0, sotto: sottoDi(p) }));

  const handleTabChange = (tab: TabId) => {
    setActiveTab(tab);
    if (tab === "per-asd") {
      fetchAsdRankings();
    }
  };

  return (
    <div className="px-4 pb-10 pt-6 sm:px-6">
      <div className="mx-auto max-w-4xl">
        <h1 className="font-display text-3xl font-bold text-foreground sm:text-4xl">{t("Classifica")}</h1>

        <Pillole nome={t("Tipo di classifica")} voci={tabs} valore={activeTab} onScegli={handleTabChange} />
        {activeTab === "per-corso" && <Pillole nome={t("Filtra per corso")} voci={courseFilters} valore={selectedCourse} onScegli={setSelectedCourse} piccole />}
        {activeTab === "per-gioco" && <Pillole nome={t("Filtra per gioco")} voci={gameFilters} valore={selectedGame} onScegli={setSelectedGame} piccole />}

        <div className="mt-5">
          {activeTab === "globale" && (playersLoading ? <LeaderboardSkeleton /> : globale.length === 0 ? <Vuota testo={t("La classifica è ancora vuota")} /> : <Elenco righe={globale} unita="XP" mio={currentUserId}><Lega xp={mioXp} /></Elenco>)}

          {activeTab === "settimanale" && (playersLoading ? <LeaderboardSkeleton /> : settimanale.length === 0 ? <Vuota testo={t("Nessun giocatore attivo questa settimana")} /> : (
            <Elenco righe={settimanale} unita={t("mani")} mio={currentUserId} nota={t("Chi ha giocato più mani negli ultimi 7 giorni. Gli XP di sempre qui non contano.")} />
          ))}

          {activeTab === "per-corso" && <PerCorsoView courseId={selectedCourse} allPlayers={allPlayers} currentUserId={currentUserId} />}

          {activeTab === "per-asd" && (asdLoading ? <LeaderboardSkeleton /> : asdRankings.length === 0 ? (
            <Vuota testo={t("Le classifiche ASD appariranno quando i giocatori si registreranno con la propria associazione")} />
          ) : (
            <Elenco
              mio={null}
              unita="XP"
              righe={asdRankings.map((a) => ({
                id: a.asd_name,
                nome: a.asd_name,
                valore: a.total_xp,
                sotto: a.member_count === 1 ? t("1 giocatore") : t("{n} giocatori", { n: a.member_count }),
                href: `/circolo/${asdNameToSlug(a.asd_name)}`,
              }))}
            />
          ))}

          {activeTab === "per-gioco" && <PerGiocoView gameType={selectedGame} currentUserId={currentUserId} />}
        </div>

      </div>
    </div>
  );
}

function Pillole<V extends string>({ nome, voci, valore, onScegli, piccole = false }: {
  nome: string;
  voci: readonly { id: V; label: string }[];
  valore: V;
  onScegli: (v: V) => void;
  piccole?: boolean;
}) {
  const t = useT();
  return (
    <div className={`-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-hide sm:mx-0 sm:flex-wrap sm:px-0 ${piccole ? "mt-2" : "mt-4"}`} role="tablist" aria-label={nome}>
      {voci.map((v) => (
        <button
          key={v.id}
          type="button"
          role="tab"
          aria-selected={v.id === valore}
          onClick={() => onScegli(v.id)}
          className={`h-11 shrink-0 rounded-full px-4 font-semibold transition-colors ${piccole ? "text-sm" : "text-base"} ${
            v.id === valore ? (piccole ? "bg-primary/15 text-primary" : "bg-primary text-primary-foreground") : "text-muted-foreground hover:bg-muted"
          }`}
        >
          {t(v.label)}
        </button>
      ))}
    </div>
  );
}

/** La tua lega: il seme scolpito e quanto manca al prossimo. Chi non è entrato vede gli XP di questo dispositivo. */
function Lega({ xp }: { xp: number | undefined }) {
  const t = useT();
  const { lingua } = useLingua();
  const locali = useGameStore((s) => s.xp);
  const miei = xp ?? locali;
  const n = (v: number) => v.toLocaleString(lingua === "en" ? "en-US" : "it-IT");
  const lega = getLeague(miei), prossima = leagues.find((l) => l.minXp > miei);
  return (
    <section className="mt-5 flex items-center gap-5 rounded-3xl border border-border bg-card p-5 shadow-sm">
      <Image src={immagineSeme(lega.seme)} alt="" width={400} height={400} unoptimized className="size-24 shrink-0 sm:size-28" />
      <div className="min-w-0 flex-1">
        <h2 className="font-display text-xl font-bold text-foreground">{t(lega.name)}</h2>
        {prossima && (
          <>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary" style={{ width: `${((miei - lega.minXp) / (prossima.minXp - lega.minXp)) * 100}%` }} />
            </div>
            <p className="mt-2 text-base text-muted-foreground">{t("Ancora {n} XP per la {lega}", { n: n(prossima.minXp - miei), lega: t(prossima.name) })}</p>
          </>
        )}
        {xp === undefined && (
          <Link href="/login" className="mt-3 inline-flex h-12 items-center rounded-full bg-primary px-6 text-base font-bold text-primary-foreground">{t("Accedi per entrare in classifica")}</Link>
        )}
      </div>
    </section>
  );
}

/* ============================================================================
   Per Corso view - shows leaderboard filtered by course completion
   ============================================================================ */
function PerCorsoView({
  courseId,
  allPlayers,
  currentUserId,
}: {
  courseId: CourseId;
  allPlayers: PlayerEntry[];
  currentUserId: string | null;
}) {
  const t = useT();
  const [coursePlayers, setCoursePlayers] = useState<(PlayerEntry & { courseXp: number })[]>([]);
  const [loading, setLoading] = useState(true);
  const { courses } = useCatalog();
  const courseInfo = courses.find(c => c.id === courseId);

  useEffect(() => {
    const fetchCourseData = async () => {
      setLoading(true);
      try {
        const supabase = createClient();

        // Get completed modules for this course's lessons
        const lessonIds = (courseInfo?.lessons.map((l) => l.id) ?? []).map(String);
        if (lessonIds.length === 0) {
          setCoursePlayers([]);
          setLoading(false);
          return;
        }
        const { data: modules } = await supabase
          .from("completed_modules")
          .select("user_id, lesson_id, module_id")
          .in("lesson_id", lessonIds);

        if (modules && modules.length > 0) {
          // Count unique modules completed per user as a proxy for course XP
          const userModuleCount = new Map<string, number>();
          for (const m of modules) {
            const count = userModuleCount.get(m.user_id) || 0;
            userModuleCount.set(m.user_id, count + 1);
          }

          // Map to players with course XP (modules * 10 XP each as estimate)
          const playerMap = new Map(allPlayers.map(p => [p.id, p]));
          const result: (PlayerEntry & { courseXp: number })[] = [];
          for (const [userId, moduleCount] of userModuleCount) {
            const player = playerMap.get(userId);
            if (player) {
              result.push({ ...player, courseXp: moduleCount * 10 });
            } else {
              // Player not in top 100, create minimal entry
              result.push({
                id: userId,
                name: "Giocatore",
                xp: 0,
                updated_at: "",
                asd_name: null,
                courseXp: moduleCount * 10,
              });
            }
          }
          result.sort((a, b) => b.courseXp - a.courseXp);
          setCoursePlayers(result);
        } else {
          setCoursePlayers([]);
        }
      } catch (e) {
        reportError("classifica:fetch-per-corso", e);
        setCoursePlayers([]);
      }
      setLoading(false);
    };
    fetchCourseData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId, allPlayers, courseInfo?.id]);

  if (loading) return <LeaderboardSkeleton />;
  if (coursePlayers.length === 0) return <Vuota testo={t("Nessuno ha ancora completato moduli di questo corso")} />;
  return (
    <Elenco
      unita="XP"
      mio={currentUserId}
      righe={coursePlayers.map((p) => ({ id: p.id, nome: p.name, valore: p.courseXp, sotto: p.asd_name ?? undefined }))}
    />
  );
}

/* ============================================================================
   Per Gioco view - shows leaderboard for a specific game type
   ============================================================================ */
function PerGiocoView({
  gameType,
  currentUserId,
}: {
  gameType: GameTypeFilter;
  currentUserId: string | null;
}) {
  const [gamePlayers, setGamePlayers] = useState<{ user_id: string; display_name: string; best_score: number; games_played: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const t = useT();

  useEffect(() => {
    const fetchGameData = async () => {
      setLoading(true);
      try {
        const supabase = createClient();
        const { data, error } = await supabase.rpc("get_game_leaderboard", {
          p_game_type: gameType,
          p_limit: 50,
        });

        if (error) {
          console.warn("Game leaderboard fetch error:", error.message);
          setGamePlayers([]);
        } else if (data) {
          setGamePlayers(
            (data as { user_id: string; display_name: string; best_score: number; games_played: number }[])
          );
        }
      } catch (e) {
        reportError("classifica:fetch-per-gioco", e);
        setGamePlayers([]);
      }
      setLoading(false);
    };
    fetchGameData();
  }, [gameType]);

  if (loading) return <LeaderboardSkeleton />;
  if (gamePlayers.length === 0) return <Vuota testo={t("Nessun risultato ancora per questo gioco")} />;
  return (
    <Elenco
      unita={t("punti")}
      mio={currentUserId}
      nota={t("Conta il miglior punteggio.")}
      righe={gamePlayers.map((p) => ({ id: p.user_id, nome: p.display_name, valore: p.best_score, sotto: p.games_played === 1 ? t("1 partita") : t("{n} partite", { n: p.games_played }) }))}
    />
  );
}

/** Nessuno ancora: tre medaglie da coniare e il modo di prendersele. */
function Vuota({ testo }: { testo: string }) {
  const t = useT();
  return (
    <div className="panno-bg rounded-3xl px-6 py-10 text-center text-white shadow-xl">
      <Image src={immagineMedaglia("campione", false)} alt="" width={320} height={320} unoptimized className="mx-auto size-32" />
      <p className="mx-auto mt-4 max-w-md font-display text-xl font-bold text-balance">{testo}</p>
      <Link href="/gioca" className="mt-6 inline-flex h-13 items-center rounded-full bg-white px-7 text-base font-bold text-[#0a3f2b]">{t("Inizia a giocare")}</Link>
    </div>
  );
}

function LeaderboardSkeleton() {
  return (
    <div className="space-y-2">
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="bg-card rounded-2xl p-4 animate-pulse card-clean">
          <div className="flex items-center gap-3">
            <div className="w-8 h-4 bg-muted rounded" />
            <div className="h-10 w-10 bg-muted rounded-full" />
            <div className="flex-1">
              <div className="h-4 w-24 bg-muted rounded mb-1" />
              <div className="h-3 w-16 bg-muted/50 rounded" />
            </div>
            <div className="h-4 w-12 bg-muted rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}
