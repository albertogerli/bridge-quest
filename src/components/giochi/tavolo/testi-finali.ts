import type { Traduttore } from "@/lib/traduzioni";

export interface TestoFinale { titolo: string; indizio: string; perche: string }

/** I venti finali: come si chiama il colpo, un indizio, e perché funziona. Le carte sono in `finali.json`. */
export const testiFinali = (t: Traduttore): Record<string, TestoFinale> => ({
  sblocca: {
    titolo: t("Prima l'onore solo"),
    indizio: t("L'♠A è solo nella tua mano, e al morto ti porta una carta sola."),
    perche: t("Incassi l'♠A, poi vai al morto con l'♥A: lì ♠K e ♠Q sono libere. Se usi prima l'♥A, l'♠A ti riporta in mano e le picche del morto restano lì."),
  },
  corta: {
    titolo: t("L'onore dalla parte corta"),
    indizio: t("Hai due cuori e il morto ne ha tre: dove deve stare l'ultima presa?"),
    perche: t("Si comincia dal ♥K, l'onore della mano corta: poi il ♥2 porta al morto, dove ♥A e ♥Q sono libere. Con il ♥2 per primo, il ♥K resta in mezzo e blocca il colore."),
  },
  sorpassa: {
    titolo: t("Supera la tua Dama"),
    indizio: t("Il morto non ha altri ingressi: la ♠Q può diventare un passaggio."),
    perche: t("Sulla ♠Q metti l'♠A o il ♠K del morto: sprechi un onore, ma sei di là, e le altre picche fanno le loro prese. Se lasci vincere la ♠Q resti in mano."),
  },
  libera: {
    titolo: t("Sblocca e attraversa"),
    indizio: t("Due onori soli in mano: quale dei due può portarti al morto?"),
    perche: t("Prima l'♠A, poi il ♥K superato dall'♥A: sei al morto con ♠K e ♠Q buone. Se il ♥K fa la presa, resti in mano e perdi il passaggio."),
  },
  "atout-prima": {
    titolo: t("Prima gli atout"),
    indizio: t("A Est è rimasto un atout. Che cosa ne farà, se glielo lasci?"),
    perche: t("Un giro di atout toglie a Est l'ultima picche. Poi ♦A e ♦K passano tutte e due, e sulla seconda scarti il ♥3. Senza quel giro, Est taglia il ♦K."),
  },
  caduta: {
    titolo: t("Guarda prima di fare l'impasse"),
    indizio: t("Vedi tutte le carte: il ♠K da che parte è, e quante carte ha con sé?"),
    perche: t("Il ♠K è solo a Est: l'♠A lo cattura. L'impasse alla ♠Q perderebbe proprio con quella carta. Al tavolo non lo vedi, ma le prese giocate prima spesso te lo dicono."),
  },
  ripeti: {
    titolo: t("Due impasse, un ingresso"),
    indizio: t("L'impasse va fatta due volte, e in mano torni una volta sola."),
    perche: t("Prima picche verso il ♠10, poi in mano con l'♥A e di nuovo picche verso la ♠Q. Se incassi subito l'♥A non hai più come tornare per la seconda."),
  },
  "da-che-parte": {
    titolo: t("Dalla parte giusta"),
    indizio: t("Il ♠K è a Est: l'impasse funziona solo se le picche partono dal morto."),
    perche: t("Vai al morto con l'♥A e da lì giochi picche: Est gioca prima di te, e la ♠Q fa la presa. Partendo dalla tua mano, il ♠K non lo catturi mai."),
  },
  "impasse-taglio": {
    titolo: t("L'impasse di taglio"),
    indizio: t("Tu non hai cuori. Che cosa succede quando dal morto parte il ♥K?"),
    perche: t("Dal morto giochi il ♥K: se Est mette l'♥A, tagli, e la ♥Q diventa buona. Se non lo mette, scarti una perdente. Est non ha una risposta giusta."),
  },
  taglia: {
    titolo: t("Il taglio prima degli atout"),
    indizio: t("Un atout del morto da solo può fare una presa in più. Quando?"),
    perche: t("Incassi l'♥A e tagli il ♥3 con la ♠Q del morto. Poi torni in mano con un taglio e batti l'ultimo atout. Se batti atout per primo, la ♠Q cade e il ♥3 resta perdente."),
  },
  "in-presa": {
    titolo: t("Metti in presa Ovest"),
    indizio: t("L'impasse a picche non riesce. Ma se fosse Ovest a dover muovere picche?"),
    perche: t("Prima incassi l'♦A, così Ovest non ha più quadri per uscire. Poi gli dai la presa a cuori: gli restano solo picche, e deve giocare verso il tuo ♠A Q."),
  },
  "taglio-e-scarto": {
    titolo: t("Nessuna uscita buona"),
    indizio: t("Dai la presa a Ovest nel momento giusto: qualunque carta giochi, ti aiuta."),
    perche: t("Con il ♦3 metti in presa Ovest. Se gioca cuori, la ♥Q fa la presa. Se gioca un colore che non avete più, tagli al morto e scarti la ♥Q. Si chiama taglio e scarto."),
  },
  "en-passant": {
    titolo: t("L'atout che passa accanto"),
    indizio: t("Est ha l'atout più alto, ma gioca prima di te."),
    perche: t("Prendi due quadri al morto, poi giochi il ♥2. Se Est taglia con il ♠K, tu scarti fiori e il tuo ♠J fa la presa dopo. Se non taglia, il ♠J la fa subito."),
  },
  "gran-colpo": {
    titolo: t("Accorciati in atout"),
    indizio: t("Il ♠K di Est è ben messo, ma il morto non ha più picche per l'impasse. Serve avere tante picche quante Est."),
    perche: t("Tagli cuori con il ♠2: ora hai due atout, come Est. Torni al morto a quadri e giochi qualunque cosa: Est deve tagliare, e tu tagli più alto."),
  },
  liscia: {
    titolo: t("Cedi la prima"),
    indizio: t("Una picche la perdi comunque: decidi tu quando."),
    perche: t("Giochi picche e lasci la presa a Est. Quando riprendi, hai ancora una picche per arrivare ad ♠A e ♠K, e la quarta è buona. Se li incassi subito, la quarta resta isolata al morto."),
  },
  compressione: {
    titolo: t("La compressione"),
    indizio: t("Ovest guarda da solo le picche e le cuori. Fallo scartare."),
    perche: t("Sull'♣A Ovest non ha uno scarto buono: se lascia l'♥A è buono il ♥K, se lascia una picche è buono il ♠J. Il morto scarta dopo di lui, e butta quello che non serve più."),
  },
  vienna: {
    titolo: t("Il colpo di Vienna"),
    indizio: t("La tua ♥Q può diventare una minaccia, ma l'♥A è d'impiccio."),
    perche: t("Incassi prima l'♥A: sembra che così il ♥K di Est diventi buono. Invece ora Est deve tenere il ♥K per la tua ♥Q e due picche per il ♠J, e sull'♣A gli manca una carta."),
  },
  incrociata: {
    titolo: t("La compressione incrociata"),
    indizio: t("Un Asso solo per parte, e una Dama di fronte. Guarda bene che cosa scarta Est."),
    perche: t("Sull'♣A Est deve lasciare la guardia in uno dei due colori. Tu incassi per primo l'Asso del colore che ha scartato: il suo Re cade e la Dama di fronte è buona."),
  },
  spoglia: {
    titolo: t("Spoglialo e mettilo in presa"),
    indizio: t("Sull'♣A Ovest deve scartare. Conta che cosa gli resta."),
    perche: t("Se scarta cuori, gli dai la presa a cuori e deve muovere picche verso il tuo ♠A Q. Se scarta picche, il ♠K è rimasto solo e cade sotto l'♠A."),
  },
  doppia: {
    titolo: t("La doppia compressione"),
    indizio: t("Ovest guarda le cuori, Est le quadri. E le picche?"),
    perche: t("Sull'♣A Ovest tiene la ♥Q e lascia una picche. Il morto butta il ♥J, che ha finito il suo lavoro. Ora tocca a Est: tiene la ♦Q e lascia una picche. Le picche del morto fanno due prese."),
  },
});
