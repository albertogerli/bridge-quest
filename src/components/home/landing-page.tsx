"use client";

import { useState } from "react";
import { motion } from "motion/react";
import Image from "next/image";
import { ChevronRight, GraduationCap, Spade, Brain, Trophy, BarChart3, Flame } from "lucide-react";
import Link from "@/components/link";
import { SuitSymbol } from "@/components/bridge/suit-symbol";
import { useT } from "@/contexts/traduzioni-provider";

interface LandingPageProps {
  /** `presaFatta`: ha già risposto giusto alla domanda qui sopra. */
  onContinueAsGuest: (presaFatta?: boolean) => void;
}

/** La presa della domanda d'ingresso: la stessa del passo «presa» dell'avvio guidato. */
const PRESA = [
  { posto: "Ovest", carta: "Q", nome: "Donna di picche", vince: false },
  { posto: "Nord", carta: "A", nome: "Asso di picche", vince: true },
  { posto: "Est", carta: "7", nome: "Sette di picche", vince: false },
  { posto: "Sud", carta: "10", nome: "Dieci di picche", vince: false },
] as const;

export function LandingPage({ onContinueAsGuest }: LandingPageProps) {
  const t = useT();
  const [toccata, setToccata] = useState<string | null>(null);
  const indovinato = toccata === "A";
  const features = [
    // Titoli e descrizioni in parole di chi legge, non nostre. Prima c'erano
    // «Analisi DDS» e «Gamification»: la prima non dice nulla a chi non
    // conosce il termine tecnico, la seconda è gergo di chi fa software.
    { icon: <GraduationCap className="w-6 h-6 text-figb" />, title: "I 4 corsi ufficiali FIGB", desc: "49 lezioni, dalle prime prese alla dichiarazione avanzata" },
    { icon: <Spade className="w-6 h-6 text-figb" />, title: "Un tavolo sempre pronto", desc: "Gioca mani vere quando vuoi, contro un avversario che gioca sul serio" },
    { icon: <Brain className="w-6 h-6 text-figb" />, title: "Esercizi e quiz", desc: "Metti alla prova quello che hai studiato, dieci minuti alla volta" },
    { icon: <Trophy className="w-6 h-6 text-figb" />, title: "Tornei e sfide", desc: "Il torneo della settimana, le sfide con gli amici, la classifica" },
    { icon: <BarChart3 className="w-6 h-6 text-figb" />, title: "Rivedi le tue mani", desc: "A fine partita ti mostriamo in quale presa la mano è cambiata" },
    { icon: <Flame className="w-6 h-6 text-figb" />, title: "I tuoi progressi", desc: "Quanto hai studiato, quanto hai giocato, quanto sei migliorato" },
  ];

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background overflow-y-auto scrollbar-hide" style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}>
      {/* Sticky top bar: keeps "Accedi" reachable at any scroll position */}
      <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-foreground/5 bg-background/90 px-4 py-2.5 backdrop-blur-sm">
        <span className="font-display text-lg font-bold tracking-tight text-figb dark:text-primary">{t("BridgeLab")}</span>
        <div className="flex items-center gap-2">
          <a
            href="/login?mode=login"
            className="rounded-xl px-3 py-2 text-sm font-bold text-primary transition-colors hover:bg-foreground/5"
          >
            {t("Ho già un account")}
          </a>
        </div>
      </header>

      {/*
        LA PRIMA SCHERMATA FA GIOCARE (10/12/2026). Prima era una fascia con una
        sfumatura dal verde al blu, un titolo e un pulsante: una promessa, in
        uno stile che non tornava in nessun'altra pagina. Adesso è lo stesso
        avorio dell'avvio guidato e fa la sua prima domanda — quattro carte,
        quale vince? Chi tocca l'Asso ha imparato la prima regola del bridge
        prima di leggere una riga, e prosegue dal passo dopo
        (`segnaPresaFatta`). Chi non vuole rispondere ha comunque il pulsante.
      */}
      <section className="shrink-0 px-5 pb-12 pt-10 sm:pt-16">
        <div className="mx-auto max-w-lg">
          <h1 className="font-display text-4xl font-bold leading-[1.05] tracking-tight text-foreground text-balance sm:text-5xl">
            {t("Quattro carte sul tavolo. Quale vince?")}
          </h1>
          <p className="mt-4 text-lg text-muted-foreground text-pretty">
            {t("A bridge si gioca in quattro, una carta a testa. Tocca quella che secondo te vince.")}
          </p>

          <div className="mt-8 grid grid-cols-4 gap-2.5 sm:gap-4" role="group" aria-label={t("Scegli la carta che vince")}>
            {PRESA.map(({ posto, carta, nome, vince }) => {
              const scelta = toccata === carta;
              return (
                <div key={carta} className="grid justify-items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setToccata(carta)}
                    aria-label={t(nome)}
                    aria-pressed={scelta}
                    className={`flex aspect-[5/7] w-full max-w-24 flex-col items-center justify-center gap-1 rounded-2xl border-2 bg-card shadow-md transition-[transform,opacity,border-color] duration-200 ease-out hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/40 motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${
                      indovinato
                        ? vince
                          ? "border-emerald-600 ring-4 ring-emerald-600/25"
                          : "border-border opacity-45"
                        : scelta
                          ? "border-border opacity-45"
                          : "border-border"
                    }`}
                  >
                    <span className="font-display text-3xl font-bold text-foreground">{carta}</span>
                    <SuitSymbol suit="spade" size="lg" />
                  </button>
                  <span className="text-sm font-semibold text-muted-foreground">{t(posto)}</span>
                </div>
              );
            })}
          </div>

          <p className="mt-5 min-h-14 text-base font-semibold text-foreground text-pretty" aria-live="polite">
            {indovinato
              ? t("Giusto. Vince la carta più alta del seme giocato: hai appena imparato la prima regola del bridge.")
              : toccata
                ? t("Quasi. È alta, ma sul tavolo ce n'è una più alta. Riprova.")
                : ""}
          </p>

          <div className="mt-2 grid gap-2 sm:max-w-xs">
            <button
              type="button"
              onClick={() => onContinueAsGuest(indovinato)}
              className="flex h-14 w-full items-center justify-center rounded-2xl bg-primary text-base font-bold text-primary-foreground shadow-lg transition-transform active:scale-[0.98]"
            >
              {indovinato ? t("Continua a giocare") : t("Gioca la tua prima mano")}
            </button>
            <p className="text-center text-sm text-muted-foreground">{t("Cinque minuti, gratis, senza registrarti")}</p>
          </div>

          <p className="mt-8 border-t border-border pt-4 text-sm font-semibold text-muted-foreground text-pretty">
            {t("Il corso ufficiale della Federazione Italiana Gioco Bridge.")}{" "}
            {t("Contenuti tecnici a cura della Commissione del Settore Insegnamento FIGB")}
          </p>
        </div>
      </section>

      {/* Features */}
      <section className="shrink-0 px-5 pb-8">
        <div className="mx-auto max-w-lg lg:max-w-4xl">
          <motion.h2
            initial={false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.7 }}
            className="font-display text-lg font-bold text-foreground mb-4 text-center"
          >
            {t("Tutto quello che serve per imparare il bridge")}
          </motion.h2>

          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            {features.map((feat, i) => (
              <motion.div
                key={feat.title}
                initial={false}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.8 + i * 0.07 }}
                className="rounded-2xl bg-card p-4 border border-border shadow-sm"
              >
                <div className="mb-2">{feat.icon}</div>
                <p className="text-sm font-semibold text-foreground">{feat.title}</p>
                <p className="text-xs text-muted-foreground mt-0.5 leading-tight">{feat.desc}</p>
              </motion.div>
            ))}
          </div>

          {/* I corsi nei circoli (24/11/2026): chi arriva qui spesso cerca
              un maestro, non solo un'app. */}
          <Link
            href="/corsi"
            className="mt-4 flex items-center gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm transition-colors hover:border-primary/40"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <GraduationCap className="size-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-foreground">{t("Corsi di bridge vicino a te")}</span>
              <span className="block text-sm text-muted-foreground">{t("Con un maestro, in un circolo: Bridge 5.0 e tradizionali.")}</span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* Suit divider */}
      {/* pointer-events-none: è decorativo e, essendo dentro un <main>
          che si estende, intercettava i clic sui comandi del footer
          sottostante — fra cui «Preferenze cookie». */}
      <div className="flex items-center justify-center gap-3 py-2 pointer-events-none" aria-hidden="true">
        <div className="h-px w-12 bg-foreground/10" />
        <span className="text-xs tracking-[0.3em] text-foreground/20 select-none">♠ ♥ ♦ ♣</span>
        <div className="h-px w-12 bg-foreground/10" />
      </div>

      {/* Stats */}
      <section className="shrink-0 px-5 pb-8">
        <div className="mx-auto max-w-lg">
          <motion.div
            initial={false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 1.2 }}
            className="rounded-2xl bg-figb/5 dark:bg-primary/10 border border-figb/15 dark:border-primary/20 p-6 text-center"
          >
            <div className="grid grid-cols-3 gap-4 mb-4">
              <div>
                <p className="text-2xl font-bold text-figb dark:text-primary">49</p>
                <p className="text-xs font-bold text-figb/80 dark:text-primary/80 uppercase">{t("Lezioni")}</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-figb dark:text-primary">4</p>
                <p className="text-xs font-bold text-figb dark:text-primary uppercase">{t("Corsi")}</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-figb dark:text-primary">200+</p>
                <p className="text-xs font-bold text-figb dark:text-primary uppercase">{t("Mani")}</p>
              </div>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element -- SVG: next/image non ottimizza gli SVG */}
            <img src="/logo-bridgelab.svg" alt={t("Logo BridgeLab")} className="h-10 mx-auto mb-4" />
            <div className="flex items-center justify-center gap-5 mb-3">
              <Image src="/icons/logo-figb.png" alt={t("Logo FIGB - Federazione Italiana Gioco Bridge")} width={400} height={355} className="h-12 w-auto" />
              <Image src="/icons/logo-coni.png" alt={t("Logo CONI - Comitato Olimpico Nazionale Italiano")} width={400} height={146} className="h-9 w-auto" />
            </div>
            <p className="text-xs font-bold text-figb/80 dark:text-primary/80 uppercase tracking-wider mb-1">
              {t("Un progetto della")}
            </p>
            <p className="text-lg font-bold text-figb dark:text-primary">
              {t("Federazione Italiana Gioco Bridge")}
            </p>
            <p className="mt-2 text-sm font-semibold text-figb dark:text-primary">
              {t("Contenuti tecnici a cura della Commissione del Settore Insegnamento")}
            </p>
          </motion.div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="shrink-0 px-5 pb-12">
        <div className="mx-auto max-w-xs">
          <motion.div
            initial={false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 1.3 }}
            className="flex flex-col gap-3"
          >
            <button
              type="button"
              onClick={() => onContinueAsGuest(indovinato)}
              className="flex items-center justify-center w-full h-12 rounded-2xl bg-gradient-to-r from-figb to-figb-light text-white font-semibold text-sm shadow-lg shadow-figb/20 hover:opacity-90 transition-opacity"
            >
              {t("Gioca la tua prima mano")}
            </button>
            <p className="text-center text-xs text-muted-foreground -mt-1">{t("Cinque minuti, gratis, senza registrarti")}</p>
            <a
              href="/login?mode=login"
              className="flex items-center justify-center w-full h-12 rounded-2xl bg-card text-primary font-semibold text-sm border-2 border-primary/20 hover:border-primary/40 transition-all"
            >
              {t("Ho già un account")}
            </a>
            <button
              onClick={() => onContinueAsGuest(indovinato)}
              className="w-full text-center text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors py-2"
            >
              {t("Continua senza account")}
            </button>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="px-5 pb-8 text-center space-y-1">
        <p className="text-xs font-semibold text-foreground/80">
          {t("Contenuti tecnici a cura della Commissione del Settore Insegnamento FIGB")}
        </p>
        <p className="text-xs text-muted-foreground">
          {t("Sviluppo e hosting: Alberto Giovanni Gerli / Tourbillon Tech S.r.l.")}
        </p>
        <p className="text-xs text-muted-foreground">
          <Link href="/corsi" className="underline hover:text-foreground transition-colors">{t("Corsi di bridge")}</Link>
          {" · "}
          <a href="/guida-allievi" target="_blank" rel="noopener" className="underline hover:text-foreground transition-colors">{t("Guida per l'allievo")}</a>
          {" · "}
          <a href="/guida-insegnanti" target="_blank" rel="noopener" className="underline hover:text-foreground transition-colors">{t("Guida per l'insegnante")}</a>
        </p>
        <p className="text-xs text-muted-foreground">
          <a href="/privacy" className="underline hover:text-foreground transition-colors">{t("Privacy e Cookie Policy")}</a>
        </p>
      </footer>
    </div>
  );
}
