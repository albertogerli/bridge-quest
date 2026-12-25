"use client";

import { useMemo, type ReactNode } from "react";
import { BridgeTable } from "@/components/bridge/bridge-table";
import { PannelloMano } from "@/components/bridge/pannello-mano";
import type { CardData } from "@/components/bridge/playing-card";
import { SchermataTavolo, type SchermataTavoloProps } from "@/components/bridge/schermata-tavolo";
import type { BridgeGameHook } from "@/hooks/use-bridge-game";
import {
  getDummy,
  parseContract,
  partnershipOf,
  toDisplayPosition,
  toGamePosition,
  type Card,
  type Position,
} from "@/lib/bridge-engine";
import type { BiddingData, Vulnerability } from "@/lib/catalog";
import { useContrattoLeggibile } from "@/hooks/use-contratto-leggibile";
import { useT } from "@/contexts/traduzioni-provider";

const LETTERA: Record<Position, string> = { north: "N", south: "S", east: "E", west: "W" };
const POSTI: Position[] = ["north", "east", "south", "west"];

/**
 * Una mano da giocare: dalla partita (`useBridgeGame`) alla schermata.
 *
 * Qui stanno le conversioni fra il posto vero e quello a video, che ogni gioco
 * si riscriveva: chi sta in basso (`inBasso`, di norma il dichiarante), quali
 * mani sono coperte, la presa in corso, il conto delle prese.
 */
export function PartitaAlTavolo({
  game,
  mano,
  inBasso = mano.declarer,
  coperta,
  soloUltima = false,
  voci = [],
  licita = mano.bidding,
  children,
  ...schermo
}: {
  game: BridgeGameHook;
  mano: {
    hands: Record<Position, Card[]>;
    contract: string;
    declarer: Position;
    vulnerability?: Vulnerability;
    bidding?: BiddingData | null;
  };
  inBasso?: Position;
  /** Quali posti veri sono coperti. Di norma: tutti tranne dichiarante e morto. */
  coperta?: (posto: Position) => boolean;
  /** Nelle sfide si rivede solo l'ultima presa, come al tavolo. */
  soloUltima?: boolean;
  /** Voci in più accanto a contratto e obiettivo nel pannello. */
  voci?: { nome: string; valore: ReactNode }[];
  licita?: BiddingData | null;
  children?: ReactNode;
} & Omit<SchermataTavoloProps, "game" | "contratto" | "prese" | "pannello" | "tavolo" | "difesa" | "licita">) {
  const contrattoLeggibile = useContrattoLeggibile();
  const t = useT();
  const { declarer, contract } = mano;
  const { tricksNeeded, trumpSuit } = parseContract(contract);
  const morto = getDummy(declarer);
  const stato = game.gameState;
  const conto = stato?.trickCount ?? { ns: 0, ew: 0 };
  const di = (p: Position) => conto[partnershipOf(p)];
  const loro = conto.ns + conto.ew - di(declarer);
  const prese = { dichiarante: di(declarer), difesa: loro, obiettivo: tricksNeeded };
  const inDifesa = partnershipOf(inBasso) !== partnershipOf(declarer);
  const vero = (video: Position) => toGamePosition(video, inBasso);
  const nascosta = coperta ?? ((p: Position) => p !== declarer && p !== morto);
  const giocate = stato?.tricks;
  const esiti = useMemo(
    () => (giocate ?? []).map((g) => !!g.winner && partnershipOf(g.winner) === partnershipOf(inBasso)),
    [giocate, inBasso],
  );
  const mani = stato?.hands ?? mano.hands;
  const presa = game.phase === "trick-complete" && game.lastTrick ? game.lastTrick : stato?.currentTrick ?? [];
  // La zona è quella dei posti veri: a tavolo girato di un quarto si scambia.
  const zona = mano.vulnerability ?? "none";
  const zonaVideo = zona === "none" || zona === "both" || partnershipOf(inBasso) === "ns" ? zona : zona === "ns" ? "ew" : "ns";

  const dati = [
    ...(schermo.soloObiettivo ? [] : [{ nome: t("Contratto"), valore: contrattoLeggibile(contract) }]),
    { nome: t("Obiettivo"), valore: t("{n} prese", { n: inDifesa ? 14 - tricksNeeded : tricksNeeded }) },
    inDifesa || schermo.soloObiettivo
      ? { nome: t("Prese: tue / avversari"), valore: inDifesa ? `${prese.difesa} / ${prese.dichiarante}` : `${prese.dichiarante} / ${prese.difesa}` }
      : { nome: t("Dich. / Dif."), valore: `${prese.dichiarante} / ${prese.difesa}` },
    ...voci,
  ];

  return (
    <SchermataTavolo
      {...schermo}
      game={game}
      contratto={contract}
      prese={prese}
      difesa={inDifesa}
      licita={licita}
      pannello={
        <PannelloMano
          soloUltima={soloUltima}
          prese={stato?.tricks ?? []}
          presaInCorso={stato?.currentTrick ?? []}
          licita={licita ?? null}
          intestazione={
            <dl className="flex flex-wrap gap-x-5 gap-y-2 pr-12 xl:pr-0">
              {dati.map((d) => (
                <div key={d.nome}>
                  <dt className="text-sm text-muted-foreground">{d.nome}</dt>
                  <dd className="text-lg font-bold tabular-nums">{d.valore}</dd>
                </div>
              ))}
            </dl>
          }
        />
      }
      tavolo={
        <BridgeTable
          ancora={inBasso}
          north={mani[vero("north")] as CardData[]}
          east={mani[vero("east")] as CardData[]}
          south={mani[vero("south")] as CardData[]}
          west={mani[vero("west")] as CardData[]}
          {...Object.fromEntries(POSTI.map((p) => [`${p}FaceDown`, nascosta(vero(p))]))}
          currentTrick={presa.map((c) => ({ position: toDisplayPosition(c.position, inBasso), card: c.card as CardData }))}
          contract={contract}
          declarer={LETTERA[toDisplayPosition(declarer, inBasso)]}
          dummy={LETTERA[toDisplayPosition(morto, inBasso)]}
          vulnerability={zonaVideo}
          trickCount={{ ns: prese.dichiarante, ew: prese.difesa }}
          esiti={esiti}
          onPlayCard={(video, i) => {
            const carta = stato?.hands[vero(video as Position)]?.[i];
            if (carta) game.handleCardPlay(carta);
          }}
          highlightedCards={game.validCards as CardData[]}
          activePosition={game.isPlayerTurn && stato ? toDisplayPosition(stato.currentPlayer, inBasso) : undefined}
          disabled={!game.isPlayerTurn}
          trumpSuit={trumpSuit}
        />
      }
    >
      {children}
    </SchermataTavolo>
  );
}
