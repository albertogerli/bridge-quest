"use client";

import Link from "@/components/link";
import { usePercorso } from "@/hooks/use-lingua";
import { useT } from "@/contexts/traduzioni-provider";
import { SelettoreLingua } from "@/components/selettore-lingua";
import { usePendingFriendRequests } from "@/hooks/use-pending-friend-requests";
import { useNascosti } from "@/hooks/use-permessi";
import { useSharedAuth } from "@/contexts/auth-provider";
import { BookOpen, GraduationCap } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { STRUMENTI_LEZIONE } from "@/components/istruttori/strumenti-lezione";
import { useEnrolledClasses } from "@/store/use-classes-store";
import { homeDi } from "@/lib/lingua";
import { LogOut } from "lucide-react";

/**
 * L'area dell'insegnante, in cima al menù quando chi è collegato insegna.
 *
 * Prima il menù era lo stesso per tutti: l'insegnante ci trovava Forum,
 * Negozio e Classifica e nessuna strada verso le sue classi o gli strumenti
 * per la lezione — raggiungibili solo dalla home (Trevissoi, 23/10/2026: «il
 * path dei menù e sottomenù non è completo»). Gli strumenti vengono dallo
 * stesso elenco della home e del portale, così non divergono.
 */
const areaInsegnante: { href: string; label: string; Icona: LucideIcon }[] = [
  { href: "/istruttori", label: "Le tue classi", Icona: GraduationCap },
  ...STRUMENTI_LEZIONE.map((s) => ({ href: s.href, label: s.titolo, Icona: s.IconaMenu })),
];

const primaryNav = [
  // Le stesse quattro della barra del telefono, nello stesso ordine: chi
  // passa dal portatile al telefono non deve reimparare dove sono le cose.
  // «Percorso» punta al percorso, non a un menu che lo contiene.
  { href: "/", icon: "home", label: "Home" },
  { href: "/lezioni", icon: "book", label: "Percorso" },
  { href: "/gioca", icon: "play", label: "Gioca" },
  { href: "/profilo", icon: "user", label: "Profilo" },
];

/**
 * «Classe», come nella barra del telefono e solo per chi è iscritto a una
 * classe (vedi bottom-nav.tsx: a chi non ne ha una non si chiede un codice).
 * Dal computer l'allievo arrivava alla sua classe solo dalla prima pagina
 * (guida allievi, 15/11/2026).
 */
const CLASSE = { href: "/classi", icon: "classe", label: "Classe" };

const moreNav = [
  // Sul portatile c'è spazio e restano in vista: è il telefono che non ne
  // aveva, e lì queste vivono dentro Gioca, Percorso e Profilo.
  { href: "/amici", icon: "friends", label: "Amici" },
  { href: "/classifica", icon: "trophy", label: "Classifica" },
  { href: "/forum", icon: "forum", label: "Forum" },
  { href: "/negozio", icon: "shop", label: "Negozio" },
  { href: "/corsi", icon: "corsi", label: "Corsi di bridge" },
  { href: "/trova-circolo", icon: "circolo", label: "Trova ASD" },
  { href: "/scopri", icon: "scopri", label: "Scopri" },
];

const icons: Record<string, (active: boolean) => React.ReactNode> = {
  classe: (a) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={a ? 2.4 : 2} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
      <path d="M22 10 12 5 2 10l10 5 10-5Z" />
      <path d="M6 12v5c0 1 2.7 2.5 6 2.5s6-1.5 6-2.5v-5" />
    </svg>
  ),
  home: (a) => (
    <svg viewBox="0 0 24 24" fill={a ? "currentColor" : "none"} stroke="currentColor" strokeWidth={a ? 0 : 2} className="h-5 w-5">
      <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
      {!a && <polyline points="9,22 9,12 15,12 15,22" />}
    </svg>
  ),
  book: (a) => (
    <svg viewBox="0 0 24 24" fill={a ? "currentColor" : "none"} stroke="currentColor" strokeWidth={a ? 0 : 2} className="h-5 w-5">
      <path d="M4 19.5A2.5 2.5 0 016.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z" />
    </svg>
  ),
  dispense: (a) => (
    <svg viewBox="0 0 24 24" fill={a ? "currentColor" : "none"} stroke="currentColor" strokeWidth={a ? 0 : 2} className="h-5 w-5">
      <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
      <polyline points="14,2 14,8 20,8" />
      <line x1="16" y1="13" x2="8" y2="13" />
      <line x1="16" y1="17" x2="8" y2="17" />
    </svg>
  ),
  play: (a) => (
    <svg viewBox="0 0 24 24" fill={a ? "currentColor" : "none"} stroke="currentColor" strokeWidth={2} strokeLinejoin="round" className="h-5 w-5">
      <path d="M5 3.5v17l14-8.5z" />
    </svg>
  ),
  scuola: (a) => (
    <svg viewBox="0 0 24 24" fill={a ? "currentColor" : "none"} stroke="currentColor" strokeWidth={a ? 0 : 2} className="h-5 w-5">
      <path d="M22 10L12 5 2 10l10 5 10-5z" />
      <path d="M6 12v5c0 1 2.7 2.5 6 2.5s6-1.5 6-2.5v-5" />
    </svg>
  ),
  friends: (a) => (
    <svg viewBox="0 0 24 24" fill={a ? "currentColor" : "none"} stroke="currentColor" strokeWidth={a ? 0 : 2} className="h-5 w-5">
      <path d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 00-3-3.87" />
      <path d="M16 3.13a4 4 0 010 7.75" />
    </svg>
  ),
  forum: (a) => (
    <svg viewBox="0 0 24 24" fill={a ? "currentColor" : "none"} stroke="currentColor" strokeWidth={a ? 0 : 2} className="h-5 w-5">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  ),
  trophy: (a) => (
    <svg viewBox="0 0 24 24" fill={a ? "currentColor" : "none"} stroke="currentColor" strokeWidth={a ? 0 : 2} className="h-5 w-5">
      <path d="M6 9H4.5a2.5 2.5 0 010-5H6" />
      <path d="M18 9h1.5a2.5 2.5 0 000-5H18" />
      <path d="M4 22h16" />
      <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20 7 22" />
      <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20 17 22" />
      <path d="M18 2H6v7a6 6 0 0012 0V2z" />
    </svg>
  ),
  shop: (a) => (
    <svg viewBox="0 0 24 24" fill={a ? "currentColor" : "none"} stroke="currentColor" strokeWidth={a ? 0 : 2} className="h-5 w-5">
      <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
      <line x1="3" y1="6" x2="21" y2="6" />
      <path d="M16 10a4 4 0 0 1-8 0" />
    </svg>
  ),
  circolo: (a) => (
    <svg viewBox="0 0 24 24" fill={a ? "currentColor" : "none"} stroke="currentColor" strokeWidth={a ? 0 : 2} className="h-5 w-5">
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  ),
  corsi: (a) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={a ? 2.5 : 2} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
      <path d="M22 10 12 5 2 10l10 5 10-5z" />
      <path d="M6 12v5c3 3 9 3 12 0v-5" />
    </svg>
  ),
  scopri: (a) => (
    <svg viewBox="0 0 24 24" fill={a ? "currentColor" : "none"} stroke="currentColor" strokeWidth={a ? 0 : 2} className="h-5 w-5">
      <circle cx="12" cy="12" r="10" />
      <line x1="2" y1="12" x2="22" y2="12" />
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
    </svg>
  ),
  user: (a) => (
    <svg viewBox="0 0 24 24" fill={a ? "currentColor" : "none"} stroke="currentColor" strokeWidth={a ? 0 : 2} className="h-5 w-5">
      <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  ),
};

/**
 * `variante`: «barra» è la colonna fissa di sempre (solo da desktop);
 * «pannello» è la stessa navigazione dentro il menù a scomparsa della
 * modalità corso (`intestazione-corso.tsx`), su ogni schermo. Un componente
 * solo: due copie dello stesso menù divergono alla prima voce aggiunta.
 */
export function DesktopNav({ variante = "barra" }: { variante?: "barra" | "pannello" } = {}) {
  // Vedi `use-permessi.ts`: solo le funzioni ludiche non ancora aperte
  // spariscono dal menu. La didattica resta, e la restrizione si spiega dentro
  // la pagina.
  const { nascosti } = useNascosti();
  // Senza prefisso di lingua, o sotto `/en` nessuna voce risulta attiva.
  const pathname = usePercorso();
  const t = useT();
  const pendingFriends = usePendingFriendRequests();
  const { profile, user, loading: authLoading, signOut } = useSharedAuth();
  const nome = profile?.display_name?.trim() || user?.email || "";
  async function esci() {
    await signOut();
    try { localStorage.removeItem("bq_guest"); } catch {}
    window.location.href = homeDi(window.location.pathname);
  }
  const { classes: iscrizioni } = useEnrolledClasses(!authLoading && !!user);
  const vociPrincipali = iscrizioni.length > 0 ? [...primaryNav.slice(0, 3), CLASSE, primaryNav[3]] : primaryNav;
  const insegna = profile?.role === "instructor" || profile?.role === "admin";
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);
  // «Le tue classi» non si accende sugli strumenti, che stanno anch'essi
  // sotto /istruttori: lì si accende lo strumento.
  const attivaInsegnante = (href: string) =>
    href === "/istruttori"
      ? pathname === "/istruttori" ||
        (pathname.startsWith("/istruttori/") &&
          !areaInsegnante.some((v) => v.href !== "/istruttori" && pathname.startsWith(v.href)))
      : pathname.startsWith(href);

  const renderItem = (item: { href: string; icon: string; label: string }) => {
    const active = isActive(item.href);
    // «Gioca» era un pulsante blu pieno in ogni pagina: sembrava sempre la
    // voce selezionata, e un insegnante il 28/09/2026 ha scritto che il menu
    // «resta su Gioca» qualunque cosa scelga e che l'accesso lo porta lì.
    // Una voce di menu si accende solo dove si è.
    return (
      <Link key={item.href} href={item.href} aria-label={t(item.label)}>
        <div className={`flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm transition-all active:scale-[0.97] ${
          active
            ? "bg-primary/10 text-primary font-semibold"
            : "text-muted-foreground hover:bg-muted/50 hover:text-foreground font-medium"
        }`}>
          <span className={active ? "" : "text-muted-foreground"} aria-hidden="true">
            {icons[item.icon](active)}
          </span>
          <span>{t(item.label)}</span>
          {item.href === "/amici" && pendingFriends > 0 && (
            <span
              className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1.5 text-xs font-bold text-white"
              aria-label={t("{n} richieste di amicizia in attesa", { n: pendingFriends })}
            >
              {pendingFriends > 9 ? "9+" : pendingFriends}
            </span>
          )}
        </div>
      </Link>
    );
  };

  return (
    <nav
      className={
        variante === "pannello"
          ? "flex flex-col w-full h-full bg-card"
          : "hidden lg:flex flex-col w-60 shrink-0 h-dvh sticky top-0 bg-card border-r border-border"
      }
      aria-label={t("Navigazione principale")}
    >
      {/* Due sole linee a sinistra, per tutta la barra: 28px dove cominciano
          logo, titoli e icone; 60px dove comincia ogni scritta. */}
      <div className="px-7 pt-4 pb-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- SVG: next/image non ottimizza gli SVG */}
        <img src="/logo-bridgelab.svg" alt={t("BridgeLab - Impara il Bridge giocando")} className="dark:rounded-lg dark:bg-foreground dark:px-2 dark:py-1 w-full h-10 object-contain object-left" />
      </div>

      <div className="h-px bg-border mx-3" />

      {/* Nav items */}
      <div className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {insegna && (
          <div className="pb-4">
            <p className="px-4 pb-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {t("Insegnante")}
            </p>
            {areaInsegnante.map(({ href, label, Icona }) => {
              const active = attivaInsegnante(href);
              return (
                <Link key={href} href={href} aria-label={t(label)}>
                  <div className={`flex items-center gap-3 px-4 py-2 rounded-xl text-sm transition-all active:scale-[0.97] ${
                    active
                      ? "bg-primary/10 text-primary font-semibold"
                      : "text-muted-foreground hover:bg-muted/50 hover:text-foreground font-medium"
                  }`}>
                    <Icona className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>{t(label)}</span>
                  </div>
                </Link>
              );
            })}
            {/* La guida è una pagina statica in `public/`: `<a>`, non `Link`. */}
            <a href="/guida-insegnanti" target="_blank" rel="noopener" aria-label={t("Guida per l'insegnante")}>
              <div className="flex items-center gap-3 px-4 py-2 rounded-xl text-sm font-medium text-muted-foreground transition-all hover:bg-muted/50 hover:text-foreground active:scale-[0.97]">
                <BookOpen className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>{t("Guida per l'insegnante")}</span>
              </div>
            </a>
          </div>
        )}
        {vociPrincipali.filter((v) => !nascosti.has(v.href)).map(renderItem)}

        {/* Secondary "Altro" group */}
        <div className="pt-4">
          <p className="px-4 pb-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
            {t("Altro")}
          </p>
          {moreNav.filter((v) => !nascosti.has(v.href)).map(renderItem)}
        </div>
      </div>

      {/* Settings at bottom */}
      <div className="px-3 pb-4">
        <div className="h-px bg-border mb-3" />
        {/* La lingua sopra le impostazioni, non dentro: da desktop questa barra
            è sempre a schermo, e cambiare lingua non deve costare due clic e
            una pagina. */}
        <div className="mb-2 px-4">
          <SelettoreLingua className="[&>a]:px-2 [&>svg]:size-5" />
        </div>
        <Link href="/impostazioni" aria-label={t("Impostazioni")}>
          <div className={`flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${
            pathname === "/impostazioni"
              ? "bg-muted text-foreground/80"
              : "text-muted-foreground hover:bg-muted/50 hover:text-foreground/80"
          }`}>
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
            <span>{t("Impostazioni")}</span>
          </div>
        </Link>
        {/* Chi è dentro e «Esci», in fondo alla barra: stavano nella colonna
            destra, che non c'è più (18/11/2026). */}
        {user && (
          <div className="mt-2 flex items-center gap-1.5 border-t border-border px-2.5 pt-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary" aria-hidden="true">
              {(nome.charAt(0) || "?").toUpperCase()}
            </span>
            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">{nome}</span>
            <button
              type="button"
              onClick={() => void esci()}
              aria-label={t("Esci dal tuo account")}
              title={t("Esci dal tuo account")}
              className="flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <LogOut className="size-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </nav>
  );
}
