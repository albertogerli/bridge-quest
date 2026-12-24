"use client";

import { useEffect, useRef, useState } from "react";
import Link from "@/components/link";
import { useT } from "@/contexts/traduzioni-provider";
import { Gettone } from "@/components/tre/gettone";

/**
 * Il Wrapped dentro il sito: la stessa impaginazione dell'email, senza il piè
 * di pagina di disiscrizione.
 *
 * IN UN IFRAME SENZA SCRIPT. L'HTML è quello dell'email, fatto di tabelle e
 * stili in linea: dentro la pagina erediterebbe gli stili del sito e si
 * scomporrebbe. `allow-same-origin` serve solo a leggerne l'altezza per non
 * mostrare una barra di scorrimento interna; gli script restano spenti.
 */
export default function WrappedPage() {
  const t = useT();
  const [stato, setStato] = useState<"carico" | "pronto" | "niente" | "errore">("carico");
  const [html, setHtml] = useState("");
  const [altezza, setAltezza] = useState(1600);
  const cornice = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    let vivo = true;
    fetch("/api/wrapped")
      .then((r) => r.json())
      .then((d: { disponibile?: boolean; html?: string }) => {
        if (!vivo) return;
        if (d.disponibile && d.html) {
          setHtml(d.html);
          setStato("pronto");
        } else setStato("niente");
      })
      .catch(() => vivo && setStato("errore"));
    return () => {
      vivo = false;
    };
  }, []);

  const misura = () => {
    const doc = cornice.current?.contentDocument;
    if (doc) setAltezza(doc.documentElement.scrollHeight + 8);
  };

  if (stato === "carico") {
    return (
      <div className="flex min-h-[60vh] items-center justify-center" role="status">
        <p className="text-muted-foreground">{t("Stiamo contando le carte del tuo anno…")}</p>
      </div>
    );
  }

  if (stato !== "pronto") {
    return (
      <div className="mx-auto grid max-w-md gap-4 px-5 pt-16 text-center">
        <Gettone nome="collezione" className="mx-auto size-28" />
        <h1 className="font-display text-3xl font-bold text-balance">
          {stato === "errore" ? t("Non siamo riusciti a preparare il tuo anno") : t("Il tuo anno al tavolo è appena cominciato")}
        </h1>
        <p className="text-muted-foreground text-pretty">
          {stato === "errore"
            ? t("Riprova tra qualche minuto.")
            : t("Il riepilogo si prepara quando hai giocato o studiato per qualche giorno. Gioca qualche mano e torna a vederlo.")}
        </p>
        <Link href="/" className="mx-auto inline-flex min-h-12 items-center rounded-full bg-primary px-6 text-lg font-bold text-primary-foreground">
          {t("Torna alla home")}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-2 pb-10 pt-4 sm:px-4">
      <iframe
        ref={cornice}
        title={t("Il tuo anno a BridgeLab")}
        srcDoc={html}
        sandbox="allow-same-origin allow-top-navigation-by-user-activation"
        onLoad={misura}
        style={{ height: altezza }}
        className="w-full rounded-2xl border-0"
      />
    </div>
  );
}
