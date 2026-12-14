/**
 * Quando chiedere una valutazione dell'app (le stelline dell'App Store).
 *
 * LA FINESTRA È QUELLA DEL SISTEMA, NON UNA NOSTRA. Apple chiede di usare la
 * sua (`requestReview`) e non ammette richieste fatte in casa; è lei a
 * decidere se mostrarla davvero e non più di tre volte l'anno per persona.
 * Noi scegliamo solo il MOMENTO in cui proporla — ed è quello che conta:
 * chiesta all'apertura a uno che non ha ancora fatto niente è un fastidio,
 * chiesta dopo un modulo finito bene è una domanda a cui si risponde volentieri.
 *
 * Il sito è lo stesso per browser e app: fuori dall'app iOS, e nelle versioni
 * dell'app che non hanno ancora il componente nativo (fino alla 1.0), questa
 * funzione non fa niente.
 */

import { getPlatform, type Platform } from "@/lib/native-bridge";
import { useGameStore } from "@/store/use-game-store";

const CHIAVE_ULTIMA = "bq_recensione_chiesta";
const CHIAVE_PRIMO_USO = "bq_onboarded_date";

/** Almeno tanto lavoro fatto: chi valuta deve aver visto l'app. */
export const MODULI_MINIMI = 3;
export const MANI_MINIME = 5;
/** Non nei primi giorni: prima si impara a usarla. */
export const GIORNI_DAL_PRIMO_USO = 3;
/** Tra una nostra richiesta e l'altra. Apple ne mostra comunque al più tre l'anno. */
export const GIORNI_TRA_RICHIESTE = 120;

const GIORNO = 24 * 60 * 60 * 1000;

/** La regola, pura: si prova senza browser. Le date sono `YYYY-MM-DD` o `null`. */
export function eOraDiChiedere(stato: {
  piattaforma: Platform;
  moduli: number;
  mani: number;
  primoUso: string | null;
  ultimaRichiesta: string | null;
  oggi: Date;
}): boolean {
  if (stato.piattaforma !== "ios") return false;
  if (stato.moduli < MODULI_MINIMI && stato.mani < MANI_MINIME) return false;
  const giorniDa = (data: string | null): number | null => {
    if (!data) return null;
    const t = Date.parse(data);
    return Number.isNaN(t) ? null : (stato.oggi.getTime() - t) / GIORNO;
  };
  const dalPrimoUso = giorniDa(stato.primoUso);
  // Senza la data del primo uso non si sa da quanto c'è: si aspetta.
  if (dalPrimoUso === null || dalPrimoUso < GIORNI_DAL_PRIMO_USO) return false;
  const dallUltima = giorniDa(stato.ultimaRichiesta);
  return dallUltima === null || dallUltima >= GIORNI_TRA_RICHIESTE;
}

type ConRecensione = {
  Capacitor?: { Plugins?: { InAppReview?: { requestReview?: () => Promise<void> } } };
};

/**
 * Da chiamare in un momento buono (un modulo finito bene). Chiede al sistema
 * di mostrare la finestra delle stelline, se è il caso. Non lancia mai.
 */
export async function forseChiediRecensione(): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const chiedi = (window as Window & ConRecensione).Capacitor?.Plugins?.InAppReview?.requestReview;
    // L'app installata è una versione senza il componente: niente da fare, e
    // soprattutto niente data segnata — al prossimo aggiornamento deve poter chiedere.
    if (!chiedi) return;
    const { completedModules, handsPlayed } = useGameStore.getState();
    const oggi = new Date();
    if (
      !eOraDiChiedere({
        piattaforma: getPlatform(),
        moduli: Object.keys(completedModules).length,
        mani: handsPlayed,
        primoUso: localStorage.getItem(CHIAVE_PRIMO_USO),
        ultimaRichiesta: localStorage.getItem(CHIAVE_ULTIMA),
        oggi,
      })
    ) return;
    localStorage.setItem(CHIAVE_ULTIMA, oggi.toISOString().slice(0, 10));
    await chiedi();
  } catch {}
}
