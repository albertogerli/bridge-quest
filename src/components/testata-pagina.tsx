import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import Link from "@/components/link";
import { Gettone, type NomeGettone } from "@/components/tre/gettone";

const FONDI = { panno: "panno-bg", velluto: "velluto-bg", fiori: "corso-fiori", quadri: "corso-quadri", cuori: "corso-cuori", picche: "corso-picche" } as const;

/** L'inizio di una pagina: il suo gettone di smalto su un panno del suo colore. I testi arrivano già tradotti. */
export function TestataPagina({ titolo, sotto, gettone, fondo, indietro, compatta, children, className = "" }: {
  titolo: ReactNode;
  sotto?: ReactNode;
  gettone: NomeGettone;
  fondo: keyof typeof FONDI;
  /** Per le pagine di lavoro (insegnanti, strumenti): stessa testata, metà altezza. */
  compatta?: boolean;
  /** La strada di ritorno, sopra la testata. */
  indietro?: { href: string; testo: string };
  /** Un'azione o un conto, sotto il testo. */
  children?: ReactNode;
  className?: string;
}) {
  const testata = (
    <header className={`relative flex flex-col justify-center overflow-hidden rounded-3xl text-white ${compatta ? "min-h-22 p-4 pr-22 shadow-md sm:min-h-28 sm:px-6 sm:pr-36" : "min-h-30 p-5 pr-28 shadow-xl sm:min-h-44 sm:p-8 sm:pr-52"} ${FONDI[fondo]} ${className}`}>
      <Gettone nome={gettone} className={`pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 drop-shadow-2xl sm:right-6 ${compatta ? "size-18 sm:size-24" : "size-25 sm:size-38"}`} />
      <h1 className={`font-display font-bold leading-[1.08] text-balance ${compatta ? "text-2xl sm:text-3xl" : "text-3xl sm:text-4xl"}`}>{titolo}</h1>
      {sotto && <p className="mt-1.5 max-w-xl text-base text-white/90 text-pretty">{sotto}</p>}
      {children && <div className={compatta ? "mt-3" : "mt-4"}>{children}</div>}
    </header>
  );
  if (!indietro) return testata;
  return (
    <div>
      <Link href={indietro.href} className="mb-2 inline-flex min-h-11 items-center gap-1 text-base text-muted-foreground transition-colors hover:text-foreground">
        <ChevronLeft className="size-5" aria-hidden="true" />
        {indietro.testo}
      </Link>
      {testata}
    </div>
  );
}
