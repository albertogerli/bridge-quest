/**
 * BridgeLab Wrapped: l'anno di una persona, riassunto in pochi numeri da
 * raccontare.
 *
 * PURA. Riceve le righe già lette dal database (solo quelle dell'anno e della
 * persona) e restituisce i numeri; la lettura sta nella rotta che spedisce,
 * l'impaginazione in `email/wrapped.ts`. Così il calcolo si prova con i test
 * senza database e senza email.
 *
 * LE ORE SONO ITALIANE. Le date nel database sono in UTC: una mano giocata
 * alle 23:30 di Roma è registrata alle 22:30, e senza la conversione la
 * «civetta di mezzanotte» diventerebbe una persona da prima serata.
 */

export interface RigheAnno {
  moduli: Array<{ completed_at: string }>;
  giochi: Array<{ game_type: string; created_at: string }>;
  aste: Array<{ contratto: string | null; stelle: number | string | null; created_at: string }>;
  badge: Array<{ earned_at: string }>;
  accessi: Array<{ logged_in_at: string }>;
}

export type Personaggio = "civetta" | "allodola" | "pausa-pranzo" | "serale" | "pomeridiano";

export interface Wrapped {
  anno: number;
  giorniAttivi: number;
  moduli: number;
  maniGiocate: number;
  aste: number;
  stelle: number;
  badge: number;
  minigiochi: number;
  /** Il tipo di gioco più frequente (chiave di `game_type`), se ce n'è uno. */
  giocoPreferito: { tipo: string; volte: number } | null;
  /** Il contratto dichiarato più spesso, senza contro né surcontro: «3SA», «4♠». */
  contrattoPreferito: { contratto: string; volte: number } | null;
  /** Il mese con più attività, 1-12. */
  meseTop: { mese: number; volte: number } | null;
  /** Quando gioca di solito, e quanta parte dell'attività cade in quella fascia. */
  personaggio: { tipo: Personaggio; quota: number } | null;
  /** La serie di giorni consecutivi più lunga dell'anno. */
  serieMassima: number;
}

/** I giochi in cui si gioca una mano intera: contano come «mani giocate». */
const GIOCHI_DI_MANO = new Set([
  "smazzata",
  "sfida",
  "mano-del-giorno",
  "compito",
  "mano-guidata",
  "sfida-settimanale",
  "sfida-link",
]);

const FUSO = "Europe/Rome";
const ora = new Intl.DateTimeFormat("en-GB", { timeZone: FUSO, hour: "2-digit", hourCycle: "h23" });
const giorno = new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit" });

function oraItaliana(iso: string): number {
  return Number(ora.format(new Date(iso)));
}

/** `YYYY-MM-DD` del giorno italiano. */
function giornoItaliano(iso: string): string {
  return giorno.format(new Date(iso));
}

/** Toglie contro e surcontro: «4♠X» e «4♠XX» sono lo stesso contratto. */
export function contrattoNudo(c: string | null | undefined): string | null {
  const s = (c ?? "").trim().replace(/X+$/i, "");
  return /^[1-7](♣|♦|♥|♠|SA|NT)$/.test(s) ? s.replace("NT", "SA") : null;
}

function piuFrequente<T>(valori: T[]): { valore: T; volte: number } | null {
  const conta = new Map<T, number>();
  for (const v of valori) conta.set(v, (conta.get(v) ?? 0) + 1);
  let migliore: { valore: T; volte: number } | null = null;
  for (const [valore, volte] of conta) {
    if (!migliore || volte > migliore.volte) migliore = { valore, volte };
  }
  return migliore;
}

export function fasciaOraria(h: number): Personaggio {
  if (h >= 22 || h < 5) return "civetta";
  if (h < 10) return "allodola";
  if (h >= 12 && h < 15) return "pausa-pranzo";
  if (h >= 18) return "serale";
  return "pomeridiano";
}

function serieMassima(giorni: string[]): number {
  const ordinati = [...new Set(giorni)].sort();
  let max = 0;
  let corrente = 0;
  let prima: number | null = null;
  for (const g of ordinati) {
    const t = Date.parse(`${g}T12:00:00Z`);
    corrente = prima !== null && Math.round((t - prima) / 86_400_000) === 1 ? corrente + 1 : 1;
    max = Math.max(max, corrente);
    prima = t;
  }
  return max;
}

export function calcolaWrapped(righe: RigheAnno, anno: number): Wrapped {
  const nellAnno = (iso: string) => iso.startsWith(String(anno)) || giornoItaliano(iso).startsWith(String(anno));
  const moduli = righe.moduli.filter((r) => nellAnno(r.completed_at));
  const giochi = righe.giochi.filter((r) => nellAnno(r.created_at));
  const aste = righe.aste.filter((r) => nellAnno(r.created_at));
  const badge = righe.badge.filter((r) => nellAnno(r.earned_at));
  const accessi = righe.accessi.filter((r) => nellAnno(r.logged_in_at));

  // Quando ha fatto qualcosa: gli accessi contano per i giorni, non per l'ora
  // (un accesso non è giocare).
  const momentiDiGioco = [
    ...moduli.map((r) => r.completed_at),
    ...giochi.map((r) => r.created_at),
    ...aste.map((r) => r.created_at),
  ];
  const giorni = [...momentiDiGioco, ...accessi.map((r) => r.logged_in_at)].map(giornoItaliano);

  const fasce = momentiDiGioco.map((iso) => fasciaOraria(oraItaliana(iso)));
  const fasciaTop = piuFrequente(fasce);
  const mesi = momentiDiGioco.map((iso) => Number(giornoItaliano(iso).slice(5, 7)));
  const meseTop = piuFrequente(mesi);
  const gioco = piuFrequente(giochi.map((g) => g.game_type));
  const contratto = piuFrequente(aste.map((a) => contrattoNudo(a.contratto)).filter((c): c is string => !!c));

  return {
    anno,
    giorniAttivi: new Set(giorni).size,
    moduli: moduli.length,
    maniGiocate: giochi.filter((g) => GIOCHI_DI_MANO.has(g.game_type)).length,
    aste: aste.length,
    stelle: Math.round(aste.reduce((s, a) => s + (Number(a.stelle) || 0), 0)),
    badge: badge.length,
    minigiochi: giochi.filter((g) => !GIOCHI_DI_MANO.has(g.game_type)).length,
    giocoPreferito: gioco ? { tipo: gioco.valore, volte: gioco.volte } : null,
    contrattoPreferito: contratto && contratto.volte >= 2 ? { contratto: contratto.valore, volte: contratto.volte } : null,
    meseTop: meseTop ? { mese: meseTop.valore, volte: meseTop.volte } : null,
    personaggio:
      fasciaTop && momentiDiGioco.length >= 10
        ? { tipo: fasciaTop.valore, quota: fasciaTop.volte / momentiDiGioco.length }
        : null,
    serieMassima: serieMassima(giorni),
  };
}

/**
 * Vale la pena mandarlo? Un riassunto di zeri è peggio di nessun riassunto:
 * serve un minimo di cose fatte e almeno qualche giorno diverso.
 */
export function vale(w: Wrapped): boolean {
  const cose = w.moduli + w.maniGiocate + w.aste + w.minigiochi;
  return cose >= 5 && w.giorniAttivi >= 2;
}

/**
 * Quanta parte degli altri ha fatto MENO punti: 0-100. `tutti` sono gli XP di
 * chi riceve il Wrapped (lo stesso insieme per tutti, così i confronti tornano).
 */
export function percentile(xp: number, tutti: number[]): number {
  if (tutti.length === 0) return 0;
  const sotto = tutti.filter((x) => x < xp).length;
  return Math.floor((sotto / tutti.length) * 100);
}
