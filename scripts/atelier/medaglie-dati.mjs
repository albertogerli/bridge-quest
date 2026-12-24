/** Scrive `src/lib/tre/medaglie.json`: icona, metallo e smalto di ogni medaglia, uguali per le immagini e per il 3D dal vivo. */
import fs from "node:fs";
import { pathToFileURL } from "node:url";
process.argv[2] = "nessuna";
const { MEDAGLIE, PODIO } = await import(pathToFileURL(new URL("./elenco.mjs", import.meta.url).pathname).href).catch(() => ({}));
const voce = ([slug, i, metallo, campo]) => [slug, { icona: [i.icona].flat(), tratto: i.tratto ?? 0, metallo, campo }];
fs.writeFileSync("src/lib/tre/medaglie.json", JSON.stringify(Object.fromEntries(MEDAGLIE.map(voce)), null, 1) + "\n");
console.log(MEDAGLIE.length, PODIO.length);
