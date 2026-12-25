"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import type { CardData } from "./playing-card";
import { DorsoCarta, FacciaCarta, type VarianteCarta } from "./faccia-carta";
import { useShopCosmetics } from "@/hooks/use-shop-cosmetics";
import { usePreferenza } from "@/lib/preferenze-gioco";
import { audioManager } from "@/lib/audio-manager";
import { hapticCarta, hapticError, hapticTap } from "@/lib/native-bridge";
import { cardAriaLabel, handAriaLabel, suitAriaLabel, trickCardAriaLabel } from "@/lib/card-labels";
import { useT } from "@/contexts/traduzioni-provider";
import { toGamePosition, type Position, type Suit } from "@/lib/bridge-engine";
import { ordinaManoAlternata, ordineSemiAlternato } from "@/lib/ordine-semi";
import { disposizioneTavolo, filaPrese, RAPPORTO, type ManoDaDisporre, type PostoCarta } from "@/lib/tavolo-disposizione";

/**
 * IL TAVOLO (rifatto il 24/12/2026).
 *
 * Ogni carta è UN elemento con la sua identità, posato con una trasformazione
 * alle coordinate di `tavolo-disposizione.ts`. Quando si gioca una carta non
 * se ne spegne una nella mano per accenderne un'altra al centro: è la stessa
 * che cambia posto, e vola. A presa finita si accende la carta vincente, le
 * quattro si girano e ognuna torna a chi l'ha giocata, come nel duplicato: la
 * nostra resta in fila davanti a noi, in verticale se la presa è vinta e in
 * orizzontale se è persa (l'utente, 25/12/2026).
 *
 * L'ORDINE NEL DOM È FISSO (seme e valore), non quello a video: spostare un
 * nodo in un altro punto del DOM interrompe la sua transizione a metà.
 */

export interface TrickPlayDisplay {
  position: string;
  card: CardData;
}

export interface BridgeTableProps {
  /**
   * Il posto VERO di chi sta in basso, quando il tavolo è ruotato.
   *
   * I giochi mettono sempre il giocatore in basso; prima il riquadro in basso
   * si chiamava «Sud» comunque. Con il dichiarante a Nord, il commento del
   * maestro — scritto sui posti veri — diceva «Sud ha una mano disgraziata»
   * mentre sotto «Sud» c'erano 21 punti (controllo esterno, 28/09/2026). Con
   * `ancora` ogni mano porta il nome del suo posto vero; la disposizione non
   * cambia.
   */
  ancora?: Position;
  north: CardData[];
  south: CardData[];
  east: CardData[];
  west: CardData[];
  northFaceDown?: boolean;
  southFaceDown?: boolean;
  eastFaceDown?: boolean;
  westFaceDown?: boolean;
  currentTrick?: TrickPlayDisplay[];
  contract?: string;
  declarer?: string;
  dummy?: string; // "N" | "S" | "E" | "W" - which position is the dummy
  trickCount?: { ns: number; ew: number };
  /** Le prese finite, in ordine: vinte (`true`) o perse da chi sta in basso. */
  esiti?: boolean[];
  vulnerability?: "none" | "ns" | "ew" | "both";
  onPlayCard?: (position: string, cardIndex: number) => void;
  highlightedCards?: CardData[];
  activePosition?: string;
  disabled?: boolean;
  compact?: boolean;
  /** Tavolo orizzontale (4:3) invece che quadrato, per le pagine larghe. */
  largo?: boolean;
  trumpSuit?: string | null;
  /** Riempie il contenitore invece di darsi una proporzione: la scena a tutto schermo. */
  pieno?: boolean;
  /** Una riga sopra la mano: di chi è il turno, cosa fare. */
  messaggio?: ReactNode;
  /** Quello che sta al centro quando non c'è una presa: la licita, l'esito. */
  centro?: ReactNode;
  /** Il conto delle prese in un angolo. Nella scena sta già nella riga in alto. */
  conto?: boolean;
}

const NESSUNA: boolean[] = [];
const POSTI: Position[] = ["north", "east", "south", "west"];
const LETTERA: Record<Position, string> = { north: "N", south: "S", east: "E", west: "W" };
const NOMI: Record<Position, string> = { north: "Nord", south: "Sud", east: "Est", west: "Ovest" };
const SEMI: Suit[] = ["spade", "heart", "diamond", "club"];
const RANGHI = ["A", "K", "Q", "J", "10", "9", "8", "7", "6", "5", "4", "3", "2"];
const chiave = (c: CardData) => `${c.suit}-${c.rank}`;
const ordineFisso = (c: CardData) => SEMI.indexOf(c.suit) * 13 + RANGHI.indexOf(c.rank);
const firma = (presa: TrickPlayDisplay[]) => presa.map((p) => p.position + chiave(p.card)).join("|");

/** Chi vince la presa, con le regole di sempre: atout più alto, o seme d'attacco più alto. */
function vincitore(presa: TrickPlayDisplay[], atout: string | null | undefined): TrickPlayDisplay {
  return presa.reduce((v, p) => {
    if (p.card.suit === v.card.suit) return RANGHI.indexOf(p.card.rank) < RANGHI.indexOf(v.card.rank) ? p : v;
    return p.card.suit === atout ? p : v;
  });
}

interface CartaInScena {
  carta: CardData;
  posto: Position;
  /** Indice nella mano ricevuta: è quello che vuole il motore. */
  indice: number;
  dove: PostoCarta;
  stato: "mano" | "presa" | "girata" | "posata" | "via";
  coperta: boolean;
  variante: VarianteCarta;
}

/** Quanto ci mette una carta giocata a toccare il panno: suono e vibrazione insieme. */
const ATTERRA = 130;
const GIRA = 220;
const PORTA_VIA = 320;

const posa = (p: PostoCarta, carta: number, dy = 0, scala = p.scala, rot = p.rot) =>
  `translate3d(${p.x - carta / 2}px, ${p.y + dy - (carta * RAPPORTO) / 2}px, 0) rotate(${rot}deg) scale(${scala})`;

export function BridgeTable({
  north,
  south,
  east,
  west,
  northFaceDown = false,
  southFaceDown = false,
  eastFaceDown = true,
  westFaceDown = true,
  currentTrick = [],
  declarer,
  dummy,
  trickCount = { ns: 0, ew: 0 },
  esiti = NESSUNA,
  vulnerability = "none",
  onPlayCard,
  highlightedCards = [],
  activePosition,
  disabled = false,
  largo = false,
  trumpSuit,
  ancora,
  pieno = false,
  messaggio,
  centro,
  conto = !pieno,
}: BridgeTableProps) {
  const t = useT();
  const cosmetics = useShopCosmetics();
  const tocco = usePreferenza("tocco");
  const ref = useRef<HTMLDivElement>(null);
  const [misura, setMisura] = useState({ L: 0, A: 0 });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setMisura({ L: el.clientWidth, A: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const postoMorto = dummy?.toUpperCase() ?? { N: "S", S: "N", E: "W", W: "E" }[declarer ?? ""] ?? null;

  // ── La presa appena finita: le carte si girano, poi ognuna torna al suo posto ──
  const [presaPrima, setPresaPrima] = useState(currentTrick);
  const [raccolta, setRaccolta] = useState<{ carte: TrickPlayDisplay[]; chiusa: boolean } | null>(null);
  if (firma(presaPrima) !== firma(currentTrick)) {
    setPresaPrima(currentTrick);
    if (presaPrima.length === 4 && !currentTrick.some((p) => firma(presaPrima).includes(chiave(p.card))))
      setRaccolta({ carte: presaPrima, chiusa: false });
  }
  useEffect(() => {
    if (!raccolta) return;
    if (!raccolta.chiusa) audioManager.play("trickGathered");
    const id = setTimeout(
      () => {
        if (!raccolta.chiusa) return setRaccolta({ ...raccolta, chiusa: true });
        void hapticTap();
        setRaccolta(null);
      },
      raccolta.chiusa ? PORTA_VIA : GIRA,
    );
    return () => clearTimeout(id);
  }, [raccolta]);

  // Le prese già sul panno: quella ancora al centro, o in viaggio, non conta.
  const posate = Math.max(0, esiti.length - (raccolta || currentTrick.length === 4 ? 1 : 0));

  const { disposizione, scena } = useMemo(() => {
    const atout = (trumpSuit ?? null) as Suit | null;
    const grezze = { north, south, east, west };
    const coperte = { north: northFaceDown, south: southFaceDown, east: eastFaceDown, west: westFaceDown };
    const ordinate = {} as Record<Position, CardData[]>;
    const daDisporre = {} as Record<Position, ManoDaDisporre>;
    for (const p of POSTI) {
      ordinate[p] = ordinaManoAlternata(grezze[p], atout);
      const semi = ordineSemiAlternato([...new Set(grezze[p].map((c) => c.suit))], atout);
      daDisporre[p] = {
        coperta: coperte[p],
        morto: postoMorto === LETTERA[p] || p === "east" || p === "west",
        semi: semi.map((s) => grezze[p].filter((c) => c.suit === s).length),
      };
    }
    const d = disposizioneTavolo(misura.L, misura.A, daDisporre);
    const carte: CartaInScena[] = [];
    const viste = new Set<string>();
    const aggiungi = (c: CartaInScena) => {
      if (viste.has(chiave(c.carta))) return;
      viste.add(chiave(c.carta));
      carte.push(c);
    };
    for (const p of currentTrick) {
      const posto = p.position as Position;
      aggiungi({ carta: p.card, posto, indice: -1, dove: d.presa[posto], stato: "presa", coperta: false, variante: "angolo" });
    }
    for (const p of POSTI)
      ordinate[p].forEach((carta, i) =>
        aggiungi({
          carta,
          posto: p,
          indice: grezze[p].findIndex((c) => chiave(c) === chiave(carta)),
          dove: d.mani[p][i],
          stato: "mano",
          coperta: coperte[p],
          variante: daDisporre[p].morto && (p === "north" || p === "south") ? "riga" : "angolo",
        }),
      );
    if (raccolta)
      for (const p of raccolta.carte) {
        const posto = p.position as Position;
        const nostra = posto === "south";
        aggiungi({
          carta: p.card,
          posto,
          indice: -1,
          dove: !raccolta.chiusa
            ? d.presa[posto]
            : nostra
              ? { ...(filaPrese(d, esiti)[posate] ?? d.fuori.south), z: 90 }
              : d.fuori[posto],
          stato: !raccolta.chiusa ? "girata" : nostra ? "posata" : "via",
          coperta: true,
          variante: "angolo",
        });
      }
    carte.sort((a, b) => ordineFisso(a.carta) - ordineFisso(b.carta));
    return { disposizione: d, scena: carte };
  }, [north, south, east, west, northFaceDown, southFaceDown, eastFaceDown, westFaceDown, currentTrick, raccolta, trumpSuit, postoMorto, misura, posate, esiti]);

  const giocabile = (c: CartaInScena) =>
    c.stato === "mano" &&
    !c.coperta &&
    !disabled &&
    activePosition === c.posto &&
    (highlightedCards.length === 0 || highlightedCards.some((h) => chiave(h) === chiave(c.carta)));

  // ── Il gesto ──
  const [alzata, setAlzata] = useState<string | null>(null);
  const [avviso, setAvviso] = useState<{ testo: string; carta: string } | null>(null);
  const gesto = useRef<{ x: number; y: number; prima: string | null; trascina: boolean } | null>(null);
  const inMano = scena.filter((c) => c.stato === "mano" && c.posto === activePosition);
  const alzataVera = inMano.find((c) => chiave(c.carta) === alzata && giocabile(c)) ?? null;

  useEffect(() => {
    if (!avviso) return;
    const id = setTimeout(() => setAvviso(null), 2200);
    return () => clearTimeout(id);
  }, [avviso]);

  const gioca = (c: CartaInScena) => {
    setAlzata(null);
    setAvviso(null);
    setTimeout(() => void hapticCarta(), ATTERRA);
    onPlayCard?.(c.posto, c.indice);
  };
  const rifiuta = (c: CartaInScena) => {
    void hapticError();
    const seme = currentTrick[0]?.card.suit;
    setAvviso({
      carta: chiave(c.carta),
      testo: seme ? t("Devi rispondere a {seme}", { seme: t(suitAriaLabel(seme, t)) }) : t("Questa carta non si può giocare ora"),
    });
  };
  const elemento = (c: CartaInScena | null) =>
    c ? ref.current?.querySelector<HTMLElement>(`[data-carta="${chiave(c.carta)}"]`) ?? null : null;

  const giu = (e: PointerEvent, c: CartaInScena) => {
    if (e.pointerType === "mouse" || c.posto !== activePosition || disabled || c.stato !== "mano") return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    gesto.current = { x: e.clientX, y: e.clientY, prima: alzata, trascina: false };
    if (giocabile(c) && alzata !== chiave(c.carta)) {
      void hapticTap();
      setAlzata(chiave(c.carta));
    }
  };
  const muovi = (e: PointerEvent) => {
    const g = gesto.current;
    const box = ref.current?.getBoundingClientRect();
    if (!g || !box) return;
    if (!g.trascina && alzataVera && Math.abs(e.clientY - g.y) > 30) g.trascina = true;
    if (g.trascina && alzataVera) {
      const el = elemento(alzataVera);
      if (!el) return;
      el.style.transition = "none";
      el.style.zIndex = "170";
      el.style.transform = posa({ ...alzataVera.dove, x: e.clientX - box.left, y: e.clientY - box.top - 40 }, disposizione.carta, 0, 1.15, 0);
      return;
    }
    // Scorrere la mano col dito: la carta sotto il dito si alza. Le strisce
    // sono strette, e così si corregge la mira prima di giocare.
    if (activePosition !== "south" || Math.abs(e.clientX - g.x) < 8) return;
    const x = e.clientX - box.left;
    const vicina = inMano.reduce<CartaInScena | null>(
      (m, c) => (!m || Math.abs(c.dove.x - disposizione.carta / 2 + disposizione.passo / 2 - x) < Math.abs(m.dove.x - disposizione.carta / 2 + disposizione.passo / 2 - x) ? c : m),
      null,
    );
    if (vicina && giocabile(vicina) && chiave(vicina.carta) !== alzata) {
      g.prima = null;
      void hapticTap();
      setAlzata(chiave(vicina.carta));
    }
  };
  const su = (e: PointerEvent, c: CartaInScena) => {
    const g = gesto.current;
    gesto.current = null;
    if (!g) return;
    const mossa = alzataVera;
    const el = elemento(mossa);
    if (el) el.style.transition = "";
    const rimetti = () => {
      if (el && mossa) {
        el.style.transform = posa(mossa.dove, disposizione.carta, -disposizione.carta * 0.5, 1.14, 0);
        el.style.zIndex = "160";
      }
    };
    if (e.type === "pointercancel") return rimetti();
    if (g.trascina) {
      const lontano = Math.hypot(e.clientX - g.x, e.clientY - g.y) > 60;
      if (mossa && lontano) return gioca(mossa);
      return rimetti();
    }
    if (!giocabile(c) && Math.abs(e.clientX - g.x) < 8) return rifiuta(c);
    if (mossa && (g.prima === chiave(mossa.carta) || (tocco === "uno" && Math.abs(e.clientX - g.x) < 8))) gioca(mossa);
  };

  // ── I nomi ──
  const nomeVero = (pos: Position) => t(NOMI[ancora ? toGamePosition(pos, ancora) : pos]);
  const ruolo = (pos: Position) =>
    declarer === LETTERA[pos] ? t("Dich.") : postoMorto === LETTERA[pos] ? t("Morto") : null;
  const inZona = (pos: Position) =>
    vulnerability === "both" || (vulnerability === "ns" ? pos === "north" || pos === "south" : vulnerability === "ew" && (pos === "east" || pos === "west"));

  const etichetta = (pos: Position, stile: CSSProperties, classe = "") => (
    <span
      className={`absolute z-[120] flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-bold ${
        activePosition === pos ? "bg-[#ffd873] text-[#17212b]" : "bg-black/35 text-white"
      } ${classe}`}
      style={stile}
    >
      {nomeVero(pos)}
      {ruolo(pos) && <span className="font-medium">· {ruolo(pos)}</span>}
      {inZona(pos) && (
        <span className="h-2 w-2 rounded-full bg-[#ff6b5e]" role="img" aria-label={t("In zona")} title={t("In zona")} />
      )}
    </span>
  );

  const { L, A } = misura;
  const d = disposizione;
  const pronta = L > 0 && A > 0;
  const ultima = currentTrick.at(-1);
  const vincente = currentTrick.length === 4 ? chiave(vincitore(currentTrick, trumpSuit).card) : null;
  const latoY = (d.sopra + d.sotto) / 2;
  const lato = (pos: Position) => {
    const alta = Math.min(...d.mani[pos].map((p) => p.y - (d.carta * (p.rot ? 1 : RAPPORTO) * p.scala) / 2));
    return Number.isFinite(alta) ? Math.max(d.sopra + 2, alta - 24) : latoY;
  };
  const visibili = POSTI.filter((p) => !{ north: northFaceDown, south: southFaceDown, east: eastFaceDown, west: westFaceDown }[p]);
  const mani = { north, south, east, west };

  return (
    <div
      ref={ref}
      role="group"
      aria-label={`${t("Tavolo da bridge")}${trumpSuit ? `, ${t("atout")} ${suitAriaLabel(trumpSuit, t)}` : `, ${t("senza atout")}`}${
        activePosition ? `, ${t("di turno")} ${nomeVero(activePosition as Position)}` : ""
      }`}
      className={`tavolo no-select relative overflow-hidden ${pieno ? "h-full w-full" : `mx-auto w-full rounded-3xl shadow-lg ${largo ? "max-w-5xl" : "max-w-4xl"}`}`}
      style={{
        background: cosmetics.tableBg,
        // IL TAVOLO STA NELLO SCHERMO, senza scorrere fra il morto e la mano
        // (controllo esterno, 28/09/2026): l'altezza segue quella visibile.
        ...(pieno ? {} : { height: "clamp(25rem, calc(100svh - 19rem), 54rem)" }),
        ["--carta-w" as string]: `${d.carta}px`,
        ["--centro" as string]: `translate3d(${L / 2 - d.carta / 2}px, ${latoY - (d.carta * RAPPORTO) / 2}px, 0) scale(.6)`,
      }}
    >
      {/* Le mani lette per intero, una volta: le singole carte a schermo sono
          pulsanti solo quando si possono giocare. */}
      <div className="sr-only">
        {visibili.map((p) => (
          <p key={p}>{handAriaLabel(mani[p], ancora ? toGamePosition(p, ancora) : p, t)}</p>
        ))}
        <p aria-live="polite">
          {ultima ? trickCardAriaLabel(ancora ? toGamePosition(ultima.position as Position, ancora) : ultima.position, ultima.card, t) : ""}
        </p>
      </div>

      {pronta && (
        <>
          {etichetta("north", { top: 3, left: "50%" }, "-translate-x-1/2")}
          {etichetta("south", { bottom: 3, left: "50%" }, "-translate-x-1/2")}
          {!centro && etichetta("west", { left: 6, top: lato("west") })}
          {!centro && etichetta("east", { right: 6, top: lato("east") })}
          {conto && (
            <span
              className="absolute left-2 top-2 z-[15] rounded-full bg-black/35 px-2.5 py-1 text-xs font-bold tabular-nums text-white"
              role="img"
              aria-label={t("Prese: dichiarante {n}, difesa {m}", { n: trickCount.ns, m: trickCount.ew })}
            >
              {t("Prese")} {trickCount.ns} – {trickCount.ew}
            </span>
          )}

          {!centro &&
            filaPrese(d, esiti.slice(0, posate)).map((p, i) => (
              <span
                key={i}
                aria-hidden="true"
                data-prese={p.rot ? "persa" : "vinta"}
                className="presa-giocata"
                style={{ transform: posa(p, d.carta), zIndex: p.z }}
              >
                <DorsoCarta gradiente={cosmetics.cardBackGradient} />
              </span>
            ))}

          {scena.map((c) => {
            const id = chiave(c.carta);
            const puo = giocabile(c);
            const diTurno = !disabled && c.stato === "mano" && c.posto === activePosition;
            const su_ = alzataVera !== null && id === chiave(alzataVera.carta);
            const spenta = diTurno && !puo;
            const nome = puo
              ? `${t("Gioca {n}", { n: cardAriaLabel(c.carta, t) })}${postoMorto === LETTERA[c.posto] ? ` ${t("dal morto")}` : ""}`
              : cardAriaLabel(c.carta, t);
            const giuMorto = c.variante === "riga";
            return (
              <button
                key={id}
                type="button"
                data-carta={id}
                data-stato={c.stato}
                aria-label={nome}
                aria-hidden={!puo}
                tabIndex={puo ? 0 : -1}
                onClick={(e) => {
                  // Tastiera e mouse giocano subito; il dito passa dal gesto.
                  if ((e.nativeEvent as globalThis.PointerEvent).pointerType === "touch" || (e.nativeEvent as globalThis.PointerEvent).pointerType === "pen") return;
                  if (puo) gioca(c);
                  else if (diTurno) rifiuta(c);
                }}
                onPointerDown={(e) => giu(e, c)}
                onPointerMove={muovi}
                onPointerUp={(e) => su(e, c)}
                onPointerCancel={(e) => su(e, c)}
                className={`carta-tavolo ${puo ? "carta-giocabile" : ""} ${spenta ? "carta-spenta" : ""} ${su_ ? "carta-alzata" : ""} ${
                  id === vincente ? "carta-vincente" : vincente && c.stato === "presa" ? "carta-battuta" : ""
                } ${avviso?.carta === id ? "carta-rifiutata" : ""}`}
                style={{
                  transform: su_
                    ? posa({ ...c.dove, x: Math.max(d.carta * 0.6, Math.min(L - d.carta * 0.6, c.dove.x)) }, d.carta, giuMorto ? d.carta * 0.1 : -d.carta * 0.5, giuMorto ? 0.95 : 1.14, 0)
                    : posa(c.dove, d.carta, puo && !giuMorto && highlightedCards.length < inMano.length ? -d.carta * 0.12 : 0),
                  zIndex: su_ ? 160 : c.dove.z,
                  opacity: c.stato === "via" || (c.stato === "posata" && centro) ? 0 : 1,
                  pointerEvents: diTurno ? "auto" : "none",
                  touchAction: diTurno ? "none" : undefined,
                  // La distribuzione: una carta dopo l'altra, solo quando nasce.
                  animationDelay: `${Math.max(0, d.mani[c.posto].indexOf(c.dove)) * 30}ms`,
                }}
              >
                {c.coperta ? (
                  <DorsoCarta gradiente={cosmetics.cardBackGradient} />
                ) : (
                  <FacciaCarta seme={c.carta.suit} rango={c.carta.rank} variante={c.variante} />
                )}
              </button>
            );
          })}

          {(avviso || messaggio) && (
            <div
              className="pointer-events-none absolute inset-x-3 z-[150] flex justify-center"
              style={{ bottom: A - d.sotto + (alzataVera?.posto === "south" ? d.carta * 0.62 : 0) + 4 }}
            >
              <p
                className={`max-w-md rounded-2xl px-3.5 py-1 text-center text-[15px] font-semibold leading-snug ${
                  avviso ? "bg-[#ffd873] text-[#17212b]" : "bg-[#0a2b22]/85 text-white"
                }`}
                role="status"
              >
                {avviso?.testo ?? (alzataVera && tocco === "due" ? t("Tocca ancora per giocarla") : messaggio)}
              </p>
            </div>
          )}

          {centro && (
            <div
              className="absolute z-[140] flex items-center justify-center"
              style={{ top: d.sopra + 8, height: Math.max(120, d.sotto - d.sopra - 48), left: Math.min(52, L * 0.12), right: Math.min(52, L * 0.12) }}
            >
              <div className="max-h-full w-full max-w-md overflow-y-auto">{centro}</div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
