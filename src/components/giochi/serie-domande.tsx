"use client";

import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Check, X } from "lucide-react";
import { CelebrationCombo } from "@/components/celebration-effects";
import { ScenaPanno } from "@/components/bridge/scena-panno";
import { Stelle } from "@/components/bridge/fine-mano";
import { TestoSemi } from "@/components/bridge/testo-semi";
import { Button } from "@/components/ui/button";
import { useT } from "@/contexts/traduzioni-provider";
import { useProfile } from "@/hooks/use-profile";
import { useRouter } from "@/hooks/use-router-lingua";
import { useSound } from "@/hooks/use-sound";
import { hapticError, hapticSuccess } from "@/lib/native-bridge";
import { reportError } from "@/lib/report-error";
import { puntiRisposta, stelleSerie, type EsitoSerie } from "@/lib/serie-domande";
import { useGameStore } from "@/store/use-game-store";

/**
 * GLI ESERCIZI BREVI, UNO SCHERMO SOLO (24/12/2026).
 *
 * Erano nove pagine, ognuna col suo menu, le sue regole da leggere, la sua
 * scelta della difficoltà e le carte scritte come testo: tre schermate prima
 * della prima domanda. Qui si apre e la prima domanda è già davanti, con le
 * carte vere sul panno e le risposte sotto il pollice. Il livello è in alto a
 * destra e si ricorda; dopo ogni risposta la spiegazione resta finché non si
 * tocca «Avanti» (prima spariva dopo due secondi).
 *
 * Una pagina nuova scrive solo `prepara`: che cosa si vede, che cosa si
 * chiede, quali risposte e perché.
 */
export interface Domanda {
  /** Una riga sopra la scena: chi sei, che accordo vale. */
  occhiello?: string;
  scena: ReactNode | ((p: { scelta: string | null; svelata: boolean; rispondi: (id: string) => void }) => ReactNode);
  testo: string;
  risposte: { id: string; etichetta: string }[];
  giuste: string[];
  /** Quante per riga. Senza: una se le frasi sono lunghe, altrimenti due. */
  colonne?: 1 | 2 | 3 | 5;
  /** Si risponde toccando le carte sul panno: sotto non ci sono tasti. */
  sulPanno?: boolean;
  spiegazione: string;
  /** Che cosa dire della risposta sbagliata data, invece di «La risposta è…». */
  commento?: (scelta: string) => string;
  /** Altro da mostrare con la spiegazione. */
  dettaglio?: ReactNode;
  /** Come si ricorda la domanda nel riepilogo finale. Senza: il testo. */
  ripasso?: string;
}

export interface Livello {
  id: string;
  /** Il nome, già tradotto. */
  nome: string;
  quante: number;
  /** Secondi per rispondere. La prima domanda non ha tempo: si sta ancora guardando. */
  tempo?: number;
}

/** Un esercizio intero: lo restituisce un hook in `giochi/esercizi`, così lo usa la sua pagina e l'allenamento misto. */
export interface Esercizio {
  gioco: string;
  titolo: string;
  livelli: Livello[];
  prepara: (p: { livello: string; indice: number; seme: number }) => Domanda | undefined | Promise<Domanda | undefined>;
  /** Falso finché mancano i dati da cui nascono le domande. */
  pronta?: boolean;
  /** Dove si torna uscendo. Senza: l'elenco degli esercizi. */
  uscita?: string;
  /** Dove finisce la serie: registra il risultato e dice quanti punti vale. */
  aFine: (e: EsitoSerie) => number;
}

const maiCambia = () => () => {};

export function SerieDomande(p: Esercizio) {
  // Le domande sono a caso: esistono solo nel browser.
  const nelBrowser = useSyncExternalStore(maiCambia, () => true, () => false);
  return nelBrowser ? <Serie {...p} /> : <div className="min-h-[60dvh]" />;
}

const nuovoSeme = () => Math.floor(Math.random() * 1_000_000);
const GRIGLIA = { 1: "grid-cols-1", 2: "grid-cols-2", 3: "grid-cols-3", 5: "grid-cols-5" };

function Serie({ gioco, titolo, livelli, prepara, pronta = true, uscita = "/gioca/allenamento", aFine }: Esercizio) {
  const t = useT();
  const router = useRouter();
  const { play } = useSound();
  const { xpLabel } = useProfile();
  const chiave = `bq_livello_${gioco}`;
  const [livello, setLivello] = useState(() => {
    let salvato: string | null = null;
    try { salvato = localStorage.getItem(chiave); } catch {}
    return livelli.find((l) => l.id === salvato)?.id ?? livelli[0].id;
  });
  const [seme, setSeme] = useState(nuovoSeme);
  const [esiti, setEsiti] = useState<boolean[]>([]);
  const [indice, setIndice] = useState(0);
  const [caricata, setCaricata] = useState<{ di: string; dati: Domanda | null } | null>(null);
  const [scelta, setScelta] = useState<string | null>(null);
  /** «svelata»: si vede qual era la giusta; «spiegata»: il pannello col perché. */
  const [fase, setFase] = useState<"domanda" | "svelata" | "spiegata" | "fine">("domanda");
  const [punti, setPunti] = useState(0);
  const [daRivedere, setDaRivedere] = useState<Domanda[]>([]);
  const [premio, setPremio] = useState(0);
  const restoRef = useRef(0);
  const piede = useRef<HTMLDivElement>(null);
  const [altezza, setAltezza] = useState(0);

  const conf = livelli.find((l) => l.id === livello)!;
  const di = `${livello}:${seme}:${indice}`;
  const domanda = caricata?.di === di ? caricata.dati : undefined;
  const [riprova, setRiprova] = useState(0);

  const chiedi = useEffectEvent(() => prepara({ livello, indice, seme }));
  useEffect(() => {
    if (!pronta || fase === "fine") return;
    let vivo = true;
    // Un `await` prima di chiedere: così anche un errore immediato finisce nel `catch`.
    Promise.resolve()
      .then(chiedi)
      .then((dati) => { if (vivo) setCaricata({ di, dati: dati ?? null }); })
      .catch((err) => {
        reportError(`${gioco}:prepara`, err);
        if (vivo) setCaricata({ di, dati: null });
      });
    return () => { vivo = false; };
    // `t` cambia quando arriva il dizionario: senza, sotto /en la prima domanda resta in italiano.
  }, [di, pronta, riprova, fase, gioco, t]);

  const giusta = scelta !== null && !!domanda?.giuste.includes(scelta);
  const diFila = (lista: boolean[]) => lista.length - 1 - lista.lastIndexOf(false);

  const rispondi = (id: string | null) => {
    if (fase !== "domanda" || !domanda) return;
    const ok = id !== null && domanda.giuste.includes(id);
    setAltezza(piede.current?.offsetHeight ?? 0);
    setScelta(id);
    setEsiti((e) => [...e, ok]);
    if (ok) {
      setPunti((v) => v + puntiRisposta(diFila(esiti), restoRef.current));
      play("trickWon");
      hapticSuccess();
    } else {
      setDaRivedere((d) => [...d, domanda]);
      play("trickLost");
      hapticError();
    }
    setFase("svelata");
  };

  // Un attimo sulla risposta appena data, poi il perché.
  useEffect(() => {
    if (fase !== "svelata") return;
    const id = setTimeout(() => setFase("spiegata"), 650);
    return () => clearTimeout(id);
  }, [fase]);

  const avanti = () => {
    restoRef.current = 0;
    setScelta(null);
    if (indice + 1 < conf.quante) {
      setIndice(indice + 1);
      setFase("domanda");
      return;
    }
    const giuste = esiti.filter(Boolean).length;
    let lunga = 0;
    esiti.reduce((n, e) => { const m = e ? n + 1 : 0; lunga = Math.max(lunga, m); return m; }, 0);
    setPremio(aFine({ quante: conf.quante, giuste, punti, diFila: lunga, livello }));
    play(stelleSerie(giuste, conf.quante) >= 2 ? "contractMade" : "contractFailed");
    setFase("fine");
  };

  const ricomincia = (nuovo = livello) => {
    restoRef.current = 0;
    try { localStorage.setItem(chiave, nuovo); } catch {}
    setLivello(nuovo);
    setSeme(nuovoSeme());
    setIndice(0);
    setEsiti([]);
    setPunti(0);
    setDaRivedere([]);
    setPremio(0);
    setScelta(null);
    setFase("domanda");
  };

  const tastiera = useEffectEvent((e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest?.("input,textarea,select")) return;
    const r = domanda?.risposte[Number(e.key) - 1];
    if (r) rispondi(r.id);
  });
  useEffect(() => {
    const f = (e: KeyboardEvent) => tastiera(e);
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, []);

  const esci = () => router.push(uscita);
  const comune = { indietro: esci, etichettaIndietro: t("Torna ai giochi"), etichetta: titolo, occhiello: titolo };

  if (fase === "fine") {
    const giuste = esiti.filter(Boolean).length;
    const stelle = stelleSerie(giuste, conf.quante);
    const dopo = stelle === 3 ? livelli[livelli.indexOf(conf) + 1] : undefined;
    return (
      <>
        <CelebrationCombo trigger={stelle === 3} type="medium" />
        <ScenaPanno
          {...comune}
          titolo={t("Serie finita")}
          torna={fase}
          panno={
            <div role="status" className="m-auto px-4 py-6 text-center">
              <span className="text-[#ffd873] [&_svg]:h-11 [&_svg]:w-11"><Stelle n={stelle} /></span>
              <p className="mt-4 font-display text-6xl font-bold tabular-nums text-[#ffd873]">{t("{n} su {m}", { n: giuste, m: conf.quante })}</p>
              <p className="mt-2 text-balance text-xl font-bold">
                {stelle === 3 ? t("Serie quasi perfetta") : stelle === 2 ? t("Bella serie") : stelle === 1 ? t("Ci sei quasi") : t("Rivedi gli errori e riprova")}
              </p>
              {premio > 0 && <p className="mt-3 text-lg font-bold text-[#ffd873]">+{premio} {xpLabel}</p>}
            </div>
          }
          azioni={[
            dopo
              ? { etichetta: t("Passa a {livello}", { livello: dopo.nome }), onClick: () => ricomincia(dopo.id) }
              : { etichetta: t("Un'altra serie"), onClick: () => ricomincia() },
            { etichetta: t("Altri giochi"), onClick: esci },
          ]}
          titoloSotto={t("Da rivedere")}
          sotto={daRivedere.length > 0 && (
            <ul className="grid gap-3">
              {daRivedere.map((d, i) => (
                <li key={i} className="rounded-2xl border border-border bg-card p-4">
                  <p className="text-base font-semibold"><TestoSemi testo={d.ripasso ?? d.testo} /></p>
                  <p className="mt-1 text-base"><Giusta domanda={d} /></p>
                  <p className="mt-1 text-pretty text-base text-muted-foreground"><TestoSemi testo={d.spiegazione} /></p>
                </li>
              ))}
            </ul>
          )}
        />
      </>
    );
  }

  const colonne = domanda?.colonne ?? (domanda?.risposte.some((r) => r.etichetta.length > 16) ? 1 : 2);
  const fila = fase !== "domanda" ? diFila(esiti) : 0;

  return (
    <ScenaPanno
      {...comune}
      titolo={
        <>
          <span className="sr-only">{t("Domanda {n} di {m}", { n: indice + 1, m: conf.quante })}</span>
          <Andamento quante={conf.quante} esiti={esiti} />
        </>
      }
      destra={livelli.length > 1 && <SceltaLivello livelli={livelli} valore={livello} onScegli={ricomincia} />}
      torna={di}
      panno={
        domanda ? (
          <div key={di} className="flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden pb-3 pt-3 motion-safe:animate-[bq-domanda_220ms_ease-out]">
            <div className="my-auto grid grid-cols-[minmax(0,1fr)] gap-3">
              {domanda.occhiello && <p className="px-4 text-center text-base text-white/85"><TestoSemi panno testo={domanda.occhiello} /></p>}
              <h2 className={`mx-auto max-w-xl px-4 text-center font-bold leading-snug ${domanda.testo.length > 130 ? "text-pretty text-lg" : "text-balance font-display text-xl"}`}><TestoSemi panno testo={domanda.testo} /></h2>
              <Scena scena={domanda.scena} scelta={scelta} svelata={fase !== "domanda"} rispondi={rispondi} />
            </div>
          </div>
        ) : (
          <div className="m-auto px-6 text-center">
            {domanda === null ? (
              <>
                <p className="mb-4 text-lg font-semibold">{t("Non è stato possibile preparare la domanda.")}</p>
                <Button variant="outline" className="h-12 bg-card px-6 text-base text-foreground" onClick={() => { setCaricata(null); setRiprova((n) => n + 1); }}>{t("Riprova")}</Button>
              </>
            ) : (
              <p role="status" className="text-base text-white/85">{t("Preparo la domanda…")}</p>
            )}
          </div>
        )
      }
      piede={domanda && (
        <div ref={piede} className="mx-auto w-full max-w-md">
          {fase === "spiegata" ? (
            <div className="flex flex-col gap-3" style={{ minHeight: altezza }}>
              <div role="status" className="min-h-0 flex-1 overflow-y-auto rounded-xl bg-card p-4 text-foreground max-lg:max-h-[38dvh] lg:border lg:border-border">
                <p className={`flex items-center gap-2 text-lg font-bold ${giusta ? "text-emerald-700 dark:text-emerald-300" : "text-red-700 dark:text-red-300"}`}>
                  {giusta ? <Check className="h-6 w-6 shrink-0" aria-hidden="true" /> : <X className="h-6 w-6 shrink-0" aria-hidden="true" />}
                  <span className="min-w-0 flex-1">{giusta ? t("Esatto") : scelta === null ? t("Tempo scaduto") : t("Non è questa")}</span>
                  {fila >= 3 && <span className="shrink-0 text-base font-semibold text-foreground">{t("{n} di fila", { n: fila })}</span>}
                </p>
                {!giusta && (
                  <p className="mt-1 text-base font-semibold">
                    {scelta !== null && domanda.commento ? <TestoSemi testo={domanda.commento(scelta)} /> : <Giusta domanda={domanda} />}
                  </p>
                )}
                {domanda.spiegazione && <p className="mt-1 text-pretty text-base leading-relaxed"><TestoSemi testo={domanda.spiegazione} /></p>}
                {domanda.dettaglio}
              </div>
              <Button autoFocus onClick={avanti} className="h-14 w-full rounded-xl text-base font-bold">
                {indice + 1 >= conf.quante ? t("Vedi il risultato") : t("Avanti")}
              </Button>
            </div>
          ) : (
            <>
              {conf.tempo && indice > 0 && (
                <Tempo key={di} secondi={conf.tempo} fermo={fase !== "domanda"} restoRef={restoRef} onScaduto={() => rispondi(null)} />
              )}
              {domanda.sulPanno ? (
                <p className="py-4 text-center text-base font-semibold">{t("Tocca una carta per giocarla")}</p>
              ) : (
                <div className={`grid gap-2 ${GRIGLIA[colonne]}`}>
                  {domanda.risposte.map((r) => {
                    const svelata = fase === "svelata";
                    const buona = svelata && domanda.giuste.includes(r.id);
                    const mia = svelata && scelta === r.id;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        disabled={svelata}
                        onClick={() => rispondi(r.id)}
                        className={`rounded-xl border px-3 font-bold leading-snug transition-[transform,background-color] active:scale-[0.97] ${
                          colonne === 1 ? "min-h-14 py-3 text-left text-base" : `h-14 text-lg ${colonne === 5 ? "!px-0.5" : ""}`
                        } ${
                          buona ? "border-transparent bg-emerald-700 text-white [&_span]:!text-white"
                          : mia ? "border-transparent bg-red-700 text-white [&_span]:!text-white"
                          : `border-border bg-card text-foreground hover:bg-muted ${svelata ? "opacity-60" : ""}`
                        }`}
                      >
                        <TestoSemi testo={r.etichetta} />
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      )}
    />
  );
}

/** Il livello, in alto a destra: l'elenco lo apre il telefono, com'è abituato chi lo usa. */
export function SceltaLivello({ livelli, valore, onScegli }: { livelli: { id: string; nome: string }[]; valore: string; onScegli: (id: string) => void }) {
  const t = useT();
  return (
    <select
      value={valore}
      onChange={(e) => onScegli(e.target.value)}
      aria-label={t("Livello")}
      className="h-11 max-w-[9rem] shrink-0 rounded-full border border-current/40 bg-transparent px-3 text-base font-semibold [&>option]:text-black"
    >
      {livelli.map((l) => <option key={l.id} value={l.id}>{l.nome}</option>)}
    </select>
  );
}

function Scena({ scena, ...p }: { scena: Domanda["scena"]; scelta: string | null; svelata: boolean; rispondi: (id: string) => void }) {
  return <>{typeof scena === "function" ? scena(p) : scena}</>;
}

/** «La risposta è 1♠», o le risposte quando ce n'è più d'una buona. */
function Giusta({ domanda }: { domanda: Domanda }) {
  const t = useT();
  const nomi = domanda.risposte.filter((r) => domanda.giuste.includes(r.id)).map((r) => r.etichetta);
  return <TestoSemi testo={t("La risposta è: {risposta}", { risposta: nomi.join(` ${t("oppure")} `) })} />;
}

/** Una tacca per domanda. La sbagliata è anche più bassa, non solo di un altro colore. */
function Andamento({ quante, esiti }: { quante: number; esiti: boolean[] }) {
  return (
    <span className="flex h-4 max-w-xs items-end gap-[3px]" aria-hidden="true">
      {Array.from({ length: quante }, (_, i) => (
        <span
          key={i}
          className={`max-w-6 flex-1 rounded-[2px] ${
            esiti[i] === true ? "h-4 bg-[#ffd873] lg:bg-emerald-600" : esiti[i] === false ? "h-2 bg-[#ff9a8a] lg:bg-red-600" : i === esiti.length ? "h-4 bg-current" : "h-4 bg-current opacity-25"
          }`}
        />
      ))}
    </span>
  );
}

/** Il tempo che resta. Si ferma quando la pagina non si vede. */
function Tempo({ secondi, fermo, restoRef, onScaduto }: { secondi: number; fermo: boolean; restoRef: React.RefObject<number>; onScaduto: () => void }) {
  const t = useT();
  const [ms, setMs] = useState(secondi * 1000);
  const scaduto = useEffectEvent(onScaduto);
  useEffect(() => {
    if (fermo) return;
    const id = setInterval(() => { if (!document.hidden) setMs((v) => Math.max(0, v - 100)); }, 100);
    return () => clearInterval(id);
  }, [fermo]);
  useEffect(() => {
    restoRef.current = ms / 1000;
    if (ms === 0) scaduto();
  }, [ms, restoRef]);
  const pochi = ms <= secondi * 300;
  return (
    <div className="mb-2 flex items-center gap-2" role="timer" aria-label={t("Tempo rimasto")}>
      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-current/20">
        <span className={`block h-full origin-left rounded-full transition-transform duration-100 ease-linear ${pochi ? "bg-[#ff9a8a]" : "bg-[#ffd873] lg:bg-primary"}`} style={{ transform: `scaleX(${ms / 1000 / secondi})` }} />
      </span>
      <span className="w-8 text-right text-sm font-bold tabular-nums" aria-hidden="true">{Math.ceil(ms / 1000)}</span>
    </div>
  );
}

/** Per i giochi che danno i punti esperienza di sempre. */
export function premia(xp: number): number {
  useGameStore.getState().addXp(xp);
  return xp;
}
