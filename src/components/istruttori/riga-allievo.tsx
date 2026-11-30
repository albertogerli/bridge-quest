"use client";

import { useEffect, useState } from "react";
import { Clock, Pencil, UserMinus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  ClasseNonToccata,
  LUNGHEZZA_NOME_IN_CLASSE,
  LUNGHEZZA_TURNO,
  assegnaTurno,
  rinominaAllievo,
  togliAllievo,
  type ClassMember,
} from "@/lib/instructors";
import { segnalaSalvoRete } from "@/lib/report-error";
import { nomePerEsteso } from "@/lib/adesioni";
import { createClient } from "@/lib/supabase/client";
import { useT } from "@/contexts/traduzioni-provider";
import { useLingua } from "@/hooks/use-lingua";

/**
 * Un allievo nell'elenco della classe, con il nome che gli dà l'insegnante.
 *
 * Il nome del profilo lo sceglie l'allievo, e due Giuseppe restano due
 * Giuseppe: l'insegnante non sa più di chi è un risultato, e quello che
 * dichiara male si prende i meriti dell'altro (regia di un corso,
 * 29/10/2026). Il nome in classe lo decide l'insegnante, e l'allievo non lo
 * può cambiare.
 */
export function RigaAllievo({
  classId,
  membro,
  omonimi,
  onRinominato,
  proposteTurno = [],
  onTurno,
  onTolto,
}: {
  classId: string;
  membro: ClassMember;
  /** Gli altri allievi della classe che si chiamano nello stesso modo (vuoto se nessuno). */
  omonimi: ClassMember[];
  onRinominato: (studentId: string, nome: string | null) => void;
  /** I turni da proporre: quelli già usati nella classe e i soliti. */
  proposteTurno?: string[];
  /** Senza, il turno non si mostra né si cambia. */
  onTurno?: (studentId: string, turno: string | null) => void;
  /** Senza, l'allievo non si può togliere dalla classe da qui. */
  onTolto?: (studentId: string) => void;
}) {
  const t = useT();
  const locale = useLingua().lingua === "en" ? "en-US" : "it-IT";
  const [modifica, setModifica] = useState(false);
  const [testo, setTesto] = useState("");
  const [stato, setStato] = useState<"fermo" | "in-corso" | "errore" | "non-tuo">("fermo");

  const nome = membro.display_name ?? t("Allievo senza nome");

  /*
   * Il turno (pomeriggio, sera…): solo un'etichetta per l'insegnante. Il campo
   * compare solo se la colonna c'è: `turno` è `undefined` finché
   * `turno-allievo-2026-11.sql` non è eseguito, `null` quando c'è ed è vuoto.
   */
  const turnoDisponibile = !!onTurno && membro.turno !== undefined;
  const [modTurno, setModTurno] = useState(false);
  const [testoTurno, setTestoTurno] = useState("");
  const [statoTurno, setStatoTurno] = useState<"fermo" | "in-corso" | "errore">("fermo");
  const idLista = `turni-${membro.student_id}`;

  async function salvaTurno(valore: string) {
    setStatoTurno("in-corso");
    try {
      const salvato = await assegnaTurno(classId, membro.student_id, valore);
      onTurno?.(membro.student_id, salvato);
      setModTurno(false);
      setStatoTurno("fermo");
    } catch (err) {
      segnalaSalvoRete("istruttori/classe:turno-allievo", err);
      setStatoTurno("errore");
    }
  }

  /*
   * Con due allievi dallo stesso nome si propone il nome con il cognome per
   * esteso (Trevissoi, 06/11/2026). Il cognome viene dal modulo d'adesione
   * collegato all'allievo, che ha il nome intero; se non c'è, dal nome del
   * profilo quando è di due parole.
   */
  const [proposta, setProposta] = useState<string | null>(null);
  const doppio = omonimi.length > 0;
  const idOmonimi = omonimi.map((o) => o.student_id).join(",");
  const profiliOmonimi = omonimi.map((o) => o.nome_profilo ?? "").join("|");
  useEffect(() => {
    if (!idOmonimi) return;
    let vivo = true;
    void (async () => {
      // Il nome intero di ognuno dal suo modulo d'adesione: serve anche quello
      // degli altri, perché con nome e cognome uguali non c'è niente da proporre.
      const ids = [membro.student_id, ...idOmonimi.split(",")];
      const completi = new Map<string, string>();
      try {
        const { data } = await createClient().from("adesioni").select("user_id, nome").eq("class_id", classId).in("user_id", ids);
        for (const r of (data ?? []) as { user_id: string; nome: string | null }[]) if (r.nome) completi.set(r.user_id, r.nome);
      } catch (err) {
        segnalaSalvoRete("istruttori/classe:nome-per-esteso", err);
      }
      const profili = profiliOmonimi.split("|");
      const altri = idOmonimi.split(",").map((id, i) => completi.get(id) ?? profili[i] ?? null);
      const p =
        nomePerEsteso(completi.get(membro.student_id), altri) ?? nomePerEsteso(membro.nome_profilo, altri);
      if (vivo) setProposta(p && p !== nome ? p : null);
    })();
    return () => { vivo = false; };
  }, [idOmonimi, profiliOmonimi, classId, membro.student_id, membro.nome_profilo, nome]);

  async function usaProposta() {
    if (!proposta) return;
    setStato("in-corso");
    try {
      const salvato = await rinominaAllievo(classId, membro.student_id, proposta);
      onRinominato(membro.student_id, salvato);
      setStato("fermo");
    } catch (err) {
      segnalaSalvoRete("istruttori/classe:rinomina-allievo", err);
      setStato("errore");
    }
  }
  /*
   * Togliere chi non frequenta più (un'insegnante, 26/11/2026). Chiede
   * conferma e dice le due cose che non si vedono: che i risultati restano e
   * che con il codice può rientrare — altrimenti «tolgo» suona come «caccio».
   */
  const [togli, setTogli] = useState<null | "chiede" | "in-corso" | "errore" | "non-tuo">(null);
  async function togliDallaClasse() {
    setTogli("in-corso");
    try {
      await togliAllievo(classId, membro.student_id);
      setTogli(null);
      onTolto?.(membro.student_id);
    } catch (err) {
      if (err instanceof ClasseNonToccata) {
        setTogli("non-tuo");
        return;
      }
      segnalaSalvoRete("istruttori/classe:togli-allievo", err);
      setTogli("errore");
    }
  }

  const profiloDiverso =
    !!membro.nome_in_classe && !!membro.nome_profilo && membro.nome_profilo.trim() !== membro.nome_in_classe;

  function apri() {
    setTesto(membro.nome_in_classe ?? membro.nome_profilo ?? "");
    setStato("fermo");
    setModifica(true);
  }

  async function salva() {
    setStato("in-corso");
    try {
      const salvato = await rinominaAllievo(classId, membro.student_id, testo);
      onRinominato(membro.student_id, salvato);
      setModifica(false);
      setStato("fermo");
    } catch (err) {
      if ((err as { code?: string } | null)?.code === "42501") {
        setStato("non-tuo");
        return;
      }
      segnalaSalvoRete("istruttori/classe:rinomina-allievo", err);
      setStato("errore");
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3 px-4 py-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold uppercase">
        {nome.charAt(0)}
      </div>
      {modTurno ? (
        <form
          className="flex min-w-0 flex-1 flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void salvaTurno(testoTurno);
          }}
        >
          <span className="text-sm font-medium">{nome}</span>
          <input
            value={testoTurno}
            onChange={(e) => setTestoTurno(e.target.value)}
            maxLength={LUNGHEZZA_TURNO}
            list={idLista}
            autoFocus
            aria-label={t("Turno dell'allievo")}
            placeholder={t("Per esempio: Sera")}
            className="h-9 min-w-0 flex-1 rounded-md border border-border bg-background px-2 text-sm"
          />
          <datalist id={idLista}>
            {proposteTurno.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
          <Button size="sm" type="submit" disabled={statoTurno === "in-corso"}>
            {t("Salva")}
          </Button>
          {membro.turno && (
            <Button size="sm" type="button" variant="outline" disabled={statoTurno === "in-corso"} onClick={() => void salvaTurno("")}>
              {t("Togli il turno")}
            </Button>
          )}
          <Button size="sm" type="button" variant="ghost" onClick={() => setModTurno(false)}>
            {t("Annulla")}
          </Button>
          <p className="w-full text-xs text-muted-foreground">
            {t("Serve a te, per sapere chi aspettarti. Non chiude niente: l'allievo può venire anche nell'altro turno.")}
          </p>
          {statoTurno === "errore" && (
            <p className="w-full text-xs text-destructive">{t("Non salvato. Controlla la connessione e riprova.")}</p>
          )}
        </form>
      ) : modifica ? (
        <form
          className="flex min-w-0 flex-1 flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void salva();
          }}
        >
          <input
            value={testo}
            onChange={(e) => setTesto(e.target.value)}
            maxLength={LUNGHEZZA_NOME_IN_CLASSE}
            autoFocus
            aria-label={t("Nome dell'allievo in questa classe")}
            placeholder={t("Per esempio: Giuseppe Rossi")}
            className="h-9 min-w-0 flex-1 rounded-md border border-border bg-background px-2 text-sm"
          />
          <Button size="sm" type="submit" disabled={stato === "in-corso"}>
            {t("Salva")}
          </Button>
          <Button size="sm" type="button" variant="outline" onClick={() => setModifica(false)}>
            {t("Annulla")}
          </Button>
          <p className="w-full text-xs text-muted-foreground">
            {t("Lo vedi tu, in questa classe. L'allievo non lo può cambiare. Lascia vuoto per tornare al nome del profilo.")}
          </p>
          {stato === "errore" && (
            <p className="w-full text-xs text-destructive">{t("Non salvato. Controlla la connessione e riprova.")}</p>
          )}
          {stato === "non-tuo" && (
            <p className="w-full text-xs text-destructive">
              {t("Il sito non ti riconosce come insegnante di questa classe: esci, rientra con il tuo account e riprova.")}
            </p>
          )}
        </form>
      ) : (
        <>
          <div className="min-w-0">
            <p className="text-sm font-medium">{nome}</p>
            {profiloDiverso && (
              <p className="text-xs text-muted-foreground">
                {t("Nel profilo: {nome}", { nome: membro.nome_profilo ?? "" })}
              </p>
            )}
            {doppio && (
              <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                {t("Un altro allievo si chiama così: dagli un nome diverso.")}
                {proposta && (
                  <>
                    {" "}
                    <button
                      type="button"
                      onClick={() => void usaProposta()}
                      disabled={stato === "in-corso"}
                      className="underline underline-offset-2 hover:no-underline"
                    >
                      {t("Usa «{nome}»", { nome: proposta })}
                    </button>
                  </>
                )}
              </p>
            )}
            {!modifica && stato === "errore" && (
              <p className="text-xs text-destructive">{t("Non salvato. Controlla la connessione e riprova.")}</p>
            )}
          </div>
          {turnoDisponibile && membro.turno && (
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold">{membro.turno}</span>
          )}
          <span className="ml-auto flex flex-wrap items-center gap-1">
            {turnoDisponibile && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setTestoTurno(membro.turno ?? "");
                  setStatoTurno("fermo");
                  setModifica(false);
                  setModTurno(true);
                }}
              >
                <Clock className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                {t("Turno")}
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={apri}>
              <Pencil className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
              {t("Rinomina")}
            </Button>
            {onTolto && (
              <Button size="sm" variant="ghost" onClick={() => setTogli("chiede")}>
                <UserMinus className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                {t("Togli")}
              </Button>
            )}
          </span>
          <span className="text-xs text-muted-foreground">
            {t("iscritto il {data}", { data: new Date(membro.joined_at).toLocaleDateString(locale) })}
          </span>
        </>
      )}

      <Dialog open={togli !== null} onOpenChange={(aperta) => !aperta && togli !== "in-corso" && setTogli(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("Togliere {nome} dalla classe?", { nome })}</DialogTitle>
            <DialogDescription>
              {t("Non vedrà più la classe né i suoi compiti, e sparisce dal tuo elenco. Quello che ha già giocato non si cancella. Se torna, rientra con il codice della classe.")}
            </DialogDescription>
          </DialogHeader>
          {togli === "errore" && (
            <p className="text-sm text-destructive">{t("Non salvato. Controlla la connessione e riprova.")}</p>
          )}
          {togli === "non-tuo" && (
            <p className="text-sm text-destructive">
              {t("Il sito non ti riconosce come insegnante di questa classe: esci, rientra con il tuo account e riprova.")}
            </p>
          )}
          <DialogFooter className="gap-2">
            <Button variant="outline" disabled={togli === "in-corso"} onClick={() => setTogli(null)}>
              {t("Annulla")}
            </Button>
            <Button disabled={togli === "in-corso"} onClick={() => void togliDallaClasse()}>
              {t("Togli dalla classe")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
