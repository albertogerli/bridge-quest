"use client";

import { cloneElement, useEffect, useRef, useState, type ReactElement, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, CircleAlert, CircleHelp, Flag, Lightbulb, Loader2, Undo2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BenStatus } from "@/components/bridge/ben-status";
import { BiddingPanel } from "@/components/bridge/bidding-panel";
import type { BridgeTableProps } from "@/components/bridge/bridge-table";
import { GameTutorial, riapriTutorial } from "@/components/bridge/game-tutorial";
import { FoglioMano } from "@/components/bridge/pannello-mano";
import { ContrattoColorato } from "@/components/bridge/contratto-colorato";
import type { Suggerimento } from "@/hooks/use-suggerimento";
import type { BridgeGameHook } from "@/hooks/use-bridge-game";
import { useSchermoPieno } from "@/hooks/use-schermo-pieno";
import type { BiddingData } from "@/lib/catalog";
import { hapticSuccess } from "@/lib/native-bridge";
import { useT } from "@/contexts/traduzioni-provider";

/**
 * LA CORNICE DI TUTTI I TAVOLI (24/12/2026).
 *
 * Prima ogni gioco aveva la sua: dodici pagine con la stessa intestazione, lo
 * stesso messaggio e gli stessi pulsanti copiati, e sul telefono un tavolo
 * dentro una pagina dentro la barra di navigazione. Qui la pagina passa la
 * mano, il pannello e quello che ha di suo; la disposizione la decide questo
 * componente:
 *
 * - telefono e tablet: il tavolo È lo schermo. Una riga in alto con l'uscita e
 *   le prese, i comandi in basso sotto il pollice, niente da scorrere;
 * - computer: tavolo e pannello affiancati nella pagina.
 *
 * Sul telefono si disegna in `document.body`: dentro la pagina le regole dei
 * profili (`data-profile`) allargano ogni pulsante, comprese le carte.
 */

type Gioco = Pick<
  BridgeGameHook,
  | "phase" | "message" | "result" | "startGame" | "canClaim" | "claimStatus" | "requestClaim" | "canUndo"
  | "undoLastPlay" | "benAvailable" | "aiLevel" | "ripresa" | "riprendi"
>;

export interface SchermataTavoloProps {
  game: Gioco;
  indietro: () => void;
  etichettaIndietro: string;
  /** La riga piccola sopra il titolo: lezione, serie, numero della mano. */
  occhiello?: ReactNode;
  titolo: ReactNode;
  contratto: string;
  /** Prese del dichiarante e della difesa, e quante ne servono al dichiarante. */
  prese: { dichiarante: number; difesa: number; obiettivo: number };
  /** Chi gioca è in difesa: il conto e l'esito si leggono dalla sua parte. */
  difesa?: boolean;
  pannello: ReactNode;
  licita?: BiddingData | null;
  tavolo: ReactElement<BridgeTableProps>;
  /** Prima di cominciare: scelta del ruolo, premio del giorno. */
  prima?: ReactNode;
  /** Il testo del pulsante d'inizio; `null` se la mano parte da sola. */
  inizio?: string | null;
  /** Durante il gioco: suggerimenti, domande sul piano. */
  extra?: ReactNode;
  tutorial?: boolean;
  /** Si possono reclamare le prese. Nelle sfide no: la risposta sarebbe un aiuto. */
  reclamo?: boolean;
  /** Il consiglio a gradini: un comando in basso, e il testo sul tavolo. */
  suggerimento?: Suggerimento;
  /**
   * Nelle prime lezioni il contratto non è ancora stato spiegato: si dice solo
   * quante prese servono, e l'esito è «obiettivo raggiunto» o «mancato».
   */
  soloObiettivo?: boolean;
  /** Al posto della licita, prima di cominciare. */
  alCentro?: ReactNode;
  /** La riga sul tavolo, quando la pagina ha qualcosa di suo da dire. */
  messaggio?: ReactNode;
  /** Sopra a tutto: la prima mano sta dentro un'altra schermata piena. */
  sopraTutto?: boolean;
  /** I pulsanti a mano finita; il primo è quello pieno. */
  azioniFine?: { etichetta: string; onClick: () => void; disabilitato?: boolean }[];
  /** Una riga sotto l'esito. */
  notaFine?: ReactNode;
  /** L'analisi e il resto, sotto l'esito. */
  children?: ReactNode;
}

export function SchermataTavolo(p: SchermataTavoloProps) {
  const t = useT();
  const pieno = useSchermoPieno();
  const { game } = p;
  const finita = game.phase === "finished";
  const inGioco = game.phase === "playing" || game.phase === "trick-complete";
  // La spiegazione è scritta per il dichiarante: in difesa direbbe il falso.
  const tutorial = p.tutorial !== false && !p.difesa;
  const scena = useRef<HTMLDivElement>(null);

  // La pagina sotto non deve scorrere mentre si gioca sopra.
  useEffect(() => {
    if (!pieno) return;
    const prima = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prima;
    };
  }, [pieno]);
  useEffect(() => {
    scena.current?.scrollTo({ top: 0 });
  }, [finita]);

  const messaggio = game.claimStatus === "rejected" ? undefined : p.suggerimento?.testo ?? p.messaggio ?? game.message;
  const daVedere = p.alCentro ?? (p.licita ? <BiddingPanel compact bidding={p.licita} /> : null);
  const licitaAlCentro = game.phase === "ready" && daVedere ? (
    <div className="rounded-2xl bg-card p-1 text-foreground shadow-lg">{daVedere}</div>
  ) : undefined;
  const esito = finita && game.result ? (
    <EsitoMano made={game.result.tricksMade} needed={game.result.tricksNeeded} difesa={p.difesa} soloObiettivo={p.soloObiettivo} nota={p.notaFine} />
  ) : undefined;

  const conto = (
    <ContoPrese {...p.prese} inDifesa={p.difesa} finita={finita} />
  );
  const foglio = (daSchermo: "lg" | "xl", classe = "") => (
    <FoglioMano daSchermo={daSchermo} classe={classe} etichetta={p.soloObiettivo ? t("{n} prese", { n: p.prese.obiettivo }) : <ContrattoColorato contratto={p.contratto} />}>
      {p.pannello}
    </FoglioMano>
  );

  const comandi = inGioco && (
    <div className="mx-auto flex w-full max-w-2xl items-stretch justify-around gap-1 [@media(max-height:520px)]:grid">
      {(p.suggerimento?.chiedi || p.suggerimento?.pensa) && (
        <Comando
          icona={p.suggerimento.pensa ? <Loader2 className="animate-spin" /> : <Lightbulb />}
          testo={p.suggerimento.gradino === 0 ? t("Suggerimento") : t("Dimmi di più")}
          onClick={() => p.suggerimento?.chiedi?.()}
          disabilitato={p.suggerimento.pensa}
          pieno={pieno}
        />
      )}
      {game.canUndo && (
        <Comando icona={<Undo2 />} testo={t("Ritira la carta")} onClick={game.undoLastPlay} pieno={pieno} />
      )}
      {p.reclamo !== false && (game.canClaim || game.claimStatus === "checking") && (
        <Comando
          icona={game.claimStatus === "checking" ? <Loader2 className="animate-spin" /> : <Flag />}
          testo={t("Reclama le prese")}
          onClick={game.requestClaim}
          disabilitato={game.claimStatus === "checking"}
          pieno={pieno}
        />
      )}
      {tutorial && <Comando icona={<CircleHelp />} testo={t("Come si gioca")} onClick={riapriTutorial} pieno={pieno} />}
    </div>
  );
  const rifiuto = game.claimStatus === "rejected" && game.message && (
    <p role="alert" className="mx-auto flex max-w-md items-start gap-2 rounded-xl bg-[#ffd873] px-4 py-3 text-base font-semibold text-[#17212b]">
      <CircleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
      {game.message}
    </p>
  );
  const avvio = game.phase === "ready" && (
    <div className="mx-auto grid w-full max-w-md gap-3">
      {p.prima}
      {p.inizio !== null &&
        (game.ripresa ? (
          <div className="grid grid-cols-[2fr_1fr] gap-2 [@media(max-height:520px)]:grid-cols-1">
            <Button onClick={game.riprendi} className="h-14 rounded-xl text-base font-bold">{t("Riprendi la mano")}</Button>
            <Button variant="outline" onClick={game.startGame} className="h-14 rounded-xl bg-card text-base font-bold text-foreground">{t("Da capo")}</Button>
          </div>
        ) : (
          <Button onClick={game.startGame} className="h-14 rounded-xl text-lg font-bold">{p.inizio ?? t("Inizia a giocare")}</Button>
        ))}
    </div>
  );
  const fine = finita && p.azioniFine && (
    <div className="mx-auto flex w-full max-w-md flex-row-reverse gap-2">
      {p.azioniFine.map((a, i) => (
        <Button
          key={a.etichetta}
          variant={i === 0 ? "default" : "outline"}
          onClick={a.onClick}
          disabled={a.disabilitato}
          className={`h-14 min-w-0 flex-1 whitespace-normal rounded-xl px-3 text-base font-bold leading-tight ${i === 0 ? "" : "bg-card text-foreground"}`}
        >
          {a.etichetta}
        </Button>
      ))}
    </div>
  );

  if (pieno) {
    return createPortal(
      <div ref={scena} className={`fixed inset-0 ${p.sopraTutto ? "z-[110]" : "z-[55]"} flex flex-col overflow-y-auto overscroll-contain bg-[#0a3529] text-white`} role="region" aria-label={t("Tavolo")}>
        <div className={`flex shrink-0 flex-col ${finita && p.children ? "h-[calc(100dvh-4.5rem-var(--avviso,0px))]" : "h-[calc(100dvh-var(--avviso,0px))]"}`}>
          <header className="flex shrink-0 items-center gap-2 bg-black/30 px-2 pb-1.5 pt-[calc(var(--margine-alto)+0.375rem)]">
            <button
              type="button"
              onClick={p.indietro}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-white/10"
              aria-label={p.etichettaIndietro}
            >
              <X className="h-6 w-6" aria-hidden="true" />
            </button>
            {game.phase === "ready" ? (
              <div className="min-w-0 flex-1">
                {p.occhiello && <p className="truncate text-xs text-white/75">{p.occhiello}</p>}
                <h1 className="truncate font-display text-base font-bold leading-tight">{p.titolo}</h1>
              </div>
            ) : (
              <div className="min-w-0 flex-1">
                <h1 className="sr-only">{p.titolo}</h1>
                {conto}
              </div>
            )}
            {foglio("lg", "!border-0 !bg-white !text-[#17212b] !shadow-none")}
          </header>
          {/* In orizzontale l'altezza è poca: i comandi passano di fianco. */}
          <div className="flex min-h-0 flex-1 flex-col [@media(max-height:520px)]:flex-row">
          <div className="relative min-h-0 min-w-0 flex-1">
            {cloneElement(p.tavolo, { pieno: true, messaggio: inGioco ? messaggio : undefined, centro: esito ?? licitaAlCentro })}
            {game.phase === "playing" && tutorial && <GameTutorial />}
          </div>
          <footer className="relative z-10 grid shrink-0 gap-2 bg-black/30 px-3 pb-[calc(var(--margine-basso)+0.5rem)] pt-2 [@media(max-height:520px)]:max-w-[17rem] [@media(max-height:520px)]:content-center [@media(max-height:520px)]:overflow-y-auto">
            {rifiuto}
            {inGioco && p.extra}
            {comandi}
            {avvio}
            {fine}
          </footer>
          </div>
        </div>
        {finita && p.children && (
          <div className="min-h-[50dvh] shrink-0 rounded-t-3xl bg-background px-3 pb-[calc(var(--margine-basso)+1.5rem)] pt-3 text-foreground">
            <p className="mb-2 text-center text-sm font-semibold text-muted-foreground">{t("Rivediamo la mano")}</p>
            {p.children}
          </div>
        )}
      </div>,
      document.body,
    );
  }

  return (
    <div className="px-4 pt-4">
      <div className="mx-auto max-w-6xl">
        <div className="mb-3 flex items-center gap-3">
          <button
            type="button"
            onClick={p.indietro}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground hover:bg-muted/70"
            aria-label={p.etichettaIndietro}
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <div className="min-w-0 flex-1">
            {p.occhiello && <p className="truncate text-sm text-muted-foreground">{p.occhiello}</p>}
            <h1 className="truncate font-display text-xl font-bold">{p.titolo}</h1>
          </div>
          <BenStatus available={game.benAvailable} aiLevel={game.aiLevel} />
          {foglio("xl")}
        </div>
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_19rem]">
          <div className="grid min-w-0 gap-3">
            <div className="relative">
              {cloneElement(p.tavolo, { messaggio: inGioco ? messaggio : undefined, centro: esito ?? licitaAlCentro })}
              {game.phase === "playing" && tutorial && <GameTutorial />}
            </div>
            {rifiuto}
            {comandi}
            {avvio}
            {fine}
          </div>
          <aside className="grid gap-4 xl:sticky xl:top-4">
            <div className="hidden overflow-hidden rounded-2xl border border-border bg-card xl:block">{p.pannello}</div>
            {inGioco && p.extra}
          </aside>
        </div>
        {finita && p.children && <div className="mt-6">{p.children}</div>}
      </div>
    </div>
  );
}

function Comando({ icona, testo, onClick, disabilitato, pieno }: { icona: ReactNode; testo: string; onClick: () => void; disabilitato?: boolean; pieno: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabilitato}
      className={`flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-center text-[13px] font-semibold leading-tight sm:flex-row sm:gap-1.5 sm:px-3 sm:text-sm disabled:opacity-60 [&_svg]:h-5 [&_svg]:w-5 [&_svg]:shrink-0 ${
        pieno ? "text-white hover:bg-white/10" : "text-foreground hover:bg-muted"
      }`}
    >
      <span aria-hidden="true">{icona}</span>
      {testo}
    </button>
  );
}

/** Le prese come tacche: quante servono, quante ce ne sono, quante ne ha l'altra parte. */
function ContoPrese({ dichiarante, difesa: loro, obiettivo, inDifesa, finita }: SchermataTavoloProps["prese"] & { inDifesa?: boolean; finita: boolean }) {
  const t = useT();
  const mie = inDifesa ? loro : dichiarante;
  const altre = inDifesa ? dichiarante : loro;
  const servono = inDifesa ? 14 - obiettivo : obiettivo;
  return (
    <div
      role="img"
      aria-label={t("Prese fatte: {n} su {m}. Avversari: {a}", { n: mie, m: servono, a: altre })}
      className="flex items-center gap-2"
    >
      <span className="flex shrink-0 gap-0.5" aria-hidden="true">
        {Array.from({ length: Math.max(servono, mie) }, (_, i) => (
          <span key={i} className={`h-4 ${servono > 9 ? "w-1.5" : "w-2"} rounded-[2px] transition-colors ${i < mie ? (i < servono ? "bg-[#ffd873]" : "bg-white") : "bg-white/25"}`} />
        ))}
      </span>
      <span className="whitespace-nowrap text-sm font-semibold tabular-nums" aria-hidden="true">
        {mie}/{servono}
        {!finita && <span className="font-normal text-white/75"> · {t("loro {n}", { n: altre })}</span>}
      </span>
    </div>
  );
}

/**
 * La fine della mano: le prese si contano una alla volta, poi arriva l'esito.
 * Un contratto caduto ha lo stesso posto e la stessa cura di uno fatto: è una
 * mano da rivedere, non una riga rossa.
 */
export function EsitoMano({ made, needed, difesa, soloObiettivo, nota }: { made: number; needed: number; difesa?: boolean; soloObiettivo?: boolean; nota?: ReactNode }) {
  const t = useT();
  const mie = difesa ? 13 - made : made;
  const servono = difesa ? 14 - needed : needed;
  const scarto = mie - servono;
  const bene = scarto >= 0;
  const [n, setN] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const id = setTimeout(() => setN(mie), 0);
      return () => clearTimeout(id);
    }
    if (n >= mie) {
      if (bene) void hapticSuccess();
      return;
    }
    const id = setTimeout(() => setN((v) => v + 1), 75);
    return () => clearTimeout(id);
  }, [n, mie, bene]);

  const titolo = soloObiettivo
    ? bene ? t("Obiettivo raggiunto!") : t("Obiettivo mancato")
    : difesa
    ? bene ? t("Contratto battuto") : t("Il dichiarante ce l'ha fatta")
    : bene ? t("Contratto fatto") : t("Contratto caduto");
  const riga = bene
    ? scarto === 0 ? t("Proprio le prese che servivano") : scarto === 1 ? t("Una presa in più") : t("{n} prese in più", { n: scarto })
    : scarto === -1 ? t("Mancava una presa") : t("Mancavano {n} prese", { n: -scarto });

  return (
    <div className="text-center text-white" role="status" aria-label={`${titolo}. ${riga}`}>
      <p className="font-display text-7xl font-extrabold leading-none [@media(max-height:520px)]:text-5xl tabular-nums text-[#ffd873]">{n}</p>
      <span className="mt-3 flex justify-center gap-1 [@media(max-height:520px)]:hidden" aria-hidden="true">
        {Array.from({ length: 13 }, (_, i) => (
          <span
            key={i}
            className={`h-6 w-3 rounded-[3px] ${i < n ? (i < servono ? "bg-[#ffd873]" : "bg-white") : i < servono ? "bg-white/25 ring-1 ring-inset ring-white/50" : "bg-white/10"}`}
          />
        ))}
      </span>
      <p className={`mt-4 font-display text-3xl font-bold transition-opacity [@media(max-height:520px)]:mt-1 [@media(max-height:520px)]:text-xl ${n >= mie ? "opacity-100" : "opacity-0"}`}>{titolo}</p>
      <p className={`mt-1 text-lg transition-opacity [@media(max-height:520px)]:text-base ${n >= mie ? "opacity-100" : "opacity-0"}`}>{riga}</p>
      {nota && n >= mie && <div className="mt-3 text-base">{nota}</div>}
    </div>
  );
}
