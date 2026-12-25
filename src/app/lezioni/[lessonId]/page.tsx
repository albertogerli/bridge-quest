"use client";

import { use, useState, useEffect } from "react";
import { motion } from "motion/react";
import { Badge } from "@/components/ui/badge";
import { BookOpen, FileText, GraduationCap, HelpCircle, PencilLine, Play, Spade, Zap, Lock } from "lucide-react";
import { useCatalog } from "@/store/use-catalog-store";
import { useSmazzate } from "@/store/use-smazzate-store";
import { getLessonDisplayNumber } from "@/data/lesson-meta";
import { isModuleLocked } from "@/lib/progression";
import { getYouTubeEmbedUrl, getInfographicForLesson, getMaestroName } from "@/components/maestro-video";
import { useProfile } from "@/hooks/use-profile";
import Link from "@/components/link";
import { useGameStore } from "@/store/use-game-store";
import { useT } from "@/contexts/traduzioni-provider";
import { useLingua } from "@/hooks/use-lingua";

/** Il panno di ogni corso, gli stessi della pagina Lezioni. */
const FONDO_CORSO: Record<string, string> = { fiori: "corso-fiori", quadri: "corso-quadri", "cuori-gioco": "corso-cuori", "cuori-licita": "corso-picche" };

export default function LessonDetailPage({
  params,
}: {
  params: Promise<{ lessonId: string }>;
}) {
  const t = useT();
  const { lingua } = useLingua();
  const { lessonId } = use(params);
  const lessonIdNum = parseInt(lessonId);

  const { courses, isLoaded: catalogLoaded } = useCatalog();
  const { smazzate: allSmazzate } = useSmazzate();
  const completedMap = useGameStore((s) => s.completedModules);
  const [draftsMap, setDraftsMap] = useState<Record<string, boolean>>({});
  const [infographicLoaded, setInfographicLoaded] = useState(false);
  const profileConfig = useProfile();

  const lesson = courses
    .flatMap((c) => c.lessons)
    .find((l) => l.id === lessonIdNum);
  const course = courses.find((c) => c.lessons.some((l) => l.id === lessonIdNum));

  useEffect(() => {
    // Check for saved drafts on each module
    if (lesson) {
      const drafts: Record<string, boolean> = {};
      for (const m of lesson.modules) {
        const key = `bq_module_draft_${lesson.id}_${m.id}`;
        if (localStorage.getItem(key)) {
          drafts[`${lesson.id}-${m.id}`] = true;
        }
      }
      // eslint-disable-next-line react-hooks/set-state-in-effect -- stato client-only (localStorage) letto dopo il mount per evitare hydration mismatch SSR: pattern intenzionale
      setDraftsMap(drafts);
    }
  }, [lesson]);

  if (!catalogLoaded) {
    return (
      <div className="pt-10 text-center text-muted-foreground text-sm" role="status" aria-label={t("Caricamento lezione")}>
        {t("Caricamento lezione…")}
      </div>
    );
  }

  if (!lesson) {
    return (
      <div className="pt-10 px-5 text-center">
        <p className="text-muted-foreground">{t("Lezione non trovata")}</p>
        <Link href="/lezioni" className="text-primary font-bold text-sm mt-2 inline-block">
          {t("Torna alle lezioni")}
        </Link>
      </div>
    );
  }

  const lessonNumber = getLessonDisplayNumber(lesson.id);
  const maestroName = getMaestroName(profileConfig.profile);
  const infographic = getInfographicForLesson(lesson.id, profileConfig.profile, lingua);

  const completedModules = lesson.modules.filter(
    (m) => completedMap[`${lesson.id}-${m.id}`]
  ).length;
  const totalModules = lesson.modules.length;
  const progress = totalModules > 0 ? (completedModules / totalModules) * 100 : 0;
  const totalXp = lesson.modules.reduce((sum, m) => sum + m.xpReward, 0);
  const totalDuration = lesson.modules.reduce((sum, m) => sum + parseInt(m.duration), 0);
  const youtubeEmbed = getYouTubeEmbedUrl(lesson.id, profileConfig.profile);
  /*
   * Il prossimo modulo da fare: il primo non finito. È il pulsante in cima
   * alla pagina, perché la lezione si apriva con un video e una dispensa e la
   * cosa da fare stava dopo due schermate di scorrimento (10/12/2026).
   */
  const prossimo = lesson.modules.find((m) => !completedMap[`${lesson.id}-${m.id}`]) ?? null;
  const hrefModulo = (m: (typeof lesson.modules)[number]) =>
    m.type === "practice" && allSmazzate.some((sm) => sm.lesson === lesson.id)
      ? `/gioca/smazzata?lesson=${lesson.id}${course ? `&course=${course.id}` : ""}`
      : `/lezioni/${lesson.id}/${m.id}`;
  const lessonSmazzateCount = allSmazzate.filter((s) => s.lesson === lesson.id).length;

  return (
    <div className="pt-6 px-5">
      <div className="mx-auto max-w-6xl">
        {/* Breadcrumb */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex items-center gap-2 text-base text-muted-foreground mb-3"
        >
          <Link href="/lezioni" className="hover:text-primary transition-colors">
            {t("Lezioni")}
          </Link>
          <span>/</span>
          <span className="text-primary font-semibold">{t("Lezione {n}", { n: lessonNumber })}</span>
        </motion.div>

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className={`relative mb-6 overflow-hidden rounded-3xl p-5 text-white shadow-xl sm:p-8 ${FONDO_CORSO[course?.id ?? "fiori"] ?? "corso-fiori"}`}
        >
          <div className="relative">
            <p className="text-base font-semibold text-white/90">{t("Lezione {n}", { n: lessonNumber })} · {totalDuration} min</p>
            <h1 className="mt-1 font-display text-3xl font-bold text-balance sm:text-4xl">{lesson.title}</h1>
            <p className="mt-1 text-lg text-white/90 text-pretty">{lesson.subtitle}</p>
            <p className="mt-2 text-sm text-white/85">
              {t("Contenuti tecnici a cura della Commissione del Settore Insegnamento FIGB")}
            </p>

            <div className="mt-4 flex items-center gap-3">
              <div className="flex-1 h-3 rounded-full bg-black/25 overflow-hidden">
                <div
                  className="h-full rounded-full bg-white transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <span className="text-base font-bold tabular-nums">
                {completedModules}/{totalModules}
              </span>
            </div>

            {prossimo && (
              <Link
                href={hrefModulo(prossimo)}
                className="mt-5 flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-white px-7 text-lg font-bold text-[#1a1a2e] shadow-xl transition-transform active:scale-[0.98] sm:w-auto sm:inline-flex"
              >
                <Play className="size-5" aria-hidden="true" />
                {completedModules === 0 ? t("Comincia la lezione") : t("Continua: {titolo}", { titolo: prossimo.title })}
              </Link>
            )}
          </div>
        </motion.div>

        <div className="gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start">
        <div>
        {/* XP reward banner */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="card-clean rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-100 dark:border-amber-900 p-4 mb-6"
        >
          <div className="flex items-center gap-3">
            <Zap className="size-6 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <div>
              <p className="font-bold text-sm text-amber-800 dark:text-amber-300">
                {t("{n} XP disponibili", { n: totalXp })}
              </p>
              <p className="text-xs text-amber-600/70 dark:text-amber-400/80">
                {t("Completa tutti i moduli per guadagnare XP")}
              </p>
            </div>
          </div>
        </motion.div>

        {/* Modules */}
        <div className="space-y-3">
          {lesson.modules.map((module, index) => {
            const isCompleted = !!completedMap[`${lesson.id}-${module.id}`];
            const hasDraft = !!draftsMap[`${lesson.id}-${module.id}`] && !isCompleted;
            const isLocked = isModuleLocked(lesson, index, completedMap);

            const typeConfig = {
              theory: { label: t("Teoria"), color: "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400", Icona: BookOpen },
              exercise: { label: t("Esercizio"), color: "bg-primary/10 text-primary dark:bg-primary/15 dark:text-primary", Icona: PencilLine },
              quiz: { label: t("Quiz"), color: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400", Icona: HelpCircle },
              practice: { label: t("Pratica"), color: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300", Icona: Spade },
            };

            /*
             * I MODULI CHE VENGONO DOPO, SENZA LUCCHETTI. Erano cinque schede
             * su sei, ognuna con due lucchetti e «Completa il modulo
             * precedente per sbloccare»: la prima cosa che la lezione diceva
             * a chi la apriva era l'elenco di quello che non poteva fare
             * (CLAUDE.md, «lucchetti invece di assenze»). Adesso sono una
             * riga quieta con numero e titolo: si vede la strada, non il
             * divieto. La regola resta la stessa (`isModuleLocked`).
             */
            if (isLocked) {
              return (
                <motion.div
                  key={module.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.15 + index * 0.05 }}
                  className="flex items-center gap-4 px-4 py-2 text-muted-foreground"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-border text-sm font-bold tabular-nums">
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1 text-base font-semibold text-pretty">{module.title}</span>
                  <span className="shrink-0 text-xs tabular-nums">{module.duration} min</span>
                </motion.div>
              );
            }

            const config = typeConfig[module.type];

            const cardContent = (
              <div className={`group card-clean rounded-2xl bg-card p-4 ${isLocked ? "" : "card-interactive cursor-pointer"}`}>
                <div className="flex items-center gap-4">
                  {/* Step number */}
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xl ${
                      isCompleted
                        ? "bg-primary text-primary-foreground"
                        : isLocked
                        ? "bg-muted text-muted-foreground/50"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {isCompleted ? (
                      <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3}>
                        <polyline points="20,6 9,17 4,12" />
                      </svg>
                    ) : isLocked ? (
                      <Lock className="size-5 shrink-0" aria-hidden="true" />
                    ) : (
                      <span className="text-sm font-bold">{index + 1}</span>
                    )}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <Badge className={`gap-1 text-xs font-bold border-0 ${config.color}`}>
                        <config.Icona className="size-3" aria-hidden="true" />
                        {config.label}
                      </Badge>
                      {hasDraft && !isLocked && (
                        <Badge className="text-xs font-bold border-0 bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
                          {t("Riprendi")}
                        </Badge>
                      )}
                      <span className="text-xs text-muted-foreground">
                        {module.duration} min
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-foreground">
                      {module.title}
                    </h3>
                    {isLocked ? (
                      <p className="text-xs text-amber-600/80 dark:text-amber-400/80 mt-0.5 flex items-center gap-1">
                        <Lock className="size-5 shrink-0" aria-hidden="true" /> {t("Completa il modulo precedente per sbloccare")}
                      </p>
                    ) : (
                      <p className="text-xs text-muted-foreground mt-0.5">
                        +{module.xpReward} XP
                      </p>
                    )}
                  </div>

                  {/* Arrow or lock badge */}
                  {isLocked ? (
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-muted shrink-0">
                      <svg className="h-3.5 w-3.5 text-muted-foreground/50" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1s3.1 1.39 3.1 3.1v2z"/>
                      </svg>
                    </div>
                  ) : (
                    <svg
                      className="h-5 w-5 text-muted-foreground/50 shrink-0 group-hover:text-primary group-hover:translate-x-0.5 transition-all"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={2.5}
                    >
                      <polyline points="9,6 15,12 9,18" />
                    </svg>
                  )}
                </div>
              </div>
            );

            return (
              <motion.div
                key={module.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 + index * 0.08 }}
              >
                {isLocked ? (
                  <div className="opacity-60 pointer-events-none">
                    {cardContent}
                  </div>
                ) : (
                  <Link
                    href={
                      module.type === "practice" &&
                      allSmazzate.some((s) => s.lesson === lesson.id)
                        ? `/gioca/smazzata?lesson=${lesson.id}${course ? `&course=${course.id}` : ""}`
                        : `/lezioni/${lesson.id}/${module.id}`
                    }
                  >
                    {cardContent}
                  </Link>
                )}
              </motion.div>
            );
          })}
        </div>

        {/* Pratica: mani collegate alla lezione (proposta a fine teoria) */}
        {lessonSmazzateCount > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 + lesson.modules.length * 0.08 }}
            className="mt-6"
          >
            <Link
              href={`/gioca/smazzata?lesson=${lesson.id}${course ? `&course=${course.id}` : ""}`}
            >
              <div className="group card-clean card-interactive cursor-pointer rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900 p-4">
                <div className="flex items-center gap-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground text-xl">
                    <Spade className="size-5" aria-hidden="true" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <Badge className="text-xs font-bold border-0 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                        {t("Pratica")}
                      </Badge>
                    </div>
                    <h3 className="text-lg font-bold text-foreground">
                      {t("Esercitati con questa lezione")}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {lessonSmazzateCount === 1 ? t("1 mano da giocare") : t("{n} mani da giocare", { n: lessonSmazzateCount })}
                    </p>
                  </div>
                  <svg
                    className="h-5 w-5 text-primary/60 shrink-0 group-hover:text-primary group-hover:translate-x-0.5 transition-all"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2.5}
                  >
                    <polyline points="9,6 15,12 9,18" />
                  </svg>
                </div>
              </div>
            </Link>
          </motion.div>
        )}
        </div>
        {/* Video e dispensa dopo i moduli: prima quello che si fa (24/12/2026). */}
        <aside className="mt-8 lg:mt-0">
        {/* Maestro YouTube video */}
        {youtubeEmbed && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08 }}
            className="card-clean rounded-2xl bg-card overflow-hidden mb-4"
          >
            <div className="relative w-full" style={{ aspectRatio: "9/16" }}>
              <iframe
                src={youtubeEmbed}
                className="absolute inset-0 w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                title={t("Maestro Franci - {n}", { n: lesson.title })}
              />
            </div>
            <div className="p-3 flex items-center gap-2">
              <GraduationCap className="size-5 text-primary" aria-hidden="true" />
              <p className="text-sm font-bold text-foreground/80">
                {t("Maestro Franci introduce la lezione")}
              </p>
            </div>
          </motion.div>
        )}

        {/* Infografica / Dispensa */}
        {infographic && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: infographicLoaded ? 1 : 0, y: infographicLoaded ? 0 : 8 }}
            transition={{ delay: 0.12 }}
            className={`card-clean rounded-2xl bg-card overflow-hidden mb-4 ${infographicLoaded ? "" : "hidden"}`}
          >
            <div className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={infographic.image}
                alt={t("Infografica Lezione {n}", { n: lessonNumber })}
                className="w-full"
                onLoad={() => setInfographicLoaded(true)}
                onError={() => setInfographicLoaded(false)}
              />
            </div>
            <div className="p-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="size-5 text-primary" aria-hidden="true" />
                <p className="text-sm font-bold text-foreground/80">
                  {t("Dispensa")} — {maestroName}
                </p>
              </div>
              <a
                href={infographic.pdf}
                download
                className="flex items-center gap-1.5 rounded-xl bg-primary/10 min-h-11 px-4 text-sm font-bold text-primary hover:bg-primary/20 transition-colors active:scale-95"
              >
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
                  <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
                  <polyline points="7,10 12,15 17,10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
                PDF
              </a>
            </div>
          </motion.div>
        )}

        </aside>
        </div>
      </div>
    </div>
  );
}
