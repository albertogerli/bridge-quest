/**
 * La prima domanda dell'avvio guidato fatta già nella pagina d'ingresso.
 *
 * La prima schermata del sito chiede «Quattro carte sul tavolo. Quale vince?»:
 * è la stessa domanda del passo «presa» dell'avvio guidato, spostata dove
 * arriva chi non sa niente, perché faccia una mossa prima di leggere una
 * promessa (decisione del 10/12/2026). Chi ha risposto lì non deve
 * ritrovarsela due schermate dopo: l'avvio parte dal tavolo, con i punti di
 * quella risposta già contati, e salta il passo «presa».
 *
 * Le chiavi sono le stesse che legge `prima-mano/orchestrator.tsx`: stanno
 * qui perché la pagina d'ingresso non deve caricare l'avvio guidato solo per
 * conoscerle.
 */

export const CHIAVE_AVVIATO = "bq_onboarded";
export const CHIAVE_PASSO = "bq_onboarding_step";
export const CHIAVE_PROGRESSI = "bq_onboarding_progress";
const CHIAVE_PRESA_FATTA = "bq_presa_fatta";

/** I punti di una risposta giusta al primo colpo nel passo «presa». */
export const PUNTI_PRESA = 10;

/** Chi ha risposto giusto all'ingresso: l'avvio parte dal passo 1 (il tavolo). */
export function segnaPresaFatta(): void {
  try {
    localStorage.setItem(CHIAVE_PRESA_FATTA, "1");
    localStorage.setItem(CHIAVE_PASSO, "1");
    localStorage.setItem(
      CHIAVE_PROGRESSI,
      JSON.stringify({ xp: PUNTI_PRESA, quizCorrect: 1, quizTotal: 1, miniWon: 0 }),
    );
  } catch {}
}

export function presaGiaFatta(): boolean {
  try {
    return localStorage.getItem(CHIAVE_PRESA_FATTA) === "1";
  } catch {
    return false;
  }
}

export function dimenticaPresaFatta(): void {
  try {
    localStorage.removeItem(CHIAVE_PRESA_FATTA);
  } catch {}
}

/**
 * Il passo che viene dopo `attuale`, saltando «presa» per chi l'ha già fatta
 * all'ingresso. Pura, per poterla provare senza browser.
 */
export function passoSuccessivo(attuale: number, idPassi: readonly string[], presaFatta: boolean): number {
  let prossimo = attuale + 1;
  if (presaFatta && idPassi[prossimo] === "presa") prossimo += 1;
  return Math.min(prossimo, idPassi.length - 1);
}
