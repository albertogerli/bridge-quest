"use client";

/** Due o tre viste della stessa pagina, una alla volta. */
export function Linguette<V extends string>({
  nome,
  valore,
  voci,
  onScegli,
  className = "",
}: {
  /** Cosa si sta scegliendo, per chi usa lo screen reader. */
  nome: string;
  valore: V;
  voci: readonly (readonly [V, string])[];
  onScegli: (v: V) => void;
  className?: string;
}) {
  return (
    <div className={`grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-muted p-1 sm:max-w-md ${className}`} role="tablist" aria-label={nome}>
      {voci.map(([id, etichetta]) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={valore === id}
          onClick={() => onScegli(id)}
          className={`min-h-11 rounded-lg px-2 text-base font-semibold transition-colors ${valore === id ? "bg-card text-foreground shadow-sm dark:bg-primary dark:text-primary-foreground" : "text-muted-foreground"}`}
        >
          {etichetta}
        </button>
      ))}
    </div>
  );
}
