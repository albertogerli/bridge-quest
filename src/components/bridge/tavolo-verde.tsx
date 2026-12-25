"use client";

import { useContrattoLeggibile } from "@/hooks/use-contratto-leggibile";
import { useState, type ReactNode } from "react";
import { Bot, Eye, Undo2, User } from "lucide-react";
import type { Card, Position, Suit } from "@/lib/bridge-engine";
import { PlayingCard } from "@/components/bridge/playing-card";
import { SuitSymbol } from "@/components/bridge/suit-symbol";
import { handHcp } from "@/lib/deal-generator";
import { useMobile } from "@/hooks/use-mobile";
import { useT } from "@/contexts/traduzioni-provider";

const SEMI: Suit[] = ["spade", "heart", "diamond", "club"];
const ORDINE = ["A", "K", "Q", "J", "10", "9", "8", "7", "6", "5", "4", "3", "2"];
const POSTI: { p: Position; l: string; iniziale: string }[] = [
  { p: "north", l: "Nord", iniziale: "N" },
  { p: "east", l: "Est", iniziale: "E" },
  { p: "south", l: "Sud", iniziale: "S" },
  { p: "west", l: "Ovest", iniziale: "O" },
];
const chiave = (c: Card) => `${c.suit}-${c.rank}`;
const ordina = (carte: Card[]) =>
  [...carte].sort((a, b) => SEMI.indexOf(a.suit) - SEMI.indexOf(b.suit) || ORDINE.indexOf(a.rank) - ORDINE.indexOf(b.rank));

/**
 * Il tavolo verde dell'insegnante.
 *
 * Preso dal tavolo didattico di BridgeChamp (28/09/2026, «anche sto layout
 * bello»): panno verde, carte vere invece di righe di lettere, la presa in
 * corso al centro attorno alla bussola, e una barra sola che dice quali mani
 * vede la classe — invece di un pulsante sotto ogni mano.
 *
 * NORD E SUD IN RIGA, OVEST ED EST PER SEME. È la disposizione del tavolo
 * vero visto dall'alto: le mani ai lati, messe in riga, sarebbero più larghe
 * di tutto lo schermo. Sul telefono le carte si rimpiccioliscono, non si
 * nascondono.
 */
export function TavoloVerde({
  mani,
  visibili,
  turno,
  giocabili,
  giocate,
  attivo,
  onGioca,
  onVisibilita,
  sopra,
  occupanti,
  allievi,
  onScegliPosto,
  gioco,
  onAnnulla,
}: {
  mani: Partial<Record<Position, Card[]>>;
  /** Le mani che la classe vede in questo momento. */
  visibili: Position[];
  turno?: Position;
  giocabili: Set<string>;
  /** Tutte le carte giocate, in ordine: le ultime (fino a 3) sono la presa in corso. */
  giocate: { seat: Position; card: Card }[];
  attivo: boolean;
  onGioca: (seat: Position, c: Card) => void;
  onVisibilita: (seat: Position) => void;
  /**
   * Quello che sta sul panno sopra le mani: i riquadri della telecamera.
   * Nel tavolo didattico di BridgeChamp i volti sono SUL tavolo, non in una
   * finestra a parte — si parla guardando le persone e le carte insieme.
   */
  sopra?: ReactNode;
  /**
   * Chi siede a ogni posto, come si legge sulla targhetta: il nome
   * dell'allievo o «Computer». Assente = gioca l'insegnante.
   */
  occupanti?: Partial<Record<Position, { tipo: "allievo" | "computer"; nome: string }>>;
  /** Gli allievi della classe, per il menu del posto. */
  allievi?: { id: string; nome: string }[];
  /**
   * Il menu del posto, come «Posti al tavolo — Siediti / Invita / Bot» di
   * BridgeChamp (29/09/2026): un tocco sulla targhetta e si decide chi gioca
   * quella mano. Senza questa funzione la targhetta resta solo un'etichetta.
   */
  onScegliPosto?: (
    seat: Position,
    scelta: { tipo: "io" } | { tipo: "computer" } | { tipo: "allievo"; id: string },
  ) => void;
  /**
   * Contratto, prese e numero di presa, SUL panno: prima stavano in un
   * riquadro sopra il tavolo e l'insegnante doveva guardare in due posti
   * (Trevissoi, ottobre 2026).
   */
  gioco?: {
    contratto?: string | null;
    dichiarante?: Position | null;
    presa: number;
    preseNs: number;
    preseEw: number;
  };
  /** Annulla l'ultima carta: il pulsante sta nella barra sul panno. */
  onAnnulla?: () => void;
}) {
  const t = useT();
  const contrattoLeggibile = useContrattoLeggibile();
  const piccolo = useMobile(768);
  const [menuAperto, setMenuAperto] = useState<Position | null>(null);
  // I punti onori accanto al nome si possono togliere: in aula a volte si
  // vuole che sia la classe a contarli.
  const [mostraPunti, setMostraPunti] = useState(true);
  const inCorso = giocate.length % 4 === 0 ? [] : giocate.slice(giocate.length - (giocate.length % 4));

  const targhetta = (p: Position) => {
    const info = POSTI.find((x) => x.p === p)!;
    const vista = visibili.includes(p);
    const tocca = turno === p;
    const chi = occupanti?.[p];
    const contenuto = (
      <>
        <span className="flex h-6 w-6 items-center justify-center rounded bg-[#003DA5] text-xs font-bold text-white">{info.iniziale}</span>
        <span className={piccolo ? "sr-only" : ""}>{t(info.l)}</span>
        {mostraPunti && <span className="text-xs font-normal opacity-70">{handHcp(mani[p] ?? [])}{piccolo ? "" : " PO"}</span>}
        {vista && <Eye className="h-3.5 w-3.5 text-emerald-700" aria-label={t("La classe la vede")} />}
        {chi && (
          <span className="flex min-w-0 items-center gap-1 rounded bg-black/10 px-1.5 text-xs font-normal">
            {chi.tipo === "computer" ? <Bot className="h-3 w-3" aria-hidden="true" /> : <User className="h-3 w-3" aria-hidden="true" />}
            <span className="truncate">{chi.nome}</span>
          </span>
        )}
      </>
    );
    const classe = `mb-2 inline-flex max-w-full items-center rounded-lg px-2 py-1 text-sm ${piccolo ? "flex-wrap justify-center gap-x-1.5 gap-y-0.5" : "gap-2"} font-semibold shadow-sm ${
      tocca ? "bg-[#c8a44e] text-[#1a1406]" : "bg-white/90 text-[#0f1219]"
    }`;
    if (!onScegliPosto) return <div className={classe}>{contenuto}</div>;
    return (
      <div className="relative max-w-full">
        <button
          type="button"
          onClick={() => setMenuAperto(menuAperto === p ? null : p)}
          aria-expanded={menuAperto === p}
          aria-label={t("Chi gioca a {posto}", { posto: t(info.l) })}
          className={`${classe} min-h-9 hover:ring-2 hover:ring-white/60`}
        >
          {contenuto}
        </button>
        {menuAperto === p && (
          <div className={`absolute top-full z-20 mt-1 w-56 ${piccolo && p === "west" ? "left-0" : piccolo && p === "east" ? "right-0" : "left-1/2 -translate-x-1/2"} rounded-xl border border-border bg-card p-2 text-left text-sm text-foreground shadow-xl`}>
            <p className="px-1 pb-1 text-xs font-semibold text-muted-foreground">{t("Chi gioca a {posto}", { posto: t(info.l) })}</p>
            <button type="button" className="flex min-h-10 w-full items-center gap-2 rounded-lg px-2 hover:bg-muted" onClick={() => { onScegliPosto(p, { tipo: "io" }); setMenuAperto(null); }}>
              <User className="h-4 w-4" aria-hidden="true" /> {t("Gioco io")}
            </button>
            <button type="button" className="flex min-h-10 w-full items-center gap-2 rounded-lg px-2 hover:bg-muted" onClick={() => { onScegliPosto(p, { tipo: "computer" }); setMenuAperto(null); }}>
              <Bot className="h-4 w-4" aria-hidden="true" /> {t("Computer")}
            </button>
            {(allievi ?? []).length > 0 && (
              <div className="mt-1 max-h-48 overflow-y-auto border-t border-border pt-1">
                {(allievi ?? []).map((a) => (
                  <button key={a.id} type="button" className="flex min-h-10 w-full items-center gap-2 rounded-lg px-2 hover:bg-muted" onClick={() => { onScegliPosto(p, { tipo: "allievo", id: a.id }); setMenuAperto(null); }}>
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold uppercase">{a.nome.charAt(0)}</span>
                    <span className="truncate">{a.nome}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const carta = (p: Position, c: Card, dimensione: "xs" | "sm" | "md") => {
    const giocabile = attivo && turno === p && giocabili.has(chiave(c));
    if (!giocabile) {
      // Piena e leggibile, solo non toccabile: `disabled` la sbiadirebbe, e una
      // mano mezza trasparente sul panno non si legge dall'ultima fila.
      return (
        <div key={chiave(c)} className="pointer-events-none">
          <PlayingCard card={c} size={dimensione} noHover angolo />
        </div>
      );
    }
    return (
      <PlayingCard key={chiave(c)} card={c} size={dimensione} highlighted angolo onClick={() => onGioca(p, c)} />
    );
  };

  /**
   * Sul telefono le carte sovrapposte nascondono il valore: la mano diventa un
   * cartoncino con un seme per riga. Stesso panno, stesse regole, si legge.
   */
  const compatta = (p: Position) => (
    <div className="flex min-w-0 flex-col items-center">
      {targhetta(p)}
      <div className="max-w-full rounded-lg bg-white/95 px-1.5 py-1 font-mono text-[min(var(--text-sm),3.8vw)] text-[#0f1219] shadow">
        {SEMI.map((s) => (
          <div key={s} className="flex min-h-6 flex-wrap items-center gap-x-0.5">
            <SuitSymbol suit={s} size="xs" />
            {ordina((mani[p] ?? []).filter((c) => c.suit === s)).map((c) => {
              const giocabile = attivo && turno === p && giocabili.has(chiave(c));
              return giocabile ? (
                <button
                  key={chiave(c)}
                  onClick={() => onGioca(p, c)}
                  className={`suit-${c.suit} min-h-8 min-w-6 rounded bg-[#c8a44e]/30 px-0.5 font-bold ring-1 ring-[#c8a44e]`}
                >
                  {c.rank}
                </button>
              ) : (
                <span key={chiave(c)} className={`suit-${c.suit}`}>{c.rank}</span>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );

  /** Nord e Sud: una riga sola, le carte sovrapposte come in mano. */
  const inRiga = (p: Position) => piccolo ? compatta(p) : (
    <div className="flex flex-col items-center">
      {targhetta(p)}
      {/* Carte più grandi e più sovrapposte: stessa larghezza di prima, valori
          leggibili dal fondo dell'aula senza ingrandire la pagina. */}
      <div className={`flex ${piccolo ? "[&>*:not(:first-child)]:-ml-5" : "[&>*:not(:first-child)]:-ml-7"}`}>
        {ordina(mani[p] ?? []).map((c) => carta(p, c, piccolo ? "xs" : "md"))}
      </div>
    </div>
  );

  /**
   * Ovest ed Est: un seme per riga. Le righe si sovrappongono quanto basta a
   * lasciare scoperto l'angolo con valore e seme: con il valore al centro la
   * riga sotto copriva il seme (ottobre 2026, «si vedono male»).
   */
  const perSeme = (p: Position) => piccolo ? compatta(p) : (
    <div className="flex flex-col items-center">
      {targhetta(p)}
      <div className="-space-y-11">
        {SEMI.map((s) => {
          const delSeme = ordina((mani[p] ?? []).filter((c) => c.suit === s));
          return (
            <div key={s} className="flex min-h-14 items-start [&>*:not(:first-child)]:-ml-9">
              {delSeme.length ? delSeme.map((c) => carta(p, c, piccolo ? "xs" : "md")) : <span className="text-white/50">—</span>}
            </div>
          );
        })}
      </div>
    </div>
  );

  const alCentro = (p: Position) => inCorso.find((g) => g.seat === p);

  return (
    <div className="space-y-3">
      {attivo && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm">
          <button
            type="button"
            onClick={() => setMostraPunti((v) => !v)}
            aria-pressed={mostraPunti}
            className="mr-2 rounded-lg border border-border px-2 py-1.5 text-xs font-semibold hover:bg-muted"
          >
            {mostraPunti ? t("Nascondi i punti") : t("Mostra i punti")}
          </button>
          <span className="font-semibold">{t("La classe vede")}:</span>
          {POSTI.map(({ p, l, iniziale }) => {
            const vista = visibili.includes(p);
            return (
              <button
                key={p}
                onClick={() => onVisibilita(p)}
                aria-pressed={vista}
                aria-label={t(l)}
                className={`flex h-11 w-11 items-center justify-center rounded-lg text-sm font-bold transition-colors ${
                  vista ? "bg-primary text-primary-foreground" : "border border-border text-muted-foreground hover:bg-muted"
                }`}
              >
                {iniziale}
              </button>
            );
          })}
        </div>
      )}

      <div className="panno-bg rounded-3xl px-1.5 py-3 shadow-lg sm:p-4">
        {sopra && <div className="mb-4 rounded-2xl bg-black/20 p-2 sm:p-3">{sopra}</div>}
        {gioco && (
          <div className="mb-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 rounded-xl bg-black/25 px-3 py-1.5 text-sm text-white">
            {gioco.contratto && (
              <span className="font-bold">
                {contrattoLeggibile(gioco.contratto)}
                {gioco.dichiarante ? ` · ${t(POSTI.find((x) => x.p === gioco.dichiarante)!.l)}` : ""}
              </span>
            )}
            <span>{t("Presa {n}", { n: gioco.presa })}</span>
            <span>{t("NS {ns} · EO {eo}", { ns: gioco.preseNs, eo: gioco.preseEw })}</span>
            {turno && (
              <span className="rounded bg-[#c8a44e] px-2 font-semibold text-[#1a1406]">
                {t("Tocca a {posto}", { posto: t(POSTI.find((x) => x.p === turno)!.l) })}
              </span>
            )}
            {onAnnulla && (
              <button
                type="button"
                onClick={onAnnulla}
                className="flex min-h-8 items-center gap-1 rounded-lg bg-white/15 px-2 font-semibold hover:bg-white/25"
              >
                <Undo2 className="h-4 w-4" aria-hidden="true" />
                {t("Annulla l'ultima")}
              </button>
            )}
          </div>
        )}
        {/* Nord e Sud occupano tutta la riga: se stessero nella colonna di
            mezzo la allargherebbero alla loro misura, e a Ovest ed Est
            resterebbe troppo poco posto — le carte uscivano dal panno. */}
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1 sm:gap-4">
          <div className="col-span-3 justify-self-center">{inRiga("north")}</div>

          {perSeme("west")}
          {/* La bussola, con la presa in corso attorno. */}
          <div className="relative mx-auto h-[112px] w-[84px] sm:h-52 sm:w-52">
            <div className="absolute inset-6 flex items-center justify-center rounded-2xl border-2 border-white/30 bg-black/20 sm:inset-12">
              {POSTI.filter(({ p }) => !piccolo || turno === p).map(({ p, iniziale }) => (
                <span
                  key={p}
                  className={`absolute text-sm font-bold ${turno === p ? "text-[#f5d27a]" : "text-white/70"} ${
                    p === "north" ? "top-1" : p === "south" ? "bottom-1" : p === "west" ? "left-2" : "right-2"
                  }`}
                >
                  {iniziale}
                </span>
              ))}
            </div>
            {POSTI.map(({ p }) => {
              const g = alCentro(p);
              if (!g) return null;
              const posto =
                p === "north" ? "left-1/2 top-0 -translate-x-1/2"
                : p === "south" ? "left-1/2 bottom-0 -translate-x-1/2"
                : p === "west" ? "left-0 top-1/2 -translate-y-1/2"
                : "right-0 top-1/2 -translate-y-1/2";
              return (
                <div key={p} className={`pointer-events-none absolute ${posto}`}>
                  <PlayingCard card={g.card} size={piccolo ? "xs" : "sm"} noHover />
                </div>
              );
            })}
          </div>
          {perSeme("east")}

          <div className="col-span-3 justify-self-center">{inRiga("south")}</div>
        </div>
      </div>
    </div>
  );
}
