"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useT } from "@/contexts/traduzioni-provider";

/**
 * Il comando del Wrapped di fine anno, per chi amministra.
 *
 * I QUATTRO PASSI STANNO IN QUEST'ORDINE APPOSTA: prima si conta, poi si
 * guarda, poi lo si riceve nella propria casella, e solo dopo si manda a
 * tutti. «Invia» lavora a blocchi da 50 e si preme finché non resta nessuno:
 * chi l'ha già ricevuto non lo riceve due volte.
 */
interface Esito {
  [chiave: string]: unknown;
}

export default function WrappedAdminPage() {
  const t = useT();
  const [occupato, setOccupato] = useState<string | null>(null);
  const [esito, setEsito] = useState<Esito | null>(null);
  const [anteprima, setAnteprima] = useState<string | null>(null);
  const [per, setPer] = useState("");
  const [conferma, setConferma] = useState(false);

  const chiama = async (modo: string, extra: Record<string, unknown> = {}) => {
    setOccupato(modo);
    setEsito(null);
    try {
      const r = await fetch("/api/admin/wrapped", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ modo, ...(per.trim() ? { per: per.trim() } : {}), ...extra }),
      });
      const dati = (await r.json().catch(() => ({ error: `HTTP ${r.status}` }))) as Esito;
      if (modo === "anteprima" && typeof dati.html === "string") {
        setAnteprima(dati.html);
        const { html: _html, ...resto } = dati;
        void _html;
        setEsito(resto);
      } else {
        setEsito(dati);
      }
    } catch (e) {
      setEsito({ error: e instanceof Error ? e.message : "errore di rete" });
    } finally {
      setOccupato(null);
    }
  };

  return (
    <div className="mx-auto grid max-w-3xl gap-6 px-4 pb-24 pt-8">
      <header className="grid gap-2">
        <h1 className="font-display text-3xl font-bold">{t("BridgeLab Wrapped 2026")}</h1>
        <p className="text-muted-foreground">
          {t("L'anno di ciascuno, per email, una volta sola. Lo ricevono solo le persone che hanno accettato le comunicazioni e che quest'anno hanno giocato o studiato abbastanza.")}
        </p>
      </header>

      <section className="grid gap-3 rounded-2xl border border-border bg-card p-5">
        <label htmlFor="wrapped-per" className="text-sm font-semibold">
          {t("Anteprima di un'altra persona (facoltativo: il suo identificativo)")}
        </label>
        <input
          id="wrapped-per"
          value={per}
          onChange={(e) => setPer(e.target.value)}
          placeholder={t("vuoto = il tuo")}
          className="h-11 rounded-xl border border-border bg-background px-3 font-mono text-sm"
        />
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={!!occupato} onClick={() => chiama("conta")}>
            {t("1 · Conta i destinatari")}
          </Button>
          <Button variant="outline" disabled={!!occupato} onClick={() => chiama("anteprima")}>
            {t("2 · Anteprima")}
          </Button>
          <Button variant="outline" disabled={!!occupato} onClick={() => chiama("prova")}>
            {t("3 · Mandala a me")}
          </Button>
        </div>
      </section>

      <section className="grid gap-3 rounded-2xl border border-border bg-card p-5">
        <h2 className="font-display text-xl font-bold">{t("4 · Invia a tutti")}</h2>
        <p className="text-sm text-muted-foreground">
          {t("Manda il prossimo blocco di 50. Ripeti finché «restano» è zero.")}
        </p>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={conferma} onChange={(e) => setConferma(e.target.checked)} className="size-5" />
          {t("Ho visto l'anteprima e l'ho ricevuta nella mia casella")}
        </label>
        <div>
          <Button disabled={!!occupato || !conferma} onClick={() => chiama("invia", { quanti: 50 })}>
            {occupato === "invia" ? t("Invio in corso…") : t("Invia il prossimo blocco")}
          </Button>
        </div>
      </section>

      {occupato && <p className="text-sm text-muted-foreground" role="status">{t("Un momento…")}</p>}

      {esito && (
        <pre className="overflow-x-auto rounded-xl bg-muted p-4 text-sm" aria-live="polite">
          {JSON.stringify(esito, null, 2)}
        </pre>
      )}

      {anteprima && (
        <iframe
          title={t("Anteprima dell'email")}
          srcDoc={anteprima}
          sandbox=""
          className="h-[1400px] w-full rounded-2xl border border-border bg-background"
        />
      )}
    </div>
  );
}
