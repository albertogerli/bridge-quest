"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { aTempo } from "@/hooks/use-bridge-game";
import { useSounds } from "@/hooks/use-sounds";
import { partnershipOf, playCard, type Card, type GameState, type Position, type TrickPlay } from "@/lib/bridge-engine";
import { reportError } from "@/lib/report-error";

/**
 * Un tavolo che parte da una posizione qualunque, per i giochi brevi.
 *
 * `useBridgeGame` porta con sé la mano intera: BEN, la ripresa, i reclami.
 * Qui bastano gli stati uno dopo l'altro, così si torna a una carta precisa
 * («l'errore è questo») accorciando la lista. Chi non è fra gli `umani` gioca
 * la carta di `scegli`. Per una posizione nuova si rimonta con una `key`.
 */
export function useTavoloGuidato({ inizio, umani, scegli, ferma = false, attesa = 550, fino = Infinity }: {
  inizio: GameState;
  umani: Position[];
  scegli: (s: GameState, passo: number) => Card | Promise<Card>;
  ferma?: boolean;
  /** Quanto aspetta ogni carta giocata da sola. */
  attesa?: number;
  /** Dopo quante carte si ferma da solo. */
  fino?: number;
}) {
  const [passi, setPassi] = useState([inizio]);
  const [ultima, setUltima] = useState<TrickPlay[] | null>(null);
  const { playSound } = useSounds();
  const stato = passi[passi.length - 1];
  const tocca = !ultima && !ferma && stato.phase === "playing" && umani.includes(stato.currentPlayer);

  const gioca = (carta: Card) => {
    const dopo = playCard(stato, stato.currentPlayer, carta);
    setPassi([...passi, dopo]);
    playSound("cardPlay", 0.13);
    const presa = dopo.tricks.length > stato.tricks.length ? dopo.tricks[dopo.tricks.length - 1] : null;
    if (presa) {
      setUltima(presa.plays);
      playSound(presa.winner && partnershipOf(presa.winner) === "ns" ? "trickWon" : "trickLost", 0.36);
    }
  };
  /** Torna allo stato numero `n`, o sostituisce tutto con quelli dati. */
  const torna = (n: number) => { setUltima(null); setPassi(passi.slice(0, n + 1)); };

  useEffect(() => {
    if (!ultima) return;
    const id = setTimeout(() => setUltima(null), aTempo(1000));
    return () => clearTimeout(id);
  }, [ultima]);

  const daSola = !ultima && !ferma && passi.length <= fino && stato.phase === "playing" && !umani.includes(stato.currentPlayer);
  const chiedi = useEffectEvent(() => scegli(stato, passi.length - 1));
  const posa = useEffectEvent(gioca);
  useEffect(() => {
    if (!daSola) return;
    let vivo = true;
    const id = setTimeout(async () => {
      try {
        const carta = await chiedi();
        if (vivo) posa(carta);
      } catch (err) {
        reportError("tavolo-guidato:carta", err);
      }
    }, aTempo(attesa));
    return () => { vivo = false; clearTimeout(id); };
  }, [daSola, stato, attesa]);

  return { stato, passi, ultima, tocca, gioca, torna, finita: stato.phase === "finished" && !ultima };
}

export type TavoloGuidatoHook = ReturnType<typeof useTavoloGuidato>;
