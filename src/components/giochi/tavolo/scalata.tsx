"use client";

import { useEffect, useEffectEvent, useMemo, useState, type ReactNode } from "react";
import { Eye, Flag, GraduationCap, Heart, LifeBuoy, Undo2 } from "lucide-react";
import { PuntiMano } from "@/components/bridge/fine-mano";
import { PartitaAlTavolo } from "@/components/bridge/partita-al-tavolo";
import { AltriGiochi } from "@/components/giochi/tavolo/vetrina";
import { ScenaPanno } from "@/components/bridge/scena-panno";
import { TestoSemi } from "@/components/bridge/testo-semi";
import { CelebrationCombo } from "@/components/celebration-effects";
import { segnaRecord } from "@/components/giochi/tavolo/serie";
import { useT } from "@/contexts/traduzioni-provider";
import { useBridgeGame } from "@/hooks/use-bridge-game";
import { useContrattoLeggibile } from "@/hooks/use-contratto-leggibile";
import { useGameResults } from "@/hooks/use-game-results";
import { useProfile } from "@/hooks/use-profile";
import { useQuando } from "@/hooks/use-quando";
import { useRouter } from "@/hooks/use-router-lingua";
import { useSound } from "@/hooks/use-sound";
import { cardToString, getDummy } from "@/lib/bridge-engine";
import { cartaDelMotore } from "@/lib/posizioni-gioco";
import { reportError } from "@/lib/report-error";
import { dopoLaMano, finita, GRADINI, inCima, leggiPartita, manoDi, nuovaPartita, offerta, prendi, salvaPartita, usa, VITE, type Aiuto, type Partita } from "@/lib/scalata";
import type { Traduttore } from "@/lib/traduzioni";
import { awardPracticeXp } from "@/lib/xp-utils";

const ICONE: Record<Aiuto, ReactNode> = { ritira: <Undo2 />, sbircia: <Eye />, maestro: <GraduationCap />, rete: <LifeBuoy />, vita: <Heart /> };
const testiAiuti = (t: Traduttore): Record<Aiuto, { nome: string; cosa: string }> => ({
  ritira: { nome: t("Ripensaci"), cosa: t("Ritiri l'ultima carta che hai giocato.") },
  sbircia: { nome: t("Sbirciata"), cosa: t("Vedi le carte degli avversari fino alla fine della presa.") },
  maestro: { nome: t("Il maestro"), cosa: t("Ti dice la carta migliore, e lui vede tutte le mani.") },
  rete: { nome: t("Rete"), cosa: t("Se cadi di una sola presa, non perdi la vita.") },
  vita: { nome: t("Una vita"), cosa: t("Recuperi un cuore.") },
});
const nuovoSeme = () => Math.floor(Math.random() * 1_000_000);

/**
 * LA SCALATA (25/12/2026): dieci contratti, da 1SA al grande slam, tre vite.
 * Dopo ogni contratto fatto si sceglie un aiuto. Si può uscire quando si vuole:
 * la partita, e la mano a metà, restano dov'erano.
 */
export function GiocoScalata() {
  const t = useT();
  const [partita, setPartita] = useState<Partita>(() => leggiPartita() ?? nuovaPartita(nuovoSeme()));
  const [inGioco, setInGioco] = useState(false);
  const metti = (p: Partita) => { salvaPartita(p); setPartita(p); };
  /** La partita com'era quando è cominciata la mano: sotto il tavolo non deve cambiare. */
  const [mano, setMano] = useState(partita);

  if (inGioco) return <Mano key={`${mano.seme}-${mano.gradino}-${mano.giocate}`} mano={mano} partita={partita} metti={metti} esci={() => setInGioco(false)} />;
  if (finita(partita)) return <Fine partita={partita} ancora={() => metti(nuovaPartita(nuovoSeme()))} />;
  if (partita.premio) return <Premio partita={partita} scegli={(a) => metti(prendi(partita, a))} />;
  return <Sentiero partita={partita} gioca={() => { setMano(partita); setInGioco(true); }} titolo={t("La Scalata")} />;
}

function Vite({ n }: { n: number }) {
  const t = useT();
  return (
    <span className="flex shrink-0 gap-0.5 pr-1" role="img" aria-label={t("Vite: {n} su {m}", { n, m: VITE })}>
      {Array.from({ length: VITE }, (_, i) => <Heart key={i} className={`size-6 ${i < n ? "fill-[#ff6b5e] text-[#ff6b5e]" : "opacity-35"}`} aria-hidden="true" />)}
    </span>
  );
}

/** I gradini, dal basso in alto: dove sei, che cosa ti aspetta. */
function Sentiero({ partita, gioca, titolo }: { partita: Partita; gioca: () => void; titolo: string }) {
  const t = useT();
  const router = useRouter();
  const contratto = useContrattoLeggibile();
  const nomi = testiAiuti(t);
  const { contratto: adesso } = useMemo(() => manoDi(partita), [partita]);
  const NOMI = [t("Per scaldarsi"), t("Un parziale"), t("Un parziale più lungo"), t("La prima manche"), t("Manche a colore"), t("Manche tirata"), t("Manche tirata a colore"), t("Undici prese"), t("Piccolo slam"), t("Grande slam")];
  const tenuti = (Object.keys(nomi) as Aiuto[]).filter((a) => partita.aiuti[a]);
  return (
    <ScenaPanno
      indietro={() => router.push("/gioca")}
      etichettaIndietro={t("Torna ai giochi")}
      etichetta={titolo}
      occhiello={titolo}
      titolo={t("{n} punti", { n: partita.punti })}
      destra={<Vite n={partita.vite} />}
      panno={
        <ol className="m-auto flex w-full max-w-md flex-col-reverse gap-1 overflow-y-auto px-3 py-3">
          {GRADINI.map(({ g, livello, contratto: fisso }) => {
            const qui = g === partita.gradino, fatto = g < partita.gradino;
            return (
              <li
                key={g}
                aria-current={qui ? "step" : undefined}
                className={`flex shrink-0 items-center gap-3 rounded-xl px-3 transition-colors ${qui ? "bg-[#ffd873] py-2.5 text-[#17212b] shadow-lg" : fatto ? "bg-white/20 py-1.5" : "bg-black/20 py-1.5 text-white/80"}`}
                style={{ marginLeft: `${(g - 1) * 1.6}%`, marginRight: `${(GRADINI.length - g) * 1.6}%` }}
              >
                <span className={`w-12 shrink-0 font-display font-bold tabular-nums ${qui ? "text-2xl" : "text-lg"}`}>
                  {qui ? <TestoSemi panno testo={contratto(adesso)} /> : fisso ? contratto(fisso) : livello}
                </span>
                <span className={`min-w-0 flex-1 leading-tight ${qui ? "text-base font-bold" : "text-sm"}`}>{NOMI[g - 1]}</span>
                {fatto && <Flag className="size-5 fill-[#ffd873] text-[#ffd873]" role="img" aria-label={t("Fatto")} />}
              </li>
            );
          })}
        </ol>
      }
      piede={
        <p className="mx-auto mb-2 max-w-md text-center text-base">
          {tenuti.length
            ? <>{t("I tuoi aiuti:")} <strong>{tenuti.map((a) => `${nomi[a].nome}${partita.aiuti[a]! > 1 ? ` ×${partita.aiuti[a]}` : ""}`).join(", ")}</strong></>
            : t("Nessun aiuto: ne scegli uno dopo ogni contratto fatto.")}
        </p>
      }
      azioni={[{ etichetta: t("Gioca {contratto}", { contratto: contratto(adesso) }), onClick: gioca }]}
    />
  );
}

function Premio({ partita, scegli }: { partita: Partita; scegli: (a: Aiuto) => void }) {
  const t = useT();
  const router = useRouter();
  const testi = testiAiuti(t);
  return (
    <ScenaPanno
      indietro={() => router.push("/gioca")}
      etichettaIndietro={t("Torna ai giochi")}
      etichetta={t("La Scalata")}
      occhiello={t("La Scalata")}
      titolo={t("Gradino {n} di {m}", { n: partita.gradino, m: GRADINI.length })}
      destra={<Vite n={partita.vite} />}
      panno={
        <div className="m-auto w-full max-w-md px-4 py-4">
          <h2 className="mb-4 text-balance text-center font-display text-2xl font-bold">{t("Scegli un aiuto da portare con te")}</h2>
          <div className="grid gap-3">
            {offerta(partita).map((a) => (
              <button key={a} type="button" onClick={() => scegli(a)} className="flex min-h-20 items-center gap-4 rounded-2xl bg-card p-4 text-left text-foreground shadow-lg transition-transform hover:-translate-y-0.5 active:scale-[0.98]">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary [&_svg]:size-7" aria-hidden="true">{ICONE[a]}</span>
                <span className="min-w-0">
                  <span className="block text-lg font-bold">{testi[a].nome}</span>
                  <span className="block text-pretty text-base leading-snug text-muted-foreground">{testi[a].cosa}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      }
    />
  );
}

function Mano({ mano, partita, metti, esci }: { mano: Partita; partita: Partita; metti: (p: Partita) => void; esci: () => void }) {
  const t = useT();
  const { play } = useSound();
  const { xpLabel } = useProfile();
  const { saveGameResult } = useGameResults();
  const contratto = useContrattoLeggibile();
  const testi = testiAiuti(t);
  const { contratto: chiamato, mani } = useMemo(() => manoDi(mano), [mano]);
  const [esito, setEsito] = useState<(ReturnType<typeof dopoLaMano> & { xp: number }) | null>(null);
  const [scoperte, setScoperte] = useState<number | null>(null);
  const [consiglio, setConsiglio] = useState<{ turno: string; testo: string } | null>(null);
  const [pensa, setPensa] = useState(false);

  const game = useBridgeGame({ hands: mani, contract: chiamato, declarer: "south", playerPositions: ["south", "north"], vulnerability: "none", allowUndo: true });
  const stato = game.gameState;
  const turno = stato ? `${stato.tricks.length}-${stato.currentTrick.length}` : "";

  // Si è già scelto di giocare: niente altro pulsante. Se la mano era a metà, riprende da lì
  // (e non da capo: uscire non deve servire a cancellare un errore).
  const comincia = useEffectEvent(() => (game.ripresa ? game.riprendi() : game.startGame()));
  const pronta = game.phase === "ready";
  useEffect(() => {
    if (!pronta) return;
    const id = setTimeout(comincia, 350);
    return () => clearTimeout(id);
  }, [pronta, game.ripresa]);

  useQuando(game.phase === "finished" && !!game.result && !esito, () => {
    const { result, tricksMade, tricksNeeded } = game.result!;
    const dopo = dopoLaMano(partita, result);
    metti(dopo.partita);
    const xp = awardPracticeXp("scalata", dopo.esito === "su" ? 20 + mano.gradino * 6 : 10, 400);
    setEsito({ ...dopo, xp });
    play(result >= 0 ? "contractMade" : "contractFailed");
    // Sono smazzate vere: nella tabella stanno con le altre, e `mode` le distingue.
    saveGameResult({ gameType: "smazzata", score: xp, details: { mode: "scalata", role: "declarer", gradino: mano.gradino, contract: chiamato, tricks: tricksMade, tricksNeeded, result, vite: dopo.partita.vite } });
  });

  const chiediMaestro = async () => {
    if (!stato || pensa) return;
    setPensa(true);
    try {
      const carta = await cartaDelMotore(stato);
      setConsiglio({ turno, testo: t("Il maestro dice: {carta}", { carta: cardToString(carta) }) });
      metti(usa(partita, "maestro"));
    } catch (err) {
      reportError("scalata:maestro", err);
    } finally {
      setPensa(false);
    }
  };
  const quanti = (a: Aiuto) => partita.aiuti[a] ?? 0;
  const comandi: { a: Aiuto; puo: boolean; fai: () => void }[] = [
    { a: "ritira", puo: game.canUndo, fai: () => { game.undoLastPlay(); metti(usa(partita, "ritira")); } },
    { a: "sbircia", puo: game.isPlayerTurn && scoperte !== stato?.tricks.length, fai: () => { setScoperte(stato!.tricks.length); metti(usa(partita, "sbircia")); } },
    { a: "maestro", puo: game.isPlayerTurn && !pensa && consiglio?.turno !== turno, fai: () => void chiediMaestro() },
  ];
  const usabili = comandi.filter((c) => quanti(c.a) > 0);
  const morto = getDummy("south");
  const vedi = stato && scoperte === stato.tricks.length;

  return (
    <>
      <CelebrationCombo trigger={esito?.esito === "su" && mano.gradino >= 9} type="epic" />
      <PartitaAlTavolo
        game={{ ...game, canUndo: false }}
        mano={{ hands: mani, contract: chiamato, declarer: "south", vulnerability: "none" }}
        coperta={(p) => p !== "south" && p !== morto && !vedi}
        indietro={esci}
        etichettaIndietro={t("Torna al sentiero")}
        occhiello={t("La Scalata · gradino {n} di {m}", { n: mano.gradino, m: GRADINI.length })}
        titolo={t("Fai {contratto}", { contratto: contratto(chiamato) })}
        inizio={null}
        tutorial={false}
        messaggio={consiglio?.turno === turno ? <TestoSemi panno testo={consiglio.testo} /> : undefined}
        extra={usabili.length > 0 && (
          <div className="mx-auto flex w-full max-w-md justify-center gap-2 xl:flex-col">
            {usabili.map(({ a, puo, fai }) => (
              <button
                key={a}
                type="button"
                onClick={fai}
                disabled={!puo}
                title={testi[a].cosa}
                className="flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#ffd873] px-2 text-sm font-bold leading-tight text-[#17212b] transition-transform active:scale-[0.97] disabled:opacity-50 [&_svg]:size-5 [&_svg]:shrink-0"
              >
                {ICONE[a]}
                {testi[a].nome}
                {quanti(a) > 1 && ` ×${quanti(a)}`}
              </button>
            ))}
          </div>
        )}
        azioniFine={[{ etichetta: esito && finita(esito.partita) ? t("Vedi il risultato") : t("Continua"), onClick: esci }]}
        notaFine={esito && (
          <span className="grid justify-items-center gap-2">
            <span className="font-semibold">
              {esito.esito === "su" ? t("Sali di un gradino: +{n} punti", { n: esito.punti }) : esito.esito === "rete" ? t("La rete ha tenuto: nessuna vita persa") : esito.partita.vite > 0 ? t("Una vita in meno. Riprovi con un'altra mano") : t("Era l'ultima vita")}
            </span>
            <Vite n={esito.partita.vite} />
            {esito.xp > 0 && <PuntiMano punti={esito.xp} nome={xpLabel} />}
          </span>
        )}
      />
    </>
  );
}

function Fine({ partita, ancora }: { partita: Partita; ancora: () => void }) {
  const t = useT();
  const router = useRouter();
  const [prima] = useState(() => segnaRecord("bq_record_scalata", partita.punti));
  const cima = inCima(partita);
  const esci = () => router.push("/gioca");
  return (
    <>
      <CelebrationCombo trigger={cima} type="epic" />
      <ScenaPanno
        indietro={esci}
        etichettaIndietro={t("Torna ai giochi")}
        etichetta={t("La Scalata")}
        occhiello={t("La Scalata")}
        titolo={cima ? t("In cima") : t("Fine della scalata")}
        panno={
          <div role="status" className="m-auto px-4 py-6 text-center">
            <Flag className="mx-auto size-16 fill-[#ffd873] text-[#ffd873]" aria-hidden="true" />
            <p className="mt-4 font-display text-6xl font-bold tabular-nums text-[#ffd873]">{partita.punti}</p>
            <p className="mt-2 text-balance text-xl font-bold">
              {cima ? t("Grande slam: la cima è tua!") : t("Gradino {n} di {m}", { n: partita.gradino, m: GRADINI.length })}
            </p>
            {prima !== null && <p className="mt-1 text-base text-white/85">{partita.punti > prima ? t("Nuovo record!") : t("Il tuo record: {n}", { n: prima })}</p>}
            <AltriGiochi tranne="scalata" />
          </div>
        }
        azioni={[{ etichetta: t("Ricomincia da 1SA"), onClick: ancora }, { etichetta: t("Altri giochi"), onClick: esci }]}
      />
    </>
  );
}
