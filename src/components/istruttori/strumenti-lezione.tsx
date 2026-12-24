"use client";

import Link from "@/components/link";
import { Archive, BookOpen, ChevronRight, FlaskConical, Layers, Library, ListChecks, Presentation, Printer, Users, Wand2, type LucideIcon } from "lucide-react";
import { Gettone, type NomeGettone } from "@/components/tre/gettone";
import { useT } from "@/contexts/traduzioni-provider";

/**
 * Gli strumenti per la lezione, in un posto solo.
 *
 * Stesso elenco nel portale istruttori e nel riquadro della home: due copie
 * divergono al primo strumento nuovo, e uno dei due percorsi resta indietro
 * senza che nessuno se ne accorga. È già successo — il generatore di mani è
 * rimasto per un po' senza alcun collegamento nella navigazione.
 */
export interface Strumento {
  href: string;
  titolo: string;
  descrizione: string;
  icona: NomeGettone;
  /** Nel menù laterale, dove lo spazio è una riga. */
  IconaMenu: LucideIcon;
}

export const STRUMENTI_LEZIONE: Strumento[] = [
  {
    href: "/istruttori/tavolo",
    titolo: "Tavolo condiviso",
    descrizione: "Tu vedi tutte le mani, gli allievi solo la propria",
    icona: "tavolo",
    IconaMenu: Users,
  },
  {
    href: "/istruttori/genera-mani",
    titolo: "Genera mani",
    descrizione: "Mani su misura per l'argomento della lezione",
    icona: "genera",
    IconaMenu: Wand2,
  },
  {
    href: "/istruttori/studio",
    titolo: "Tavolo di studio",
    descrizione: "Cambia una carta e vedi quanto costa, presa per presa",
    icona: "studio",
    IconaMenu: FlaskConical,
  },
  {
    href: "/istruttori/lavagna",
    titolo: "Lavagna",
    descrizione: "Da proiettare in aula: si scopre una mano per volta",
    icona: "lavagna",
    IconaMenu: Presentation,
  },
  {
    href: "/istruttori/archivio",
    titolo: "Le tue mani",
    descrizione: "Riapri una posizione salvata, esattamente dov'era",
    icona: "archivio",
    IconaMenu: Archive,
  },
  {
    href: "/istruttori/combinazione",
    titolo: "Combinazioni",
    descrizione: "Poche carte per posto: l'impasse senza il resto della smazzata",
    icona: "combinazioni",
    IconaMenu: Layers,
  },
  {
    href: "/istruttori/libreria",
    titolo: "Libreria",
    descrizione: "Materiale già pronto, preparato dagli altri insegnanti",
    icona: "libreria",
    IconaMenu: Library,
  },
  {
    href: "/istruttori/materiali",
    titolo: "Materiali del corso",
    descrizione: "Slide e dispense ufficiali, da proiettare o da stampare",
    icona: "materiali",
    IconaMenu: BookOpen,
  },
  {
    href: "/istruttori/domande",
    titolo: "Esercizi",
    descrizione: "Gli esercizi della Commissione per lezione: da assegnare online o stampare",
    icona: "esercizi",
    IconaMenu: ListChecks,
  },
  {
    href: "/istruttori/dispensa",
    // Non «Dispensa»: la dispensa è il fascicolo della Commissione, in
    // «Materiali del corso». Con lo stesso nome Trevissoi cercava quella e
    // trovava questa (02/11/2026).
    titolo: "Foglio delle mani",
    descrizione: "Le mani da consegnare, con le soluzioni in fondo",
    icona: "foglio",
    IconaMenu: Printer,
  },
];

export function StrumentiLezione({ className = "" }: { className?: string }) {
  const t = useT();
  return (
    <div className={`grid gap-3 sm:grid-cols-2 ${className}`}>
      {STRUMENTI_LEZIONE.map(({ href, titolo, descrizione, icona }) => (
        <Link
          key={href}
          href={href}
          className="flex items-center gap-4 rounded-2xl border border-border bg-card p-3 shadow-sm transition-colors hover:border-primary/40"
        >
          <Gettone nome={icona} className="size-15" />
          <div className="min-w-0 flex-1">
            <p className="text-lg font-semibold leading-tight">{t(titolo)}</p>
            <p className="mt-0.5 text-sm text-muted-foreground text-pretty">{t(descrizione)}</p>
          </div>
          <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" aria-hidden="true" />
        </Link>
      ))}
    </div>
  );
}
