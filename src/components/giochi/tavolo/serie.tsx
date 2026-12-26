"use client";

import type { ReactNode } from "react";
import { Stelle } from "@/components/bridge/fine-mano";
import { ScenaPanno } from "@/components/bridge/scena-panno";
import { AltriGiochi } from "@/components/giochi/tavolo/vetrina";
import { CelebrationCombo } from "@/components/celebration-effects";
import { useT } from "@/contexts/traduzioni-provider";
import { useProfile } from "@/hooks/use-profile";
import { useRouter } from "@/hooks/use-router-lingua";
import type { GiocoTavolo } from "@/lib/giochi-tavolo";

/** Una tacca per mano: piena se è andata, bassa se no, trasparente se deve ancora venire. */
export function Tacche({ quante, esiti }: { quante: number; esiti: boolean[] }) {
  return (
    <span className="ml-2 inline-flex h-4 items-end gap-1 align-[-2px]" aria-hidden="true">
      {Array.from({ length: quante }, (_, i) => (
        <span key={i} className={`w-2 rounded-[2px] ${esiti[i] === true ? "h-4 bg-[#ffd873] lg:bg-emerald-600" : esiti[i] === false ? "h-2 bg-[#ff9a8a] lg:bg-red-600" : "h-4 bg-current opacity-25"}`} />
      ))}
    </span>
  );
}

/** La fine di una serie di mani: quanto hai fatto, il tuo record, e si ricomincia. */
export function FineSerie({ id, gioco, stelle, grande, frase, record, xp, ancora }: {
  id: GiocoTavolo;
  gioco: string;
  stelle: number;
  grande: ReactNode;
  frase: string;
  record?: string;
  xp: number;
  ancora: () => void;
}) {
  const t = useT();
  const router = useRouter();
  const { xpLabel } = useProfile();
  const esci = () => router.push("/gioca");
  return (
    <>
      <CelebrationCombo trigger={stelle === 3} type="medium" />
      <ScenaPanno
        indietro={esci}
        etichettaIndietro={t("Torna ai giochi")}
        etichetta={gioco}
        occhiello={gioco}
        titolo={t("Serie finita")}
        torna="fine"
        panno={
          <div role="status" className="m-auto px-4 py-6 text-center">
            <span className="text-[#ffd873] [&_svg]:h-11 [&_svg]:w-11"><Stelle n={stelle} /></span>
            <p className="mt-4 font-display text-6xl font-bold tabular-nums text-[#ffd873]">{grande}</p>
            <p className="mt-2 text-balance text-xl font-bold">{frase}</p>
            {record && <p className="mt-1 text-base text-white/85">{record}</p>}
            {xp > 0 && <p className="mt-3 text-lg font-bold text-[#ffd873]">+{xp} {xpLabel}</p>}
            <AltriGiochi tranne={id} />
          </div>
        }
        azioni={[{ etichetta: t("Un'altra serie"), onClick: ancora }, { etichetta: t("Altri giochi"), onClick: esci }]}
      />
    </>
  );
}

/** Il record di un gioco, nel browser. Restituisce quello di prima. */
export function segnaRecord(chiave: string, valore: number): number | null {
  try {
    const prima = localStorage.getItem(chiave);
    if (prima === null || Number(prima) < valore) localStorage.setItem(chiave, String(valore));
    return prima === null ? null : Number(prima);
  } catch { return null; }
}
export const scegliSalvato = (chiave: string, ammessi: string[]) => {
  try { const v = localStorage.getItem(chiave); if (v && ammessi.includes(v)) return v; } catch {}
  return ammessi[0];
};
export const salva = (chiave: string, valore: string) => { try { localStorage.setItem(chiave, valore); } catch {} };
