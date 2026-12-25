"use client";

import { useLocale } from "@/hooks/use-lingua";
import { useEffect, useState, useCallback } from "react";
import Link from "@/components/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from "@/components/ui/card";
import { useSharedAuth } from "@/contexts/auth-provider";
import {
  listInstructorRequests,
  reviewInstructorRequest,
  type InstructorRequestAdminRow,
  type InstructorRequestStatus,
} from "@/lib/instructors";
import { useT } from "@/contexts/traduzioni-provider";
import { TestataPagina } from "@/components/testata-pagina";
import { reportError } from "@/lib/report-error";

const FILTERS: { value: InstructorRequestStatus | "all"; label: string }[] = [
  { value: "pending", label: "In attesa" },
  { value: "approved", label: "Approvate" },
  { value: "rejected", label: "Rifiutate" },
  { value: "all", label: "Tutte" },
];

export default function AdminInstructorRequestsPage() {
  const locale = useLocale();
  const t = useT();
  const { profile, loading: authLoading } = useSharedAuth();
  const isAdmin = profile?.role === "admin";

  const [filter, setFilter] = useState<InstructorRequestStatus | "all">("pending");
  const [rows, setRows] = useState<InstructorRequestAdminRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actingId, setActingId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listInstructorRequests(filter === "all" ? undefined : filter);
      setRows(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Errore nel caricamento"));
    } finally {
      setLoading(false);
    }
  }, [filter, t]);

  useEffect(() => {
    if (isAdmin) void load();
  }, [isAdmin, load]);

  async function act(id: string, approve: boolean) {
    setActingId(id);
    try {
      await reviewInstructorRequest(id, approve, messages[id]);
      // L'email a chi è stato approvato: se non parte, l'approvazione resta
      // valida e la persona la scopre comunque riaprendo la pagina.
      if (approve) {
        void fetch("/api/instructor-request/approvata", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ requestId: id }),
        }).catch((err) => reportError("admin:istruttori:email", err));
      }
      setMessages((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Azione non riuscita"));
    } finally {
      setActingId(null);
    }
  }

  if (!authLoading && !isAdmin) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 text-center">
        <p className="text-sm text-muted-foreground">{t("Accesso riservato all’amministratore.")}</p>
        <Link href="/" className="mt-4 inline-block text-sm text-primary hover:underline">
          {t("← Home")}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <TestataPagina
        compatta
        className="mb-6"
        titolo={t("Richieste insegnanti")}
        sotto={t("Approva o rifiuta le candidature al Portale Istruttori.")}
        gettone="lavagna"
        fondo="picche"
        indietro={{ href: "/admin", testo: t("Amministrazione") }}
      />

      {/* Filter tabs */}
      <div className="mb-5 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => setFilter(f.value)}
            className={`rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
              filter === f.value
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:bg-muted/70"
            }`}
          >
            {t(f.label)}
          </button>
        ))}
      </div>

      {error && <p className="mb-4 text-sm text-destructive">{t(error)}</p>}

      {loading || authLoading ? (
        <div className="flex justify-center py-12">
          <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-border border-t-primary" />
        </div>
      ) : rows.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          {t("Nessuna richiesta in questa categoria.")}
        </p>
      ) : (
        <div className="space-y-3">
          {rows.map((r) => (
            <Card key={r.id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-lg">{r.display_name ?? t("Utente")}</CardTitle>
                  <StatusBadge status={r.status} />
                </div>
                <p className="text-sm text-muted-foreground">{r.email}</p>
              </CardHeader>
              <CardContent className="space-y-3">
                {r.asd_code && (
                  <p className="text-sm">
                    <span className="text-muted-foreground">ASD:</span> {r.asd_code}
                  </p>
                )}
                {r.message && (
                  <p className="rounded-lg border border-border bg-muted/40 p-3 text-sm">{r.message}</p>
                )}
                <p className="text-xs text-muted-foreground">
                  {t("Inviata il {n}", { n: new Date(r.created_at).toLocaleString(locale) })}
                </p>

                {/* Message sent to the applicant (already reviewed) */}
                {r.status !== "pending" && r.review_message && (
                  <p className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm">
                    <span className="font-semibold">{t("Tuo messaggio:")}</span> {r.review_message}
                  </p>
                )}

                {r.status === "pending" && (
                  <>
                    <textarea
                      value={messages[r.id] ?? ""}
                      onChange={(e) => setMessages((prev) => ({ ...prev, [r.id]: e.target.value }))}
                      rows={2}
                      placeholder={t("Messaggio per l'utente (facoltativo) — es. “Benvenuto! Per qualsiasi dubbio scrivici.”")}
                      className="w-full resize-none rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    />
                    <div className="flex gap-2 pt-1">
                      <Button
                        size="sm"
                        onClick={() => act(r.id, true)}
                        disabled={actingId === r.id}
                      >
                        {t("✓ Approva")}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => act(r.id, false)}
                        disabled={actingId === r.id}
                      >
                        {t("Rifiuta")}
                      </Button>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: InstructorRequestStatus }) {
  const t = useT();
  if (status === "approved") return <Badge>{t("Approvata")}</Badge>;
  if (status === "rejected") return <Badge variant="outline">{t("Rifiutata")}</Badge>;
  return <Badge variant="secondary">{t("In attesa")}</Badge>;
}
