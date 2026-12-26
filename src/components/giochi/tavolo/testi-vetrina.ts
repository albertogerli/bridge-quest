import type { GiocoTavolo } from "@/lib/giochi-tavolo";
import type { Traduttore } from "@/lib/traduzioni";

/** Come si presentano i quattro giochi: il nome, cosa fai, e la frase per chi riceve il link. */
export const testiVetrina = (t: Traduttore): Record<GiocoTavolo, { nome: string; promessa: string; invito: string }> => ({
  finale: {
    nome: t("Il Finale"),
    promessa: t("Vedi tutte le carte. Trovi la strada?"),
    invito: t("Le ultime carte di una mano, tutte scoperte. La difesa non sbaglia mai: trova l'unica strada. Si gioca subito, senza registrarsi."),
  },
  affondali: {
    nome: t("Affondali!"),
    promessa: t("Una sola carta ferma il contratto."),
    invito: t("Il dichiarante sta per farcela e una sola carta lo ferma. Qual è? Si gioca subito, senza registrarsi."),
  },
  detective: {
    nome: t("Detective"),
    promessa: t("Chi nasconde la Dama?"),
    invito: t("Guarda giocare la mano, raccogli gli indizi e scopri chi ha la Dama. Si gioca subito, senza registrarsi."),
  },
  scalata: {
    nome: t("La Scalata"),
    promessa: t("Tre vite, dieci contratti, una cima."),
    invito: t("Da 1SA al grande slam: dieci contratti sempre più alti e tre vite sole. Fin dove arrivi? Si gioca subito, senza registrarsi."),
  },
});
