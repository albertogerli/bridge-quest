"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "@/components/link";
import { Printer, Upload, UserMinus, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BricioleClasse } from "@/components/istruttori/briciole-classe";
import { createClient } from "@/lib/supabase/client";
import { segnalaSalvoRete } from "@/lib/report-error";
import {
  componiAllievi,
  ETICHETTE_CAMPO,
  leggiCsv,
  nomeCompleto,
  proponiCampo,
  type Allievo,
  type Campo,
  type FoglioLetto,
} from "@/lib/import-allievi";
import { useT } from "@/contexts/traduzioni-provider";
import { TestataPagina } from "@/components/testata-pagina";
import { NOME_POSTO } from "@/lib/nome-posto";
import { ClasseNonTrovata, getClassDetail } from "@/lib/instructors";

interface Riga {
  id: string;
  nome: string;
  presente: boolean;
  tavolo: number | null;
  posto: string | null;
}

const POSTI = ["Nord", "Est", "Sud", "Ovest"];

/**
 * L'elenco degli allievi e la formazione dei tavoli.
 *
 * ----------------------------------------------------------------------------
 * SI SALVANO SOLO I NOMI, E NON È UNA SEMPLIFICAZIONE
 * ----------------------------------------------------------------------------
 *
 * Il foglio dell'insegnante ha quasi sempre anche email e telefono, e questa
 * pagina li LEGGE — servono a far riconoscere le colonne e a far vedere
 * l'anteprima giusta — ma non li scrive da nessuna parte. Sono dati personali
 * di persone che non hanno un account e non hanno acconsentito a niente: è lo
 * stesso nodo che tiene ferma la Lezione Zero, e conservarli qui perché
 * «tanto c'erano nel file» sarebbe il modo classico di aggirare una decisione
 * invece di prenderla.
 *
 * Per l'aula il nome basta: serve a dire «Maria, tu a Nord» e a stampare il
 * tagliando. Quando la base giuridica sarà definita si aggiungono due colonne.
 *
 * ----------------------------------------------------------------------------
 * L'ASSENTE SI TOGLIE, NON SI CANCELLA
 * ----------------------------------------------------------------------------
 *
 * Chi manca resta nell'elenco con la spunta tolta: alla lezione dopo torna, e
 * ricomporre i tavoli da zero ogni settimana è il motivo per cui una funzione
 * del genere si smette di usare.
 */
export default function AllieviPage({
  params,
}: {
  params: Promise<{ classId: string }>;
}) {
  const t = useT();
  const { classId } = use(params);
  const [righe, setRighe] = useState<Riga[]>([]);
  const [caricando, setCaricando] = useState(true);
  const [foglio, setFoglio] = useState<FoglioLetto | null>(null);
  const [mappa, setMappa] = useState<Campo[]>([]);
  const [anteprima, setAnteprima] = useState<Allievo[]>([]);
  const [messaggio, setMessaggio] = useState("");
  /**
   * Gli iscritti al portale. Sono un elenco diverso da quello caricato da
   * Excel — che contiene anche chi il portale non lo usa — e la pagina diceva
   * «Nessun allievo» con un iscritto in classe (controllo esterno,
   * 28/09/2026). Ora li si vede e li si aggiunge con un tocco.
   */
  const [iscritti, setIscritti] = useState<string[]>([]);
  useEffect(() => {
    let vivo = true;
    getClassDetail(classId)
      .then((d) => {
        if (vivo) setIscritti(d.members.filter((m) => m.status === "active").map((m) => m.display_name ?? "").filter(Boolean));
      })
      .catch((err) => { if (!(err instanceof ClasseNonTrovata)) segnalaSalvoRete("allievi:iscritti", err); });
    return () => { vivo = false; };
  }, [classId]);

  const ricarica = useCallback(async () => {
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("elenco_allievi")
        .select("id, nome, presente, tavolo, posto")
        .eq("class_id", classId)
        .order("tavolo", { ascending: true, nullsFirst: false })
        .order("nome", { ascending: true });
      if (error) throw error;
      setRighe((data ?? []) as Riga[]);
    } catch (err) {
      segnalaSalvoRete("allievi:elenco", err);
    } finally {
      setCaricando(false);
    }
  }, [classId]);

  useEffect(() => {
    void ricarica();
  }, [ricarica]);

  async function apriFile(file: File) {
    const testo = await file.text();
    const f = leggiCsv(testo);
    const m = f.intestazioni.map(proponiCampo);
    setFoglio(f);
    setMappa(m);
    setAnteprima(componiAllievi(f, m));
    setMessaggio("");
  }

  function aggiornaMappa(i: number, c: Campo) {
    const m = [...mappa];
    m[i] = c;
    setMappa(m);
    if (foglio) setAnteprima(componiAllievi(foglio, m));
  }

  async function conferma() {
    try {
      const supabase = createClient();
      const nuovi = anteprima
        .map((a) => nomeCompleto(a))
        .filter(Boolean)
        .map((nome) => ({ class_id: classId, nome }));
      if (nuovi.length === 0) return;
      const { error } = await supabase.from("elenco_allievi").insert(nuovi);
      if (error) throw error;
      setMessaggio(t("Aggiunti {n} allievi.", { n: nuovi.length }));
      setFoglio(null);
      setAnteprima([]);
      await ricarica();
    } catch (err) {
      // «new row violates row-level security policy» su una classe tua vuol
      // dire una cosa sola: la richiesta è partita SENZA la tua sessione, e
      // per il database eri nessuno. Visto il 28/09/2026 da un insegnante al
      // primo giorno; provato con la sua identità, l'inserimento passa. Il
      // messaggio generico «non sono riuscito» lasciava pensare a un guasto
      // o a un errore suo, e non diceva la sola cosa da fare.
      //
      // La causa vera, quel giorno, non era la sessione scaduta: l'insegnante
      // aveva provato il proprio link dell'aula ed era diventato un ospite
      // (vedi `aula-sessione.ts`). Il messaggio nomina entrambe le strade.
      if (/row-level security/i.test(String((err as { message?: string })?.message ?? ""))) {
        setMessaggio(t("Il sito non ti riconosce come insegnante di questa classe. Succede se in questo browser hai aperto il link dell'aula e sei entrato come ospite, o se la sessione è scaduta: esci, rientra con il tuo account e riprova."));
        segnalaSalvoRete("allievi:importa-sessione", err);
        return;
      }
      segnalaSalvoRete("allievi:importa", err);
      setMessaggio(t("Non sono riuscito a importarli."));
    }
  }

  /**
   * Aggiungere, correggere e togliere a mano, dopo il primo caricamento dal
   * file: l'elenco di una classe cambia durante il corso (Trevissoi, ottobre
   * 2026). Di ogni allievo resta solo il nome, come per l'importazione.
   */
  const [inModifica, setInModifica] = useState<string | null>(null);
  const [nuovoNome, setNuovoNome] = useState("");
  async function aggiungiAMano() {
    const nome = nuovoNome.trim();
    if (!nome) return;
    const { error } = await createClient().from("elenco_allievi").insert({ class_id: classId, nome, presente: true });
    if (error) {
      segnalaSalvoRete("allievi:aggiungi", error);
      setMessaggio(t("Non sono riuscito ad aggiungerlo."));
      return;
    }
    setNuovoNome("");
    await ricarica();
  }
  async function togli(r: Riga) {
    if (!confirm(t("Togliere {nome} dall'elenco?", { nome: r.nome }))) return;
    const { error } = await createClient().from("elenco_allievi").delete().eq("id", r.id);
    if (error) {
      segnalaSalvoRete("allievi:togli", error);
      setMessaggio(t("Non sono riuscito a toglierlo."));
      return;
    }
    await ricarica();
  }

  async function aggiorna(id: string, campi: Partial<Riga>) {
    const supabase = createClient();
    const { error } = await supabase.from("elenco_allievi").update(campi).eq("id", id);
    if (error) {
      segnalaSalvoRete("allievi:aggiorna", error);
      setMessaggio(t("Non sono riuscito a salvare la modifica."));
    }
    await ricarica();
  }

  /**
   * Distribuisce i presenti sui tavoli, quattro per tavolo.
   *
   * Non mescola: rispetta l'ordine in cui sono nell'elenco, che è quello in cui
   * l'insegnante li ha messi. Chi vuole tavoli diversi cambia l'ordine o
   * sposta a mano — un sorteggio che rifà tutto a ogni clic è un sorteggio che
   * non si usa due volte.
   */
  async function componiTavoli() {
    const presenti = righe.filter((r) => r.presente);
    const supabase = createClient();
    await Promise.all(
      presenti.map((r, i) =>
        supabase
          .from("elenco_allievi")
          .update({ tavolo: Math.floor(i / 4) + 1, posto: POSTI[i % 4] })
          .eq("id", r.id),
      ),
    );
    await ricarica();
  }

  const presenti = righe.filter((r) => r.presente);
  const tavoli = [...new Set(presenti.map((r) => r.tavolo).filter((t): t is number => t !== null))];

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <div className="print:hidden">
        <BricioleClasse classId={classId} pagina={"Allievi e tavoli"} />
        <TestataPagina compatta titolo={t("Allievi e tavoli")} gettone="amici" fondo="quadri" className="mb-5" sotto={
          <>{t("Carica il tuo elenco da Excel — salvato come CSV — e componi i tavoli. Di ogni allievo conserviamo")}{" "}<strong>{t("solo il nome")}</strong>{t(": email e telefono restano nel tuo file.")}</>
        } />

        {!foglio ? (
          <label className="mb-6 flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-border p-4 hover:bg-muted/40">
            <Upload className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
            <span className="text-sm">
              <span className="font-medium">{t("Scegli un file CSV")}</span>
              <span className="block text-xs text-muted-foreground">
                {t("In Excel: File → Salva con nome → CSV. Il separatore lo riconosciamo da soli.")}
              </span>
            </span>
            <input
              type="file"
              accept=".csv,text/csv,text/plain"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void apriFile(f);
              }}
            />
          </label>
        ) : (
          <div className="mb-6 rounded-xl border border-border p-4">
            <p className="mb-3 text-sm font-semibold">{t("Che cosa c’è in ogni colonna?")}</p>
            <div className="mb-4 space-y-2">
              {foglio.intestazioni.map((h, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="w-40 shrink-0 truncate text-sm text-muted-foreground">
                    {h || t("Colonna {n}", { n: i + 1 })}
                  </span>
                  <select
                    value={mappa[i]}
                    onChange={(e) => aggiornaMappa(i, e.target.value as Campo)}
                    className="rounded-md border border-border bg-background px-2 py-1 text-sm"
                  >
                    {(Object.keys(ETICHETTE_CAMPO) as Campo[]).map((c) => (
                      <option key={c} value={c}>
                        {ETICHETTE_CAMPO[c]}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            <p className="mb-2 text-sm font-semibold">
              {t("Anteprima ({n} {m})", { n: anteprima.length, m: anteprima.length === 1 ? t("allievo") : t("allievi") })}
            </p>
            <ul className="mb-4 max-h-40 space-y-0.5 overflow-y-auto text-sm">
              {anteprima.slice(0, 30).map((a, i) => (
                <li key={i} className="truncate">
                  {nomeCompleto(a)}
                  {(a.email || a.telefono) && (
                    <span className="ml-2 text-xs text-muted-foreground">
                      {t("({n} — non verrà salvato)", { n: [a.email, a.telefono].filter(Boolean).join(" · ") })}
                    </span>
                  )}
                </li>
              ))}
            </ul>

            <div className="flex gap-2">
              <Button onClick={() => void conferma()} disabled={anteprima.length === 0}>
                {t("Importa {n} allievi", { n: anteprima.length })}
              </Button>
              <Button variant="outline" onClick={() => setFoglio(null)}>
                {t("Annulla")}
              </Button>
            </div>
          </div>
        )}

        {messaggio && <p className="mb-4 text-sm text-primary">{t(messaggio)}</p>}

        {righe.length > 0 && (
          <div className="mb-4 flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => void componiTavoli()}>
              {t("Componi i tavoli")} ({t("{n} presenti", { n: presenti.length })})
            </Button>
            <Link href={`/istruttori/${classId}/tagliandi`}>
              <Button variant="outline">
                <Printer className="mr-1.5 h-4 w-4" aria-hidden="true" />
                {t("Stampa i tagliandi")}
              </Button>
            </Link>
          </div>
        )}
      </div>

      {/*
        GLI ISCRITTI, PER NOME, IN CIMA. La pagina mostrava solo l'elenco per i
        tavoli (quello del file Excel) e degli iscritti al portale diceva
        soltanto quanti mancavano: l'insegnante cercava i suoi allievi e non li
        trovava (Trevissoi, feedback 5).
      */}
      {iscritti.length > 0 && (
        <section className="mb-4 rounded-xl border border-border bg-card p-3" aria-labelledby="iscritti-classe">
          <h2 id="iscritti-classe" className="mb-2 text-sm font-semibold">
            {t("Iscritti alla classe ({n})", { n: iscritti.length })}
          </h2>
          <ul className="flex flex-wrap gap-1.5">
            {iscritti.map((nome) => (
              <li key={nome} className="rounded-full bg-muted px-2.5 py-1 text-sm">{nome}</li>
            ))}
          </ul>
        </section>
      )}

      {(() => {
        const giaDentro = new Set(righe.map((r) => r.nome.trim().toLowerCase()));
        const mancanti = iscritti.filter((n) => !giaDentro.has(n.trim().toLowerCase()));
        if (caricando || mancanti.length === 0) return null;
        return (
          <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-3 text-sm">
            <span>
              {mancanti.length === 1
                ? t("1 iscritto al portale non è nell'elenco.")
                : t("{n} iscritti al portale non sono nell'elenco.", { n: mancanti.length })}
            </span>
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                const supabase = createClient();
                const { error } = await supabase
                  .from("elenco_allievi")
                  .insert(mancanti.map((nome) => ({ class_id: classId, nome })));
                if (error) {
                  segnalaSalvoRete("allievi:aggiungi-iscritti", error);
                  setMessaggio(t("Non sono riuscito ad aggiungerli."));
                  return;
                }
                await ricarica();
              }}
            >
              {t("Aggiungi gli iscritti al portale")}
            </Button>
          </div>
        );
      })()}

      <form
        className="mb-4 flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void aggiungiAMano();
        }}
      >
        <input
          value={nuovoNome}
          onChange={(e) => setNuovoNome(e.target.value)}
          placeholder={t("Nome e cognome")}
          aria-label={t("Aggiungi un allievo a mano")}
          className="h-10 min-w-0 flex-1 rounded-lg border border-border bg-card px-3 text-sm"
        />
        <Button type="submit" variant="outline" disabled={!nuovoNome.trim()}>
          {t("Aggiungi a mano")}
        </Button>
      </form>

      {caricando ? (
        <div className="h-24 animate-pulse rounded-xl bg-muted" />
      ) : righe.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          {iscritti.length > 0
            ? t("L'elenco per i tavoli è vuoto: aggiungi gli iscritti qui sopra, o carica il tuo file.")
            : t("Nessun allievo nell’elenco. Carica il tuo file o aggiungili a mano.")}
        </p>
      ) : tavoli.length > 0 ? (
        <div className="space-y-4">
          {tavoli.map((numero) => (
            <div key={numero} className="rounded-xl border border-border p-3">
              <p className="mb-2 text-sm font-bold">{t("Tavolo {n}", { n: numero })}</p>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {presenti
                  .filter((r) => r.tavolo === numero)
                  .map((r) => (
                    <div key={r.id} className="flex items-center gap-2 text-sm">
                      <span className="w-14 shrink-0 text-xs text-muted-foreground">{r.posto && t(NOME_POSTO[r.posto] ?? r.posto)}</span>
                      <span className="min-w-0 flex-1 truncate">{r.nome}</span>
                      <button
                        onClick={() => void aggiorna(r.id, { presente: false, tavolo: null, posto: null })}
                        aria-label={t("Segna {n} assente", { n: r.nome })}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <UserMinus className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          ))}
          {righe.some((r) => !r.presente) && (
            <div className="rounded-xl border border-dashed border-border p-3">
              <p className="mb-2 text-sm font-semibold text-muted-foreground">{t("Assenti")}</p>
              <div className="flex flex-wrap gap-1.5">
                {righe
                  .filter((r) => !r.presente)
                  .map((r) => (
                    <button
                      key={r.id}
                      onClick={() => void aggiorna(r.id, { presente: true })}
                      className="flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-sm hover:bg-muted/70"
                    >
                      <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                      {r.nome}
                    </button>
                  ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="divide-y divide-border rounded-xl border border-border">
          {righe.map((r) => (
            <div key={r.id} className="flex items-center gap-2 px-4 py-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4"
                checked={r.presente}
                aria-label={t("Presente")}
                onChange={(e) => void aggiorna(r.id, { presente: e.target.checked })}
              />
              {inModifica === r.id ? (
                <input
                  autoFocus
                  defaultValue={r.nome}
                  aria-label={t("Nome")}
                  className="h-8 min-w-0 flex-1 rounded-md border border-border bg-card px-2"
                  onBlur={(e) => {
                    const nuovo = e.target.value.trim();
                    setInModifica(null);
                    if (nuovo && nuovo !== r.nome) void aggiorna(r.id, { nome: nuovo });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                    if (e.key === "Escape") setInModifica(null);
                  }}
                />
              ) : (
                <span className="min-w-0 flex-1 truncate">{r.nome}</span>
              )}
              <button type="button" onClick={() => setInModifica(r.id)} className="rounded px-2 py-1 text-xs text-primary hover:bg-muted">
                {t("Modifica")}
              </button>
              <button
                type="button"
                onClick={() => void togli(r)}
                className="rounded px-2 py-1 text-xs text-destructive hover:bg-muted"
              >
                {t("Togli")}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
