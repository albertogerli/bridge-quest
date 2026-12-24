"use client";

import { useState, type ReactNode } from "react";
import Image from "next/image";
import { Search, X } from "lucide-react";
import Link from "@/components/link";
import { useT } from "@/contexts/traduzioni-provider";
import { useLingua } from "@/hooks/use-lingua";

export interface Riga {
  id: string;
  nome: string;
  /** Il numero per cui si è in quella posizione. */
  valore: number;
  /** Livello, circolo, partite: una riga sola, piccola. */
  sotto?: string;
  href?: string;
  /** Solo se non è quella dell'ordine: chi sta oltre i primi cento. */
  posto?: number;
}

/** I gradini. Si legge primo, secondo, terzo; si vede il primo in mezzo. */
const PODIO = [
  { gradino: "h-28 sm:h-36", medaglia: "w-26 sm:w-36", dove: "order-2" },
  { gradino: "h-20 sm:h-24", medaglia: "w-20 sm:w-28", dove: "order-1" },
  { gradino: "h-14 sm:h-16", medaglia: "w-20 sm:w-28", dove: "order-3" },
] as const;

/**
 * UNA CLASSIFICA (24/12/2026): i primi tre sul podio, con le medaglie coniate
 * nello studio, gli altri in elenco. La usano tutte le schede.
 * `righe` arrivano già in ordine. La ricerca non cambia le posizioni: prima
 * chi si cercava risultava sempre primo.
 */
export function Elenco({ righe, unita, mio, nota, children }: { righe: Riga[]; unita: string; mio: string | null; nota?: string; /** Fra il podio e l'elenco. */ children?: ReactNode }) {
  const t = useT();
  const { lingua } = useLingua();
  const [cerca, setCerca] = useState("");
  const n = (v: number) => v.toLocaleString(lingua === "en" ? "en-US" : "it-IT");
  const conPosto = righe.map((r, i) => ({ ...r, posto: r.posto ?? i + 1 }));
  const q = cerca.trim().toLowerCase();
  const podio = conPosto.length >= 3;
  const elenco = q ? conPosto.filter((r) => `${r.nome} ${r.sotto ?? ""}`.toLowerCase().includes(q)) : podio ? conPosto.slice(3) : conPosto;
  const io = conPosto.findIndex((r) => r.id === mio);
  const davanti = io > 0 ? conPosto[io - 1] : null;

  return (
    <>
      <section className="panno-bg relative overflow-hidden rounded-3xl text-white shadow-xl">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_60%_at_50%_0%,rgb(255_236_190/0.28),transparent)]" aria-hidden="true" />
        {podio && (
          <ol className="relative mx-auto grid max-w-2xl grid-cols-3 items-end gap-2 px-3 pt-6 sm:gap-4 sm:px-6">
            {PODIO.map(({ gradino, medaglia, dove }, i) => {
              const r = conPosto[i];
              return (
                <li key={r.id} className={`min-w-0 text-center ${dove}`}>
                  <Image src={`/3d/medaglie/posto-${i + 1}.webp`} alt={t("{n}º posto", { n: i + 1 })} width={320} height={320} unoptimized priority className={`mx-auto h-auto drop-shadow-xl ${medaglia}`} />
                  <p className="mt-1 truncate font-display text-base font-bold sm:text-xl">{r.id === mio ? t("Tu") : r.nome}</p>
                  <p className="text-sm tabular-nums text-white/90">{n(r.valore)} {unita}</p>
                  <div className={`mt-2 rounded-t-xl border-x border-t border-white/15 bg-gradient-to-b from-white/20 to-white/5 ${gradino}`} aria-hidden="true" />
                </li>
              );
            })}
          </ol>
        )}
        {(io >= 0 || nota) && (
          <div className={`relative px-5 py-4 text-center ${podio ? "border-t border-white/20 bg-black/20" : ""}`}>
            {io >= 0 && (
              <p className="font-display text-lg font-bold">
                {t("Sei al {n}º posto", { n: conPosto[io].posto })}
                {davanti && davanti.valore > conPosto[io].valore && (
                  <span className="font-sans text-base font-normal text-white/90"> · {t("ancora {quanti} per raggiungere {nome}", { quanti: `${n(davanti.valore - conPosto[io].valore)} ${unita}`, nome: davanti.nome })}</span>
                )}
              </p>
            )}
            {nota && <p className="text-sm text-white/85 text-pretty">{nota}</p>}
          </div>
        )}
      </section>

      {children}

      {conPosto.length > 8 && (
        <div className="relative mt-5">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            value={cerca}
            onChange={(e) => setCerca(e.target.value)}
            aria-label={t("Cerca un giocatore…")}
            placeholder={t("Cerca un giocatore…")}
            className="h-12 w-full rounded-full border border-border bg-card pl-12 pr-12 text-base outline-none focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-primary/20"
          />
          {cerca && (
            <button type="button" onClick={() => setCerca("")} aria-label={t("Cancella ricerca")} className="absolute right-1 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-muted">
              <X className="size-5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {q && elenco.length === 0 && <p className="mt-6 text-center text-base text-muted-foreground">{t("Nessuno con questo nome.")}</p>}

      {elenco.length > 0 && (
        <ol className="mt-5 divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card shadow-sm">
          {elenco.map((r) => {
            const sonoIo = r.id === mio;
            return (
              <li key={r.id} className={`flex items-center gap-4 px-4 py-3 sm:px-6 ${sonoIo ? "bg-primary/10" : ""}`}>
                <span className="w-9 shrink-0 text-right font-display text-lg font-bold tabular-nums text-muted-foreground">{r.posto}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-semibold text-foreground">
                    {r.href ? <Link href={r.href} className="underline-offset-4 hover:underline">{r.nome}</Link> : r.nome}
                    {sonoIo && <span className="text-primary"> ({t("Tu")})</span>}
                  </span>
                  {r.sotto && <span className="block truncate text-sm text-muted-foreground">{r.sotto}</span>}
                </span>
                <span className="shrink-0 text-right text-base font-bold tabular-nums text-foreground">
                  {n(r.valore)} <span className="text-sm font-normal text-muted-foreground">{unita}</span>
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}
