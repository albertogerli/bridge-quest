import type { ReactNode } from "react";
import { Gettone, type NomeGettone } from "@/components/tre/gettone";

const FONDI = { panno: "panno-bg", velluto: "velluto-bg", fiori: "corso-fiori", quadri: "corso-quadri", cuori: "corso-cuori", picche: "corso-picche" } as const;

/** L'inizio di una pagina: il suo gettone di smalto su un panno del suo colore. I testi arrivano già tradotti. */
export function TestataPagina({ titolo, sotto, gettone, fondo, children, className = "" }: {
  titolo: ReactNode;
  sotto?: ReactNode;
  gettone: NomeGettone;
  fondo: keyof typeof FONDI;
  /** Un'azione o un conto, sotto il testo. */
  children?: ReactNode;
  className?: string;
}) {
  return (
    <header className={`relative overflow-hidden rounded-3xl p-5 pr-28 text-white shadow-xl sm:p-8 sm:pr-56 ${FONDI[fondo]} ${className}`}>
      <Gettone nome={gettone} className="pointer-events-none absolute right-2 top-1/2 size-25 -translate-y-1/2 drop-shadow-2xl sm:right-6 sm:size-44" />
      <h1 className="font-display text-3xl font-bold leading-[1.08] text-balance sm:text-4xl">{titolo}</h1>
      {sotto && <p className="mt-2 max-w-lg text-base text-white/90 text-pretty">{sotto}</p>}
      {children && <div className="mt-4">{children}</div>}
    </header>
  );
}
