"use client";

import { useLocale } from "@/hooks/use-lingua";
import { Download, RefreshCw } from "lucide-react";
import Link from "@/components/link";
import { TestataPagina } from "@/components/testata-pagina";
import { useT } from "@/contexts/traduzioni-provider";

const AZIONE =
  "inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-base font-semibold hover:bg-muted";

/** Testata: titolo, ora dell'ultimo aggiornamento, azioni. */
export function AdminHeader({
  lastUpdated,
  onExportCsv,
  onRefresh,
}: {
  lastUpdated: Date | null;
  onExportCsv: () => void;
  onRefresh: () => void;
}) {
  const locale = useLocale();
  const t = useT();
  const ora = lastUpdated?.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
  return (
    <div className="mx-auto max-w-7xl px-4 pt-6">
      <TestataPagina
        compatta
        titolo={t("Amministrazione")}
        sotto={ora ? t("Aggiornato alle {ora}", { ora }) : undefined}
        gettone="impostazioni"
        fondo="picche"
        indietro={{ href: "/", testo: t("Home") }}
      />
      <div className="mt-4 flex flex-wrap gap-2">
        <button onClick={onRefresh} className={AZIONE}>
          <RefreshCw className="size-4" aria-hidden="true" />
          {t("Aggiorna")}
        </button>
        <button onClick={onExportCsv} className={AZIONE}>
          <Download className="size-4" aria-hidden="true" />
          {t("Scarica CSV")}
        </button>
        <Link href="/admin/corsi" className={AZIONE}>{t("Corsi")}</Link>
        <Link href="/admin/classi" className={AZIONE}>{t("Classi")}</Link>
        <Link href="/admin/segnalazioni" className={AZIONE}>{t("Segnalazioni")}</Link>
      </div>
    </div>
  );
}
