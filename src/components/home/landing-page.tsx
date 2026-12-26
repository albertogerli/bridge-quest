"use client";

import { useState } from "react";
import { motion } from "motion/react";
import Image from "next/image";
import { ChevronRight } from "lucide-react";
import Link from "@/components/link";
import { VetrinaGiochi } from "@/components/giochi/tavolo/vetrina";
import { VideoScena } from "@/components/tre/video-scena";
import { immagineMedaglia } from "@/components/tre/medaglia-viva";
import { facciaTre } from "@/lib/carta-livello";
import { immagineSeme } from "@/lib/seme-corso";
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
const VINCENTE = PRESA.findIndex((p) => p.vince);

export function LandingPage({ onContinueAsGuest }: LandingPageProps) {
  const t = useT();
  const [toccata, setToccata] = useState<string | null>(null);
  const indovinato = toccata === "A";
  // Titoli e descrizioni in parole di chi legge, non nostre.
  const ancora = [
    { titolo: "Esercizi e quiz", testo: "Metti alla prova quello che hai studiato, dieci minuti alla volta" },
    { titolo: "Tornei e sfide", testo: "Il torneo della settimana, le sfide con gli amici, la classifica" },
    { titolo: "Rivedi le tue mani", testo: "A fine partita ti mostriamo in quale presa la mano è cambiata" },
  ];

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background overflow-y-auto scrollbar-hide" style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}>
      {/*
        LA PRIMA SCHERMATA FA GIOCARE (10/12/2026), E DAL 24/12/2026 LO FA AL
        TAVOLO. Quattro carte sul panno, di notte, in un circolo: quale vince?
        Chi tocca l'Asso ha imparato la prima regola del bridge prima di
        leggere una riga — le altre tre gli vanno sotto, come una presa vera —
        e prosegue dal passo dopo (`segnaPresaFatta`). Chi non vuole rispondere
        ha comunque il pulsante.
      */}
      <section className="relative isolate flex min-h-[100svh] shrink-0 flex-col overflow-hidden bg-[#04100b] text-white">
        <picture>
          <source media="(min-width: 768px)" srcSet="/3d/panno-largo.webp" />
          <img src="/3d/panno-alto.webp" alt="" fetchPriority="high" className="absolute inset-0 -z-10 h-full w-full object-cover" />
        </picture>
        <div className="absolute inset-x-0 top-0 -z-10 h-[46%] bg-gradient-to-b from-black/80 via-black/60 to-transparent" aria-hidden="true" />

        <header className="flex items-center justify-between gap-3 px-5 py-3 sm:px-8">
          <span className="font-display text-xl font-bold tracking-tight">{t("BridgeLab")}</span>
          <a href="/login?mode=login" className="flex h-11 items-center rounded-full px-4 text-base font-bold transition-colors hover:bg-white/10">
            {t("Ho già un account")}
          </a>
        </header>

        <div className="mx-auto w-full max-w-3xl px-5 pt-3 text-center sm:pt-6">
          <h1 className="font-display text-[2.1rem] font-bold leading-[1.05] tracking-tight text-balance sm:text-6xl">
            {t("Quattro carte sul tavolo. Quale vince?")}
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-base text-white/90 text-pretty sm:text-lg">
            {t("A bridge si gioca in quattro, una carta a testa. Tocca quella che secondo te vince.")}
          </p>
        </div>

        <div className="mt-auto pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-24">
          <div className="mx-auto grid max-w-2xl grid-cols-4 gap-2 px-4 perspective-[900px] sm:gap-6" role="group" aria-label={t("Scegli la carta che vince")}>
            {PRESA.map(({ posto, carta, nome, vince }, i) => {
              const spenta = toccata === carta && !vince;
              return (
                <div key={carta} className={`grid justify-items-center gap-2 ${vince ? "z-10" : ""}`}>
                  <motion.div
                    className="w-full"
                    initial={false}
                    animate={
                      !indovinato
                        ? { x: 0, y: 0, rotate: [-5, 2, -2, 5][i], scale: 1 }
                        : vince
                          ? { x: 0, y: -26, rotate: 0, scale: 1.14 }
                          // Le altre vanno sotto a quella che ha vinto.
                          : { x: `${(VINCENTE - i) * 88}%`, y: 6, rotate: (i - VINCENTE) * 9, scale: 0.94 }
                    }
                    transition={{ type: "spring", stiffness: 210, damping: 22 }}
                  >
                    <button
                      type="button"
                      onClick={() => setToccata(carta)}
                      aria-label={t(nome)}
                      aria-pressed={toccata === carta}
                      className={`carta-servita block w-full rounded-[7%] shadow-[0_18px_30px_-10px_rgb(0_0_0/0.75)] transition-[translate,filter] duration-200 ease-out hover:-translate-y-2 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/80 motion-reduce:transition-none ${spenta ? "brightness-[0.45]" : ""}`}
                      style={{ animationDelay: `${i * 90}ms` }}
                    >
                      <Image src={facciaTre("spade", carta)} alt="" width={480} height={690} priority unoptimized className="h-auto w-full rounded-[7%]" />
                    </button>
                  </motion.div>
                  <span className={`text-sm font-semibold text-white/90 transition-opacity ${indovinato && !vince ? "opacity-0" : ""}`}>{t(posto)}</span>
                </div>
              );
            })}
          </div>

          <div className="mx-auto max-w-md px-5 text-center">
            <p className="mt-3 flex min-h-14 items-center justify-center text-base font-semibold text-pretty" aria-live="polite">
              {indovinato
                ? t("Giusto. Vince la carta più alta del seme giocato: hai appena imparato la prima regola del bridge.")
                : toccata
                  ? t("Quasi. È alta, ma sul tavolo ce n'è una più alta. Riprova.")
                  : ""}
            </p>
            <button
              type="button"
              onClick={() => onContinueAsGuest(indovinato)}
              className="mt-2 flex h-15 w-full items-center justify-center rounded-full bg-white text-lg font-bold text-[#0a3f2b] shadow-2xl transition-transform active:scale-[0.98]"
            >
              {indovinato ? t("Continua a giocare") : t("Gioca la tua prima mano")}
            </button>
            <p className="mt-2 text-sm text-white/85">{t("Cinque minuti, gratis, senza registrarti")}</p>
          </div>
        </div>
      </section>

      {/* Quattro giochi veri, da aprire così come si è: il cancello li lascia passare (`rotte-ospite.ts`). */}
      <section className="shrink-0 px-5 pt-16 sm:pt-24">
        <div className="mx-auto max-w-5xl">
          <h2 className="max-w-2xl font-display text-4xl font-bold leading-[1.05] tracking-tight text-foreground text-balance sm:text-5xl">{t("Sai già giocare? Mettiti alla prova")}</h2>
          <p className="mb-8 mt-3 max-w-xl text-lg text-muted-foreground text-pretty">{t("Quattro giochi da due minuti, con le carte vere. Tocca e sei al tavolo.")}</p>
          <VetrinaGiochi />
        </div>
      </section>

      {/* I corsi: i quattro semi, che nei corsi ci sono davvero. */}
      <section className="shrink-0 px-5 py-16 sm:py-24">
        <div className="mx-auto max-w-5xl">
          <h2 className="max-w-2xl font-display text-4xl font-bold leading-[1.05] tracking-tight text-foreground text-balance sm:text-5xl">{t("I 4 corsi ufficiali FIGB")}</h2>
          <p className="mt-3 max-w-xl text-lg text-muted-foreground text-pretty">{t("49 lezioni, dalle prime prese alla dichiarazione avanzata")}</p>
          <div className="mt-8 grid grid-cols-4 gap-1 sm:gap-8" aria-hidden="true">
            {(["club", "diamond", "heart", "spade"] as const).map((seme) => (
              <Image key={seme} src={immagineSeme(seme)} alt="" width={400} height={400} unoptimized loading="lazy" className="h-auto w-full transition-transform duration-300 ease-out hover:-translate-y-2 hover:-rotate-6 motion-reduce:transition-none" />
            ))}
          </div>
          <p className="mt-8 max-w-xl text-base text-foreground text-pretty">
            {t("Il corso ufficiale della Federazione Italiana Gioco Bridge.")}{" "}
            {t("Contenuti tecnici a cura della Commissione del Settore Insegnamento FIGB")}
          </p>
          {/* I corsi nei circoli (24/11/2026): chi arriva qui spesso cerca
              un maestro, non solo un'app. */}
          <Link href="/corsi" className="mt-6 flex max-w-xl items-center gap-4 rounded-2xl border border-border bg-card p-5 shadow-sm transition-colors hover:border-primary/40">
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-semibold text-foreground">{t("Corsi di bridge vicino a te")}</span>
              <span className="block text-base text-muted-foreground">{t("Con un maestro, in un circolo: Bridge 5.0 e tradizionali.")}</span>
            </span>
            <ChevronRight className="size-6 shrink-0 text-muted-foreground" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* Il tavolo: la scena in movimento. */}
      <section className="relative isolate flex min-h-[88svh] shrink-0 flex-col justify-end overflow-hidden bg-[#04100b] text-white md:min-h-[80svh] md:justify-center">
        <VideoScena nome="tavolo" className="absolute inset-x-0 -top-36 bottom-36 -z-10 md:inset-y-0" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#04100b] from-25% via-[#04100b]/40 via-45% to-transparent md:bg-gradient-to-r md:from-black/70 md:via-black/20" aria-hidden="true" />
        <div className="mx-auto w-full max-w-6xl px-5 pb-12 md:pb-0">
          <h2 className="max-w-md font-display text-4xl font-bold leading-[1.05] tracking-tight text-balance sm:text-5xl">{t("Un tavolo sempre pronto")}</h2>
          <p className="mt-3 max-w-sm text-lg text-white/90 text-pretty">{t("Gioca mani vere quando vuoi, contro un avversario che gioca sul serio")}</p>
          <button type="button" onClick={() => onContinueAsGuest(indovinato)} className="mt-6 flex h-14 items-center rounded-full bg-white px-8 text-lg font-bold text-[#0a3f2b] transition-transform active:scale-[0.98]">
            {t("Gioca la tua prima mano")}
          </button>
        </div>
      </section>

      {/* Le medaglie, e quello che si fa tra una mano e l'altra. */}
      <section className="velluto-bg shrink-0 px-5 py-16 text-white sm:py-24">
        <div className="mx-auto grid max-w-5xl gap-10 md:grid-cols-2 md:items-center">
          <div className="grid grid-cols-3 gap-2" aria-hidden="true">
            {["prima-presa", "grande-slam", "praticante", "piccolo-slam", "streak", "mondo"].map((m) => (
              <Image key={m} src={immagineMedaglia(m, true)} alt="" width={320} height={320} unoptimized loading="lazy" className="h-auto w-full" />
            ))}
          </div>
          <div>
            <h2 className="font-display text-4xl font-bold leading-[1.05] tracking-tight text-balance sm:text-5xl">{t("I tuoi progressi")}</h2>
            <p className="mt-3 text-lg text-white/90 text-pretty">{t("Quanto hai studiato, quanto hai giocato, quanto sei migliorato")}</p>
            <dl className="mt-8 space-y-5">
              {ancora.map((a) => (
                <div key={a.titolo}>
                  <dt className="text-lg font-semibold">{t(a.titolo)}</dt>
                  <dd className="text-base text-white/85 text-pretty">{t(a.testo)}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* Chi c'è dietro, e l'ultima porta. */}
      <section className="shrink-0 px-5 py-16 text-center">
        <div className="mx-auto max-w-md">
          <div className="flex items-center justify-center gap-6">
            <Image src="/icons/logo-figb.png" alt={t("Logo FIGB - Federazione Italiana Gioco Bridge")} width={400} height={355} className="h-14 w-auto" />
            <Image src="/icons/logo-coni.png" alt={t("Logo CONI - Comitato Olimpico Nazionale Italiano")} width={400} height={146} className="h-10 w-auto" />
          </div>
          <p className="mt-5 text-lg font-bold text-foreground">{t("Un progetto della")} {t("Federazione Italiana Gioco Bridge")}</p>
          <button type="button" onClick={() => onContinueAsGuest(indovinato)} className="mt-8 flex h-15 w-full items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground shadow-lg transition-transform active:scale-[0.98]">
            {t("Gioca la tua prima mano")}
          </button>
          <a href="/login?mode=login" className="mt-3 flex h-14 w-full items-center justify-center rounded-full border-2 border-primary/25 text-lg font-bold text-primary transition-colors hover:border-primary/50">
            {t("Ho già un account")}
          </a>
          <button type="button" onClick={() => onContinueAsGuest(indovinato)} className="mt-2 h-12 w-full text-base font-semibold text-muted-foreground transition-colors hover:text-foreground">
            {t("Continua senza account")}
          </button>
        </div>
      </section>

      {/* Footer */}
      <footer className="px-5 pb-8 text-center space-y-2">
        <p className="text-sm font-semibold text-foreground/80">
          {t("Contenuti tecnici a cura della Commissione del Settore Insegnamento FIGB")}
        </p>
        <p className="text-sm text-muted-foreground">
          {t("Sviluppo e hosting: Alberto Giovanni Gerli / Tourbillon Tech S.r.l.")}
        </p>
        <p className="text-sm text-muted-foreground">
          <Link href="/corsi" className="underline hover:text-foreground transition-colors">{t("Corsi di bridge")}</Link>
          {" · "}
          <a href="/guida-allievi" target="_blank" rel="noopener" className="underline hover:text-foreground transition-colors">{t("Guida per l'allievo")}</a>
          {" · "}
          <a href="/guida-insegnanti" target="_blank" rel="noopener" className="underline hover:text-foreground transition-colors">{t("Guida per l'insegnante")}</a>
        </p>
        <p className="text-sm text-muted-foreground">
          <a href="/privacy" className="underline hover:text-foreground transition-colors">{t("Privacy e Cookie Policy")}</a>
        </p>
      </footer>
    </div>
  );
}
