"use client";

/**
 * Suggerimenti a gradini, tre per ogni carta da scegliere:
 *   1. una domanda da farsi (gratis)
 *   2. il colore giusto
 *   3. la carta
 *
 * La carta viene dallo stesso robot che gioca gli avversari esperti quando BEN
 * è spento (`robot-pimc.ts`): ragiona solo su quello che vede l'allievo — la
 * mano, il morto, le carte uscite. Prima veniva da un doppio morto nel finale,
 * che guardava le mani coperte: il consiglio «giocava per la caduta» perché
 * sapeva dov'era la Dama, e insegnava la cosa sbagliata.
 *
 * Dal secondo gradino in poi costa XP a fine mano: la pagina lo sa da
 * `onUsato`.
 */

import { useState } from "react";
import type { Card, GameState, Suit } from "@/lib/bridge-engine";
import { aiSelectCard, cardToString } from "@/lib/bridge-engine";
import { scegliCartaPimc } from "@/lib/robot-pimc";
import { reportError } from "@/lib/report-error";
import { useT } from "@/contexts/traduzioni-provider";

/** Come il robot esperto: venti campioni, ma l'allievo aspetta, quindi un tetto. */
const MONDI = 20;
const BUDGET_MS = 1500;

const NOMI: Record<Suit, string> = { spade: "picche", heart: "cuori", diamond: "quadri", club: "fiori" };

export interface Suggerimento {
  gradino: number;
  testo: string | null;
  pensa: boolean;
  /** `null` quando non c'è altro da dire, o non tocca all'allievo. */
  chiedi: (() => void) | null;
}

export function useSuggerimento(stato: GameState | null, tocca: boolean, onUsato?: (gradino: number) => void): Suggerimento {
  const t = useT();
  const turno = stato ? `${stato.tricks.length}-${stato.currentTrick.length}-${stato.currentPlayer}` : "";
  // Il consiglio vale per una scelta sola: al turno dopo si riparte da zero.
  const [dato, setDato] = useState<{ turno: string; gradino: number; pensa: boolean; carta: Card | null; ragionata: boolean }>({
    turno: "", gradino: 0, pensa: false, carta: null, ragionata: false,
  });
  const ora = dato.turno === turno ? dato : { turno, gradino: 0, pensa: false, carta: null, ragionata: false };

  if (!stato || !tocca || stato.phase === "finished") return { gradino: 0, testo: null, pensa: false, chiedi: null };

  const avanti = async () => {
    if (ora.pensa || ora.gradino >= 3) return;
    const gradino = ora.gradino + 1;
    let { carta, ragionata } = ora;
    if (gradino >= 2 && !carta) {
      setDato({ ...ora, pensa: true });
      try {
        carta = await scegliCartaPimc(stato, stato.currentPlayer, { mondi: MONDI, budgetMs: BUDGET_MS });
      } catch (err) {
        reportError("hint:pimc", err);
      }
      ragionata = !!carta;
      carta ??= aiSelectCard(stato, stato.currentPlayer);
    }
    const nuovo = { turno, gradino, pensa: false, carta, ragionata };
    // Nel frattempo può aver giocato: allora il consiglio non serve più.
    setDato((d) => (gradino >= 2 && d.turno !== turno ? d : nuovo));
    onUsato?.(gradino);
  };

  const testo = () => {
    if (ora.gradino === 0) return null;
    if (ora.gradino === 1)
      return stato.currentTrick.length === 0
        ? t("Prima di giocare: conta le prese sicure e chiediti dove puoi svilupparne altre.")
        : t("Osserva la presa: chi sta vincendo? Vale la pena impegnare una carta alta?");
    if (!ora.carta) return null;
    if (ora.gradino === 2) return t("Il colore giusto è {colore}.", { colore: t(NOMI[ora.carta.suit]) });
    return ora.ragionata
      ? t("Gioca {carta}: è quella che rende di più su tutte le distribuzioni possibili delle carte che non vedi.", { carta: cardToString(ora.carta) })
      : t("Gioca {carta}: è il consiglio dell'esperto.", { carta: cardToString(ora.carta) });
  };

  return { gradino: ora.gradino, testo: testo(), pensa: ora.pensa, chiedi: ora.gradino < 3 ? () => void avanti() : null };
}
