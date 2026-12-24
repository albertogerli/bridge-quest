"use client";

import Link from "@/components/link";
import { Gettone, type NomeGettone } from "@/components/tre/gettone";
import { useT } from "@/contexts/traduzioni-provider";
import { useNascosti } from "@/hooks/use-permessi";

/**
 * Un gruppo di collegamenti in fondo a una pagina.
 *
 * PERCHÉ ESISTE. La barra del telefono aveva un cassetto «Altro» con dentro
 * otto destinazioni: profilo, amici, classifica, forum, negozio, trova ASD,
 * scopri, impostazioni. Un cassetto è il posto dove si mette quello che non
 * si è saputo dove mettere, e si riconosce da questo: le otto voci non
 * avevano niente in comune tranne l'essere avanzate.
 *
 * Tolto il cassetto, ognuna è andata dove la si cerca — le classifiche e gli
 * amici dentro Gioca, le dispense e il glossario dentro il Percorso, i premi
 * e le impostazioni nel Profilo. Questo componente è il modo di mostrarle lì
 * senza riscrivere tre volte la stessa griglia.
 *
 * NON È IL CASSETTO CON UN ALTRO NOME. La differenza è che ogni gruppo sta
 * nella pagina di cui parla, e ha un titolo che dice perché quelle voci sono
 * insieme. Se un giorno un gruppo si chiamasse «Altro», vorrebbe dire che
 * siamo tornati al punto di partenza.
 */
export interface Collegamento {
  href: string;
  /** Una tessera dello studio, mai un'emoji: quelle le disegna il telefono, diverse su ognuno. */
  icona: NomeGettone;
  /** In italiano: la traduzione la fa il componente. */
  etichetta: string;
  /** Una riga che dice cosa ci si trova. Senza, è un elenco di parole. */
  descrizione: string;
}

/**
 * Le voci che l'insegnante non ha nascosto.
 *
 * Fuori dal componente perché è l'unica regola qui dentro, e una regola
 * dentro un componente non si prova.
 */
export function vociVisibili(
  voci: readonly Collegamento[],
  nascosti: ReadonlySet<string>,
): Collegamento[] {
  return voci.filter((v) => !nascosti.has(v.href));
}

export function CollegamentiSezione({
  titolo,
  voci,
}: {
  titolo: string;
  voci: readonly Collegamento[];
}) {
  const t = useT();
  // Niente lucchetti: un lucchetto dice «ti stanno tenendo fuori», l'assenza
  // dice «non è ancora il momento». È la stessa scelta della barra.
  const { nascosti } = useNascosti();
  const visibili = vociVisibili(voci, nascosti);
  if (visibili.length === 0) return null;

  return (
    <section className="mt-8">
      <h2 className="mb-3 font-display text-2xl font-bold text-foreground">{t(titolo)}</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {visibili.map((v) => {
          return (
            <Link
              key={v.href}
              href={v.href}
              className="flex items-center gap-4 rounded-2xl border border-border bg-card p-3 shadow-sm transition-colors hover:border-primary/40"
            >
              <Gettone nome={v.icona} className="size-16" />
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-semibold leading-tight text-foreground">
                  {t(v.etichetta)}
                </span>
                <span className="mt-0.5 block text-sm leading-snug text-muted-foreground">
                  {t(v.descrizione)}
                </span>
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
