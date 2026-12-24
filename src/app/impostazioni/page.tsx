"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { toast } from "sonner";
import Link from "@/components/link";
import { Ventaglio } from "@/components/bridge/ventaglio";
import { UtentiBloccati } from "@/components/moderazione/utenti-bloccati";
import { SelettoreLingua } from "@/components/selettore-lingua";
import { Button } from "@/components/ui/button";
import { useSharedAuth } from "@/contexts/auth-provider";
import { useT } from "@/contexts/traduzioni-provider";
import { useNotifications } from "@/hooks/use-notifications";
import { useTheme, type ThemeMode } from "@/hooks/use-theme";
import {
  AI_LEVEL_DESCRIPTIONS,
  AI_LEVEL_LABELS,
  AI_LEVEL_PREDEFINITO,
  getAILevel,
  setAILevel as saveAILevel,
  type AILevel,
} from "@/lib/ai-difficulty";
import type { Card } from "@/lib/bridge-engine";
import { homeDi } from "@/lib/lingua";
import { hapticTap } from "@/lib/native-bridge";
import { scriviPreferenza, usePreferenza } from "@/lib/preferenze-gioco";
import { reportError } from "@/lib/report-error";
import { applyTextSize, parseTextSize, TEXT_SIZE_KEY } from "@/lib/text-size";

const LIVELLI: AILevel[] = ["base", "intermedio", "esperto"];
const TEMI: [ThemeMode, string][] = [["light", "Chiaro"], ["dark", "Scuro"], ["system", "Sistema"]];
const TESTI: [string, string][] = [["piccolo", "Piccolo"], ["medio", "Medio"], ["grande", "Grande"]];
const PROFILI: [string, string, string][] = [
  ["junior", "13-17 anni", "Più animazioni e più premi"],
  ["giovane", "18-35 anni", "Animazioni vivaci, sfide intense"],
  ["adulto", "36-55 anni", "Un equilibrio fra gioco e studio"],
  ["senior", "55+ anni", "Testo grande, ritmo calmo, interfaccia semplificata"],
];
/** Quattro semi, per far vedere subito cosa cambia scegliendo il mazzo. */
const CARTE_DI_PROVA: Card[] = [
  { suit: "spade", rank: "A" }, { suit: "heart", rank: "K" }, { suit: "club", rank: "Q" }, { suit: "diamond", rank: "J" },
];

/** I dati del portale su questo dispositivo: chiavi `bq_…` e l'archivio `bq-game-store`. */
function cancellaDatiLocali() {
  try {
    Object.keys(localStorage).filter((k) => /^bq[_-]/.test(k)).forEach((k) => localStorage.removeItem(k));
  } catch {}
}

/**
 * IMPOSTAZIONI (24/12/2026): righe con la scelta a destra o sotto, raggruppate
 * per quello che cambiano. Il gruppo «Al tavolo» è il primo dopo la lingua:
 * come si gioca una carta, i colori del mazzo, il ritmo degli avversari.
 */
export default function ImpostazioniPage() {
  const t = useT();
  const { user, loading: authLoading, signOut } = useSharedAuth();
  const notifiche = useNotifications();
  const { theme, setTheme } = useTheme();
  const tocco = usePreferenza("tocco");
  const mazzo = usePreferenza("mazzo");
  const ritmo = usePreferenza("ritmo");
  const vibrazione = usePreferenza("vibrazione");
  const suono = usePreferenza("suono");
  const [testo, setTesto] = useState("medio");
  const [profilo, setProfilo] = useState("adulto");
  const [livello, setLivello] = useState<AILevel>(AI_LEVEL_PREDEFINITO);
  const [pronta, setPronta] = useState(false);
  const [conferma, setConferma] = useState<"azzera" | "esci" | null>(null);
  const [uscita, setUscita] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- stato client-only (localStorage) letto dopo il mount per evitare hydration mismatch SSR: pattern intenzionale
    setTesto(parseTextSize(localStorage.getItem(TEXT_SIZE_KEY)));
    setProfilo(localStorage.getItem("bq_profile") || "adulto");
    setLivello(getAILevel());
    setPronta(true);
  }, []);

  const esci = async (cancella: boolean) => {
    setUscita(true);
    try {
      if (cancella) cancellaDatiLocali();
      // Senza questo si resterebbe «ospite» invece di tornare alla pagina d'ingresso.
      try { localStorage.removeItem("bq_guest"); } catch {}
      await signOut();
      // Ricarica intera, per ripulire lo stato dell'accesso.
      window.location.href = homeDi(window.location.pathname);
    } catch (err) {
      reportError("impostazioni:logout", err);
      toast.error(t("Uscita non riuscita. Riprova."));
      setUscita(false);
      setConferma(null);
    }
  };

  if (!pronta) {
    return (
      <div className="flex min-h-svh items-center justify-center" role="status" aria-label={t("Caricamento in corso")}>
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  const notifichePermesse = notifiche.permission !== "denied";
  return (
    <div className="mx-auto max-w-3xl px-4 pb-24 pt-3 sm:px-6 lg:pt-8">
      <Link href="/profilo" className="-ml-1 inline-flex min-h-11 items-center gap-1 pr-3 text-base font-medium text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-5" aria-hidden="true" />
        {t("Profilo")}
      </Link>
      <h1 className="font-display text-3xl font-bold lg:text-4xl">{t("Impostazioni")}</h1>

      {/* LA LINGUA PER PRIMA: chi arriva qui perché non capisce la lingua della
          pagina non deve leggere sei sezioni per trovarla. */}
      <Gruppo titolo={t("Lingua")}>
        <Riga nome={t("Lingua del sito")} nota={t("Vale anche per le email che ti mandiamo")}>
          <SelettoreLingua />
        </Riga>
      </Gruppo>

      <Gruppo titolo={t("Al tavolo")}>
        <Riga nome={t("Per giocare una carta")} nota={tocco === "due" ? t("Il primo tocco la alza, il secondo la gioca. Puoi anche trascinarla.") : t("La carta parte al primo tocco.")} sotto>
          <Scelta nome={t("Per giocare una carta")} valore={tocco} voci={[["due", t("Due tocchi")], ["uno", t("Un tocco")]]} onScegli={(v) => scriviPreferenza("tocco", v)} />
        </Riga>
        <Riga nome={t("Colori dei semi")} nota={t("Con quattro colori fiori e quadri non si confondono con picche e cuori.")} sotto>
          <div className="panno-bg mb-2 overflow-hidden rounded-xl"><Ventaglio carte={CARTE_DI_PROVA} larghezza={60} etichetta={t("Esempio di carte")} /></div>
          <Scelta nome={t("Colori dei semi")} valore={mazzo} voci={[["quattro", t("Quattro colori")], ["due", t("Due colori")]]} onScegli={(v) => scriviPreferenza("mazzo", v)} />
        </Riga>
        <Riga nome={t("Ritmo degli avversari")} nota={t("Quanto aspettano fra una carta e l'altra.")} sotto>
          <Scelta nome={t("Ritmo degli avversari")} valore={ritmo} voci={[["lento", t("Lento")], ["normale", t("Normale")], ["veloce", t("Veloce")]]} onScegli={(v) => scriviPreferenza("ritmo", v)} />
        </Riga>
        <Riga nome={t("Bravura degli avversari")} nota={t(AI_LEVEL_DESCRIPTIONS[livello])} sotto>
          <Scelta
            nome={t("Bravura degli avversari")}
            valore={livello}
            voci={LIVELLI.map((l) => [l, t(AI_LEVEL_LABELS[l])])}
            onScegli={(v) => { setLivello(v); saveAILevel(v); }}
          />
        </Riga>
        <Riga nome={t("Suoni")}>
          <Interruttore nome={t("Suoni")} acceso={suono === "on"} onCambia={(v) => scriviPreferenza("suono", v ? "on" : "off")} />
        </Riga>
        <Riga nome={t("Vibrazione")} nota={t("Solo sui telefoni che la permettono.")}>
          <Interruttore
            nome={t("Vibrazione")}
            acceso={vibrazione === "on"}
            onCambia={(v) => { scriviPreferenza("vibrazione", v ? "on" : "off"); if (v) hapticTap(); }}
          />
        </Riga>
      </Gruppo>

      <Gruppo titolo={t("Aspetto")}>
        <Riga nome={t("Dimensione del testo")} sotto>
          <Scelta
            nome={t("Dimensione del testo")}
            valore={testo}
            voci={TESTI.map(([k, n]) => [k, t(n)])}
            onScegli={(v) => {
              setTesto(v);
              localStorage.setItem(TEXT_SIZE_KEY, v);
              applyTextSize(parseTextSize(v));
            }}
          />
        </Riga>
        <Riga nome={t("Tema")} sotto>
          <Scelta nome={t("Tema")} valore={theme} voci={TEMI.map(([k, n]) => [k, t(n)])} onScegli={setTheme} />
        </Riga>
        <Riga nome={t("Stile")} nota={t(PROFILI.find(([k]) => k === profilo)?.[2] ?? "")} sotto>
          <Scelta
            nome={t("Stile")}
            valore={profilo}
            colonne="grid-cols-2 sm:grid-cols-4"
            voci={PROFILI.map(([k, n]) => [k, t(n)])}
            onScegli={(v) => {
              setProfilo(v);
              localStorage.setItem("bq_profile", v);
              window.dispatchEvent(new CustomEvent("bq_profile_change", { detail: v }));
            }}
          />
        </Riga>
      </Gruppo>

      {notifiche.supported && (
        <Gruppo titolo={t("Notifiche")}>
          <Riga
            nome={t("Avvisi mentre BridgeLab è aperto")}
            nota={notifichePermesse
              ? t("Sfide, risultati e promemoria compaiono mentre l’app è aperta. Quando non lo è, i promemoria arrivano per email.")
              : t("Le notifiche sono bloccate dal browser. Per riattivarle, modifica le impostazioni del sito nel browser.")}
          >
            <Interruttore nome={t("Notifiche")} acceso={notifiche.enabled} onCambia={() => notifiche.toggle()} />
          </Riga>
        </Gruppo>
      )}

      <Gruppo titolo={t("Account")}>
        {conferma === "azzera" ? (
          <Conferma
            titolo={t("Azzerare i dati su questo dispositivo?")}
            testo={user
              ? t("Si cancellano le impostazioni e i risultati salvati qui. I progressi del tuo account restano e tornano al prossimo accesso.")
              : t("Si cancellano progressi, punti e impostazioni. Non si può annullare.")}
            onAnnulla={() => setConferma(null)}
          >
            <Button
              variant="destructive"
              className="h-12 rounded-xl text-base font-bold"
              onClick={() => { cancellaDatiLocali(); window.location.reload(); }}
            >
              {t("Azzera")}
            </Button>
          </Conferma>
        ) : (
          <Riga nome={t("Dati su questo dispositivo")} nota={t("Per ricominciare da zero.")}>
            <Button variant="outline" className="h-11 rounded-xl text-base" onClick={() => setConferma("azzera")}>{t("Azzera")}</Button>
          </Riga>
        )}
        {!authLoading && (!user ? (
          <Riga nome={t("Accedi")} nota={t("Accedi per salvare i progressi su tutti i dispositivi")}>
            <Button asChild className="h-11 rounded-xl text-base font-bold"><Link href="/login">{t("Accedi o Registrati")}</Link></Button>
          </Riga>
        ) : conferma === "esci" ? (
          <Conferma
            titolo={t("Uscire dall'account?")}
            testo={t("I tuoi progressi restano salvati. Se il dispositivo non è tuo, cancella anche i dati che ci sono sopra.")}
            onAnnulla={() => setConferma(null)}
          >
            <Button className="h-12 rounded-xl text-base font-bold" disabled={uscita} onClick={() => esci(false)}>{t("Esci")}</Button>
            <Button variant="outline" className="h-12 rounded-xl text-base font-bold" disabled={uscita} onClick={() => esci(true)}>{t("Esci e cancella i dati qui")}</Button>
          </Conferma>
        ) : (
          <Riga nome={t("Esci dall'account")}>
            <Button variant="outline" className="h-11 rounded-xl text-base" onClick={() => setConferma("esci")}>{t("Esci")}</Button>
          </Riga>
        ))}
      </Gruppo>

      {user && <div className="mt-8"><UtentiBloccati /></div>}

      <p className="mt-10 text-center text-sm text-muted-foreground">
        BridgeLab · {t("FIGB - Federazione Italiana Gioco Bridge")}
        <br />
        {t("Sviluppo: A. G. Gerli / Tourbillon Tech")}
      </p>
    </div>
  );
}

function Gruppo({ titolo, children }: { titolo: string; children: ReactNode }) {
  return (
    <section className="mt-7">
      <h2 className="mb-2 font-display text-xl font-bold">{titolo}</h2>
      <div className="divide-y divide-border rounded-2xl border border-border bg-card">{children}</div>
    </section>
  );
}

/** Il nome a sinistra e il comando a destra, o sotto quando ha bisogno di spazio. */
function Riga({ nome, nota, sotto = false, children }: { nome: string; nota?: string; sotto?: boolean; children: ReactNode }) {
  return (
    <div className={`gap-3 p-4 ${sotto ? "grid grid-cols-[minmax(0,1fr)]" : "flex min-h-16 items-center justify-between"}`}>
      <div className="min-w-0">
        <p className="text-base font-semibold">{nome}</p>
        {nota && <p className="text-sm text-muted-foreground text-pretty">{nota}</p>}
      </div>
      <div className={sotto ? "" : "shrink-0"}>{children}</div>
    </div>
  );
}

function Scelta<V extends string>({ nome, valore, voci, onScegli, colonne }: {
  nome: string;
  valore: V;
  voci: [V, string][];
  onScegli: (v: V) => void;
  colonne?: string;
}) {
  return (
    <div role="radiogroup" aria-label={nome} className={`grid gap-1 rounded-xl bg-muted p-1 ${colonne ?? (voci.length === 2 ? "grid-cols-2" : "grid-cols-3")}`}>
      {voci.map(([v, etichetta]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={valore === v}
          onClick={() => onScegli(v)}
          className={`min-h-11 rounded-lg px-2 text-base font-semibold transition-colors ${valore === v ? "bg-primary text-primary-foreground shadow-sm" : "text-foreground hover:bg-card"}`}
        >
          {etichetta}
        </button>
      ))}
    </div>
  );
}

function Interruttore({ nome, acceso, onCambia }: { nome: string; acceso: boolean; onCambia: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={acceso}
      aria-label={nome}
      onClick={() => onCambia(!acceso)}
      className="flex min-h-11 items-center"
    >
      <span className={`relative h-8 w-14 rounded-full transition-colors ${acceso ? "bg-primary" : "bg-muted-foreground/50"}`}>
        <span className={`absolute left-1 top-1 h-6 w-6 rounded-full bg-background shadow-md transition-transform ${acceso ? "translate-x-6" : ""}`} />
      </span>
    </button>
  );
}

function Conferma({ titolo, testo, onAnnulla, children }: { titolo: string; testo: string; onAnnulla: () => void; children: ReactNode }) {
  const t = useT();
  return (
    <div className="grid gap-3 p-4" role="alert">
      <div>
        <p className="text-base font-bold">{titolo}</p>
        <p className="text-sm text-muted-foreground text-pretty">{testo}</p>
      </div>
      <div className="grid gap-2 sm:flex sm:flex-row-reverse sm:justify-end">
        {children}
        <Button variant="outline" className="h-12 rounded-xl text-base" onClick={onAnnulla}>{t("Annulla")}</Button>
      </div>
    </div>
  );
}
