# La chiave di firma Android sta fuori dal repository

- Stato: accettata (05/11/2026); la nuova chiave di caricamento attende l'approvazione di Google
- Decisori: Alberto Gerli
- Contesto tecnico: app Android `it.bridgelab.app` (Capacitor 8), repository GitHub pubblico

## Contesto e problema

Il repository `albertogerli/bridge-quest` è pubblico. Fino al 05/11/2026 conteneva
`android/bridgelab-release.keystore` e, in `android/app/build.gradle`, le password del
keystore e della chiave in chiaro. Chiunque poteva firmare un APK come BridgeLab.

Su Google Play sono stati caricati i codici versione 1 e 2 con questa chiave. Se Play App
Signing è attivo, quella è la **chiave di caricamento**: Google firma l'app distribuita con
una chiave sua, e la chiave di caricamento si può sostituire.

## Fattori della decisione

- Un segreto pubblicato va considerato compromesso: toglierlo dal file non basta, resta nella
  cronologia e nei cloni già fatti.
- Riscrivere la cronologia di un repository pubblico non ritira ciò che è già stato copiato,
  e rompe i cloni esistenti.
- La build di release deve restare riproducibile in locale senza segreti nel repository.

## Opzioni considerate

1. Lasciare il keystore nel repository e cambiare solo le password.
2. Togliere keystore e password dal tracking, leggerli da file o variabili d'ambiente esclusi
   da git, e chiedere a Google il reset della chiave di caricamento.
3. Come la 2, più riscrittura della cronologia (`git filter-repo`) e force push.

## Esito

Scelta l'**opzione 2**. Il 05/11/2026, con l'OK esplicito, si è fatta anche la **3**. Riscrittura con `git filter-repo`: tolti `android/bridgelab-release.keystore` e `android/.next/`, sostituiti con `***RIMOSSO***` le password di firma e le chiavi Gemini e HeyGen. Force push con lease dei 12 branch. Verifica: 0 segreti su 6 in tutti gli oggetti della cronologia nuova (886 MB). Copia di sicurezza della cronologia di prima, che contiene i segreti: `~/Library/Application Support/BridgeLab-chiavi/riscrittura-2026-11-05/backup-prima.bundle`. La riscrittura non ritira quello che era già stato copiato: le chiavi vanno revocate comunque.

- `android/app/build.gradle` legge la firma da `android/keystore.properties` (escluso da git)
  o dalle variabili `BRIDGELAB_STORE_FILE`, `BRIDGELAB_STORE_PASSWORD`, `BRIDGELAB_KEY_ALIAS`,
  `BRIDGELAB_KEY_PASSWORD`. Senza nessuna delle due la release esce non firmata invece di
  fallire. Modello: `android/keystore.properties.example`.
- `.gitignore` esclude `*.keystore`, `*.jks`, `*.pem`, `android/keystore.properties` e
  `android/.next/`, una cache di Next finita lì per errore con le chiavi di anteprima di una
  build locale.
- I file delle chiavi stanno in `~/Library/Application Support/BridgeLab-chiavi/android/`
  (cartella 700, file 600):
  - `bridgelab-release-originale.keystore`: la chiave attuale, compromessa, da usare finché
    Google non approva il reset;
  - `bridgelab-upload-2026-11.jks` con `keystore-upload-2026-11.properties`: la nuova chiave
    di caricamento, RSA 4096, alias `upload`;
  - `upload_certificate.pem`: il certificato da dare a Google.
- Impronte SHA-1:
  - chiave attuale `72:5E:36:87:D1:18:75:CE:76:28:8F:34:62:99:B4:C7:F3:F9:FF:B7`;
  - nuova `69:41:2E:86:71:13:0C:22:E8:A2:05:1A:58:5D:37:F1:41:21:96:B7`.

### Conseguenze

- Buona: nessun segreto nuovo entra nel repository, e la firma si cambia sostituendo un file.
- Negativa: finché Google non approva il reset, la chiave compromessa resta valida per
  caricare su Play.
- Negativa: se si perdono i file in `BridgeLab-chiavi` non si può più caricare. Vanno messi
  anche in un gestore di password o in un archivio cifrato.
- Altri segreti nella cronologia, trovati con gitleaks il 05/11/2026, vanno revocati dai
  rispettivi pannelli:
  - una chiave Google AI (Gemini), che finisce con …wUKs, aggiunta il 01/03/2026;
  - una chiave HeyGen, che finisce con …xLFq, aggiunta il 09/02/2026.
  Gli hash dei commit citati prima della riscrittura non esistono più.

## Passaggi dopo l'approvazione di Google

1. In `android/keystore.properties` puntare a `bridgelab-upload-2026-11.jks` e copiare i
   valori di `keystore-upload-2026-11.properties`.
2. `./gradlew :app:signingReport`: l'impronta SHA-1 della variante release deve essere
   quella della nuova chiave.
3. Ricostruire e caricare l'AAB.
