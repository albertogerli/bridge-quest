"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ClasseNonToccata, eliminaCompito } from "@/lib/instructors";
import { segnalaSalvoRete } from "@/lib/report-error";
import { useRouter } from "@/hooks/use-router-lingua";
import { useT } from "@/contexts/traduzioni-provider";

/**
 * Eliminare un compito, in fondo alla sua pagina.
 *
 * Mancava del tutto (un'insegnante, 26/11/2026: «non mi è chiaro come eliminare
 * un compito creato da me»): un compito dato per sbaglio, o due volte, restava
 * agli allievi fino all'eliminazione dell'intera classe.
 *
 * Sta in fondo e chiede conferma dicendo quanti allievi ci hanno già lavorato:
 * è l'unica cosa che distingue un compito sbagliato appena creato da uno su
 * cui la classe ha lavorato una settimana.
 */
export function EliminaCompito({
  classId,
  assignmentId,
  titolo,
  allievi,
}: {
  classId: string;
  assignmentId: string;
  titolo: string;
  /** Quanti allievi ci hanno già lavorato: almeno una mano giocata o una risposta data. */
  allievi: number;
}) {
  const t = useT();
  const router = useRouter();
  const [aperto, setAperto] = useState(false);
  const [stato, setStato] = useState<"fermo" | "in-corso" | "errore" | "non-tuo">("fermo");

  async function elimina() {
    setStato("in-corso");
    try {
      await eliminaCompito(assignmentId);
      router.push(`/istruttori/${classId}`);
    } catch (err) {
      if (err instanceof ClasseNonToccata) {
        setStato("non-tuo");
        return;
      }
      segnalaSalvoRete("istruttori/compito:elimina", err);
      setStato("errore");
    }
  }

  return (
    <div className="mt-10 rounded-xl border border-destructive/30 p-6">
      <p className="font-semibold">{t("Elimina il compito")}</p>
      <p className="mt-1 text-sm text-muted-foreground">
        {t("Gli allievi non lo trovano più. Se ne vanno anche i commenti, le stelle e le domande di questo compito, e non si recuperano.")}
      </p>
      <Button
        variant="outline"
        className="mt-4 text-destructive"
        onClick={() => {
          setStato("fermo");
          setAperto(true);
        }}
      >
        {t("Elimina il compito")}
      </Button>

      <Dialog open={aperto} onOpenChange={(a) => stato !== "in-corso" && setAperto(a)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-destructive">{t("Eliminare «{titolo}»?", { titolo })}</DialogTitle>
            <DialogDescription>
              {allievi === 0
                ? t("Nessun allievo ci ha ancora lavorato: sparisce e basta.")
                : allievi === 1
                  ? t("Un allievo ci ha già lavorato. Quello che ha giocato gli resta nel suo storico, ma esce dai risultati e dalla classifica della classe.")
                  : t("{n} allievi ci hanno già lavorato. Quello che hanno giocato resta nel loro storico, ma esce dai risultati e dalla classifica della classe.", { n: allievi })}
            </DialogDescription>
          </DialogHeader>
          {stato === "errore" && (
            <p className="text-sm text-destructive">{t("Non eliminato. Controlla la connessione e riprova.")}</p>
          )}
          {stato === "non-tuo" && (
            <p className="text-sm text-destructive">
              {t("Il sito non ti riconosce come insegnante di questa classe: esci, rientra con il tuo account e riprova.")}
            </p>
          )}
          <DialogFooter className="gap-2">
            <Button variant="outline" disabled={stato === "in-corso"} onClick={() => setAperto(false)}>
              {t("Annulla")}
            </Button>
            <Button variant="outline" className="text-destructive" disabled={stato === "in-corso"} onClick={() => void elimina()}>
              {t("Elimina definitivamente")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
