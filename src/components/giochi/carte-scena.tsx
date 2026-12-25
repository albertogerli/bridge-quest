"use client";

import { PlayingCard } from "@/components/bridge/playing-card";
import { SegnoSeme } from "@/components/bridge/faccia-carta";
import { TestoSemi } from "@/components/bridge/testo-semi";
import { Ventaglio } from "@/components/bridge/ventaglio";
import { useT } from "@/contexts/traduzioni-provider";
import type { Card, Position, Suit } from "@/lib/bridge-engine";
import { handAriaLabel } from "@/lib/card-labels";
import { handHcp, sortHand } from "@/lib/deal-generator";
import { carteDaTesto } from "@/lib/mani-testo";
import { ordinaManoAlternata } from "@/lib/ordine-semi";

/** Le carte degli esercizi brevi, sul panno. */

const Nota = ({ children }: { children: React.ReactNode }) => (
  <p className="text-center text-base font-semibold">{children}</p>
);

/** Una mano a ventaglio, con una riga sotto. */
export function ManoScena({ carte, nota, larghezza = 68 }: { carte: Card[]; nota?: React.ReactNode; larghezza?: number }) {
  const t = useT();
  return (
    <div className="min-w-0">
      <Ventaglio carte={ordinaManoAlternata(carte)} larghezza={larghezza} etichetta={handAriaLabel(carte, undefined, t)} />
      {nota && <Nota>{nota}</Nota>}
    </div>
  );
}

/** Le due mani della linea, una sopra l'altra come al tavolo. */
export function DueMani({ nord, sud }: { nord: Card[]; sud: Card[] }) {
  const t = useT();
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
      <ManoScena carte={nord} larghezza={58} nota={<>{t("Nord")} · {t("{n} punti", { n: handHcp(nord) })}</>} />
      <ManoScena carte={sud} larghezza={58} nota={<>{t("Sud")} · {t("{n} punti", { n: handHcp(sud) })}</>} />
    </div>
  );
}

/** Poche carte in fila, scoperte del tutto; con `onGioca` si toccano. */
export function FilaCarte({ carte, etichetta, onGioca, segna }: {
  carte: Card[];
  etichetta?: string;
  onGioca?: (c: Card) => void;
  /** Quale carta accendere (la giusta) e quale spegnere. */
  segna?: (c: Card) => "accesa" | "spenta" | undefined;
}) {
  const larga = carte.length <= 4 ? 72 : 60;
  return (
    <div className="px-4">
      {etichetta && <p className="mb-1.5 text-center text-sm font-semibold text-white/90">{etichetta}</p>}
      <div className="flex justify-center" role="group" aria-label={etichetta}>
        {carte.map((c, i) => {
          const s = segna?.(c);
          return (
            <div
              key={c.suit + c.rank}
              inert={!onGioca}
              className={`min-w-0 ${i < carte.length - 1 ? "shrink" : "shrink-0"} transition-opacity ${s === "spenta" ? "opacity-45" : ""}`}
              style={{ flexBasis: larga + 6 }}
            >
              <PlayingCard card={c} cardWidth={larga} noHover={!onGioca} selected={s === "accesa"} onClick={onGioca && (() => onGioca(c))} />
            </div>
          );
        })}
      </div>
    </div>
  );
}

const SEMI: Suit[] = ["spade", "heart", "diamond", "club"];
const POSTI: { p: Position; nome: string; dove: string }[] = [
  { p: "north", nome: "Nord", dove: "col-span-2 [@media(max-height:520px)]:col-span-1 [@media(max-height:520px)]:col-start-2" },
  { p: "west", nome: "Ovest", dove: "[@media(max-height:520px)]:col-start-1 [@media(max-height:520px)]:row-span-2 [@media(max-height:520px)]:row-start-1" },
  { p: "east", nome: "Est", dove: "[@media(max-height:520px)]:col-start-3 [@media(max-height:520px)]:row-span-2 [@media(max-height:520px)]:row-start-1" },
  { p: "south", nome: "Sud", dove: "col-span-2 [@media(max-height:520px)]:col-span-1 [@media(max-height:520px)]:col-start-2" },
];

/**
 * Tutte e quattro le mani, nella forma del tavolo: Nord in alto, Sud in basso,
 * Ovest ed Est ai lati. È l'unico posto degli esercizi dove le carte sono
 * scritte: cinquantadue carte disegnate su un telefono non si leggono, e il
 * diagramma è la forma che i giocatori conoscono dai bollettini.
 */
export function Diagramma({ deal }: { deal: Record<Position, Card[]> }) {
  const t = useT();
  return (
    <div className="mx-auto grid w-full max-w-md grid-cols-2 items-center gap-2 px-3 [@media(max-height:520px)]:max-w-xl [@media(max-height:520px)]:grid-cols-3">
      {POSTI.map(({ p, nome, dove }) => (
        <div key={p} className={`w-full max-w-[11.5rem] justify-self-center rounded-xl bg-[var(--carta-fondo)] px-3 py-2 text-[#17212b] [@media(max-height:700px)]:py-1 ${dove}`}>
          <p className="text-sm font-bold">{t(nome)} <span className="font-normal">· {t("{n} punti", { n: handHcp(deal[p]) })}</span></p>
          {SEMI.map((s) => (
            <p key={s} className="flex items-center gap-1.5 whitespace-nowrap text-base font-bold leading-snug [@media(max-height:700px)]:text-sm [@media(max-height:700px)]:leading-tight">
              <span style={{ color: `var(--carta-${s})` }}><SegnoSeme seme={s} className="h-4 w-4" /></span>
              {sortHand(deal[p]).filter((c) => c.suit === s).map((c) => c.rank).join(" ") || "—"}
            </p>
          ))}
        </div>
      ))}
    </div>
  );
}

/** Le carte di un contenuto scritto a parole: disegnate se si può, altrimenti il testo. */
export function CarteDaTesto({ testo }: { testo: string }) {
  const gruppi = carteDaTesto(testo);
  if (!gruppi) {
    return <p className="mx-4 justify-self-center rounded-xl bg-[var(--carta-fondo)] px-4 py-3 text-center text-xl font-bold text-[#17212b]"><TestoSemi testo={testo} /></p>;
  }
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
      {gruppi.map((g, i) => g.length > 7 ? <ManoScena key={i} carte={g} /> : <FilaCarte key={i} carte={g} />)}
    </div>
  );
}
