"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useSchermoPieno } from "@/hooks/use-schermo-pieno";
import { usePreferenza } from "@/lib/preferenze-gioco";
import { useT } from "@/contexts/traduzioni-provider";

const STORAGE_KEY = "bq_tutorial_done";

/** L'evento con cui un pulsante fuori dal tavolo riapre la spiegazione. */
const EVENTO_RIAPRI = "bq:riapri-tutorial";

/**
 * Riapre la spiegazione del tavolo, quando la si vuole rivedere.
 * Trevissoi (29/10/2026): «dovrebbe presentarsi solo la prima volta, si deve
 * poter saltare e riprendere all'occorrenza».
 */
export function riapriTutorial() {
  window.dispatchEvent(new Event(EVENTO_RIAPRI));
}

/** Come si gioca, in tre passi. Il riquadro sta vicino a quello di cui parla. */
export function GameTutorial() {
  const t = useT();
  const pieno = useSchermoPieno();
  const tocco = usePreferenza("tocco");
  const [passo, setPasso] = useState<number | null>(null);

  useEffect(() => {
    try {
      if (localStorage.getItem(STORAGE_KEY) !== "true") {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- stato client-only (localStorage) letto dopo il mount per evitare hydration mismatch SSR: pattern intenzionale
        setPasso(0);
        // Vista una volta vale come vista: chi chiude la pagina a metà non
        // se la ritrova da capo alla mano dopo. Per rivederla c'è il pulsante.
        localStorage.setItem(STORAGE_KEY, "true");
      }
    } catch {
      // localStorage unavailable, don't show
    }
    const riapri = () => setPasso(0);
    window.addEventListener(EVENTO_RIAPRI, riapri);
    return () => window.removeEventListener(EVENTO_RIAPRI, riapri);
  }, []);

  if (passo === null) return null;

  const passi = [
    {
      dove: "items-end pb-[38%]",
      titolo: t("Le tue carte"),
      testo: !pieno
        ? t("Sono in basso. Fai clic su una carta per giocarla; quelle che non puoi giocare sono più scure.")
        : tocco === "due"
          ? t("Tocca una carta per alzarla, toccala ancora per giocarla. Oppure trascinala al centro.")
          : t("Tocca una carta per giocarla, o trascinala al centro."),
    },
    {
      dove: "items-start pt-[45%] lg:pt-[28%]",
      titolo: t("Il morto"),
      testo: t("Sono le carte del compagno, in alto. Quando tocca a lui, le giochi tu."),
    },
    {
      dove: "items-center",
      titolo: t("Le prese"),
      testo: pieno
        ? t("Le tacche in alto dicono quante ne servono e quante ne hai. Tocca il contratto per rivedere prese e licita. Sul tavolo la tua carta resta in verticale se la presa è vinta, in orizzontale se è persa.")
        : t("A destra trovi quante ne servono, quelle giocate e la licita. Sul tavolo la tua carta resta in verticale se la presa è vinta, in orizzontale se è persa."),
    },
  ];
  const p = passi[passo];
  const ultimo = passo === passi.length - 1;

  return (
    <div className={`absolute inset-0 z-[180] flex justify-center rounded-[inherit] bg-black/60 px-4 ${p.dove}`} role="dialog" aria-modal="true" aria-label={t("Come si gioca")}>
      <div className="w-full max-w-sm rounded-2xl bg-card p-5 text-foreground shadow-lg">
        <h2 className="font-display text-xl font-bold">{p.titolo}</h2>
        <p className="mt-1 text-base leading-relaxed">{p.testo}</p>
        <div className="mt-4 flex items-center gap-2">
          <span className="flex flex-1 gap-1.5" aria-hidden="true">
            {passi.map((_, i) => (
              <span key={i} className={`h-2 rounded-full ${i === passo ? "w-6 bg-primary" : "w-2 bg-muted-foreground/40"}`} />
            ))}
          </span>
          {!ultimo && <Button variant="ghost" className="h-12 rounded-xl" onClick={() => setPasso(null)}>{t("Salta")}</Button>}
          <Button autoFocus className="h-12 rounded-xl px-6 text-base font-bold" onClick={() => setPasso(ultimo ? null : passo + 1)}>
            {ultimo ? t("Gioca") : t("Avanti")}
          </Button>
        </div>
      </div>
    </div>
  );
}
