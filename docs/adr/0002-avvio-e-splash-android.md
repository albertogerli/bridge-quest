# Avvio dell'app Android: lo splash lo chiude il sito, con rete di sicurezza nativa

- Stato: accettata (05/11/2026). La parte web va in produzione solo con OK esplicito.
- Decisori: Alberto Gerli
- Contesto tecnico: Capacitor 8, `server.url = https://bridgelab.it`, `minSdk` 24, `targetSdk` 36

## Contesto e problema

Il 14/04/2026 Google ha rifiutato il codice versione 1 perché «l'app non si apre». Nello
screenshot del revisore c'era solo il logo. Riprodotto il 05/11/2026 su emulatore, build di
release e installazione pulita:

- **API 36, versione 1.0.2:** logo fermo per almeno 14 secondi, home a circa 25. Lo splash
  aveva `launchShowDuration: 8000`, che parte dopo l'avvio della WebView, e copriva la pagina
  anche quando era già pronta.
- **API 24 (Android 7, WebView 53 di fabbrica):** schermo vuoto per sempre. Lo splash era la
  «X» predefinita di Capacitor.
- **Rete lenta, dopo lo splash:** schermo vuoto senza indicazioni.
- **Senza rete:** il logo e poi il vuoto.

## Fattori della decisione

- Chi apre l'app deve vedere subito o il sito o un messaggio che dice cosa succede e cosa fare.
- Lo splash non deve restare oltre il necessario né sparire su una pagina vuota.
- Il codice web non deve cambiare nulla nel browser normale.
- La pagina di errore locale non ha i plugin di Capacitor (`server.errorPath`, documentato in
  Capacitor 8), quindi non può chiudere lo splash da sola.

## Opzioni considerate

1. Accorciare solo `launchShowDuration`.
2. `launchAutoHide: false` e chiusura solo dal sito.
3. Chiusura dal sito più un tetto nativo, una pagina di errore locale e un indicatore di
   caricamento nativo fra lo splash e il primo disegno.

## Esito

Scelta l'**opzione 3**.

- La 1 lascia il vuoto con la rete lenta.
- La 2 lascia il logo per sempre quando il sito non arriva.

Cosa fa l'opzione 3:

- **Il sito chiude lo splash:** `nascondiSplash()` in `src/lib/native-bridge.ts`, chiamata
  dalla shell al primo frame. Nel browser non fa niente.
- **Tetto nativo:** `launchShowDuration: 4000`.
- **Indicatore nativo:** `MainActivity` mostra «Caricamento di BridgeLab…», dopo 10 secondi
  «La connessione è lenta», dopo 30 il pulsante «Riprova». Sparisce su
  `onPageCommitVisible`/`onPageLoaded`.
- **Pagina di errore:** `server.errorPath: "offline.html"` (in `www/`, servita dagli asset).
  - Ha il pulsante «Riprova» e riprova da sola ogni 5 secondi, perché nella WebView l'evento
    `online` non arrivava.
  - Con una WebView sotto la 60 dice di aggiornare Android System WebView, con il link al
    Play Store.
  - Scatta anche per gli errori HTTP della pagina principale, quindi il testo dice che il
    sito «potrebbe essere irraggiungibile».
- **Splash fino ad Android 11:** il disco con i quattro semi, non stirato
  (`androidScaleType: CENTER_CROP`).

### Verifiche sull'emulatore (05/11/2026)

- **API 36, sito di produzione:** home entro 8 secondi in installazione pulita, contro i 25
  di prima.
- **API 36, rete assente:** compare la schermata di errore. «Riprova» porta alla home, e il
  nuovo tentativo automatico parte quando torna la rete.
- **API 36, rete EDGE o 3G simulata:** compare l'indicatore, poi «connessione lenta», poi
  «Riprova». Ripristinata la rete, «Riprova» porta alla home. Con la limitazione
  dell'emulatore la pagina non arrivava nemmeno in 120 secondi, nonostante l'HTML pesi
  11 KB: sembra un limite dell'emulatore, non verificato.
- **API 36, sito del branch servito in locale:** lo splash si chiude a circa 3 secondi,
  prima del tetto. Il percorso avvio → home → «Prova senza account» → «Percorso» → lezione
  funziona.
- **API 24:** splash con il logo, poi il messaggio sulla WebView da aggiornare. Il sito vero
  su Android 7 con WebView aggiornata non è verificato: l'immagine dell'emulatore non ha il
  Play Store.

### Conseguenze

- Buona: nessuno resta sul logo. Ogni attesa ha un testo e un'azione.
- Negativa: il risultato pieno arriva solo con la parte web in produzione. Senza, lo splash
  resta fino al tetto di 4 secondi.
- Negativa: un errore HTTP della pagina principale, per esempio un 404, mostra la schermata
  di errore invece della pagina 404 del sito.
