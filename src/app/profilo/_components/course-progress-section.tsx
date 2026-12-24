"use client";

import { motion } from "motion/react";
import { levelInfo, type Course, type World } from "@/lib/catalog";
import { worldProgress, type CompletedModules } from "@/lib/profile-stats";
import { useT } from "@/contexts/traduzioni-provider";
import { useTestoSA } from "@/hooks/use-testo-sa";

/** "Progresso per Corso": barra di avanzamento di ogni mondo, raggruppata per corso. */
export function CourseProgressSection({
  courses,
  allWorlds,
  completedModules,
}: {
  courses: Course[];
  allWorlds: World[];
  completedModules: CompletedModules;
}) {
  const t = useT();
  // L'icona del mondo della competizione è «NT» nei dati: in italiano è SA,
  // come nel Percorso (vedi lezioni/page.tsx).
  const testoSA = useTestoSA();
  const iconaMondo = (icona: unknown) => {
    const testo = String(icona);
    return testo === "NT" ? testoSA("1NT").slice(1) : testoSA(testo);
  };
  // Solo i corsi cominciati (o il primo): sedici barre a zero dicono quanto
  // manca, non quanto si è fatto. Il resto è nel Percorso.
  const cominciati = courses.filter((c) => c.worlds.some((w) => worldProgress(w, completedModules).completed > 0));
  const daMostrare = cominciati.length > 0 ? cominciati : courses.slice(0, 1);
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.45 }}
    >
      <h2 className="text-lg font-semibold text-foreground mb-3">
        {t("Progresso per Corso")}
      </h2>
      <div className="space-y-4">
        {daMostrare.map((course) => {
          const courseWorldsData = allWorlds.filter(w => course.worlds.some(cw => cw.id === w.id));
          if (courseWorldsData.length === 0) return null;
          return (
            <div key={course.id}>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-base">{course.icon}</span>
                <p className="text-sm font-semibold text-foreground/80">{course.name}</p>
                <span className={`text-xs font-bold px-1.5 py-0.5 rounded-full ${levelInfo[course.level].bg} ${levelInfo[course.level].color}`}>
                  {levelInfo[course.level].label}
                </span>
              </div>
              <div className="space-y-2">
                {courseWorldsData.map((w) => {
                  const { modules: wModules, completed: wCompleted, percent: wPercent } =
                    worldProgress(w, completedModules);
                  return (
                    <div key={w.id} className="rounded-xl bg-card p-3.5 border-2 border-border shadow-sm">
                      <div className="flex items-center gap-3">
                        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-lg ${w.iconBg}`}>
                          {iconaMondo(w.icon)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between mb-1">
                            <p className="text-sm font-bold text-foreground truncate">{w.name}</p>
                            <span className="text-xs font-bold text-muted-foreground tabular-nums">
                              {wCompleted}/{wModules}
                            </span>
                          </div>
                          <div className="h-2.5 rounded-full bg-muted border border-border overflow-hidden">
                            <div
                              className={`h-full rounded-full bg-primary`}
                              style={{ width: `${wPercent}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}
