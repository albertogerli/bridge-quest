/**
 * Native bridge — detects if running inside Capacitor iOS/Android app
 * and provides native capabilities (haptics, status bar, etc.)
 *
 * Uses global Capacitor plugins (injected by native shell) instead of
 * npm imports so the web build doesn't need Capacitor dependencies.
 */

type CapacitorGlobal = {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
  Plugins?: {
    Haptics?: {
      impact?: (opts: { style: string }) => Promise<void>;
      notification?: (opts: { type: string }) => Promise<void>;
    };
    StatusBar?: {
      setStyle?: (opts: { style: string }) => Promise<void>;
    };
    SplashScreen?: {
      hide?: (opts?: { fadeOutDuration?: number }) => Promise<void>;
    };
  };
};

function getCapacitor(): CapacitorGlobal | undefined {
  return (window as Window & { Capacitor?: CapacitorGlobal }).Capacitor;
}

export function isNativeApp(): boolean {
  if (typeof window === "undefined") return false;
  return !!getCapacitor()?.isNativePlatform?.();
}

export function isIOS(): boolean {
  if (typeof window === "undefined") return false;
  return getCapacitor()?.getPlatform?.() === "ios";
}

export type Platform = "ios" | "android" | "pwa" | "web";

/** Detect the platform the user is currently running on. */
export function getPlatform(): Platform {
  if (typeof window === "undefined") return "web";
  const cap = getCapacitor();
  if (cap?.isNativePlatform?.()) {
    const p = cap.getPlatform?.();
    if (p === "ios") return "ios";
    if (p === "android") return "android";
  }
  try {
    const standalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    if (standalone) return "pwa";
  } catch {}
  return "web";
}

/** Light haptic feedback on tap */
export async function hapticTap() {
  if (!isNativeApp()) return;
  try {
    const Haptics = getCapacitor()?.Plugins?.Haptics;
    await Haptics?.impact?.({ style: "Light" });
  } catch {}
}

/** Medium haptic on success */
export async function hapticSuccess() {
  if (!isNativeApp()) return;
  try {
    const Haptics = getCapacitor()?.Plugins?.Haptics;
    await Haptics?.notification?.({ type: "SUCCESS" });
  } catch {}
}

/** Heavy haptic on error */
export async function hapticError() {
  if (!isNativeApp()) return;
  try {
    const Haptics = getCapacitor()?.Plugins?.Haptics;
    await Haptics?.notification?.({ type: "ERROR" });
  } catch {}
}

/** Configure iOS status bar */
export async function configureStatusBar() {
  if (!isNativeApp()) return;
  try {
    const StatusBar = getCapacitor()?.Plugins?.StatusBar;
    await StatusBar?.setStyle?.({ style: "Dark" });
  } catch {}
}

/**
 * Chiude lo splash dell'app appena il sito è arrivato e ha disegnato la prima
 * schermata (vedi docs/adr/0002-avvio-e-splash-android.md).
 *
 * PERCHÉ DAL SITO E NON A TEMPO. Lo splash con una durata fissa resta sul logo
 * anche quando la pagina è pronta da un pezzo, e sparisce su una pagina
 * bianca quando la rete è lenta: Google ha rifiutato la prima versione con
 * uno screenshot del solo logo. Il timeout nativo in capacitor.config.ts
 * resta come rete di sicurezza per quando il sito non arriva affatto — la
 * pagina di errore locale non ha i plugin e non potrebbe chiuderlo.
 *
 * Fuori dall'app non fa niente: nel browser `Capacitor` non c'è.
 */
export async function nascondiSplash() {
  if (!isNativeApp()) return;
  try {
    await getCapacitor()?.Plugins?.SplashScreen?.hide?.({ fadeOutDuration: 200 });
  } catch {}
}
