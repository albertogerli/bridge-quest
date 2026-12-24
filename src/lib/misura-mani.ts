import { track } from "@vercel/analytics";

/**
 * Quante mani si cominciano e quante si finiscono, per schermata.
 *
 * SOLO IL CONTO. Niente utente, niente classe, niente mano: del percorso resta
 * la parte che dice quale gioco è, mai gli identificativi che ci stanno dentro.
 */
export function schermataDelGioco(percorso: string): string {
  const parti = percorso.replace(/^\/en(?=\/|$)/, "").split("/").filter(Boolean);
  if (parti[0] === "classi") return parti[2] === "compito" ? "compito" : "classe";
  if (parti[0] === "gioca") return parti[1] && /^[a-z-]+$/.test(parti[1]) ? parti[1] : "gioca";
  return parti[0] && /^[a-z-]+$/.test(parti[0]) ? parti[0] : "home";
}

export function misuraMano(momento: "iniziata" | "ripresa" | "finita"): void {
  if (typeof window === "undefined") return;
  try {
    track(`mano-${momento}`, { schermata: schermataDelGioco(window.location.pathname) });
  } catch {
    // Una statistica mancata non deve mai fermare una mano.
  }
}
