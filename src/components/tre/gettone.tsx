import Image from "next/image";

/** Le tessere di smalto prodotte nello studio (`GETTONI` in `scripts/atelier/elenco.mjs`). */
export type NomeGettone =
  | "caso" | "scegli" | "licita" | "minibridge" | "guidata" | "analisi"
  | "apri" | "prese" | "contratto" | "impasse" | "segnali" | "errore" | "conta" | "dichiara" | "pratica" | "lampo" | "memory"
  | "finale" | "affondali" | "detective" | "scalata"
  | "sfida" | "torneo" | "torneo-licita" | "classifica"
  | "licita-amico" | "sfida-amico" | "coppie" | "link" | "amici" | "compagno" | "forum"
  | "ripasso" | "obiettivi" | "dispense" | "glossario" | "guida" | "prima-mano"
  | "negozio" | "collezione" | "impostazioni" | "corsi" | "circolo" | "scopri"
  | "tavolo" | "genera" | "studio" | "lavagna" | "archivio" | "combinazioni" | "libreria" | "materiali" | "esercizi" | "foglio";

/** L'icona di una pagina. Decorativa: il nome è sempre scritto accanto. */
export function Gettone({ nome, className = "size-14" }: { nome: NomeGettone; className?: string }) {
  return <Image src={`/3d/gettoni/${nome}.webp`} alt="" width={232} height={232} unoptimized loading="lazy" className={`shrink-0 ${className}`} />;
}
