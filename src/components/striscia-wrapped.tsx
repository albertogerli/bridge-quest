"use client";

import { useEffect, useState } from "react";
import { Sparkles, X } from "lucide-react";
import Link from "@/components/link";
import { useT } from "@/contexts/traduzioni-provider";
import { useSharedAuth } from "@/contexts/auth-provider";

/**
 * La striscia in alto «Il tuo 2026 a BridgeLab è pronto».
 *
 * Compare a chi è collegato, ha un Wrapped che vale la pena aprire
 * (`/api/wrapped` lo decide) e non l'ha chiusa. Fino al 31 gennaio: dopo, un
 * riepilogo dell'anno prima è roba vecchia.
 *
 * UNA DOMANDA AL SERVER PER SESSIONE, non una per pagina: la risposta si
 * ricorda in `sessionStorage`. Chi la chiude non la rivede più (localStorage).
 */
const CHIUSA = "bq_wrapped_2026_chiusa";
const CACHE = "bq_wrapped_2026_disponibile";
const FINO_AL = Date.parse("2027-02-01T00:00:00+01:00");

export function StrisciaWrapped({ percorso }: { percorso: string }) {
  const t = useT();
  const { user, profile } = useSharedAuth();
  const [visibile, setVisibile] = useState(false);

  useEffect(() => {
    if (!user || profile?.ospite || Date.now() > FINO_AL) return;
    try {
      if (localStorage.getItem(CHIUSA) === "1") return;
      const noto = sessionStorage.getItem(CACHE);
      if (noto !== null) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- valore client-only letto dopo il mount (sessionStorage), per non disallineare il rendering del server
        setVisibile(noto === "1");
        return;
      }
    } catch {}
    let vivo = true;
    fetch("/api/wrapped")
      .then((r) => r.json())
      .then((d: { disponibile?: boolean }) => {
        try { sessionStorage.setItem(CACHE, d.disponibile ? "1" : "0"); } catch {}
        if (vivo) setVisibile(!!d.disponibile);
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [user, profile?.ospite]);

  // Non sopra il Wrapped stesso, e non dentro una lezione o una mano.
  if (!visibile || percorso === "/wrapped" || /^\/(lezioni\/[^/]+\/|gioca\/)/.test(percorso)) return null;

  const chiudi = () => {
    try { localStorage.setItem(CHIUSA, "1"); } catch {}
    setVisibile(false);
  };

  return (
    <div data-striscia className="mx-auto w-full max-w-6xl px-4 pt-3">
      <div className="flex items-center gap-3 rounded-2xl border border-gold/40 bg-card px-4 py-3 shadow-sm">
        <Sparkles className="size-5 shrink-0 text-gold-dark" aria-hidden="true" />
        <Link href="/wrapped" className="min-w-0 flex-1 font-semibold text-foreground text-pretty hover:underline">
          {t("Il tuo 2026 a BridgeLab è pronto.")}{" "}
          <span className="text-primary">{t("Aprilo")} →</span>
        </Link>
        <button
          type="button"
          onClick={chiudi}
          aria-label={t("Chiudi")}
          className="flex size-11 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
