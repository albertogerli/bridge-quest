"use client";

import { useT } from "@/contexts/traduzioni-provider";
import { useLingua } from "@/hooks/use-lingua";
import Link from "@/components/link";
import { Ventaglio } from "@/components/bridge/ventaglio";
import type { Card } from "@/lib/bridge-engine";
import { BookOpen, ChevronRight, Play } from "lucide-react";

/** Il disegno di chi comincia: una sequenza che riconosce chiunque abbia tenuto in mano un mazzo. */
const CARTE_DI_BENVENUTO: Card[] = (["A", "K", "Q", "J", "10"] as const).map((rank) => ({ suit: "spade", rank }));

interface HeroStats {
  level: number;
  levelName: string;
  xp: number;
  streak: number;
  xpInLevel: number;
  levelProgress: number;
}

interface NextModule {
  lessonId: number;
  moduleId: string;
  moduleTitle: string;
  lessonTitle?: string;
  lessonIcon: string;
}

/**
 * La testata della home di chi non segue un corso (seconda versione,
 * 18/11/2026).
 *
 * La prima era un foglio unico con il saluto, quattro numeri in quattro
 * caselle grigie, la barra del livello e un pulsante blu largo quanto lo
 * schermo: su un monitor diventava una fascia di 1000 pixel con una parola
 * dentro. Adesso sono due cose diverse, ciascuna dove serve: il saluto e il
 * «riprendi» in alto nella colonna principale, i numeri nella colonna a lato.
 */
export function Saluto({ nome }: { nome: string | null }) {
  const t = useT();
  const primo = nome?.trim().split(/\s+/)[0];
  return (
    <header>
      <h1 className="font-display text-3xl font-bold text-balance lg:text-4xl">
        {primo ? t("Ciao, {nome}", { nome: primo }) : t("Ciao")}
      </h1>
    </header>
  );
}

export function RiprendiLezione({ hasStarted, nextModule }: { hasStarted: boolean; nextModule: NextModule | null }) {
  const t = useT();
  const riprendi = hasStarted && nextModule;
  const href = riprendi ? `/lezioni/${nextModule.lessonId}/${nextModule.moduleId}` : "/lezioni";
  return (
    <section className="flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-card p-5 sm:flex-nowrap sm:p-6">
      <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-2xl text-primary" aria-hidden="true">
        {riprendi && nextModule.lessonIcon ? nextModule.lessonIcon : <BookOpen className="size-6" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {riprendi ? t("Riprendi da qui") : t("Il percorso")}
        </p>
        <h2 className="mt-0.5 font-display text-xl font-bold text-balance">
          {riprendi ? nextModule.moduleTitle : t("Comincia dalla prima lezione")}
        </h2>
      </div>
      <Link
        href={href}
        className="inline-flex min-h-12 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-6 sm:w-auto font-bold text-primary-foreground transition-colors hover:bg-primary/90"
      >
        <Play className="size-4" aria-hidden="true" />
        {riprendi ? t("Riprendi") : t("Inizia")}
      </Link>
    </section>
  );
}

/**
 * La home di chi non ha ancora fatto niente: UN passo, non una bacheca.
 *
 * Chi aveva appena finito la prima mano trovava ventitré comandi — la mano
 * del giorno «3SA – Dichiarare in competizione», tre riquadri di licita, il
 * livello, i corsi, la guida — e nessuno che dicesse quale fosse il suo
 * (controllo da ospite del 10/12/2026). È il momento in cui uno che ha
 * imparato cos'è una presa da cinque minuti deve scegliere fra parole che
 * non conosce. Qui la scelta la facciamo noi: la prossima cosa da fare,
 * grande, e una via laterale sola. Il resto della bacheca compare dal primo
 * modulo finito o dalla prima mano giocata; intanto è nella barra in basso.
 */
export function PrimoPasso({
  primaManoDaFare,
  nextModule,
}: {
  /** Ha saltato l'avvio guidato: il primo passo è quello, non la lezione. */
  primaManoDaFare: boolean;
  nextModule: NextModule | null;
}) {
  const t = useT();
  const href = primaManoDaFare
    ? "/prima-mano"
    : nextModule
      ? `/lezioni/${nextModule.lessonId}/${nextModule.moduleId}`
      : "/lezioni";
  return (
    <section className="panno-bg rounded-3xl p-6 text-white shadow-lg sm:p-8">
      <div className="-mx-4 -mt-3 mb-3"><Ventaglio carte={CARTE_DI_BENVENUTO} larghezza={76} etichetta={t("Cinque carte di picche, dall'Asso al 10")} /></div>
      <h2 className="font-display text-2xl font-bold text-balance sm:text-3xl">
        {primaManoDaFare ? t("Comincia da una mano vera") : t("Il tuo prossimo passo")}
      </h2>
      <p className="mt-2 max-w-prose text-base text-white/90 text-pretty">
        {primaManoDaFare
          ? t("In cinque minuti impari cos'è una presa e giochi la tua prima mano. Niente da studiare prima.")
          : nextModule?.lessonTitle
            ? t("La prima lezione: «{titolo}». Pochi minuti, un passo alla volta.", { titolo: nextModule.lessonTitle })
            : t("La prima lezione. Pochi minuti, un passo alla volta.")}
      </p>
      <Link
        href={href}
        className="mt-6 inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-white px-8 text-lg font-bold text-[#0a4630] shadow-md transition-transform active:scale-[0.98] sm:w-auto"
      >
        <Play className="size-5" aria-hidden="true" />
        {primaManoDaFare ? t("Gioca la tua prima mano") : t("Comincia la lezione")}
      </Link>
      <p className="mt-4 text-sm text-white/85">
        <Link href="/lezioni" className="inline-flex min-h-11 items-center gap-1 font-semibold underline underline-offset-4">
          {t("Guarda tutto il percorso")}
          <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
      </p>
    </section>
  );
}

export function IlTuoLivello({
  stats,
  totalModulesCompleted,
  handsPlayed,
}: {
  stats: HeroStats;
  totalModulesCompleted: number;
  handsPlayed: number;
}) {
  const t = useT();
  const { lingua } = useLingua();
  const locale = lingua === "en" ? "en-US" : "it-IT";
  const giro = 2 * Math.PI * 26;
  const numeri = [
    { valore: stats.xp.toLocaleString(locale), etichetta: t("Totale XP") },
    { valore: t("{n} gg", { n: stats.streak }), etichetta: t("Streak") },
    { valore: String(totalModulesCompleted), etichetta: t("Moduli") },
    { valore: String(handsPlayed), etichetta: t("Mani") },
  ];
  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="flex items-center gap-4">
        <div className="relative flex size-16 shrink-0 items-center justify-center">
          <svg className="absolute inset-0 -rotate-90" viewBox="0 0 60 60" aria-hidden="true">
            <circle cx="30" cy="30" r="26" fill="none" strokeWidth="5" className="stroke-muted" />
            <circle
              cx="30" cy="30" r="26" fill="none" strokeWidth="5" strokeLinecap="round"
              className="stroke-primary"
              strokeDasharray={`${(stats.levelProgress / 100) * giro} ${giro}`}
            />
          </svg>
          <span className="font-display text-xl font-bold tabular-nums">{stats.level}</span>
        </div>
        <div className="min-w-0">
          <h2 className="font-display text-lg font-bold">{t("Livello {n}", { n: stats.level })}</h2>
          <p className="text-sm font-semibold">{t(stats.levelName)}</p>
          <p className="text-sm text-muted-foreground tabular-nums">
            {t("{p}% verso il livello {n}", { p: stats.levelProgress, n: stats.level + 1 })}
          </p>
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border pt-4">
        {numeri.map((n) => (
          <div key={n.etichetta}>
            <dt className="text-xs text-muted-foreground">{n.etichetta}</dt>
            <dd className="text-lg font-bold tabular-nums">{n.valore}</dd>
          </div>
        ))}
      </dl>
      <Link href="/profilo" className="mt-4 flex min-h-10 items-center gap-1 text-sm font-semibold text-primary hover:underline">
        {t("Il tuo profilo")}
        <ChevronRight className="size-4" aria-hidden="true" />
      </Link>
    </section>
  );
}
