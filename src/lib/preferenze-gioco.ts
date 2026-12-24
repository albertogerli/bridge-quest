"use client";

import { useSyncExternalStore } from "react";

/**
 * Le preferenze del tavolo, sul dispositivo: come si gioca una carta, quanti
 * colori ha il mazzo, il ritmo degli avversari, la vibrazione. I suoni usano
 * la chiave di sempre (`bq_sound`), una sola per tutto il sito.
 */
const PREFERENZE = {
  /** «due»: il primo tocco alza la carta, il secondo la gioca. */
  tocco: { chiave: "bq_tocco", valori: ["due", "uno"] },
  mazzo: { chiave: "bq_mazzo", valori: ["quattro", "due"] },
  /** «Velocità animazioni» delle impostazioni: fino al 24/12/2026 non la leggeva nessuno. */
  ritmo: { chiave: "bq_anim_speed", valori: ["normale", "lento", "veloce"] },
  vibrazione: { chiave: "bq_vibrazione", valori: ["on", "off"] },
  suono: { chiave: "bq_sound", valori: ["on", "off"] },
} as const;

export type NomePreferenza = keyof typeof PREFERENZE;
export type ValorePreferenza<N extends NomePreferenza> = (typeof PREFERENZE)[N]["valori"][number];

const EVENTO = "bq:preferenze-gioco";

/** Il valore salvato, o il primo dell'elenco se manca o non è valido. */
export function leggiPreferenza<N extends NomePreferenza>(nome: N): ValorePreferenza<N> {
  const { chiave, valori } = PREFERENZE[nome];
  try {
    const salvato = localStorage.getItem(chiave);
    if (salvato && (valori as readonly string[]).includes(salvato)) return salvato as ValorePreferenza<N>;
  } catch {}
  return valori[0];
}

export function scriviPreferenza<N extends NomePreferenza>(nome: N, valore: ValorePreferenza<N>) {
  try {
    localStorage.setItem(PREFERENZE[nome].chiave, valore);
  } catch {}
  if (nome === "mazzo") applicaMazzo();
  window.dispatchEvent(new Event(EVENTO));
}

/** I colori dei semi stanno in `globals.css`: qui si dice solo quale mazzo. */
export function applicaMazzo() {
  document.documentElement.dataset.mazzo = leggiPreferenza("mazzo");
}

function ascolta(avvisa: () => void) {
  window.addEventListener(EVENTO, avvisa);
  window.addEventListener("storage", avvisa);
  return () => {
    window.removeEventListener(EVENTO, avvisa);
    window.removeEventListener("storage", avvisa);
  };
}

export function usePreferenza<N extends NomePreferenza>(nome: N): ValorePreferenza<N> {
  return useSyncExternalStore(
    ascolta,
    () => leggiPreferenza(nome),
    () => PREFERENZE[nome].valori[0],
  );
}
