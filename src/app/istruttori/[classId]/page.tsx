"use client";

import { useLocale } from "@/hooks/use-lingua";
import { useEffect, useState, use } from "react";
import { useRouter } from "@/hooks/use-router-lingua";
import { Briciole } from "@/components/briciole";
import Link from "@/components/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ClassChat } from "@/components/instructor/class-chat";
import { ClassLeaderboard } from "@/components/instructors/class-leaderboard";
import { AssegnaLezioni } from "@/components/instructors/assegna-lezioni";
import { Rubinetto } from "@/components/istruttori/rubinetto";
import { RevisioniDaAprire } from "@/components/istruttori/revisioni-da-aprire";
import { ElencoAdesioni } from "@/components/istruttori/elenco-adesioni";
import { IngressoAula } from "@/components/istruttori/ingresso-aula";
import { invitoClasse, moduloIscrizione } from "@/lib/whatsapp";
import { indirizzoEvento } from "@/lib/qr";
import { MandaMessaggio } from "@/components/istruttori/manda-messaggio";
import {
  compitiSvoltiPerAllievo,
  getClassDetail,
  nomiDoppi,
  regenerateInviteCode,
  setInviteActive,
  decidiIscrizione,
  decidiIscrizioni,
  aggiornaImpostazioniClasse,
  createClass,
  rinominaClasse,
  eliminaClasse,
  ClasseNonToccata,
  ClasseNonTrovata,
  ETICHETTE_STATO,
  type ClassDetail,
  type StatoClasse,
} from "@/lib/instructors";
import { useT } from "@/contexts/traduzioni-provider";
import { TestataPagina } from "@/components/testata-pagina";
import { copiaTesto } from "@/lib/appunti";
import { segnalaSalvoRete } from "@/lib/report-error";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { StrumentiLezione } from "@/components/istruttori/strumenti-lezione";
import { useAlRitorno } from "@/hooks/use-al-ritorno";
import { ElencoAllieviEsporta } from "@/components/istruttori/elenco-allievi-esporta";
import { RigaAllievo } from "@/components/istruttori/riga-allievo";
import { CopiaClasseIn } from "@/components/istruttori/copia-in-classe";
import { InsegnantiClasse } from "@/components/istruttori/insegnanti-classe";
import { useClassesStore } from "@/store/use-classes-store";
import { nelTurno, proposteTurno, turniDellaClasse } from "@/lib/turni";
import { ProgrammaCorso } from "@/components/istruttori/programma-corso";

export default function ClassDetailPage({
  params,
}: {
  params: Promise<{ classId: string }>;
}) {
  const locale = useLocale();
  const t = useT();
  const [scheda, setScheda] = useState("compiti");
  const { classId } = use(params);

  const [detail, setDetail] = useState<ClassDetail | null>(null);
  /** Compiti svolti per allievo, per l'elenco da stampare ed esportare. */
  const [svolti, setSvolti] = useState<Map<string, number>>(new Map());
  const idCompiti = detail?.assignments.map((a) => a.id).join(",") ?? "";
  useEffect(() => {
    if (!detail || detail.assignments.length === 0) return;
    let vivo = true;
    compitiSvoltiPerAllievo(detail.assignments)
      .then((m) => {
        if (vivo) setSvolti(m);
      })
      .catch((err) => segnalaSalvoRete("istruttori/classe:compiti-svolti", err));
    return () => {
      vivo = false;
    };
    // Si rilegge quando cambiano i compiti, non a ogni aggiornamento della pagina.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- dipende da idCompiti, l'elenco degli id
  }, [idCompiti]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  /** La copia non è riuscita: il codice va letto e trascritto a mano. */
  const [copiaFallita, setCopiaFallita] = useState(false);
  /** Le richieste spuntate, per decidere in blocco. */
  const [selezionate, setSelezionate] = useState<Set<string>>(new Set());
  /** Righe che la decisione in blocco non ha toccato: vanno dette, non nascoste. */
  const [nonDecise, setNonDecise] = useState<number>(0);
  /** Un errore di scrittura, detto in cima alla pagina e non buttato in console. */
  const [avviso, setAvviso] = useState<string | null>(null);
  /** Il nome in modifica; `null` quando non si sta rinominando. */
  const [nuovoNome, setNuovoNome] = useState<string | null>(null);
  const router = useRouter();

  /**
   * Il messaggio per l'insegnante. Prima `cambiaImpostazione` non aveva un
   * `catch`: un'impostazione non salvata tornava com'era senza una parola.
   */
  function spiega(err: unknown) {
    if (err instanceof ClasseNonToccata) {
      setAvviso(t("Il sito non ti riconosce come insegnante di questa classe: esci, rientra con il tuo account e riprova."));
      return;
    }
    segnalaSalvoRete("classe:scrittura", err);
    setAvviso(t("Non sono riuscito a salvare. Controlla la connessione e riprova."));
  }

  async function salvaNome() {
    if (nuovoNome === null) return;
    setBusy(true);
    setAvviso(null);
    try {
      await rinominaClasse(classId, nuovoNome);
      setNuovoNome(null);
      await load();
    } catch (err) {
      spiega(err);
    } finally {
      setBusy(false);
    }
  }

  /** Il filtro dell'elenco allievi per turno: `null` = tutti, `""` = senza turno. */
  const [filtroTurno, setFiltroTurno] = useState<string | null>(null);
  /**
   * Eliminare una classe chiede DUE conferme, in una finestra vera e non in un
   * popup del browser: prima l'avviso grande e rosso con cosa si perde, poi il
   * nome della classe scritto per intero (richiesta di Trevissoi, ottobre 2026).
   */
  const [eliminazione, setEliminazione] = useState<null | "avviso" | "nome">(null);
  /**
   * Chi guarda ha creato la classe? Un collega aggiunto come insegnante
   * (16/11/2026) fa tutto tranne eliminarla. `null` finché non si sa.
   */
  const [titolare, setTitolare] = useState<boolean | null>(null);
  const [nomeScritto, setNomeScritto] = useState("");
  /**
   * Il corso nasce dalla Lezione Zero con i suoi dati (ASD, descrizione,
   * livello, date, stanza video), tutti modificabili poi. Le adesioni restano
   * nella Lezione Zero: aderire e iscriversi al corso sono due cose distinte, e
   * l'iscrizione la convalida l'insegnante (Trevissoi, ottobre 2026).
   */
  async function creaCorsoDaLezioneZero() {
    if (!detail) return;
    const base = detail.classRoom;
    setBusy(true);
    try {
      const nuova = await createClass({
        name: t("{nome} — Corso", { nome: base.name }),
        description: base.description,
        asdCode: base.asd_code,
      });
      await aggiornaImpostazioniClasse(nuova.id, {
        livello: base.livello,
        inizio_corso: base.inizio_corso,
        fine_corso: base.fine_corso,
        link_video: base.link_video,
        approvazione_automatica: false,
      });
      router.push(`/istruttori/${nuova.id}`);
    } catch (err) {
      spiega(err);
      setBusy(false);
    }
  }

  async function elimina() {
    if (!detail) return;
    if (nomeScritto.trim() !== detail.classRoom.name.trim()) {
      setAvviso(t("Il nome non corrisponde: la classe non è stata eliminata."));
      return;
    }
    setEliminazione(null);
    setBusy(true);
    setAvviso(null);
    try {
      await eliminaClasse(classId);
      router.replace("/istruttori");
    } catch (err) {
      spiega(err);
      setBusy(false);
    }
  }

  /** Rilegge la classe senza svuotare la pagina: i compiti assegnati da un'altra scheda
   *  (Lezioni) devono comparire subito in «Compiti (n)», non dopo un ricaricamento. */
  async function aggiornaSenzaSchermataDiCaricamento() {
    try {
      setDetail(await getClassDetail(classId));
    } catch (err) {
      // resta quello che si vedeva: l'errore vero lo mostra il prossimo load()
      segnalaSalvoRete("istruttori/classe:aggiorna", err);
    }
  }

  async function load() {
    setLoading(true);
    setError(null);
    try {
      setDetail(await getClassDetail(classId));
    } catch (err) {
      // Il messaggio grezzo («Failed to fetch», «Cannot coerce…») non dice
      // niente a un insegnante: o la classe non c'è, o non si è caricata.
      setError(
        err instanceof ClasseNonTrovata
          ? t("Questa classe non esiste più, o non è tra le tue.")
          : t("Non riesco a caricare la classe. Controlla la connessione e ricarica la pagina."),
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classId]);

  // Richieste di iscrizione, allievi nuovi, compiti assegnati da un'altra
  // scheda: compaiono anche se la pagina era già aperta (vedi useAlRitorno).
  useAlRitorno(() => void aggiornaSenzaSchermataDiCaricamento(), 30_000, detail !== null);

  async function handleRegenerate() {
    if (!confirm(t("Rigenerare il codice invito? Quello attuale smetterà di funzionare."))) return;
    setBusy(true);
    try {
      await regenerateInviteCode(classId);
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleActive() {
    if (!detail) return;
    setBusy(true);
    try {
      await setInviteActive(classId, !detail.classRoom.invite_active);
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function decidi(studentId: string, decisione: "approva" | "respingi") {
    setBusy(true);
    try {
      await decidiIscrizione(classId, studentId, decisione);
      await load();
    } finally {
      setBusy(false);
    }
  }

  /** Decide in blocco le richieste spuntate. */
  async function decidiSelezionate(decisione: "approva" | "respingi") {
    const ids = [...selezionate];
    if (ids.length === 0) return;
    setBusy(true);
    setNonDecise(0);
    try {
      const { nonDecisi } = await decidiIscrizioni(classId, ids, decisione);
      // Se qualcuna non è passata lo si dice: «fatto» per gente rimasta in
      // attesa manderebbe l'insegnante a lezione con una lista sbagliata.
      setNonDecise(nonDecisi.length);
      setSelezionate(new Set());
      await load();
    } finally {
      setBusy(false);
    }
  }

  function spunta(studentId: string) {
    setSelezionate((precedenti) => {
      const nuove = new Set(precedenti);
      if (nuove.has(studentId)) nuove.delete(studentId);
      else nuove.add(studentId);
      return nuove;
    });
  }

  async function cambiaImpostazione(campi: Parameters<typeof aggiornaImpostazioniClasse>[1]) {
    setBusy(true);
    setAvviso(null);
    try {
      await aggiornaImpostazioniClasse(classId, campi);
      await load();
    } catch (err) {
      spiega(err);
    } finally {
      setBusy(false);
    }
  }

  /**
   * Il codice invito negli appunti.
   *
   * Qui non c'era nessun `catch`: la promessa rifiutata finiva fra gli errori
   * non gestiti e, peggio, la schermata diceva «copiato» comunque. Su questo
   * codice si regge l'ingresso di tutta la classe, quindi un insegnante che lo
   * incolla e non trova niente lo scopre davanti agli allievi.
   */
  async function copyCode() {
    if (!detail) return;
    const esito = await copiaTesto(detail.classRoom.invite_code);
    if (esito !== "copiato") {
      setCopiaFallita(true);
      setTimeout(() => setCopiaFallita(false), 4000);
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-border border-t-primary" />
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10">
        <p className="text-sm text-destructive">{error ?? t("Classe non trovata")}</p>
      </div>
    );
  }

  const { classRoom, members, inAttesa, assignments } = detail;
  const doppi = nomiDoppi(members);

  /** Il nome nuovo vale subito, senza ricaricare la classe. */
  function rinominato(studentId: string, nome: string | null) {
    setDetail((d) =>
      d && {
        ...d,
        members: d.members.map((m) =>
          m.student_id === studentId ? { ...m, nome_in_classe: nome, display_name: nome || m.nome_profilo || null } : m,
        ),
      },
    );
  }
  /** Il turno nuovo vale subito, come il nome. */
  function turnoCambiato(studentId: string, turno: string | null) {
    setDetail((d) => d && { ...d, members: d.members.map((m) => (m.student_id === studentId ? { ...m, turno } : m)) });
  }
  /** Chi è stato tolto esce subito dall'elenco, senza la schermata di caricamento. */
  function tolto(studentId: string) {
    setDetail((d) => d && { ...d, members: d.members.filter((m) => m.student_id !== studentId) });
  }
  const turni = turniDellaClasse(members);
  const membriVisti = members.filter((m) => nelTurno(m.turno, filtroTurno));
  const scadenza = classRoom.invite_expires_at
    ? new Date(classRoom.invite_expires_at)
    : null;
  const scaduto = scadenza !== null && scadenza <= new Date();

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6">
      <Briciole
        percorso={[
          { etichetta: "Le tue classi", href: "/istruttori" },
          { etichetta: classRoom.name },
        ]}
      />

      {/* Header */}
      <div className="mb-6">
        <div className="flex flex-wrap items-center gap-3">
          {nuovoNome === null ? (
            <TestataPagina compatta titolo={classRoom.name} sotto={classRoom.description || undefined} gettone="corsi" fondo="fiori" className="w-full">
              <button type="button" onClick={() => setNuovoNome(classRoom.name)} className="-ml-3 inline-flex min-h-11 items-center rounded-full px-3 text-base font-semibold underline underline-offset-4 hover:bg-white/10">
                {t("Rinomina")}
              </button>
            </TestataPagina>
          ) : (
            <form
              className="flex w-full flex-wrap items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void salvaNome();
              }}
            >
              <input
                value={nuovoNome}
                onChange={(e) => setNuovoNome(e.target.value)}
                maxLength={80}
                autoFocus
                aria-label={t("Nome della classe")}
                className="min-h-11 flex-1 rounded-lg border border-border bg-background px-3 font-display text-2xl font-bold"
              />
              <Button type="submit" disabled={busy || !nuovoNome.trim()}>
                {t("Salva")}
              </Button>
              <Button type="button" variant="ghost" onClick={() => setNuovoNome(null)}>
                {t("Annulla")}
              </Button>
            </form>
          )}
          {classRoom.stato !== "aperta" && (
            <Badge variant={classRoom.stato === "archiviata" ? "outline" : "secondary"}>
              {ETICHETTE_STATO[classRoom.stato]}
            </Badge>
          )}
        </div>
      </div>

      {/*
        PRIMA DELLA LEZIONE. La locandina si appende e si manda prima, e le
        richieste d'accesso arrivano nei giorni prima: l'insegnante vuole vedere
        a che punto sono senza andarle a cercare (Trevissoi, 23/10/2026).
      */}
      <div className="mb-3">
        <p className="mb-2 font-display text-lg font-bold">{t("Prima della lezione")}</p>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/istruttori/${classId}/locandina`}>
            <Button variant="outline">{t("Locandina")}</Button>
          </Link>
          {/* Il modulo d'iscrizione è la pagina del QR della locandina: senza
              locandina salvata quella pagina è vuota, e allora si dice perché. */}
          {Object.keys(classRoom.locandina ?? {}).length > 0 ? (
            <MandaMessaggio
              testo={moduloIscrizione(classRoom.name, indirizzoEvento(classRoom.invite_code))}
              oggetto={t("Il corso «{nome}»", { nome: classRoom.name })}
              etichetta={t("Manda il modulo d'iscrizione")}
            />
          ) : (
            <span className="text-xs text-muted-foreground">
              {t("Prepara la locandina: il suo QR e il link da mandare su WhatsApp portano al modulo d'iscrizione.")}
            </span>
          )}
          <Button
            variant="outline"
            className="h-auto min-h-9 max-w-full flex-wrap whitespace-normal"
            onClick={() => {
              if (inAttesa.length > 0) {
                document.getElementById("richieste-in-attesa")?.scrollIntoView({ behavior: "smooth", block: "start" });
              } else {
                setScheda("allievi");
                document.getElementById("schede-classe")?.scrollIntoView({ behavior: "smooth", block: "start" });
              }
            }}
          >
            {t("Richieste d'accesso")}
            <span
              className={`ml-2 rounded-full px-2 py-0.5 text-xs font-bold ${
                inAttesa.length > 0 ? "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300" : "bg-muted text-muted-foreground"
              }`}
            >
              {inAttesa.length === 1 ? t("1 in attesa") : t("{n} in attesa", { n: inAttesa.length })}
            </span>
            <span className="ml-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
              {members.length === 1 ? t("1 accettato") : t("{n} accettati", { n: members.length })}
            </span>
          </Button>
        </div>
      </div>

      {/* Richieste in attesa */}
      {inAttesa.length > 0 && (
        <Card id="richieste-in-attesa" className="mb-6 scroll-mt-20 border-primary/40">
          <CardHeader>
            <CardTitle className="text-lg">
              {t("In attesa di una risposta")} ({inAttesa.length})
            </CardTitle>
            <CardDescription>
              {t("Finché non decidi non vedono compiti né chat.")}
            </CardDescription>
          </CardHeader>

          {/* Barra delle azioni in blocco. Il caso vero è un corso con quaranta
              aderenti: venti clic sono venti occasioni di sbagliarne uno. */}
          <div className="flex flex-wrap items-center gap-3 border-b border-border px-6 pb-3">
            <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-5 w-5 accent-primary"
                checked={selezionate.size === inAttesa.length && inAttesa.length > 0}
                onChange={(e) =>
                  setSelezionate(
                    e.target.checked ? new Set(inAttesa.map((m) => m.student_id)) : new Set(),
                  )
                }
              />
              {t("Seleziona tutte")}
            </label>
            {selezionate.size > 0 && (
              <>
                <span className="text-sm text-muted-foreground">
                  {selezionate.size} {t("selezionate")}
                </span>
                <div className="ml-auto flex gap-2">
                  <Button size="sm" disabled={busy} onClick={() => void decidiSelezionate("approva")}>
                    {t("Accetta le selezionate")}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => void decidiSelezionate("respingi")}
                  >
                    {t("Respingi")}
                  </Button>
                </div>
              </>
            )}
          </div>

          {nonDecise > 0 && (
            <p className="border-b border-border px-6 py-3 text-sm text-amber-700 dark:text-amber-300">
              {t("Alcune richieste non sono state applicate e sono rimaste in attesa:")}{" "}
              {nonDecise}. {t("Riprova su quelle rimaste.")}
            </p>
          )}

          <CardContent className="divide-y divide-border p-0">
            {inAttesa.map((m) => (
              <div key={m.student_id} className="flex flex-wrap items-center gap-3 px-6 py-3">
                <label className="flex min-h-11 cursor-pointer items-center">
                  <input
                    type="checkbox"
                    className="h-5 w-5 accent-primary"
                    checked={selezionate.has(m.student_id)}
                    onChange={() => spunta(m.student_id)}
                    aria-label={`${t("Seleziona")} ${m.display_name ?? ""}`}
                  />
                </label>
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-muted text-sm font-semibold uppercase">
                  {(m.display_name ?? "?").charAt(0)}
                </div>
                <span className="text-sm font-medium">
                  {m.display_name ?? t("Allievo senza nome")}
                </span>
                <span className="text-xs text-muted-foreground">
                  {t("ha chiesto il {n}", { n: new Date(m.joined_at).toLocaleDateString(locale) })}
                </span>
                <div className="ml-auto flex gap-2">
                  <Button size="sm" disabled={busy} onClick={() => void decidi(m.student_id, "approva")}>
                    {t("Accetta")}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => void decidi(m.student_id, "respingi")}
                  >
                    {t("No")}
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {avviso && (
        <p role="alert" className="mb-4 rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {t(avviso)}
        </p>
      )}

      {/*
        LE AZIONI DI TUTTI I GIORNI, IN CIMA.
        Stavano in fondo al riquadro del codice invito, sotto una schermata di
        impostazioni che si toccano una volta sola: «le attività operative
        devono avere i pulsanti in testa» (feedback di un insegnante, 28/09/2026).
      */}
      <div className="mb-6">
        <p className="mb-2 font-display text-lg font-bold">{t("In aula")}</p>
        <div className="flex flex-wrap gap-2">
          <Link href={`/istruttori/${classId}/aula`}>
            <Button>{t("Apri l'aula")}</Button>
          </Link>
          <Link href={`/istruttori/tavolo?classe=${classId}`}>
            <Button variant="outline">{t("Tavolo condiviso")}</Button>
          </Link>
          <Link href={`/istruttori/${classId}/allievi`}>
            <Button variant="outline">{t("Allievi e tavoli")}</Button>
          </Link>
        </div>
      </div>

      {/*
        I RISULTATI DEI COMPITI, IN CIMA ANCHE LORO.
        Al telefono la scheda Compiti stava a quattromila pixel dalla cima,
        sotto il programma aperto con le sue venti lezioni: un'insegnante
        (24/11/2026) ha letto nella guida «vai sulla scheda Compiti» e non
        l'ha trovata. Il pulsante apre la scheda e ci porta la pagina.
      */}
      <div className="mb-6">
        <p className="mb-2 font-display text-lg font-bold">{t("Dopo la lezione")}</p>
        <Button
          variant="outline"
          onClick={() => {
            setScheda("compiti");
            document.getElementById("schede-classe")?.scrollIntoView({ behavior: "smooth", block: "start" });
          }}
        >
          {t("Compiti e risultati ({n})", { n: assignments.length })}
        </Button>
      </div>

      {/*
        IL PROGRAMMA AL POSTO DI «DOPO LA LEZIONE». Le quattro voci (dispensa,
        nuovo compito, smazzate, materiali) erano quattro strade verso le
        stesse cose; il programma le mette sotto la lezione a cui servono, con
        in verde quello che la classe ha già (Trevissoi, 06/11/2026). «Nuovo
        compito» e i materiali propri restano nella scheda Compiti.
      */}
      {/* Aperto finché la classe non ha compiti: poi chi apre la pagina cerca
          soprattutto i risultati, e venti lezioni aperte li spingono giù. */}
      <details className="mb-6 rounded-xl border border-border bg-card p-4" open={assignments.length === 0}>
        <summary className="cursor-pointer font-display text-lg font-semibold">
          {t("Dal programma del corso")}
        </summary>
        <div className="mt-3">
          <ProgrammaCorso classId={classId} onCambio={() => void aggiornaSenzaSchermataDiCaricamento()} />
        </div>
      </details>

      {/* Tabs — controllate, così lo stato vuoto dei compiti può portare
          alle Lezioni con un clic invece di descriverle a parole. */}
      <Tabs id="schede-classe" className="scroll-mt-20" value={scheda} onValueChange={setScheda}>
        {/* Al telefono le cinque schede non ci stanno: scorrono invece di
            spingere la pagina di lato (controllo del 28/09/2026). */}
        <TabsList className="max-w-full overflow-x-auto justify-start">
          <TabsTrigger value="compiti">{t("Compiti ({n})", { n: assignments.length })}</TabsTrigger>
          <TabsTrigger value="lezioni">{t("Mani delle lezioni")}</TabsTrigger>
          <TabsTrigger value="allievi">{t("Allievi ({n})", { n: members.length })}</TabsTrigger>
          <TabsTrigger value="classifica">{t("Classifica")}</TabsTrigger>
          <TabsTrigger value="chat">{t("Chat")}</TabsTrigger>
        </TabsList>

        {/* Compiti */}
        <TabsContent value="compiti" className="mt-4">
          {/*
            LA STRADA PIÙ CORTA PER IL PRIMO COMPITO.

            Il testo diceva «crea il primo selezionando le smazzate dal
            catalogo», che è la strada LUNGA: titolo, filtri, mani scelte una
            per una. Quella corta esiste già — nella scheda Lezioni una
            lezione si assegna intera con un clic, mani comprese — e
            dall'elenco vuoto non si vedeva. Un insegnante al primo giorno
            ha preso la strada lunga, si è fermato al pulsante spento e ha
            scritto «c'è qualcosa che sbaglio».
          */}
          {assignments.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-muted-foreground">
                {t("Nessun compito ancora.")}
              </p>
              <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
                {t("Due modi per dare da giocare alla classe. «Mani di una lezione»: un tocco e gli allievi trovano come compito tutte le smazzate di una lezione del corso. «Nuovo compito»: le smazzate del programma o le mani che scegli tu.")}
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Button onClick={() => setScheda("lezioni")}>
                  {t("Mani di una lezione")}
                </Button>
                <Link href={`/istruttori/${classId}/nuovo-compito`}>
                  <Button variant="outline">{t("Nuovo compito")}</Button>
                </Link>
                <Link href={`/istruttori/${classId}/materiali`}>
                  <Button variant="outline">{t("Materiali e orari di uscita")}</Button>
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <Link href={`/istruttori/${classId}/nuovo-compito`}>
                  <Button variant="outline">{t("Nuovo compito")}</Button>
                </Link>
                <Button variant="outline" onClick={() => setScheda("lezioni")}>
                  {t("Mani di una lezione")}
                </Button>
                <Link href={`/istruttori/${classId}/materiali`}>
                  <Button variant="outline">{t("Materiali e orari di uscita")}</Button>
                </Link>
                <CopiaClasseIn classId={classId} />
              </div>
              {assignments.map((a) => (
                <Link key={a.id} href={`/istruttori/${classId}/compito/${a.id}`} className="block">
                  <Card className="transition-shadow hover:shadow-lg">
                    <CardHeader>
                      <div className="flex items-start justify-between gap-2">
                        <CardTitle className="text-lg">{a.title}</CardTitle>
                        {a.mode === "live" && <Badge>{t("Live")}</Badge>}
                      </div>
                      <CardDescription>
                        {a.smazzata_ids.length === 0 && a.esercizio_ids.length > 0
                          ? t("{n} domande", { n: a.esercizio_ids.length })
                          : `${a.smazzata_ids.length} ${a.smazzata_ids.length === 1 ? t("mano") : t("mani")}`}
                        {a.due_date && ` ${t("· scadenza {n}", { n: new Date(a.due_date).toLocaleDateString(locale) })}`}
                      </CardDescription>
                    </CardHeader>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Allievi */}
        <TabsContent value="allievi" className="mt-4">
          {members.length + inAttesa.length > 0 && (
            <div className="mb-3">
              <ElencoAllieviEsporta
                titolo={`${t("Allievi")} · ${classRoom.name}`}
                righe={[...members, ...inAttesa].map((m) => ({
                  nome: m.display_name ?? t("Allievo senza nome"),
                  classe: classRoom.name,
                  stato: m.status === "pending" ? t("in attesa") : t("iscritto"),
                  iscrittoIl: new Date(m.joined_at).toLocaleDateString(locale),
                  note: m.turno ? t("Turno: {turno}", { turno: m.turno }) : undefined,
                  compitiSvolti: svolti.get(m.student_id) ?? 0,
                  compitiAssegnati: assignments.length,
                }))}
              />
            </div>
          )}
          {members.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              {t("Nessun allievo iscritto. Condividi il codice invito per farli entrare.")}
            </p>
          ) : (
            <>
            {/* Lo stesso corso al pomeriggio e alla sera: chi aspettarsi in ciascun turno. */}
            {turni.length > 0 && (
              <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label={t("Turni")}>
                {[
                  { filtro: null as string | null, etichetta: t("Tutti ({n})", { n: members.length }) },
                  ...turni.map((c) => ({ filtro: c.turno as string | null, etichetta: `${c.turno} (${c.allievi})` })),
                  { filtro: "", etichetta: t("Senza turno ({n})", { n: members.filter((m) => nelTurno(m.turno, "")).length }) },
                ].map((f) => (
                  <Button
                    key={f.filtro ?? "tutti"}
                    size="sm"
                    variant={filtroTurno === f.filtro ? "default" : "outline"}
                    aria-pressed={filtroTurno === f.filtro}
                    onClick={() => setFiltroTurno(f.filtro)}
                  >
                    {f.etichetta}
                  </Button>
                ))}
              </div>
            )}
            <div className="divide-y divide-border rounded-lg border border-border">
              {membriVisti.map((m) => (
                <RigaAllievo
                  key={m.student_id}
                  classId={classId}
                  membro={m}
                  omonimi={
                    doppi.has(m.student_id)
                      ? members.filter(
                          (o) =>
                            o.student_id !== m.student_id &&
                            (o.display_name ?? "").trim().toLocaleLowerCase("it") === (m.display_name ?? "").trim().toLocaleLowerCase("it"),
                        )
                      : []
                  }
                  onRinominato={rinominato}
                  proposteTurno={proposteTurno(members)}
                  onTurno={turnoCambiato}
                  onTolto={tolto}
                />
              ))}
            </div>
            </>
          )}
        </TabsContent>

        {/* Le revisioni chiuse, dove l'insegnante guarda per prima cosa. */}
        <RevisioniDaAprire classId={classId} />

        {/* Chi ha detto «vengo»: serve la sera prima, per comporre i tavoli. */}
        <ElencoAdesioni classId={classId} membri={detail.members} onCreaCorso={() => void creaCorsoDaLezioneZero()} />

        {/* Lezioni: assegnare in blocco */}
        <TabsContent value="lezioni" className="mt-4">
          <p className="mb-4 text-sm text-muted-foreground">
            {t("Qui si assegnano come compito le smazzate di una lezione del corso: un tocco su «Assegna» e la classe le trova tutte da giocare. Non manda la teoria né le dispense, solo le mani. Per scegliere tu le mani una per una c'è «Nuovo compito».")}
          </p>
          <AssegnaLezioni classId={classId} onCambiato={() => void aggiornaSenzaSchermataDiCaricamento()} />
        </TabsContent>

        {/* Classifica */}
        <TabsContent value="classifica" className="mt-4">
          <ClassLeaderboard classId={classId} nomi={new Map(members.map((m) => [m.student_id, m.display_name ?? ""]))} />
        </TabsContent>

        {/* Chat */}
        <TabsContent value="chat" className="mt-4">
          <ClassChat classId={classId} moderatore />
        </TabsContent>
      </Tabs>

      {/* Gli strumenti per la lezione, dentro la classe: si usano per QUESTA
          classe, e cercarli nel portale generale voleva dire uscire e
          rientrare. */}
      <section className="mb-8 mt-10" aria-labelledby="strumenti-classe">
        <h2 id="strumenti-classe" className="mb-3 font-display text-2xl font-bold">
          {t("Strumenti per la lezione")}
        </h2>
        <StrumentiLezione />
      </section>

      {/* GESTIONE CLASSE: quello che si imposta una volta e si ritocca di rado. */}
      <h2 className="mb-4 mt-10 font-display text-2xl font-bold">{t("Gestione classe")}</h2>

      {/* Invite code panel */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="text-lg">{t("Codice invito")}</CardTitle>
          <CardDescription>
            {t("Condividilo con gli allievi: lo inseriscono nella sezione “Le mie classi”.")}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <button
            onClick={copyCode}
            className="rounded-lg bg-muted px-4 py-2 font-mono text-2xl font-bold tracking-[0.3em] transition-colors hover:bg-muted/70"
            title={t("Copia")}
          >
            {classRoom.invite_code}
          </button>
          <span className="text-xs text-muted-foreground">
            {copiaFallita
              ? t("Non è riuscita: leggilo e trascrivilo a mano.")
              : copied
                ? t("Copiato ✓")
                : t("Tocca per copiare")}
          </span>
          {!classRoom.invite_active && (
            <Badge variant="outline">{t("Iscrizioni chiuse")}</Badge>
          )}
        </CardContent>
        <CardFooter className="flex-wrap gap-2">
          {/*
            Il gruppo della classe su WhatsApp esiste già e gli allievi lo
            leggono: un indirizzo `wa.me` con il testo pronto è tutto quello
            che serve per usarlo, senza servizi esterni né permessi.
          */}
          <MandaMessaggio
            testo={invitoClasse(classRoom.name, classRoom.invite_code)}
            oggetto={t("Il corso «{nome}» su BridgeLab", { nome: classRoom.name })}
            etichetta={t("Manda l'invito")}
          />
          <Button variant="outline" size="sm" onClick={handleRegenerate} disabled={busy}>
            {t("Rigenera codice")}
          </Button>
          <Button variant="outline" size="sm" onClick={handleToggleActive} disabled={busy}>
            {classRoom.invite_active ? t("Chiudi iscrizioni") : t("Riapri iscrizioni")}
          </Button>
        </CardFooter>
      </Card>

      {/* Chi insegna: il corso tenuto da più istruttori */}
      <InsegnantiClasse
        classId={classId}
        onRuolo={setTitolare}
        onUscito={() => {
          void useClassesStore.getState().refreshMyClasses();
          router.replace("/istruttori");
        }}
      />

      {/* Chi entra, e quando */}
      <details className="group mb-6 rounded-xl border border-border bg-card">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-6 py-4 font-semibold">
          {t("Impostazioni della classe")}
          <span className="text-sm font-normal text-muted-foreground group-open:hidden">
            {t("Iscrizioni, cosa vedono gli allievi, date, video, stato")}
          </span>
        </summary>
      <Card className="border-0 shadow-none">
        <CardHeader>
          <CardTitle className="text-lg">{t("Chi può entrare")}</CardTitle>
          <CardDescription>
            {t("Il codice da solo non basta se chiedi di approvare le iscrizioni.")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <label className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4"
              checked={!classRoom.approvazione_automatica}
              disabled={busy}
              onChange={(e) =>
                void cambiaImpostazione({ approvazione_automatica: !e.target.checked })
              }
            />
            <span>
              <span className="font-medium">{t("Approvo io ogni iscrizione")}</span>
              <span className="block text-xs text-muted-foreground">
                {classRoom.approvazione_automatica
                  ? t("Adesso chiunque abbia il codice entra subito.")
                  : t("Le richieste ti arrivano qui sotto e la classe non si vede finché non approvi.")}
              </span>
            </span>
          </label>

          <div className="space-y-1.5">
            <label htmlFor="scadenza-codice" className="text-sm font-medium">
              {t("Il codice scade il")}
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                id="scadenza-codice"
                type="date"
                disabled={busy}
                value={scadenza ? scadenza.toISOString().slice(0, 10) : ""}
                onChange={(e) =>
                  void cambiaImpostazione({
                    invite_expires_at: e.target.value
                      ? new Date(`${e.target.value}T23:59:59`).toISOString()
                      : null,
                  })
                }
                className="rounded-md border border-border bg-background px-3 py-2 text-sm"
              />
              {scadenza && (
                <Badge variant={scaduto ? "destructive" : "secondary"}>
                  {scaduto ? t("Scaduto") : t("Valido fino al {n}", { n: scadenza.toLocaleDateString(locale) })}
                </Badge>
              )}
              <span className="text-xs text-muted-foreground">
                {t("Vuoto = non scade.")}
              </span>
            </div>
          </div>

          <label className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4"
              checked={classRoom.risultati_nominativi}
              disabled={busy}
              onChange={(e) =>
                void cambiaImpostazione({ risultati_nominativi: e.target.checked })
              }
            />
            <span>
              <span className="font-medium">{t("Nel confronto si vedono i nomi")}</span>
              <span className="block text-xs text-muted-foreground">
                {classRoom.risultati_nominativi
                  ? t("Ogni allievo vede chi ha mantenuto e chi no.")
                  : t("Ognuno vede come è andata agli altri, ma senza nomi. È il modo in cui il confronto resta un aiuto invece che una classifica.")}
              </span>
            </span>
          </label>

          <label className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              className="mt-1 h-4 w-4"
              disabled={busy}
              checked={classRoom.posti_liberi ?? true}
              onChange={(e) => void cambiaImpostazione({ posti_liberi: e.target.checked })}
            />
            <span>
              <span className="font-medium">{t("Al tavolo gli allievi si siedono da soli")}</span>
              <span className="block text-xs text-muted-foreground">
                {classRoom.posti_liberi ?? true
                  ? t("Ognuno sceglie un posto libero; tu puoi comunque spostare chiunque.")
                  : t("I posti li assegni tu dal tavolo o dall'aula: gli allievi aspettano di essere fatti sedere.")}
              </span>
            </span>
          </label>

          {/*
            IL RUBINETTO.
            Sta qui, nelle impostazioni della classe, e non in una schermata a
            parte: l'insegnante lo muove a fine lezione mentre chiude la sala,
            dal telefono, e deve trovarlo dov'è già andato per il resto.
          */}
          <div className="space-y-2 border-t border-border pt-4">
            <p className="text-sm font-medium">{t("Quanto portale vedono i tuoi allievi")}</p>
            <Rubinetto
              accessoLibero={classRoom.accesso_libero}
              permessi={classRoom.permessi}
              busy={busy}
              onCambia={(campi) => void cambiaImpostazione(campi)}
            />
          </div>

          {/* Come si riconosce questa classe nell'elenco. Con più corsi aperti
              insieme, il nome da solo non basta: vedi `etichetta-classe.ts`. */}
          {/*
            Il messaggio dell'insegnante, in cima alla pagina della classe e
            alla home dell'allievo (`BenvenutoCorso`). È la descrizione della
            classe: c'era già, ma si scriveva solo alla creazione e non si
            capiva a chi andasse (Trevissoi, 02/11/2026).
          */}
          <div className="space-y-1.5 border-t border-border pt-4">
            <label htmlFor="benvenuto" className="text-sm font-medium">{t("Messaggio di benvenuto per gli allievi")}</label>
            <textarea
              id="benvenuto"
              defaultValue={classRoom.description ?? ""}
              placeholder={t("Per esempio: ci vediamo ogni martedì alle 20.30. Portate un quaderno!")}
              maxLength={600}
              rows={3}
              disabled={busy}
              onBlur={(e) => {
                const v = e.target.value.trim();
                if (v !== (classRoom.description ?? "")) void cambiaImpostazione({ description: v || null });
              }}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
            <p className="text-xs text-muted-foreground">
              {t("Lo leggono gli allievi in cima alla pagina della classe e nella loro home, sotto il benvenuto al corso.")}
            </p>
          </div>
          <div className="grid gap-3 border-t border-border pt-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label htmlFor="livello" className="text-sm font-medium">{t("Livello")}</label>
              <input
                id="livello"
                type="text"
                defaultValue={classRoom.livello ?? ""}
                placeholder={t("Primo livello, Approfondimento…")}
                maxLength={60}
                disabled={busy}
                onBlur={(e) => {
                  const v = e.target.value.trim();
                  if (v !== (classRoom.livello ?? "")) void cambiaImpostazione({ livello: v || null });
                }}
                className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="inizio-corso" className="text-sm font-medium">{t("Prima lezione")}</label>
              <input
                id="inizio-corso"
                type="date"
                defaultValue={classRoom.inizio_corso ?? ""}
                disabled={busy}
                onBlur={(e) => {
                  const v = e.target.value;
                  if (v !== (classRoom.inizio_corso ?? "")) void cambiaImpostazione({ inizio_corso: v || null });
                }}
                className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="fine-corso" className="text-sm font-medium">{t("Ultima lezione")}</label>
              <input
                id="fine-corso"
                type="date"
                defaultValue={classRoom.fine_corso ?? ""}
                disabled={busy}
                onBlur={(e) => {
                  const v = e.target.value;
                  if (v !== (classRoom.fine_corso ?? "")) void cambiaImpostazione({ fine_corso: v || null });
                }}
                className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm"
              />
            </div>
          </div>

          {/*
            LA TELECAMERA AL TAVOLO, e l'interruttore è dell'insegnante.
            Il video fra persone è la funzione più delicata del portale — ci
            sono principianti over 60 e, nei corsi giovani, dei minorenni — e la
            responsabilità di chi sta in quella stanza è sua. Acceso questo, ogni
            allievo resta padrone della propria telecamera: nessuno viene
            inquadrato senza aver toccato un pulsante.
          */}
          <label className="flex items-start gap-3 border-t border-border pt-4 text-sm">
            <input
              type="checkbox"
              className="mt-0.5 h-5 w-5 accent-primary"
              checked={classRoom.video_tavolo}
              disabled={busy}
              onChange={(e) => void cambiaImpostazione({ video_tavolo: e.target.checked })}
            />
            <span>
              <span className="font-medium">{t("Telecamera al tavolo")}</span>
              <span className="block text-xs text-muted-foreground">
                {classRoom.video_tavolo
                  ? t("Chi è seduto a un tavolo può accendere la propria telecamera e vedere i compagni di quel tavolo. Niente passa dai nostri server e niente viene registrato.")
                  : t("Spenta. Accendendola, ogni allievo potrà decidere se farsi vedere dai compagni del suo tavolo — nessuno viene inquadrato senza toccare un pulsante.")}
              </span>
            </span>
          </label>

          <div className="space-y-1.5">
            <label htmlFor="link-video" className="text-sm font-medium">
              {t("Stanza di videoconferenza")}
            </label>
            <input
              id="link-video"
              type="url"
              defaultValue={classRoom.link_video ?? ""}
              placeholder={t("https://meet.google.com/… oppure Zoom")}
              disabled={busy}
              onBlur={(e) => {
                const v = e.target.value.trim();
                if (v !== (classRoom.link_video ?? "")) {
                  void cambiaImpostazione({ link_video: v || null });
                }
              }}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            />
            <p className="text-xs text-muted-foreground">
              {t("Compare all'allievo accanto al materiale, e finisce da solo nel messaggio da mandare sul gruppo.")}
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="stato-classe" className="text-sm font-medium">
              {t("Stato della classe")}
            </label>
            <select
              id="stato-classe"
              value={classRoom.stato}
              disabled={busy}
              onChange={(e) => void cambiaImpostazione({ stato: e.target.value as StatoClasse })}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm sm:w-auto"
            >
              <option value="bozza">{t("Bozza — la sto preparando, non si entra")}</option>
              <option value="aperta">{t("Aperta — si entra e si lavora")}</option>
              <option value="chiusa">{t("Chiusa — niente nuovi iscritti, chi c’è continua")}</option>
              <option value="archiviata">{t("Archiviata — corso finito, agli allievi si apre tutto il portale")}</option>
            </select>
            <p className="text-xs text-muted-foreground">
              {t("Chiudere e archiviare non cancella niente: allievi, compiti e risultati restano tutti.")}
            </p>
          </div>
        </CardContent>
      </Card>
      </details>

      {/* L'ingresso in aula, senza registrazione */}
      <div className="mb-6">
        <IngressoAula classId={classId} />
      </div>

      {/* Eliminare è l'ultima cosa della pagina, e chiede il nome per esteso. Solo a chi l'ha creata. */}
      {titolare && (
      <div className="mb-6 rounded-xl border border-destructive/30 p-6">
        <p className="font-semibold">{t("Elimina la classe")}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("Spariscono iscrizioni, compiti, chat, tavoli ed elenco allievi, e non si recuperano. Per un corso finito è meglio «Archiviata», nelle impostazioni: non perde niente.")}
        </p>
        <Button
          variant="outline"
          className="mt-4 text-destructive"
          disabled={busy}
          onClick={() => {
            setNomeScritto("");
            setEliminazione("avviso");
          }}
        >
          {t("Elimina la classe")}
        </Button>
      </div>
      )}

      <Dialog open={eliminazione !== null} onOpenChange={(aperta) => !aperta && setEliminazione(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-destructive">⚠️ {t("Eliminare la classe «{nome}»?", { nome: classRoom.name })}</DialogTitle>
          </DialogHeader>
          {eliminazione === "avviso" ? (
            <>
              <div className="rounded-xl border-2 border-destructive bg-destructive/10 p-4 text-base font-semibold text-destructive">
                {t("Spariscono per sempre iscrizioni, compiti, risultati, chat, tavoli ed elenco allievi. Non si possono recuperare.")}
              </div>
              <p className="text-sm text-muted-foreground">
                {t("Se il corso è finito, è meglio archiviarla dalle impostazioni della classe: resta tutto consultabile.")}
              </p>
              <DialogFooter className="gap-2">
                <Button onClick={() => setEliminazione(null)}>{t("Annulla")}</Button>
                <Button variant="outline" className="text-destructive" onClick={() => setEliminazione("nome")}>
                  {t("Ho capito, continua")}
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <label className="text-sm font-medium">
                {t("Per confermare scrivi il nome della classe: {nome}", { nome: classRoom.name })}
              </label>
              <input
                value={nomeScritto}
                onChange={(e) => setNomeScritto(e.target.value)}
                autoComplete="off"
                autoFocus
                className="h-10 w-full rounded-lg border border-destructive/50 bg-card px-3 text-sm"
              />
              <DialogFooter className="gap-2">
                <Button onClick={() => setEliminazione(null)}>{t("Annulla")}</Button>
                <Button
                  variant="outline"
                  className="text-destructive"
                  disabled={busy || nomeScritto.trim() !== classRoom.name.trim()}
                  onClick={() => void elimina()}
                >
                  {t("Elimina definitivamente")}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
