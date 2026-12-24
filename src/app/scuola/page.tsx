"use client";

import { type LucideIcon, Backpack, GraduationCap, Hand, FolderOpen, ClipboardList, Bug, Flag } from "lucide-react";
import Link from "@/components/link";
import { motion } from "motion/react";
import { useSharedAuth } from "@/contexts/auth-provider";
import { useT } from "@/contexts/traduzioni-provider";

interface HubCard {
  href: string;
  icona: LucideIcon;
  title: string;
  desc: string;
  highlight?: boolean;
}

export default function ScuolaPage() {
  const t = useT();
  const { profile, loading } = useSharedAuth();
  const isInstructor = profile?.role === "instructor" || profile?.role === "admin";
  const isAdmin = profile?.role === "admin";

  const cards: HubCard[] = [
    {
      href: "/classi",
      icona: Backpack,
      title: "Le mie classi",
      desc: "I compiti assegnati dai tuoi insegnanti e la chat di classe.",
    },
  ];

  if (isInstructor) {
    cards.push({
      href: "/istruttori",
      icona: GraduationCap,
      title: "Portale Insegnanti",
      desc: "Crea classi, assegna compiti e segui i progressi degli allievi.",
      highlight: true,
    });
  } else {
    cards.push({
      href: "/diventa-istruttore",
      icona: Hand,
      title: "Diventa insegnante",
      desc: "Insegni bridge? Richiedi l'accesso al portale insegnanti.",
    });
  }

  if (isAdmin) {
    cards.push({
      href: "/admin/classi",
      icona: FolderOpen,
      title: "Tutte le classi (admin)",
      desc: "Vedi tutte le classi create, con insegnante, allievi e compiti.",
    });
    cards.push({
      href: "/admin/istruttori",
      icona: ClipboardList,
      title: "Richieste insegnanti",
      desc: "Approva o rifiuta le candidature a insegnante.",
    });
    cards.push({
      href: "/admin/segnalazioni",
      icona: Bug,
      title: "Segnalazioni",
      desc: "Cosa non ha funzionato, con pagina, mano, browser e foto dello schermo.",
    });
    cards.push({
      href: "/admin/moderazione",
      icona: Flag,
      title: "Contenuti segnalati",
      desc: "Post, commenti e messaggi segnalati dagli utenti: lasciarli o toglierli.",
    });
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#c8a44e]">{t("Scuola di Bridge")}</p>
        <h1 className="font-display text-3xl font-bold text-foreground sm:text-4xl">{t("Scuola")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("Classi virtuali, compiti e percorsi guidati dai maestri FIGB.")}
        </p>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-border border-t-primary" />
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {cards.map((c, i) => (
            <motion.div key={c.href} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
              <Link href={c.href} className="block h-full">
                <div
                  className={`flex h-full items-center gap-3 rounded-2xl border p-4 transition-all hover:shadow-md ${
                    c.highlight
                      ? "border-transparent bg-primary text-primary-foreground"
                      : "border-border bg-card"
                  }`}
                >
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xl ${
                      c.highlight ? "bg-white/20" : "bg-muted"
                    }`}
                  >
                    <c.icona className="size-6" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className={`font-semibold ${c.highlight ? "text-white" : ""}`}>{t(c.title)}</p>
                    <p className={`text-xs ${c.highlight ? "text-white/70" : "text-muted-foreground"}`}>{t(c.desc)}</p>
                  </div>
                  <svg
                    className={`h-4 w-4 shrink-0 ${c.highlight ? "text-white/70" : "text-muted-foreground/50"}`}
                    viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}
                  >
                    <polyline points="9,6 15,12 9,18" />
                  </svg>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
