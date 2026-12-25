/**
 * Tutti i suoni del sito, da un posto solo.
 *
 * PERCHÉ UNO SOLO. Ce n'erano due in parallelo, questo e `use-sounds.ts`, con
 * due chiavi diverse: «Suoni» nelle impostazioni ne spegneva uno e l'altro
 * continuava (24/12/2026). Adesso la chiave è `bq_sound` per tutti.
 *
 * I suoni sono sintetizzati: niente file da scaricare. La carta è un soffio di
 * rumore filtrato con un colpo basso sotto, che somiglia al cartoncino sul
 * panno più di un tono puro.
 */
import { leggiPreferenza, scriviPreferenza } from "@/lib/preferenze-gioco";

export type SoundName =
  | "cardPlay"
  | "deal"
  | "trickGathered"
  | "trickWon"
  | "trickLost"
  | "contractMade"
  | "contractFailed"
  | "levelUp"
  | "badgeUnlock"
  | "chestOpen"
  | "buttonClick"
  | "error"
  | "countdown"
  | "success";

/** Una nota: frequenza, quando parte, quanto dura, quanto forte. */
type Nota = [hz: number, da: number, durata: number, forza: number];

const NOTE: Partial<Record<SoundName, Nota[]>> = {
  trickWon: [[523, 0, 0.22, 0.16], [659, 0.08, 0.3, 0.16]],
  trickLost: [[330, 0, 0.2, 0.12], [262, 0.08, 0.28, 0.12]],
  contractMade: [[392, 0, 0.3, 0.16], [523, 0.09, 0.32, 0.16], [659, 0.18, 0.36, 0.16], [784, 0.27, 0.6, 0.18]],
  // Una nota sola e quieta: un contratto caduto è una mano da rivedere, non
  // una colpa da sottolineare.
  contractFailed: [[294, 0, 0.55, 0.12]],
  levelUp: [[523, 0, 0.25, 0.14], [659, 0.12, 0.25, 0.14], [784, 0.24, 0.25, 0.14], [1047, 0.36, 0.5, 0.16]],
  badgeUnlock: [[1319, 0, 0.4, 0.1], [1976, 0.06, 0.45, 0.06]],
  chestOpen: [[1200, 0, 0.18, 0.08], [1600, 0.06, 0.18, 0.08], [2000, 0.12, 0.3, 0.08]],
  error: [[196, 0, 0.18, 0.18]],
  countdown: [[1000, 0, 0.05, 0.1]],
  success: [[523, 0, 0.18, 0.14], [659, 0.08, 0.18, 0.14], [784, 0.16, 0.3, 0.14]],
};

class AudioManager {
  private ctx: AudioContext | null = null;

  private getContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    try {
      this.ctx ??= new (window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      if (this.ctx.state !== "running") void this.ctx.resume().catch(() => {});
      return this.ctx;
    } catch {
      return null;
    }
  }

  isEnabled(): boolean {
    return leggiPreferenza("suono") === "on";
  }

  setEnabled(enabled: boolean): void {
    scriviPreferenza("suono", enabled ? "on" : "off");
  }

  /**
   * `ritardo` in secondi. Si passa qui e non con un `setTimeout` attorno: su
   * iPhone il suono si sblocca solo se la chiamata parte dentro il tocco.
   */
  play(sound: SoundName, ritardo = 0): void {
    if (typeof window === "undefined" || !this.isEnabled()) return;
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      if (sound === "cardPlay") {
        this.fruscio(ctx, ritardo, 0.07, 1500, 0.5);
        this.nota(ctx, [140, ritardo, 0.07, 0.16]);
      } else if (sound === "trickGathered") {
        // Le quattro carte si girano, poi la nostra si posa nella fila.
        this.fruscio(ctx, ritardo, 0.2, 1000, 0.22);
        this.fruscio(ctx, ritardo + 0.4, 0.05, 1300, 0.26);
        this.nota(ctx, [120, ritardo + 0.4, 0.06, 0.1]);
      } else if (sound === "deal") {
        for (let i = 0; i < 6; i++) this.fruscio(ctx, ritardo + i * 0.07, 0.05, 2400, 0.16);
      } else if (sound === "buttonClick") {
        this.fruscio(ctx, ritardo, 0.03, 3000, 0.14);
      } else {
        NOTE[sound]?.forEach(([hz, da, ...resto]) => this.nota(ctx, [hz, da + ritardo, ...resto]));
      }
    } catch {
      // Un suono che non parte non deve fermare la partita.
    }
  }

  private nota(ctx: AudioContext, [hz, da, durata, forza]: Nota) {
    const t = ctx.currentTime + da;
    const osc = ctx.createOscillator();
    const vol = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.value = hz;
    vol.gain.setValueAtTime(0, t);
    vol.gain.linearRampToValueAtTime(forza, t + 0.01);
    vol.gain.exponentialRampToValueAtTime(0.0008, t + durata);
    osc.connect(vol).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + durata + 0.02);
  }

  private fruscio(ctx: AudioContext, da: number, durata: number, hz: number, forza: number) {
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * durata), ctx.sampleRate);
    const dati = buffer.getChannelData(0);
    for (let i = 0; i < dati.length; i++) dati[i] = (Math.random() * 2 - 1) * (1 - i / dati.length) ** 4;
    const sorgente = ctx.createBufferSource();
    const filtro = ctx.createBiquadFilter();
    const vol = ctx.createGain();
    sorgente.buffer = buffer;
    filtro.type = "bandpass";
    // Mai due carte identiche: un filo di variazione toglie l'effetto macchina.
    filtro.frequency.value = hz * (0.92 + Math.random() * 0.16);
    vol.gain.value = forza;
    sorgente.connect(filtro).connect(vol).connect(ctx.destination);
    sorgente.start(ctx.currentTime + da);
  }
}

export const audioManager = new AudioManager();
