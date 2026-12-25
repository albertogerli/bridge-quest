"use client";

import { useEffect, useState } from "react";
import { Check, Copy, QrCode, Share2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSharedAuth } from "@/contexts/auth-provider";
import {
  cercaPerCodice, linkInvito, mioCodice, messaggioInvito, normalizzaCodice,
} from "@/lib/codice-amico";
import { qrSvg } from "@/lib/qr";
import { reportError } from "@/lib/report-error";
import { copiaDaSegnalare, copiaTesto } from "@/lib/appunti";
import { useT } from "@/contexts/traduzioni-provider";

/**
 * Invitare un amico senza cercarlo per nome.
 *
 * PERCHÉ TRE STRADE
 * Il codice si detta al telefono, il link si manda su WhatsApp, e chi il
 * codice l'ha ricevuto lo incolla nel campo. Sono modi diversi perché sono
 * situazioni diverse, e la nostra è la generazione che al circolo ci va
 * davvero.
 *
 * IL QR C'È, e la storia di come non c'era vale più della funzione. Questo
 * commento diceva «serve un encoder vero, e non abbiamo la libreria»: era vero
 * quando è stato scritto e ha smesso di esserlo quando `qrcode-generator` è
 * entrato fra le dipendenze per la locandina delle classi. Nessuno è tornato a
 * rileggerlo, e la funzione è rimasta non fatta per una ragione che non
 * esisteva più.
 *
 * È il difetto peggiore che un commento possa avere: qui i commenti spiegano
 * PERCHÉ, e chi li legge si fida. Uno che mente non confonde — impedisce.
 *
 * Al circolo due persone sono nella stessa stanza, e inquadrare è più veloce
 * che dettare sei caratteri a chi non sente bene.
 */
export function InvitoAmico({ onTrovato }: { onTrovato?: (id: string, nome: string | null) => void }) {
  const t = useT();
  const { user, profile } = useSharedAuth();
  const [codice, setCodice] = useState<string | null>(null);
  const [mostraQr, setMostraQr] = useState(false);
  const [copiato, setCopiato] = useState(false);
  const [inserito, setInserito] = useState("");
  const [trovato, setTrovato] = useState<{ id: string; nome: string | null } | null>(null);
  const [cercando, setCercando] = useState(false);
  const [nonTrovato, setNonTrovato] = useState(false);

  useEffect(() => {
    if (!user) return;
    let vivo = true;
    mioCodice().then((c) => { if (vivo) setCodice(c); });
    return () => { vivo = false; };
  }, [user]);

  if (!user) return null;

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const link = codice ? linkInvito(origin, codice) : "";
  const messaggio = messaggioInvito(profile?.display_name ?? null, link);

  const copia = async () => {
    const esito = await copiaTesto(link);
    if (esito === "copiato") {
      setCopiato(true);
      setTimeout(() => setCopiato(false), 2000);
      return;
    }
    // La pagina che perde il fuoco o il permesso negato non sono difetti:
    // vedi `copiaDaSegnalare`.
    if (copiaDaSegnalare(esito)) reportError("invito:copia", new Error(`copia: ${esito}`));
  };

  const cerca = async () => {
    const c = normalizzaCodice(inserito);
    if (c.length < 6) return;
    setCercando(true);
    setNonTrovato(false);
    const r = await cercaPerCodice(c);
    setCercando(false);
    if (r) {
      setTrovato(r);
      onTrovato?.(r.id, r.nome);
    } else {
      setNonTrovato(true);
    }
  };

  return (
    <section className="rounded-2xl border border-border bg-card p-5" aria-labelledby="invito-amico">
      <h2 id="invito-amico" className="font-semibold mb-1 flex items-center gap-2">
        <UserPlus className="w-4 h-4 text-primary" aria-hidden="true" />
        {t("Aggiungi un amico")}
      </h2>
      <p className="text-sm text-muted-foreground mb-4">
        {t("Serve per licitare in due, sfidarsi e allenarsi insieme.")}
      </p>

      {/* Il mio codice */}
      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
        {t("Il tuo codice")}
      </p>
      <div className="flex flex-wrap items-center gap-2 mb-2">
        <span className="font-mono text-2xl font-bold tracking-[0.2em] bg-muted rounded-xl px-4 py-2">
          {codice ?? "······"}
        </span>
        <Button variant="outline" onClick={copia} disabled={!codice}>
          {copiato ? <Check className="w-4 h-4 mr-1" aria-hidden="true" /> : <Copy className="w-4 h-4 mr-1" aria-hidden="true" />}
          {copiato ? t("Copiato") : t("Copia link")}
        </Button>
        <Button variant="outline" onClick={() => setMostraQr((v) => !v)} disabled={!codice}>
          <QrCode className="w-4 h-4 mr-1" aria-hidden="true" />
          {t("QR")}
        </Button>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(messaggio)}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Button variant="outline" disabled={!codice}>
            <Share2 className="w-4 h-4 mr-1" aria-hidden="true" />
            {t("WhatsApp")}
          </Button>
        </a>
      </div>

      {mostraQr && codice && (
        <div className="mb-3 flex flex-col items-center rounded-xl border border-border p-4">
          {/* Generato qui: il codice di un amico non passa da un servizio esterno. */}
          <div className="w-44" dangerouslySetInnerHTML={{ __html: qrSvg(link) }} />
          <p className="mt-2 text-center text-sm text-muted-foreground">
            {t("Fallo inquadrare: si ritrova con il codice già inserito.")}
          </p>
        </div>
      )}
      <p className="text-xs text-muted-foreground mb-4">
        {t("Dettalo al telefono o mandalo: chi ce l'ha può aggiungerti.")}
      </p>

      {/* Ho un codice */}
      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5 mt-5">
        {t("Hai il codice di un amico?")}
      </p>
      <div className="flex flex-wrap gap-2">
        <input
          value={inserito}
          onChange={(e) => { setInserito(normalizzaCodice(e.target.value)); setNonTrovato(false); }}
          placeholder="ABC234"
          inputMode="text"
          autoCapitalize="characters"
          aria-label={t("Codice dell'amico")}
          className="h-12 w-40 px-3 rounded-xl border border-border bg-card font-mono text-lg tracking-widest uppercase"
        />
        <Button onClick={cerca} disabled={normalizzaCodice(inserito).length < 6 || cercando}>
          {cercando ? t("Cerco…") : t("Cerca")}
        </Button>
      </div>

      {nonTrovato && (
        <p className="text-sm text-muted-foreground mt-2">
          {t("Nessuno con questo codice. Controlla che sia scritto giusto — le lettere che si confondono (O, I, L, S) non ci sono mai.")}
        </p>
      )}

      {trovato && (
        <p className="text-sm mt-2">
          {t("Trovato:")} <strong>{trovato.nome ?? t("un giocatore")}</strong>{t(". Mandagli la richiesta dall'elenco qui sotto.")}
        </p>
      )}
    </section>
  );
}
