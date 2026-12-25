"use client";

import { useLocale } from "@/hooks/use-lingua";
import { useEffect, useState } from "react";
import { GraduationCap, Medal, type LucideIcon } from "lucide-react";
import Link from "@/components/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { useSharedAuth } from "@/contexts/auth-provider";
import {
  adminListClasses,
  adminClassDetail,
  adminSchoolStats,
  type AdminClassRow,
  type AdminClassDetail,
  type AdminSchoolStats,
} from "@/lib/instructors";
import { useT } from "@/contexts/traduzioni-provider";
import { TestataPagina } from "@/components/testata-pagina";

export default function AdminClassesPage() {
  const locale = useLocale();
  const t = useT();
  const { profile, loading: authLoading } = useSharedAuth();
  const isAdmin = profile?.role === "admin";

  const [rows, setRows] = useState<AdminClassRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [details, setDetails] = useState<Record<string, AdminClassDetail>>({});
  const [stats, setStats] = useState<AdminSchoolStats | null>(null);

  useEffect(() => {
    if (!isAdmin) return;
    (async () => {
      setLoading(true);
      try {
        const [classes, s] = await Promise.all([
          adminListClasses(),
          adminSchoolStats().catch(() => null),
        ]);
        setRows(classes);
        setStats(s);
      } catch (err) {
        setError(err instanceof Error ? err.message : t("Errore nel caricamento"));
      } finally {
        setLoading(false);
      }
    })();
  }, [isAdmin, t]);

  async function toggle(id: string) {
    if (openId === id) {
      setOpenId(null);
      return;
    }
    setOpenId(id);
    if (!details[id]) {
      try {
        const d = await adminClassDetail(id);
        setDetails((prev) => ({ ...prev, [id]: d }));
      } catch {
        /* ignore */
      }
    }
  }

  if (!authLoading && !isAdmin) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <p className="text-sm text-muted-foreground">{t("Accesso riservato all’amministratore.")}</p>
        <Link href="/" className="mt-4 inline-block text-sm text-primary hover:underline">{t("← Home")}</Link>
      </div>
    );
  }

  const totalMembers = rows.reduce((s, r) => s + r.member_count, 0);
  const totalAssignments = rows.reduce((s, r) => s + r.assignment_count, 0);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <TestataPagina
        compatta
        className="mb-6"
        titolo={t("Classi")}
        sotto={t("Tutte le classi create sulla piattaforma.")}
        gettone="materiali"
        fondo="picche"
        indietro={{ href: "/admin", testo: t("Amministrazione") }}
      />
      <Link href="/admin/istruttori" className="mb-5 inline-flex min-h-11 items-center text-base font-semibold text-primary hover:underline">{t("Richieste insegnanti")} →</Link>

      {error && <p className="mb-4 text-sm text-destructive">{t(error)}</p>}

      {loading || authLoading ? (
        <div className="flex justify-center py-12">
          <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-border border-t-primary" />
        </div>
      ) : (
        <>
          {/* Summary numbers */}
          <div className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label={t("Classi")} value={rows.length} />
            <Stat label={t("Allievi iscritti")} value={totalMembers} />
            <Stat label={t("Compiti assegnati")} value={totalAssignments} />
            <Stat
              label={t("Compiti svolti")}
              value={stats ? `${stats.completionPct}%` : "—"}
              hint={t("Mani completate sul totale assegnato")}
            />
          </div>

          {/* Highlights */}
          <div className="mb-6 grid gap-3 sm:grid-cols-2">
            <Highlight
              icona={Medal}
              label={t("Miglior allievo")}
              name={stats?.bestStudent?.name ?? null}
              detail={
                stats?.bestStudent
                  ? t("{n} mani completate", { n: stats.bestStudent.completed })
                  : t("Nessun dato")
              }
            />
            <Highlight
              icona={GraduationCap}
              label={t("Miglior maestro")}
              name={stats?.bestTeacher?.name ?? null}
              detail={
                stats?.bestTeacher
                  ? t("{n} allievi · {m} classi", { n: stats.bestTeacher.students, m: stats.bestTeacher.classes })
                  : t("Nessun dato")
              }
            />
          </div>

          {rows.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">{t("Nessuna classe creata.")}</p>
          ) : (
            <div className="space-y-3">
              {rows.map((c) => {
                const open = openId === c.id;
                const d = details[c.id];
                return (
                  <Card key={c.id}>
                    <CardHeader className="cursor-pointer" onClick={() => toggle(c.id)}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <CardTitle className="text-lg">{c.name}</CardTitle>
                          <p className="text-sm text-muted-foreground">
                            {t("Insegnante:")} <span className="font-medium text-foreground">{c.instructor_name ?? "—"}</span>{" "}
                            ({c.instructor_email}) {c.asd_code && t("· ASD {n}", { n: c.asd_code })}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline">{t("{n} allievi", { n: c.member_count })}</Badge>
                          <Badge variant="outline">{t("{n} compiti", { n: c.assignment_count })}</Badge>
                          <Badge variant="secondary" className="font-mono">{c.invite_code}</Badge>
                          {!c.invite_active && <Badge variant="outline">{t("chiusa")}</Badge>}
                        </div>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {t("Creata il {n} · {m}", { n: new Date(c.created_at).toLocaleDateString(locale), m: open ? t("▲ chiudi") : t("▼ dettagli") })}
                      </p>
                    </CardHeader>

                    {open && (
                      <CardContent className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            {t("Allievi ({n})", { n: d?.members.length ?? "…" })}
                          </p>
                          {d ? (
                            d.members.length ? (
                              <ul className="space-y-1 text-sm">
                                {d.members.map((m) => (
                                  <li key={m.id} className="flex justify-between">
                                    <span>{m.name ?? t("Allievo")}</span>
                                    <span className="text-xs text-muted-foreground">
                                      {new Date(m.joined_at).toLocaleDateString(locale)}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <p className="text-sm text-muted-foreground">{t("Nessun iscritto.")}</p>
                            )
                          ) : (
                            <p className="text-sm text-muted-foreground">{t("Caricamento…")}</p>
                          )}
                        </div>
                        <div>
                          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            {t("Compiti ({n})", { n: d?.assignments.length ?? "…" })}
                          </p>
                          {d ? (
                            d.assignments.length ? (
                              <ul className="space-y-1 text-sm">
                                {d.assignments.map((a) => (
                                  <li key={a.id} className="flex justify-between">
                                    <span>{a.title}</span>
                                    <span className="text-xs text-muted-foreground">{t("{n} mani", { n: a.hands })}</span>
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <p className="text-sm text-muted-foreground">{t("Nessun compito.")}</p>
                            )
                          ) : (
                            <p className="text-sm text-muted-foreground">{t("Caricamento…")}</p>
                          )}
                        </div>
                        {/* Dal 24/11/2026 l'amministratore entra in ogni classe
                            come un collega (scripts/sql/admin-vede-classi-2026-11.sql),
                            senza comparire fra gli insegnanti. */}
                        <Link
                          href={`/istruttori/${c.id}`}
                          className="inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline sm:col-span-2"
                        >
                          {t("Apri la classe: compiti, risultati, allievi e chat")}
                        </Link>
                      </CardContent>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: number | string;
  hint?: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 text-center">
      <p className="font-display text-2xl font-bold text-primary">{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function Highlight({
  icona: Icona,
  label,
  name,
  detail,
}: {
  icona: LucideIcon;
  label: string;
  name: string | null;
  detail: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-4">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gold/20">
        <Icona className="size-5" aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-muted-foreground">{label}</p>
        <p className="truncate font-display text-lg font-bold text-foreground">{name ?? "—"}</p>
        <p className="text-xs text-muted-foreground">{detail}</p>
      </div>
    </div>
  );
}
