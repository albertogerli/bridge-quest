import { expect, test } from "./test";
import { login } from "./helpers";

/**
 * A mano finita si aprono tutte le carte e si vede cosa valeva ogni contratto.
 *
 * PERCHÉ SI SOSTITUISCE LA RETE NEURALE
 * In sviluppo `BEN_API_URL` punta a un servizio locale che di solito non è
 * acceso: ogni mano finisce «annullata» e il riepilogo non si raggiunge mai.
 * Qui la risposta del motore viene sostituita con un passo — è l'unica parte
 * che non ci appartiene, e sostituirla è ciò che rende la prova ripetibile.
 * Tutto il resto (mano dalla scorta, asta, voto, riepilogo) è codice vero.
 *
 * Con tre passi degli altri e un contratto tuo l'asta chiude subito, ed è
 * esattamente il caso da guardare: un contratto raggiunto, e sotto l'elenco di
 * quelli che valevano di più.
 */
test("il riepilogo compare a mano finita", async ({ page }) => {
  test.setTimeout(180_000);

  await page.route("**/api/ben/bid", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ bid: "PASS" }),
    })
  );

  await login(page);
  await page.goto("/gioca/licita");
  await expect(page.getByText(/\d+ punti/).first()).toBeVisible({ timeout: 60_000 });

  /**
   * Il dealer scritto nell'intestazione dev'essere quello segnato nella
   * griglia.
   *
   * Le mani della scorta ruotano il mazziere, e la griglia lo riceveva fisso
   * su Sud: tre volte su quattro attribuiva ogni dichiarazione al posto
   * sbagliato, e l'asta mostrata non era quella giocata. Segnalato da uno
   * screenshot il 15/08/2026 — dal codice non si vedeva, perché entrambe le
   * parti erano «giuste» da sole.
   */
  const intestazione = await page.getByText(/Sei Sud, (apre|apri)/).innerText();
  const mazziere = intestazione.includes("apri tu")
    ? "Sud"
    : intestazione.replace(/.*apre\s+/, "").trim();
  // La prima dichiarazione della griglia è di chi apre; se apri tu, prima della
  // tua non ce n'è nessuna.
  const dichiarazioni = page.getByRole("button", { name: /^Che cosa vuol dire/ });
  if (mazziere === "Sud") await expect(dichiarazioni).toHaveCount(0);
  else await expect(dichiarazioni.first()).toHaveAccessibleName(new RegExp(` di ${mazziere}\\?$`));

  // Un contratto qualunque: 1♣ è sempre lecito come prima dichiarazione.
  // L'etichetta accessibile del pulsante è «Dichiara 1 fiori», non «1♣».
  await page.getByRole("button", { name: "Dichiara 1 fiori" }).click();

  // Appena dichiarato, il cassetto sparisce: tocca a qualcun altro, e
  // lasciarlo premibile vorrebbe dire scrivere la propria dichiarazione nella
  // casella di un altro posto.
  await expect(page.getByRole("button", { name: "Dichiara 1 quadri" })).toHaveCount(0);

  // Restano i passi degli altri, poi la mano chiude.
  for (let i = 0; i < 8; i++) {
    if (await page.getByText("Tutta la smazzata").isVisible().catch(() => false)) break;
    const passo = page.getByRole("button", { name: "Passo", exact: true });
    if (await passo.isEnabled({ timeout: 2000 }).catch(() => false)) await passo.click();
    await page.waitForTimeout(800);
  }

  await expect(page.getByText("Tutta la smazzata")).toBeVisible({ timeout: 30_000 });

  // Le quattro mani, non solo la tua: durante l'asta se ne vedeva una.
  for (const posto of ["Nord", "Est", "Ovest", "Sud"]) {
    await expect(page.getByText(posto, { exact: true }).first()).toBeVisible();
  }

  // E la tabella di cosa valeva ogni contratto, col proprio segnato.
  await expect(page.getByText("Cosa valeva ogni contratto")).toBeVisible();
  /**
   * La colonna del valore atteso c'è quando il voto è dato col valore atteso,
   * e non c'è quando è dato col par — e le due cose devono coincidere sempre.
   *
   * Quale dei due metri tocchi dipende dalla mano: se è degli avversari vale
   * il par (vedi `riferimento`). Il controllo utile non è «la colonna c'è», è
   * «i due pezzi dicono la stessa cosa»: se divergessero, il voto starebbe di
   * nuovo confrontando due metri diversi.
   */
  const verdetto = await page.getByText(/^Il tuo contratto (rende in media|vale)/).innerText();
  const colonnaAttesa = page.getByRole("columnheader", { name: "In media" });
  if (verdetto.includes("rende in media")) {
    await expect(colonnaAttesa).toBeVisible();
  } else {
    // Voto sul par ma tabella in media (il migliore in media era degli
    // avversari, 01/10/2026): si può, purché la pagina dica perché.
    if (await colonnaAttesa.count()) {
      await expect(page.getByText(/il vostro voto invece sul par/)).toBeVisible();
    }
  }
  await expect(page.getByText("← il vostro")).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Stelle" })).toBeVisible();

  await page.getByText("Tutta la smazzata").scrollIntoViewIfNeeded();
  await page.screenshot({ path: "test-results/riepilogo.png", fullPage: true });
});
