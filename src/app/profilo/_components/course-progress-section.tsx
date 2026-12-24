"use client";

import Image from "next/image";
import Link from "@/components/link";
import { useT } from "@/contexts/traduzioni-provider";
import type { Course, World } from "@/lib/catalog";
import { worldProgress, type CompletedModules } from "@/lib/profile-stats";
import { immagineSeme, semeDelCorso } from "@/lib/seme-corso";

/** "Progresso per Corso": un seme scolpito per corso, una barra per mondo. */
export function CourseProgressSection({ courses, allWorlds, completedModules }: {
  courses: Course[];
  allWorlds: World[];
  completedModules: CompletedModules;
}) {
  const t = useT();
  // Solo i corsi cominciati (o il primo): sedici barre a zero dicono quanto
  // manca, non quanto si è fatto. Il resto è nel Percorso.
  const cominciati = courses.filter((c) => c.worlds.some((w) => worldProgress(w, completedModules).completed > 0));
  const daMostrare = cominciati.length > 0 ? cominciati : courses.slice(0, 1);
  return (
    <section>
      <h2 className="font-display text-2xl font-bold text-foreground">{t("Progresso per Corso")}</h2>
      <div className={`mt-4 grid gap-4 ${daMostrare.length > 1 ? "lg:grid-cols-2" : ""}`}>
        {daMostrare.map((course) => {
          const mondi = allWorlds.filter((w) => course.worlds.some((cw) => cw.id === w.id));
          if (mondi.length === 0) return null;
          return (
            <Link key={course.id} href="/lezioni" className="group relative overflow-hidden rounded-3xl border border-border bg-card p-5 pr-32 shadow-sm transition-colors hover:border-primary/40">
              <Image src={immagineSeme(semeDelCorso(course.id))} alt="" width={400} height={400} unoptimized loading="lazy" className="pointer-events-none absolute -right-5 top-1/2 size-36 -translate-y-1/2 transition-transform duration-300 ease-out group-hover:-rotate-6 motion-reduce:transition-none" />
              <p className="font-display text-lg font-bold text-foreground">{course.name}</p>
              <ul className="mt-3 space-y-3">
                {mondi.map((w) => {
                  const { modules, completed, percent } = worldProgress(w, completedModules);
                  return (
                    <li key={w.id}>
                      <span className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="min-w-0 truncate text-foreground">{w.name}</span>
                        <span className="tabular-nums text-muted-foreground">{completed}/{modules}</span>
                      </span>
                      <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-muted">
                        <span className="block h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
