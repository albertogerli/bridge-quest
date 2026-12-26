/**
 * Dove può andare chi ha premuto «Prova senza account».
 *
 * IL BUCO. La modalità ospite esisteva solo nella home: il cancello del sito
 * (`layout-shell.tsx`) non la conosceva. Chi provava senza account faceva
 * l'avvio guidato, arrivava sulla bacheca, e OGNI riquadro — Gioca, Percorso,
 * la prima mano — lo rimandava al login. È l'errore che CLAUDE.md chiama «la
 * prima schermata chiede invece di dare», ed è stato trovato il 28/09/2026
 * nel controllo fatto da un browser senza account, non dalla console.
 *
 * UNA LISTA E NON «TUTTO». Qui stanno solo le pagine che funzionano senza un
 * utente: studiare e giocare contro il computer, con i progressi nel browser.
 * Restano fuori quelle che hanno bisogno di un account vero — sfidare un
 * amico, i tornei con la classifica, la licita con BEN (le sue rotte
 * rispondono 401 a chi non è collegato), il profilo. Lì il login è la
 * risposta giusta, perché è quello che chiedono.
 */

import { GIOCHI_TAVOLO, rottaDi } from "@/lib/giochi-tavolo";

const PAGINE_OSPITE = [
  "/prima-mano",
  "/impara",
  "/lezioni",
  "/scopri",
  "/trova-circolo",
  "/guida",
  "/dispense",
  "/ripasso",
] as const;

/** I giochi contro il computer: il resto di `/gioca` resta per chi ha un account. */
const GIOCHI_OSPITE = [
  "minibridge",
  "mano-guidata",
  "smazzata",
  "mano-del-giorno",
  "sfida",
  "quiz-lampo",
  "memory",
  "conta-veloce",
  "cosa-apri",
  "allenamento",
  "impasse",
  "segnali",
  "trova-errore",
  "quale-contratto",
  "quiz-prese",
  "pratica",
  "pratica-licita",
  "analisi",
  "finale",
  "affondali",
  "detective",
  "scalata",
] as const;

/** `percorso` senza prefisso di lingua (vedi `usePercorso`). */
export function apertaAgliOspiti(percorso: string): boolean {
  const p = percorso.split("?")[0].replace(/\/+$/, "") || "/";
  if (PAGINE_OSPITE.some((r) => p === r || p.startsWith(`${r}/`))) return true;
  if (p === "/gioca" || p === "/gioca/allenamento/misto") return true;
  const gioco = /^\/gioca\/([^/]+)$/.exec(p)?.[1];
  return !!gioco && (GIOCHI_OSPITE as readonly string[]).includes(gioco);
}

/**
 * I giochi al tavolo si aprono a chiunque, anche a chi sul sito non è mai
 * stato: chi riceve «ci riesci?» da un amico deve trovare le carte, non il
 * login (26/12/2026: trovava il login). Aprirne uno vale «Prova senza account»,
 * così anche «Altri giochi», dopo, porta ai giochi.
 */
export function entraDaOspite(percorso: string): boolean {
  const p = percorso.split("?")[0].replace(/\/+$/, "");
  return GIOCHI_TAVOLO.some((g) => p === rottaDi(g));
}

/**
 * Se il cancello deve mandare al login.
 *
 * LO STATO DELL'OSPITE SI RILEGGE QUI, NON SI PRENDE DALLO STATO DI REACT.
 * «Prova senza account» scrive `bq_guest` senza cambiare indirizzo: la shell
 * lo aveva letto all'apertura (non ospite) e lo rileggeva solo cambiando
 * pagina. Al primo tocco su «Percorso» il cancello girava nello stesso
 * passaggio della rilettura, con il valore vecchio, e rimandava al login un
 * ospite appena entrato — trovato il 05/11/2026 provando l'app Android come la
 * proverebbe il revisore di Google. `salvato` è quello che c'è nel browser
 * adesso; `stato` quello di React, che può essere in ritardo di un giro.
 */
export function vaAlLogin(p: {
  caricando: boolean;
  utente: boolean;
  pubblica: boolean;
  percorso: string;
  stato: boolean | null;
  salvato: boolean;
}): boolean {
  if (p.caricando || p.utente || p.pubblica) return false;
  // Non si sa ancora se è un ospite: si aspetta, invece di indovinare.
  if (p.stato === null) return false;
  const ospite = p.stato || p.salvato;
  return !(ospite && apertaAgliOspiti(p.percorso));
}
