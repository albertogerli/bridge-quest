"use client";

import { usePathname } from "next/navigation";
import { useRouter } from "@/hooks/use-router-lingua";
import { usePercorso } from "@/hooks/use-lingua";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { DesktopNav } from "@/components/desktop-nav";
import { BottomNav } from "@/components/bottom-nav";
import { apertaAgliOspiti, vaAlLogin } from "@/lib/rotte-ospite";
import { useSupabaseSync } from "@/hooks/use-supabase-sync";
import { useResultQueueSync } from "@/hooks/use-game-results";
import { SyncNotice } from "@/components/sync-notice";
import { useActivityTracker } from "@/hooks/use-activity-tracker";
import { AuthProvider, useSharedAuth } from "@/contexts/auth-provider";
import { RicordaLingua } from "@/components/ricorda-lingua";
import { CookieBanner } from "@/components/cookie-banner";
import { OspiteConverti } from "@/components/ospite-converti";
import { StrisciaWrapped } from "@/components/striscia-wrapped";
import { SiteFooter } from "@/components/site-footer";
import { TornaIndietro } from "@/components/torna-indietro";
import { destinazioneIndietro } from "@/lib/navigazione-indietro";
import { rientroAllaHome } from "@/lib/destinazione-login";
import { useT } from "@/contexts/traduzioni-provider";
import { useExitIntent } from "@/hooks/use-exit-intent";
import type { UserProfile } from "@/hooks/use-profile";
import { configureStatusBar, nascondiSplash } from "@/lib/native-bridge";
import { IscrizioneInSospeso } from "@/components/iscrizione-in-sospeso";
import { IntestazioneCorso } from "@/components/intestazione-corso";
import { useModalitaCorso } from "@/hooks/use-modalita-corso";
import { haLarghezzaLettura } from "@/lib/larghezza-lettura";

// Overlay one-shot presenti nel layout condiviso (quindi in TUTTE le route) ma
// invisibili al primo paint: caricarli staticamente costava a ogni pagina il
// loro codice + @radix-ui/react-dialog (usato solo da ExitIntentModal qui).
// Entrambi renderizzano `null` finché non si aprono → ssr:false è trasparente.
const NewVersionGuide = dynamic(
  () => import("@/components/new-version-guide").then((m) => m.NewVersionGuide),
  { ssr: false },
);
const ExitIntentModal = dynamic(
  () => import("@/components/exit-intent-modal").then((m) => m.ExitIntentModal),
  { ssr: false },
);

/** Routes that should be full-screen (no nav, no sidebar) */
// La lavagna va proiettata in aula: barra di navigazione, punteggi e inviti a
// giocare sullo schermo grande sono rumore che distrae la classe.
/**
 * `/istruttori/proiezione` è qui perché è la finestra sul proiettore: una barra
 * di menù è spazio rubato alla classe e, se qualcuno la sfiora, un modo di
 * uscire dalla lezione.
 *
 * È anche fra le rotte «pubbliche», ma solo per QUESTO cancello, quello lato
 * client: il controllo di ruolo vero resta, ed è in `app/istruttori/layout.tsx`,
 * che gira sul server. Il motivo è che questo cancello scatta anche su un
 * tentennamento della sessione, e mandare al login la finestra proiettata a
 * metà lezione è il modo peggiore di scoprire che il token si stava
 * rinfrescando. La pagina, per conto suo, non legge niente dal database: riceve
 * solo quello che la finestra accanto le manda.
 */
const FULL_SCREEN_ROUTES = ["/login", "/admin", "/istruttori/lavagna", "/istruttori/proiezione", "/aula", "/evento", "/stampa-mano", "/istruttori/domande/stampa"];

/** Routes accessible without authentication */
// /glossario è SSR pubblico per la SEO (perf 2026-07): senza di esso qui, chi
// arriva da Google veniva rimbalzato al login e il lavoro SEO era vanificato.
// `/reset-password` è pubblica perché la sessione del recupero arriva nel
// frammento del link e la installa la pagina stessa: il cancello, non
// vedendola ancora, rimandava al login e il link si perdeva.
// `/esercizi` è pubblica come i PDF da cui viene: l'insegnante manda il link
// alla classe, e chi non ha ancora l'account deve trovare gli esercizi, non
// il login.
// `/corsi` è la vetrina dei corsi di bridge (24/11/2026): la apre chi arriva
// da Google o dal QR di una locandina. `/corsi/nuovo` chiede l'account da sé,
// dopo aver detto cosa succede.
// `/elimina-account` è pubblica per Google Play: chi ha tolto l'app o non
// ricorda la password deve poter leggere come chiedere la cancellazione.
const PUBLIC_ROUTES = ["/", "/login", "/registrati", "/auth", "/reset-password", "/privacy", "/termini", "/elimina-account", "/accessibilita", "/glossario", "/corsi", "/esercizi", "/istruttori/proiezione", "/aula", "/evento", "/stampa-mano", "/~offline"];

export function LayoutShell({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      {/* DENTRO l'AuthProvider, non nel layout: legge l'utente, e fuori da qui
          `useSharedAuth` lancia — il che in sviluppo rendeva ogni pagina un
          errore 500. In produzione non si vedeva, perché le pagine
          prerenderizzate venivano servite lo stesso: un difetto che il build
          nasconde è peggio di uno che rompe subito. */}
      <RicordaLingua />
      <IscrizioneInSospeso />
      <LayoutShellInner>{children}</LayoutShellInner>
    </AuthProvider>
  );
}

function LayoutShellInner({ children }: { children: React.ReactNode }) {
  // Il percorso SENZA prefisso di lingua: `/en/gioca` deve valere `/gioca` in
  // ogni confronto, o sotto `/en` le rotte pubbliche non risultano pubbliche e
  // il gate qui sotto spedisce al login chi apre la home inglese.
  const pathname = usePercorso();
  const router = useRouter();
  const { user, loading: authLoading } = useSharedAuth();
  const isFullScreen = FULL_SCREEN_ROUTES.some((r) => pathname.startsWith(r));
  const ritorno = destinazioneIndietro(pathname);
  const t = useT();
  const isPublic = PUBLIC_ROUTES.some((r) => r === "/" ? pathname === "/" : pathname.startsWith(r));
  /**
   * Chi ha premuto «Prova senza account». `null` finché non si è letto il
   * browser: il cancello qui sotto aspetta, altrimenti rimanderebbe al login
   * un ospite nel mezzo secondo prima di sapere che lo è.
   */
  const [ospite, setOspite] = useState<boolean | null>(null);
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- stato client-only (localStorage) letto dopo il mount per evitare hydration mismatch SSR: pattern intenzionale
      setOspite(localStorage.getItem("bq_guest") === "1");
    } catch {
      setOspite(false);
    }
  }, [pathname]);
  const accessibile = isPublic || (ospite === true && apertaAgliOspiti(pathname));
  // Insegnanti e allievi dentro un corso: niente colonne laterali (vedi l'hook).
  const modalitaCorso = useModalitaCorso();
  const [profile, setProfile] = useState<UserProfile>("adulto");
  const { showExitModal, setShowExitModal } = useExitIntent();
  // Una volta armato resta montato: così l'animazione di chiusura del Dialog
  // continua a funzionare e il chunk viene scaricato solo alla prima apertura.
  const [exitModalArmed, setExitModalArmed] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- latch monodirezionale: arma il modale alla prima apertura e non lo smonta più, così l'animazione di chiusura resta fluida
    if (showExitModal) setExitModalArmed(true);
  }, [showExitModal]);

  /**
   * Auth gate: chi non è collegato va al login, PORTANDOSI DIETRO DOVE STAVA
   * ANDANDO.
   *
   * Prima mandava a `/login` e basta. Il proxy la destinazione la conserva
   * (`?redirect=`), ma il proxy protegge solo `/admin`: per tutto il resto
   * arriva prima questo cancello, e la buttava via. Il costo si vede quando
   * qualcuno riceve un collegamento diretto — un compito mandato su WhatsApp
   * dall'insegnante, per dire: fa il login e si ritrova sulla home, a cercare
   * a mano la cosa su cui aveva appena cliccato.
   *
   * Si usa il percorso INTERO, prefisso di lingua compreso: `usePercorso()` lo
   * toglie per i confronti qui sopra, ma come destinazione servirebbe quello
   * vero, o un inglese tornerebbe sulla pagina italiana.
   */
  const percorsoIntero = usePathname();
  // Se Supabase non riconosce l'indirizzo di ritorno di un recupero password
  // rimanda alla radice del sito, con la sessione nel frammento. Da qualunque
  // pagina arrivi, il recupero si completa su /reset-password.
  useEffect(() => {
    const frammento = window.location.hash;
    if (frammento.includes("type=recovery") && !window.location.pathname.endsWith("/reset-password")) {
      window.location.replace(`/reset-password${frammento}`);
    }
  }, []);
  useEffect(() => {
    let salvato = false;
    try {
      salvato = localStorage.getItem("bq_guest") === "1";
    } catch {}
    if (vaAlLogin({ caricando: authLoading, utente: !!user, pubblica: isPublic, percorso: pathname, stato: ospite, salvato })) {
      const dove = percorsoIntero && percorsoIntero !== "/" ? percorsoIntero : null;
      router.replace(dove ? `/login?redirect=${encodeURIComponent(dove)}` : "/login");
    }
  }, [authLoading, user, isPublic, pathname, ospite, router, percorsoIntero]);

  // Load profile for visual adaptation
  useEffect(() => {
    try {
      const stored = localStorage.getItem("bq_profile") as UserProfile | null;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- stato client-only (localStorage) letto dopo il mount per evitare hydration mismatch SSR: pattern intenzionale
      if (stored) setProfile(stored);
    } catch {}

    // Listen for profile changes (cross-tab via storage, same-tab via custom event)
    const handleStorage = (e: StorageEvent) => {
      if (e.key === "bq_profile" && e.newValue) setProfile(e.newValue as UserProfile);
    };
    const handleCustom = (e: Event) => {
      setProfile((e as CustomEvent).detail as UserProfile);
    };
    window.addEventListener("storage", handleStorage);
    window.addEventListener("bq_profile_change", handleCustom);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("bq_profile_change", handleCustom);
    };
  }, []);

  // Configure native status bar (no-op on web)
  useEffect(() => { configureStatusBar(); }, []);

  // Il sito è arrivato e ha disegnato: via lo splash dell'app (no-op sul web).
  // Dopo il primo frame, così sotto lo splash c'è già la pagina e non il bianco.
  useEffect(() => {
    const id = requestAnimationFrame(() => { void nascondiSplash(); });
    return () => cancelAnimationFrame(id);
  }, []);

  /*
   * Chi riapre il browser e si ritrova nel Forum (scheda ripristinata, o
   * l'indirizzo completato dal browser) va alla home: vedi `rientroAllaHome`.
   * Solo al primo disegno; dopo si tiene l'ora dell'ultima visita.
   */
  useEffect(() => {
    let ultimaVisita: number | null = null;
    try { ultimaVisita = Number(localStorage.getItem("bq_ultima_visita")) || null; } catch {}
    let daQuestoSito = false;
    try { daQuestoSito = Boolean(document.referrer) && new URL(document.referrer).origin === window.location.origin; } catch {}
    // Ricaricare la pagina non è un rientro. «back_forward» invece sì: è
    // anche il tipo con cui Chrome riapre le schede ripristinate.
    const tipo = (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type;
    if (tipo === "reload") daQuestoSito = true;
    const casa = rientroAllaHome(window.location.pathname, { ultimaVisita, ora: Date.now(), daQuestoSito });
    if (casa) window.location.replace(casa);
  }, []);
  useEffect(() => {
    try { localStorage.setItem("bq_ultima_visita", String(Date.now())); } catch {}
  }, [pathname]);

  // Continuous Supabase sync (runs on every page, no-op if not logged in)
  useSupabaseSync();
  useResultQueueSync();

  // Track time spent in app (30s heartbeat, pauses when tab hidden)
  useActivityTracker();

  // Show loading spinner while auth resolves on protected routes
  if (!accessibile && (authLoading || !user)) {
    return (
      <div className="min-h-svh bg-background flex items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-3 border-border border-t-primary" />
      </div>
    );
  }

  if (isFullScreen) {
    return (
      <>
        <SyncNotice />
        <main id="main-content" className="min-h-svh" data-profile={profile}>{children}</main>
        <CookieBanner />
      <OspiteConverti />
      </>
    );
  }

  // Gli strati che stanno sopra a qualunque pagina, in entrambe le cornici.
  const sovrapposti = (
    <>
      {/* Cookie consent banner */}
      <CookieBanner />

      {/* One-time guide to the reorganised version */}
      <NewVersionGuide />

      {/* Exit intent modal */}
      {exitModalArmed && (
        <ExitIntentModal
          open={showExitModal}
          onOpenChange={setShowExitModal}
          onPlay={() => {
            setShowExitModal(false);
            router.push('/gioca/smazzata');
          }}
        />
      )}
    </>
  );

  const ritornoEContenuto = (
    <>
      {/*
        IL RITORNO STA QUI, non nelle singole pagine.
        Delle ventidue pagine sotto le classi ne avevano uno vero due, e
        dove c'era non era la stessa cosa: nella pagina della classe
        compariva solo in caso di errore, nel tavolo di studio «Indietro»
        vuol dire annulla l'ultima carta. Mettendolo nella cornice non si
        può né dimenticare né spostare, e la regola su dove porta è una
        funzione con i suoi test (`navigazione-indietro.ts`).
      */}
      {ritorno && (
        <div data-torna-cornice className="mx-auto w-full max-w-6xl px-4 pt-3">
          <TornaIndietro href={ritorno.href} etichetta={t(ritorno.etichetta)} />
        </div>
      )}
      {/* Il riepilogo dell'anno, in alto e chiudibile (dicembre-gennaio). */}
      {!isFullScreen && <StrisciaWrapped percorso={pathname} />}
      {children}
    </>
  );

  /**
   * MODALITÀ CORSO: un'intestazione con il menù dietro un tasto e «Esci» a
   * destra, poi il contenuto a tutta larghezza. Niente colonna sinistra né
   * destra. La barra in basso del telefono resta: è lì che si naviga dal
   * telefono, e toglierla non libererebbe spazio a nessuno.
   *
   * UNA CORNICE SOLA, NON DUE. La modalità si decide quando arrivano profilo e
   * classi, cioè DOPO il primo disegno: con due `return` diversi il contenuto
   * cambiava posto nell'albero e React lo smontava e rimontava — la pagina
   * ripartiva da capo, i dati si richiedevano due volte, un clic a metà
   * cadeva nel vuoto. Le verifiche notturne del 13/10/2026 l'hanno colto. Qui
   * le colonne compaiono e spariscono, ma `main` resta sempre allo stesso posto.
   */
  return (
    <div className="flex min-h-svh flex-col bg-background safe-area-top" data-profile={profile}>
      {modalitaCorso && <IntestazioneCorso />}
      <div className="flex flex-1 min-w-0">
        {/* Left nav - desktop only. Chi non ha né account né la prova avviata
            non la vede: ogni voce lo porterebbe al login, e mostrare una fila
            di porte chiuse è chiedere prima di aver dato. */}
        {!modalitaCorso && (user || ospite) && <DesktopNav />}

        {/* Center: main content */}
        <div className="flex-1 flex flex-col min-w-0">
          <SyncNotice />
          {/* pb-28: il bottone "Gioca" e' alto 60px e sporge di 24 sopra la barra
              (-mt-6), piu' la sua ombra. Con pb-20 copriva l'ultima riga di
              contenuto su OGNI schermata — "4 CORSI" nella landing, il titolo
              "Pratica" su Gioca, "Completa il mondo precedente" su Lezioni. */}
          <main id="main-content" className="flex-1 pb-[calc(7rem+var(--margine-basso))] lg:pb-6">
            {/* Sempre lo stesso div, cambia solo la classe: con due rami
                diversi il contenuto cambierebbe posto nell'albero e React lo
                rimonterebbe (vedi «UNA CORNICE SOLA» qui sopra). */}
            <div className={(user || ospite) && haLarghezzaLettura(pathname) ? "mx-auto w-full lg:max-w-[1200px]" : "contents"}>
              {ritornoEContenuto}
            </div>
          </main>
          <div className="hidden lg:block">
            <SiteFooter conLingua={modalitaCorso || !(user || ospite)} />
          </div>
          {/* Dentro un modulo la barra di navigazione non c'è: sotto «Avanti»
              offriva quattro uscite a chi sta facendo una lezione. Si esce con
              la freccia in alto o con «Salva ed esci». */}
          {(user || ospite) && !/^\/lezioni\/[^/]+\/[^/]+$/.test(pathname) && <BottomNav />}
        </div>

        {/* LA COLONNA DESTRA NON C'È PIÙ (18/11/2026). Ripeteva su ogni pagina
            livello, streak, «Riprendi», Esci e il box FIGB: un quarto dello
            schermo sempre uguale, che stringeva il contenuto vero. Livello e
            streak vivono nel Profilo, «Esci» in fondo alla barra di sinistra,
            il box FIGB nel piè di pagina. */}
      </div>

      {sovrapposti}
    </div>
  );
}
