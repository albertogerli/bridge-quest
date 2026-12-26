"use client";

import { useMemo, useState } from "react";
import { Eye, Lightbulb, RotateCcw, Undo2 } from "lucide-react";
import { Stelle } from "@/components/bridge/fine-mano";
import { ScenaPanno } from "@/components/bridge/scena-panno";
import { TestoSemi } from "@/components/bridge/testo-semi";
import { CelebrationCombo } from "@/components/celebration-effects";
import { premia } from "@/components/giochi/serie-domande";
import { Comandi, Esito } from "@/components/giochi/tavolo/esito";
import { TavoloGuidato } from "@/components/giochi/tavolo/tavolo-guidato";
import { testiFinali, type TestoFinale } from "@/components/giochi/tavolo/testi-finali";
import { useT } from "@/contexts/traduzioni-provider";
import { useContrattoLeggibile } from "@/hooks/use-contratto-leggibile";
import { useGameResults } from "@/hooks/use-game-results";
import { useLingua } from "@/hooks/use-lingua";
import { useProfile } from "@/hooks/use-profile";
import { useQuando } from "@/hooks/use-quando";
import { useRouter } from "@/hooks/use-router-lingua";
import { useSound } from "@/hooks/use-sound";
import { useTavoloGuidato } from "@/hooks/use-tavolo-guidato";
import { cardToString } from "@/lib/bridge-engine";
import { getTodayString } from "@/lib/daily-hand";
import { FINALI, finaleDelGiorno, leggiFinali, prossimoFinale, segnaFinale, stelleFinale, type Finale } from "@/lib/finali";
import { linkPubblico } from "@/lib/giochi-tavolo";
import { hapticError, hapticSuccess } from "@/lib/native-bridge";
import { cartaDelMotore, carteDi, primoErrore, riprendi } from "@/lib/posizioni-gioco";
import { reportError } from "@/lib/report-error";
import { shareContent } from "@/lib/share";
import type { Traduttore } from "@/lib/traduzioni";

const GIORNO = "giorno";

/**
 * IL FINALE (25/12/2026): le ultime carte di una mano, tutte scoperte. Si
 * gioca Nord-Sud contro una difesa che non sbaglia mai. Si apre sul primo
 * problema non risolto; gli altri, e quello del giorno, sono nell'elenco in alto.
 */
export function GiocoFinale() {
  const t = useT();
  const [oggi] = useState(() => getTodayString(Date.now()));
  const [fatti, setFatti] = useState(leggiFinali);
  const [quale, setQuale] = useState<string>(() =>
    new URLSearchParams(window.location.search).has("giorno") ? GIORNO : FINALI[prossimoFinale(leggiFinali())].id);
  const [giro, setGiro] = useState(0);
  const indice = FINALI.findIndex((f) => f.id === quale);
  const problema = quale === GIORNO ? finaleDelGiorno(oggi) : FINALI[indice];
  const chiave = quale === GIORNO ? oggi : quale;
  const vai = (id: string) => { setQuale(id); setGiro((g) => g + 1); };
  const LIVELLI = [t("Incassa nell'ordine giusto"), t("Impasse e tagli"), t("Metti in presa"), t("Compressioni"), t("Da mani vere: per cominciare"), t("Da mani vere: medi"), t("Da mani vere: difficili"), t("Da mani vere: per esperti")];
  const stelle = (k: string) => (fatti[k] ? ` ${"★".repeat(fatti[k])}` : "");

  return (
    <Problema
      key={`${quale}-${giro}`}
      problema={problema}
      giorno={quale === GIORNO}
      nome={quale === GIORNO ? t("Il finale del giorno") : t("Finale {n} di {m}", { n: indice + 1, m: FINALI.length })}
      scelta={
        <select
          value={quale}
          onChange={(e) => vai(e.target.value)}
          aria-label={t("Scegli il finale")}
          className="h-11 max-w-[7.5rem] shrink-0 rounded-full border border-current/40 bg-transparent px-3 text-base font-semibold [&_*]:text-black"
        >
          <option value={GIORNO}>{t("Del giorno")}{stelle(oggi)}</option>
          {LIVELLI.map((nome, l) => (
            <optgroup key={nome} label={nome}>
              {FINALI.map((f, i) => f.livello === l + 1 && <option key={f.id} value={f.id}>{t("Finale {n}", { n: i + 1 })}{stelle(f.id)}</option>)}
            </optgroup>
          ))}
        </select>
      }
      onRisolto={(n) => { const nuova = segnaFinale(chiave, n); setFatti(leggiFinali()); return nuova; }}
      prossimo={() => vai(FINALI[prossimoFinale(leggiFinali(), indice)].id)}
    />
  );
}

/** Per i finali presi da mani vere: quello che il motore sa della prima carta, detto a parole. */
function daMano(t: Traduttore, prime: string | undefined, dalMorto: boolean): TestoFinale | null {
  if (!prime) return null;
  const carte = carteDi(prime), seme = cardToString(carte[0]).slice(-1);
  return {
    titolo: "",
    indizio: dalMorto ? t("Tocca al morto, e la prima carta decide: il colore da muovere è {seme}.", { seme }) : t("La prima carta decide: il colore da muovere è {seme}.", { seme }),
    perche: carte.length === 1
      ? t("La prima carta doveva essere {carta}: con ogni altra, la difesa ti toglieva una presa.", { carta: cardToString(carte[0]) })
      : t("Bisognava cominciare da {seme}: con ogni altro colore, la difesa ti toglieva una presa.", { seme }),
  };
}

function Problema({ problema, giorno, nome, scelta, onRisolto, prossimo }: {
  problema: Finale;
  giorno: boolean;
  nome: string;
  scelta: React.ReactNode;
  /** Segna le stelle; vero se è la prima volta. */
  onRisolto: (stelle: number) => boolean;
  prossimo: () => void;
}) {
  const t = useT();
  const router = useRouter();
  const { lingua } = useLingua();
  const contratto = useContrattoLeggibile();
  const { play } = useSound();
  const { xpLabel } = useProfile();
  const { saveGameResult } = useGameResults();
  const inizio = useMemo(() => riprendi(problema), [problema]);
  const [guarda, setGuarda] = useState(false);
  const [aiuti, setAiuti] = useState({ errori: 0, indizio: false, soluzione: false });
  const [mostraIndizio, setMostraIndizio] = useState(false);
  const [errore, setErrore] = useState<Awaited<ReturnType<typeof primoErrore>>>(null);
  const [vinto, setVinto] = useState<{ stelle: number; xp: number } | null>(null);
  const [perso, setPerso] = useState(false);
  const [condiviso, setCondiviso] = useState(false);

  const tavolo = useTavoloGuidato({
    inizio,
    umani: guarda ? [] : ["north", "south"],
    scegli: cartaDelMotore,
    ferma: perso || !!vinto,
  });
  const { stato, passi, ultima, torna, finita } = tavolo;
  const carte = inizio.hands.south.length;
  const fatte = stato.trickCount.ns - inizio.trickCount.ns;
  const cedute = stato.trickCount.ew - inizio.trickCount.ew;
  const testo = testiFinali(t)[problema.id] ?? daMano(t, problema.prime, inizio.currentPlayer === "north");

  // La presa è finita e si è vista: si guarda se il conto torna ancora.
  if (!guarda && !perso && !vinto && !ultima) {
    if (cedute > carte - problema.obiettivo) {
      setPerso(true);
      setAiuti({ ...aiuti, errori: aiuti.errori + 1 });
    }
  }
  const chiudi = () => {
    const stelle = stelleFinale(aiuti);
    const nuova = onRisolto(stelle);
    const xp = nuova ? premia((giorno ? 30 : 15) + stelle * 5) : 0;
    setVinto({ stelle, xp });
    play("contractMade");
    hapticSuccess();
    // `game_type` è un elenco chiuso nel database: i giochi delle prese stanno insieme.
    saveGameResult({ gameType: "quiz-prese", score: xp, details: { gioco: "finale", problema: problema.id, giorno, stelle, errori: aiuti.errori } });
  };
  const cercaErrore = () => {
    play("trickLost");
    hapticError();
    primoErrore(passi).then(setErrore).catch((err) => reportError("finale:errore", err));
  };
  useQuando(finita && !guarda && !perso && !vinto, chiudi);
  useQuando(perso, cercaErrore);

  const riparti = (da = 0) => { torna(da); setPerso(false); setErrore(null); setGuarda(false); setMostraIndizio(false); };
  const mostra = () => { riparti(); setAiuti((a) => ({ ...a, soluzione: true })); setGuarda(true); };
  // L'ultima scelta fatta: sua, o del morto. Le risposte della difesa si annullano con lei.
  const ultimaScelta = passi.slice(0, -1).findLastIndex((s) => s.currentPlayer === "north" || s.currentPlayer === "south");
  const obiettivo = t("Fai {n} prese su {m}", { n: problema.obiettivo, m: carte });
  const visto = guarda && finita;

  return (
    <>
      <CelebrationCombo trigger={vinto?.stelle === 3} type="small" />
      <ScenaPanno
        indietro={() => router.push("/gioca")}
        etichettaIndietro={t("Torna ai giochi")}
        etichetta={t("Il Finale")}
        occhiello={<>{nome} · {contratto(problema.contratto)}</>}
        titolo={<>{obiettivo}<span className="ml-2 font-sans text-sm font-semibold opacity-85">{t("fatte {n}", { n: fatte })}</span></>}
        destra={scelta}
        panno={<TavoloGuidato tavolo={tavolo} />}
        piede={
          <div className="mx-auto w-full max-w-md">
            {vinto ? (
              <Esito
                bene
                titolo={testo?.titolo || t("Risolto!")}
                destra={<span className="flex shrink-0 items-center gap-2 text-amber-600 dark:text-[#ffd873]"><Stelle n={vinto.stelle} />{vinto.xp > 0 && <span className="text-base">+{vinto.xp} {xpLabel}</span>}</span>}
                testo={testo?.perche ?? t("Contro la difesa migliore, era una strada stretta: l'hai trovata.")}
              />
            ) : perso ? (
              <Esito
                bene={false}
                titolo={t("Così non bastano più")}
                testo={errore ? (errore.giuste.length <= 2
                  ? t("Fin lì andava tutto bene. La carta che è costata la presa: {carta}.", { carta: cardToString(errore.carta) })
                  : t("La carta che è costata la presa: {carta}. Prova a ripartire da lì.", { carta: cardToString(errore.carta) })) : undefined}
              />
            ) : visto ? (
              <Esito bene titolo={testo?.titolo || t("Ecco come si faceva")} testo={testo?.perche ?? t("Ora prova tu: la difesa risponde sempre nel modo più scomodo.")} />
            ) : (
              <>
                {(mostraIndizio || guarda) && (
                  <p role="status" className="mb-1 rounded-xl bg-[#ffd873] px-3 py-2 text-pretty text-base font-semibold leading-snug text-[#17212b]">
                    {guarda ? t("Guarda: gioca il motore.") : <TestoSemi panno testo={testo?.indizio ?? t("Prima di muovere, conta le prese sicure e chiediti chi deve scartare.")} />}
                  </p>
                )}
                {!guarda && (
                  <Comandi voci={[
                    { testo: t("Indizio"), icona: <Lightbulb />, spento: mostraIndizio, onClick: () => { setMostraIndizio(true); setAiuti({ ...aiuti, indizio: true }); } },
                    { testo: t("Ritira la carta"), icona: <Undo2 />, spento: ultimaScelta < 0, onClick: () => { torna(ultimaScelta); setAiuti({ ...aiuti, errori: aiuti.errori + 1 }); } },
                    { testo: t("Soluzione"), icona: <Eye />, onClick: mostra },
                  ]} />
                )}
              </>
            )}
            {condiviso && <p role="status" className="mt-1 text-center text-sm font-semibold">{t("Copiato: incollalo dove vuoi")}</p>}
          </div>
        }
        azioni={
          vinto ? [
            { etichetta: giorno ? t("Altri finali") : t("Prossimo finale"), onClick: prossimo },
            giorno
              ? {
                  etichetta: t("Sfida un amico"),
                  onClick: () => void shareContent(t("Il finale del giorno"), t("Ho risolto il finale del giorno su BridgeLab: {stelle}. Ci riesci?", { stelle: "⭐".repeat(vinto.stelle) }), linkPubblico("/gioca/finale?giorno", lingua)).then((e) => setCondiviso(e === "clipboard")),
                }
              : { etichetta: t("Rigioca"), onClick: () => { setVinto(null); setAiuti({ errori: 0, indizio: false, soluzione: false }); riparti(); } },
          ] : perso ? [
            { etichetta: errore && errore.passo > 0 ? t("Torna a quella carta") : t("Riprova"), onClick: () => riparti(errore?.passo ?? 0) },
            { etichetta: t("Vedi la soluzione"), onClick: mostra },
          ] : visto ? [
            { etichetta: <><RotateCcw className="mr-1 size-5" aria-hidden="true" />{t("Ora prova tu")}</>, onClick: () => riparti() },
            { etichetta: t("Prossimo finale"), onClick: prossimo },
          ] : null
        }
      />
    </>
  );
}
