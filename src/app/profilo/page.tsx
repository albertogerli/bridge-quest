"use client";

import { useState, useCallback } from "react";
import dynamic from "next/dynamic";
import { useSharedAuth } from "@/contexts/auth-provider";
import { useGameStore } from "@/store/use-game-store";
import {
  shareInvite, shareBadge, generateReferralCode, getReferralLink,
  copyReferralLink, shareViaWhatsApp, getInviteCount, incrementInviteCount
} from "@/lib/share";
import { StreakFreezeCard } from "@/components/streak-freeze-card";
// Popup di achievement segreto: compare solo quando se ne sblocca uno.
const SecretAchievementPopup = dynamic(
  () => import("@/components/secret-achievement-popup"),
  { ssr: false },
);
import { reportError } from "@/lib/report-error";
import { toast } from "sonner";
import { BQ_KEYS_PREFIX } from "./_types";
import { useProfileData } from "./_use-profile-data";
import { useProfileEdit } from "./_use-profile-edit";
import { LoginCta } from "./_components/login-cta";
import { ProfileHeader } from "./_components/profile-header";
import { LevelProgressCard } from "./_components/level-progress-card";
import { QuickStats } from "./_components/quick-stats";
import { AdvancedStatsSection } from "./_components/advanced-stats-section";
import { ChallengeHistorySection } from "./_components/challenge-history-section";
import { BadgesSection } from "./_components/badges-section";
import { CourseProgressSection } from "./_components/course-progress-section";
import { EditProfileSection } from "./_components/edit-profile-section";
import { FichesCard } from "./_components/fiches-card";
import { InviteFriendSection } from "./_components/invite-friend-section";
import { AccountActions } from "./_components/account-actions";
import { Linguette } from "@/components/linguette";
import { useNascosti } from "@/hooks/use-permessi";
import { useT } from "@/contexts/traduzioni-provider";
import { CollegamentiSezione } from "@/components/collegamenti-sezione";
import { Globe, GraduationCap, Layers, MapPin, Settings, ShoppingBag } from "lucide-react";
import { AvvisoRichiesteAmicizia } from "@/components/avviso-richieste-amicizia";
import { homeDi } from "@/lib/lingua";

export default function ProfiloPage() {
  const { user, profile: authProfile, loading: authLoading, signOut } = useSharedAuth();
  const t = useT();
  /** Una vista alla volta: tutto insieme erano cinque schermate e mezzo di telefono. */
  const [vista, setVista] = useState<"progressi" | "premi" | "account">("progressi");
  const { nascosti } = useNascosti();
  const data = useProfileData();
  const edit = useProfileEdit();

  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [advancedStatsOpen, setAdvancedStatsOpen] = useState(false);
  const [challengeHistoryOpen, setChallengeHistoryOpen] = useState(false);
  const [inviteToast, setInviteToast] = useState<string | null>(null);
  const [inviteXpToast, setInviteXpToast] = useState(false);
  const [sharedBadge, setSharedBadge] = useState<string | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const referralCode = user?.id ? generateReferralCode(user.id) : null;
  const referralLink = user?.id ? getReferralLink(user.id) : getReferralLink();

  const { setInvitesSent } = data;

  const handleLogout = useCallback(async (clearData: boolean) => {
    setLoggingOut(true);
    try {
      if (clearData) {
        const keys = Object.keys(localStorage).filter((k) =>
          k.startsWith(BQ_KEYS_PREFIX)
        );
        keys.forEach((k) => localStorage.removeItem(k));
      }
      // Always clear guest flag so landing page shows
      try { localStorage.removeItem("bq_guest"); } catch {}
      await signOut();
      // Hard redirect to force full page reload and clean auth state
       
      window.location.href = homeDi(window.location.pathname);
    } catch (err) {
      reportError("profilo:logout", err);
      toast.error(t("Uscita non riuscita. Riprova."));
      setLoggingOut(false);
      setShowLogoutConfirm(false);
    }
  }, [signOut, t]);

  const handleDeleteAccount = useCallback(async () => {
    setDeleting(true);
    try {
      // La cancellazione avviene lato server (POST /api/account/delete):
      // elimina l'utente di autenticazione e, per cascata, TUTTI i dati
      // collegati. Dal client non era possibile: `game_results` e `challenges`
      // dipendono da auth.users e le RLS delle partite non prevedono DELETE,
      // quindi restavano in produzione dopo un'eliminazione dichiarata totale.
      // La conferma esplicita nel corpo: una cancellazione irreversibile non
      // deve poter partire da una POST arrivata per caso (doppio invio,
      // scorciatoia salvata, estensione che rigioca le richieste).
      const res = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conferma: "ELIMINA" }),
      });
      if (!res.ok) {
        // Nessun logout: l'account esiste ancora, dirlo è più onesto che
        // far sparire l'utente lasciandogli i dati nel database.
        reportError("profilo:delete-account", new Error(`HTTP ${res.status}`));
        toast.error(t("Eliminazione account non riuscita. Riprova."));
        setDeleting(false);
        setShowDeleteConfirm(false);
        return;
      }

      // Clear all local data
      const keys = Object.keys(localStorage).filter((k) => k.startsWith(BQ_KEYS_PREFIX));
      keys.forEach((k) => localStorage.removeItem(k));
      try { localStorage.removeItem("bq_guest"); } catch {}
      await signOut();
       
      window.location.href = homeDi(window.location.pathname);
    } catch (err) {
      reportError("profilo:delete-account", err);
      toast.error(t("Eliminazione account non riuscita. Riprova."));
      setDeleting(false);
      setShowDeleteConfirm(false);
    }
    // `user` non serve più: l'id da eliminare lo ricava il server dalla sessione.
  }, [signOut, t]);

  const handleInvite = useCallback(async () => {
    const { outcome, xpAwarded } = await shareInvite(user?.id);
    if (outcome === "clipboard") {
      setInviteToast("Link copiato!");
      setTimeout(() => setInviteToast(null), 2500);
    } else if (outcome === "shared") {
      setInviteToast("Invito condiviso!");
      setTimeout(() => setInviteToast(null), 2500);
    }
    if (outcome !== "cancelled") {
      setInvitesSent(getInviteCount());
    }
    if (xpAwarded > 0) {
      useGameStore.getState().addXp(xpAwarded);
      setInviteXpToast(true);
      setTimeout(() => setInviteXpToast(false), 3000);
    }
  }, [user?.id, setInvitesSent]);

  /**
   * Registra un invito: l'incremento su localStorage sta FUORI dall'updater di
   * `setInvitesSent`. Sotto StrictMode React invoca l'updater due volte, e un
   * side effect lì dentro contava l'invito due volte.
   */
  const registerInviteSent = useCallback(() => {
    const count = incrementInviteCount();
    if (count > 0) setInvitesSent(count);
  }, [setInvitesSent]);

  const handleCopyLink = useCallback(async () => {
    await copyReferralLink(user?.id);
    setLinkCopied(true);
    registerInviteSent();
    setTimeout(() => setLinkCopied(false), 2500);
  }, [user?.id, registerInviteSent]);

  const handleWhatsApp = useCallback(() => {
    const text = "Impara il Bridge con me su BridgeLab! L'app ufficiale della FIGB per imparare a giocare a bridge.";
    shareViaWhatsApp(text, referralLink);
    registerInviteSent();
  }, [referralLink, registerInviteSent]);

  const handleShareBadge = useCallback(async (badgeName: string) => {
    const outcome = await shareBadge(badgeName);
    if (outcome === "clipboard") {
      setSharedBadge(badgeName);
      setTimeout(() => setSharedBadge(null), 2500);
    } else if (outcome === "shared") {
      setSharedBadge(badgeName);
      setTimeout(() => setSharedBadge(null), 2500);
    }
  }, []);

  return (
    <div className="px-4 pb-24 pt-6 sm:px-6">
      <AvvisoRichiesteAmicizia className="mx-auto mb-4 max-w-4xl" />
      <div className="mx-auto max-w-6xl">
        {/* Login/Register CTA */}
        {!authLoading && !user && <LoginCta />}

        {/* Profile header */}
        <ProfileHeader
          user={user}
          authProfile={authProfile}
          cosmetics={data.cosmetics}
          level={data.level}
          levelName={data.levelName}
        />

        <Linguette
          className="mt-5"
          nome={t("Profilo")}
          valore={vista}
          voci={[["progressi", t("Progressi")], ["premi", t("Premi")], ["account", t("Account")]] as const}
          onScegli={setVista}
        />

        {vista === "progressi" && (<>
        {/* Stats Card with Progress Ring */}
        <LevelProgressCard
          level={data.level}
          levelName={data.levelName}
          nextLevelName={data.nextLevelName}
          streak={data.streak}
          levelProgress={data.levelProgress}
          xpInLevel={data.xpInLevel}
          xpForNext={data.xpForNext}
          xp={data.xp}
        />

        {/* Quick stats */}
        <QuickStats
          totalModulesCompleted={data.totalModulesCompleted}
          handsPlayed={data.handsPlayed}
          completionPercent={data.completionPercent}
          worldsCompleted={data.worldsCompleted}
          totalWorldsCount={data.totalWorldsCount}
        />

        <div className="my-6 grid grid-cols-[minmax(0,1fr)] gap-6">
        <BadgesSection
          badges={data.badges}
          earnedCount={data.earnedCount}
          sharedBadge={sharedBadge}
          onShareBadge={handleShareBadge}
          earnedSecretAchievements={data.earnedSecretAchievements}
          totalSecretAchievements={data.totalSecretAchievements}
        />

        {/* Course progress by world */}
        <CourseProgressSection
          courses={data.courses}
          allWorlds={data.allWorlds}
          completedModules={data.completedModules}
        />
        </div>

        {/* Advanced Stats - Expandable */}
        <AdvancedStatsSection
          open={advancedStatsOpen}
          onToggle={() => setAdvancedStatsOpen(!advancedStatsOpen)}
          gameStats={data.gameStats}
          gamesPerDay={data.gamesPerDay}
          courseCompetence={data.courseCompetence}
          gamePerformanceStats={data.gamePerformanceStats}
        />

        {/* Challenge History IMP */}
        {user && (
          <ChallengeHistorySection
            userId={user.id}
            open={challengeHistoryOpen}
            onToggle={() => setChallengeHistoryOpen(!challengeHistoryOpen)}
            challengeStats={data.challengeStats}
            challengeHistory={data.challengeHistory}
          />
        )}
        </>)}

        {vista === "premi" && (<>
          <div className="mt-5"><StreakFreezeCard streak={data.streak} xp={data.xp} /></div>
          {!nascosti.has("/negozio") && <div className="mt-4"><FichesCard xp={data.xp} /></div>}
          <CollegamentiSezione
            titolo="Al tavolo e in vetrina"
            voci={[
              { href: "/negozio", icona: ShoppingBag, etichetta: "Negozio", descrizione: "Dorsi, panni, cornici e titoli" },
              { href: "/collezione", icona: Layers, etichetta: "Collezione", descrizione: "Le carte che hai raccolto" },
            ]}
          />
          <div className="mt-6">
        {/* Invita un Amico */}
        <InviteFriendSection
          referralCode={referralCode}
          invitesSent={data.invitesSent}
          linkCopied={linkCopied}
          inviteToast={inviteToast}
          inviteXpToast={inviteXpToast}
          onCopyLink={handleCopyLink}
          onWhatsApp={handleWhatsApp}
          onInvite={handleInvite}
        />
          </div>
        </>)}

        {vista === "account" && (<>
        {/* Edit Profile — logged-in users only */}
        {user && <EditProfileSection edit={edit} authProfile={authProfile} />}
          <CollegamentiSezione
            titolo="Il tuo account"
            voci={[
              { href: "/impostazioni", icona: Settings, etichetta: "Impostazioni", descrizione: "Tavolo, lingua, aspetto, notifiche" },
              { href: "/corsi", icona: GraduationCap, etichetta: "Corsi di bridge", descrizione: "I corsi vicino a te, 5.0 e tradizionali" },
              { href: "/trova-circolo", icona: MapPin, etichetta: "Trova un circolo", descrizione: "Le ASD vicino a te" },
              { href: "/scopri", icona: Globe, etichetta: "Scopri la FIGB", descrizione: "Tornei, federazione, bridge vero" },
            ]}
          />
          <div className="mt-8">
        {/* Logout / Login */}
        <AccountActions
          user={user}
          showLogoutConfirm={showLogoutConfirm}
          onShowLogoutConfirm={setShowLogoutConfirm}
          loggingOut={loggingOut}
          onLogout={handleLogout}
          showDeleteConfirm={showDeleteConfirm}
          onShowDeleteConfirm={setShowDeleteConfirm}
          deleting={deleting}
          onDeleteAccount={handleDeleteAccount}
        />
          </div>
        </>)}
      </div>

      {/* Secret Achievement Popup */}
      {data.achievementPopupArmed && (
        <SecretAchievementPopup
          achievement={data.pendingAchievement}
          onClose={() => data.setPendingAchievement(null)}
        />
      )}
    </div>
  );
}
