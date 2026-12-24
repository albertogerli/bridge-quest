import { useContrattoLeggibile } from "@/hooks/use-contratto-leggibile";
import { normalizeSuit } from "@/lib/card-labels";
import { SegnoSeme } from "@/components/bridge/faccia-carta";

/** «4♠» con il seme disegnato e del suo colore, come sulle carte. */
export function ContrattoColorato({ contratto }: { contratto: string }) {
  const contrattoLeggibile = useContrattoLeggibile();
  const testo = contrattoLeggibile(contratto);
  return (
    <span className="inline-flex items-center text-lg font-extrabold leading-none" aria-label={testo}>
      {[...testo].map((c, i) => {
        const seme = "♠♥♦♣".includes(c) ? normalizeSuit(c) : null;
        return seme ? (
          <span key={i} className="inline-flex" style={{ color: `var(--carta-${seme})` }} aria-hidden="true">
            <SegnoSeme seme={seme} className="h-[1em] w-[1em]" />
          </span>
        ) : (
          <span key={i} aria-hidden="true" className="whitespace-pre">{c}</span>
        );
      })}
    </span>
  );
}
