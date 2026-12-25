"use client";

import { Suspense, use, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useRouter } from "@/hooks/use-router-lingua";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { segnalaSalvoRete } from "@/lib/report-error";
import { useT } from "@/contexts/traduzioni-provider";
import { Gettone } from "@/components/tre/gettone";
import { accountDaProteggere } from "@/lib/aula-sessione";

/**
 * L'ingresso in aula: un nome, e si è dentro.
 *
 * PERCHÉ UN CAMPO SOLO. La barriera numero uno del nostro pubblico non è il
 * bridge, è la registrazione: molti allievi dei corsi di primo livello non
 * completano da soli un'iscrizione a un portale, e chi ci prova lo fa mentre
 * l'insegnante aspetta e gli altri guardano. Qui si inquadra un codice, si
 * scrive il nome, si è al tavolo. Niente email, niente password, niente
 * conferma da cercare nella posta.
 *
 * IL NOME SERVE ALL'INSEGNANTE, non a noi: deve poter dire «Maria, tu a Nord».
 * Per questo è l'unica cosa che si chiede, e per questo non si può saltare.
 *
 * FUORI DALLA STRUTTURA DEL SITO. La pagina non ha menù: chi arriva qui sta per
 * cominciare una lezione, e ogni cosa cliccabile che non sia «entra» è un modo
 * di perdersi davanti a una classe che aspetta.
 */
export default function IngressoAulaPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <Ingresso params={params} />
    </Suspense>
  );
}

function Ingresso({ params }: { params: Promise<{ token: string }> }) {
  const t = useT();
  const { token } = use(params);
  const router = useRouter();
  /**
   * `?nome=` arriva dal tagliando stampato: il campo è già riempito e resta
   * modificabile. Sono i dieci secondi che separano una classe che comincia da
   * una classe che scrive.
   */
  const cerca = useSearchParams();
  const [nome, setNome] = useState(cerca.get("nome")?.slice(0, 60) ?? "");
  const [inCorso, setInCorso] = useState(false);
  const [errore, setErrore] = useState<string | null>(null);
  /**
   * L'account già aperto in questo browser, se è un account vero.
   * `undefined` finché non si sa: il modulo non si mostra prima, perché un
   * «Entra» premuto in quel mezzo secondo sostituirebbe la sessione.
   * Vedi `aula-sessione.ts` per il caso che l'ha reso necessario.
   */
  const [giaDentro, setGiaDentro] = useState<string | null | undefined>(undefined);
  const [esco, setEsco] = useState(false);

  useEffect(() => {
    let vivo = true;
    createClient()
      .auth.getSession()
      .then(({ data }) => {
        if (!vivo) return;
        const utente = data.session?.user;
        setGiaDentro(
          accountDaProteggere(utente)
            ? ((utente?.user_metadata?.display_name as string | undefined) ?? utente?.email ?? "")
            : null,
        );
      })
      .catch(() => vivo && setGiaDentro(null));
    return () => {
      vivo = false;
    };
  }, []);

  async function esciEdEntraComeOspite() {
    setEsco(true);
    try {
      // Solo in questo browser: l'insegnante resta dentro sugli altri dispositivi.
      await createClient().auth.signOut({ scope: "local" });
      setGiaDentro(null);
    } catch (err) {
      segnalaSalvoRete("aula:esci-per-ospite", err);
      setErrore(t("Non riesco a uscire adesso. Riprova fra un attimo."));
    } finally {
      setEsco(false);
    }
  }

  async function entra() {
    setInCorso(true);
    setErrore(null);
    try {
      const risposta = await fetch("/api/aula/entra", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, nome }),
      });
      const dati = (await risposta.json()) as {
        classId?: string;
        access_token?: string;
        refresh_token?: string;
        errore?: string;
      };

      if (!risposta.ok || !dati.access_token || !dati.refresh_token || !dati.classId) {
        setErrore(dati.errore ?? t("Non riesco a farti entrare."));
        setInCorso(false);
        return;
      }

      // La sessione arriva dal server già pronta: qui si installa e basta.
      const supabase = createClient();
      const { error } = await supabase.auth.setSession({
        access_token: dati.access_token,
        refresh_token: dati.refresh_token,
      });
      if (error) throw error;

      router.replace(`/classi/${dati.classId}/tavolo`);
    } catch (err) {
      segnalaSalvoRete("aula:entra", err);
      setErrore(t("Non riesco a farti entrare adesso. Riprova fra un attimo."));
      setInCorso(false);
    }
  }

  if (giaDentro === undefined) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-hidden="true" />
      </div>
    );
  }

  if (giaDentro !== null) {
    return (
      <div className="flex min-h-screen items-center justify-center px-5">
        <div className="w-full max-w-sm text-center">
          <Gettone nome="lavagna" className="mx-auto mb-3 size-28" />
          <h1 className="mb-2 font-display text-3xl font-bold">{t("Sei già dentro")}</h1>
          <p className="mb-2 text-base text-muted-foreground">
            {giaDentro
              ? t("In questo browser sei entrato come {nome}.", { nome: giaDentro })
              : t("In questo browser sei già entrato con il tuo account.")}
          </p>
          <p className="mb-6 text-base text-muted-foreground">
            {t("Questo link fa entrare gli allievi come ospiti. Se vuoi vedere cosa vedono loro, aprilo in una finestra in incognito: il tuo account resta dov'è.")}
          </p>

          {errore && <p className="mb-3 text-sm text-destructive">{t(errore)}</p>}

          <Button onClick={() => router.replace("/")} className="mb-3 h-14 w-full rounded-full text-lg font-bold">
            {t("Resta nel tuo account")}
          </Button>
          <Button
            variant="outline"
            onClick={() => void esciEdEntraComeOspite()}
            disabled={esco}
            className="h-14 w-full rounded-full text-lg font-bold"
          >
            {esco && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
            {t("Esci ed entra come ospite")}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-5">
      <div className="w-full max-w-sm text-center">
        <Gettone nome="lavagna" className="mx-auto mb-3 size-28" />
        <h1 className="mb-1 font-display text-3xl font-bold">{t("Benvenuto in aula")}</h1>
        <p className="mb-6 text-base text-muted-foreground">
          {t("Scrivi il tuo nome: serve al tuo insegnante per darti il posto.")}
        </p>

        <input
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && nome.trim().length >= 2 && void entra()}
          placeholder={t("Il tuo nome")}
          autoFocus
          autoComplete="given-name"
          className="mb-3 w-full rounded-2xl border-2 border-border bg-card px-4 py-4 text-center text-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        />

        {errore && <p className="mb-3 text-sm text-destructive">{t(errore)}</p>}

        <Button
          onClick={() => void entra()}
          disabled={inCorso || nome.trim().length < 2}
          className="h-14 w-full rounded-full text-lg font-bold"
        >
          {inCorso && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
          {inCorso ? t("Entro…") : t("Entra")}
        </Button>

        <p className="mt-4 text-xs text-muted-foreground">
          {t("Non serve registrarsi. A fine lezione potrai tenere quello che hai fatto creando un account, se vorrai.")}
        </p>
      </div>
    </div>
  );
}
