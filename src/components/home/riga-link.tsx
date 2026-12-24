import { ChevronRight } from "lucide-react";
import { Gettone, type NomeGettone } from "@/components/tre/gettone";
import Link from "@/components/link";

/**
 * Un riquadro-collegamento della home: il suo gettone, titolo, una riga
 * di spiegazione, la freccia. Prima ogni avviso aveva il suo disegno, la sua
 * larghezza massima e il suo margine, e messi in fila non stavano allineati
 * (18/11/2026). Adesso sono tutti questo.
 */
export function RigaLink({
  href,
  icona,
  titolo,
  testo,
  extra,
  statica,
}: {
  href: string;
  icona: NomeGettone;
  titolo: string;
  testo?: string;
  extra?: React.ReactNode;
  /**
   * Una pagina statica di `public/` (le guide): `<a>` in una scheda nuova, non
   * `Link`, che proverebbe a navigarci come a una rotta dell'app.
   */
  statica?: boolean;
}) {
  const classe =
    "flex min-h-16 items-center gap-4 rounded-2xl border border-border bg-card p-3 shadow-sm transition-colors hover:border-primary/40";
  const dentro = (
    <>
      <Gettone nome={icona} className="size-14" />
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-semibold leading-tight text-pretty">{titolo}</span>
        {testo && <span className="mt-0.5 block text-sm text-muted-foreground text-pretty">{testo}</span>}
      </span>
      {extra}
      <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
    </>
  );
  return statica ? (
    <a href={href} target="_blank" rel="noopener" className={classe}>
      {dentro}
    </a>
  ) : (
    <Link href={href} className={classe}>
      {dentro}
    </Link>
  );
}
