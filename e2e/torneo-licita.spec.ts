import { createServer, type Server } from "node:http";
import { expect, test } from "./test";
import { login } from "./helpers";

test("un torneo senza mani non viene dichiarato completato", async ({ page }) => {
  await page.route("**/rest/v1/rpc/torneo_corrente", route => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({id:"00000000-0000-4000-a000-000000000000",tipo:"giornaliero",periodo:1,quante:0,fatte:0,chiudeAt:"2099-01-01T00:00:00Z"}),
  }));
  await login(page);
  await page.goto("/gioca/torneo-licita");
  await expect(page.getByText("Le mani di questo torneo non sono ancora disponibili.", {exact:false})).toBeVisible();
  await expect(page.getByText("Hai finito questo torneo.", {exact:false})).toHaveCount(0);
  await expect(page.getByText("Hai finito le tue mani.", {exact:false})).toHaveCount(0);
});

/**
 * Il torneo di licita deve poter cominciare, qualunque sia il mazziere.
 *
 * IL DIFETTO CHE QUESTA PROVA ESISTE PER IMPEDIRE. Le mani del torneo hanno il
 * mazziere a rotazione. Quando non è Sud, il cassetto delle dichiarazioni non
 * compare — giustamente, non è il tuo turno — e la pagina deve far parlare i
 * robot per arrivare a te. Se non lo fa, non c'è nessun pulsante e nemmeno una
 * via d'uscita: il torneo muore alla prima mano, cioè quasi subito.
 *
 * La rete neurale viene sostituita con un passo: è l'unica parte che non ci
 * appartiene, e in CI non è accesa.
 *
 * DAL 16/10/2026 A CHIEDERE A BEN È IL SERVER (`/api/licita/torneo`), non il
 * browser: un `page.route` su `/api/ben/bid` non intercetta più niente, e la
 * prova si è fermata alla prima notte — il compagno non rispondeva e la
 * pagina, giustamente, si metteva ad aspettare. Il finto BEN sta quindi dove
 * il server lo cerca: la porta di `BEN_API_URL` quando punta a questa
 * macchina (le notturne la impostano a `127.0.0.1:55999`, apposta su un
 * indirizzo morto), altrimenti `localhost:8085`, il default del server. Se la
 * porta è già occupata, in locale è il BEN vero, e va bene lo stesso.
 */
function portaDiBen(): number | null {
  const dato = process.env.BEN_API_URL;
  if (!dato) return 8085;
  const url = new URL(dato);
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) return null;
  return Number(url.port || 80);
}
let benFinto: Server | null = null;
test.beforeAll(async () => {
  const porta = portaDiBen();
  if (porta === null) return;
  const server = createServer((_req, res) => {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ bid: "PASS" }));
  });
  benFinto = await new Promise<Server | null>((ok) => {
    server.once("error", () => ok(null));
    server.listen(porta, () => ok(server));
  });
});
test.afterAll(async () => {
  await new Promise((ok) => (benFinto ? benFinto.close(ok) : ok(null)));
});

test("il torneo parte anche quando non apri tu", async ({ page }) => {
  test.setTimeout(180_000);

  await login(page);
  await page.goto("/gioca/torneo-licita");

  // La mano si apre sul suo tavolo. Non è «a metà» finché non hai parlato tu,
  // anche se i robot prima di te hanno già passato.
  await page.getByRole("button", { name: "Dichiara la mano" }).click({ timeout: 60_000 });

  // La mano arriva: il titolo del tavolo dice chi apre.
  await expect(page.getByText(/^Sei Sud, (apri tu|apre (Nord|Est|Ovest))$/).first()).toBeVisible({ timeout: 60_000 });

  // E si può dichiarare: o è il tuo turno subito, o i robot parlano fino a te.
  await expect(page.getByRole("button", { name: "Dichiara 1 fiori" })).toBeEnabled({
    timeout: 60_000,
  });

  await page.getByRole("button", { name: "Dichiara 1 fiori" }).click();

  // Con tre passi l'asta chiude e il voto compare.
  await expect(page.getByText("Tutta la smazzata")).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText("1♣ di Sud").first()).toBeVisible();
  // La classifica sta nella pagina del torneo, fuori dal tavolo.
  await page.getByRole("button", { name: "Torna al torneo" }).click();
  await expect(page.getByRole("heading", { name: "Classifica" })).toBeVisible();
});
