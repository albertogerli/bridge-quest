import type { CardSuit } from "@/lib/card-labels";

/** Il seme che dà il nome al corso: «cuori-licita» è cuori. Picche per ciò che non ne ha uno. */
export function semeDelCorso(id: string): CardSuit {
  if (id.startsWith("fiori")) return "club";
  if (id.startsWith("quadri")) return "diamond";
  if (id.startsWith("cuori")) return "heart";
  return "spade";
}

/** Il seme scolpito nello studio (`scripts/atelier`). */
export const immagineSeme = (seme: CardSuit) => `/3d/semi/${seme}.webp`;

/** Il panno tinto del seme (classi in `globals.css`). */
export const FONDO_CORSO: Record<CardSuit, string> = { club: "corso-fiori", diamond: "corso-quadri", heart: "corso-cuori", spade: "corso-picche" };
