import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "it.bridgelab.app",
  appName: "BridgeLab",
  // Gli asset dentro l'app: solo la pagina di errore (il sito arriva da server.url).
  webDir: "www",
  // Load from deployed URL (updates without App Store review)
  server: {
    url: "https://bridgelab.it",
    cleartext: false,
    // Sito irraggiungibile o rete assente: schermata locale con «Riprova»
    // invece del logo fermo. Vedi docs/adr/0002-avvio-e-splash-android.md.
    errorPath: "offline.html",
  },
  // Append to user-agent so the web app can detect it's running inside Capacitor
  appendUserAgent: "BridgeLab-Native",
  android: {
    backgroundColor: "#F5F2EB",
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  ios: {
    scheme: "BridgeLab",
    contentInset: "automatic",
    preferredContentMode: "mobile",
    backgroundColor: "#F5F2EB",
  },
  plugins: {
    SplashScreen: {
      // Lo chiude il sito appena disegna (nascondiSplash in native-bridge.ts);
      // questo è solo il tetto, per quando il sito non arriva affatto.
      launchAutoHide: true,
      launchShowDuration: 4000,
      // Android fino all'11: l'immagine di splash.png non si stira (il logo
      // diventava un ovale su Android 7). Da Android 12 usa l'icona.
      androidScaleType: "CENTER_CROP",
      backgroundColor: "#F5F2EB",
      showSpinner: true,
      spinnerColor: "#1B5E3B",
    },
    StatusBar: {
      style: "dark",
      backgroundColor: "#F5F2EB",
    },
  },
};

export default config;
