/**
 * L'email del Wrapped: l'anno di una persona su BridgeLab, da leggere in un
 * minuto e con un sorriso.
 *
 * FONDO CHIARO, come il sito: avorio, numeri grandi in blu FIGB, l'oro solo
 * per i dettagli. Niente fasce colorate a tutta larghezza (decisione del
 * 10/12/2026 per il sito, che vale anche qui).
 *
 * SOLO TABELLE E STILI IN LINEA: è un'email. Gmail toglie i <style> nei
 * messaggi inoltrati, Outlook non conosce flex e grid.
 *
 * OGNI SEZIONE COMPARE SOLO SE HA QUALCOSA DA DIRE: chi non ha mai dichiarato
 * non riceve «il tuo contratto preferito: nessuno».
 */

import type { Personaggio, Wrapped } from "@/lib/wrapped/calcola";

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://bridgelab.it").replace(/\/$/, "");

const C = {
  ivory: "#F7F5F0",
  card: "#ffffff",
  ink: "#1a1a2e",
  soft: "#4d5a70",
  blue: "#003DA5",
  gold: "#a8842e",
  goldBg: "#f6efdc",
  red: "#B91C1C",
  border: "#e7e3d8",
};

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

const MESI_IT = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
const MESI_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** I nomi dei giochi come li legge chi gioca, non come li scrive il codice. */
const NOMI_GIOCHI: Record<string, [string, string]> = {
  smazzata: ["le smazzate", "practice deals"],
  sfida: ["le sfide", "challenges"],
  "mano-del-giorno": ["la mano del giorno", "the hand of the day"],
  compito: ["i compiti della tua classe", "your class assignments"],
  "quiz-lampo": ["il quiz lampo", "the lightning quiz"],
  "conta-veloce": ["conta veloce", "quick count"],
  memory: ["il memory", "memory"],
  dichiara: ["dichiara", "bid it"],
  "mano-guidata": ["la mano guidata", "the guided hand"],
  impasse: ["l'impasse", "the finesse game"],
  "pratica-licita": ["la pratica di licita", "bidding practice"],
  "trova-errore": ["trova l'errore", "spot the mistake"],
  licita: ["la licita", "bidding"],
  segnali: ["i segnali", "signals"],
  "cosa-apri": ["cosa apri?", "what do you open?"],
  "sfida-settimanale": ["la sfida della settimana", "the weekly challenge"],
  "quale-contratto": ["quale contratto?", "which contract?"],
  "quiz-prese": ["il quiz delle prese", "the tricks quiz"],
  "sfida-link": ["le sfide via link", "link challenges"],
};

const PERSONAGGI: Record<Personaggio, { it: [string, string]; en: [string, string] }> = {
  civetta: {
    it: ["Civetta del bridge", "La maggior parte delle tue carte l'hai giocata dopo le dieci di sera. Il tavolo di notte ha un altro fascino."],
    en: ["Bridge night owl", "Most of your cards were played after 10 pm. The table has a different charm at night."],
  },
  allodola: {
    it: ["Allodola del bridge", "Bridge prima delle dieci del mattino: c'è chi fa colazione con il caffè, tu con un attacco di quarta."],
    en: ["Bridge early bird", "Bridge before 10 am: some people start the day with coffee, you start it with an opening lead."],
  },
  "pausa-pranzo": {
    it: ["Campione della pausa pranzo", "Tra mezzogiorno e le tre: una mano tra il primo e il caffè."],
    en: ["Lunch-break champion", "Between noon and 3 pm: one hand between lunch and coffee."],
  },
  serale: {
    it: ["Giocatore della sera", "Dopo cena, al tavolo: il bridge come si deve."],
    en: ["Evening player", "After dinner, at the table: bridge as it should be."],
  },
  pomeridiano: {
    it: ["Giocatore del pomeriggio", "Il pomeriggio è il tuo momento: tè, biscotti e una mano dopo l'altra."],
    en: ["Afternoon player", "The afternoon is your time: tea, biscuits and one hand after another."],
  },
};

/** Una battuta per il contratto preferito, scelta dal seme e dal livello. */
function battutaContratto(c: string, en: boolean): string {
  const livello = Number(c[0]);
  const seme = c.slice(1);
  if (livello >= 6) return en ? "You don't settle for little: you aim for the slam." : "Non ti accontenti: punti allo slam.";
  if (seme === "SA") return en ? "No trumps, no fear." : "Senza atout, senza paura.";
  if (seme === "♠") return en ? "Spades rule the table, and you know it." : "Le picche comandano, e tu lo sai.";
  if (seme === "♥") return en ? "Hearts. Obviously." : "Cuori. Ovviamente.";
  if (seme === "♦") return en ? "Diamonds: for those who like the road less travelled." : "Quadri: per chi ama le strade poco battute.";
  return en ? "Clubs: humble, but they get you there." : "Fiori: umili, ma ci si arriva.";
}

/** Il contratto con il seme colorato come sul tavolo. */
function contrattoHtml(c: string, en: boolean): string {
  const livello = c[0];
  const seme = c.slice(1);
  if (seme === "SA") return `${livello}${en ? "NT" : "SA"}`;
  const rosso = seme === "♥" || seme === "♦";
  return `${livello}<span style="color:${rosso ? C.red : C.ink};">${seme}</span>`;
}

function numero(n: number, en: boolean): string {
  return n.toLocaleString(en ? "en-US" : "it-IT");
}

/** Una scheda: etichetta piccola, numero o frase grande, una riga sotto. */
function scheda(etichetta: string, grande: string, sotto: string): string {
  return `
      <tr><td style="padding:0 24px 14px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.card};border:1px solid ${C.border};border-radius:18px;">
          <tr><td style="padding:22px 24px;">
            <div style="font-size:12px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:${C.gold};">${etichetta}</div>
            <div style="font-size:40px;line-height:1.1;font-weight:800;color:${C.blue};letter-spacing:-0.5px;margin-top:6px;">${grande}</div>
            <div style="font-size:16px;line-height:1.5;color:${C.soft};margin-top:6px;">${sotto}</div>
          </td></tr>
        </table>
      </td></tr>`;
}

/** Quattro numeri piccoli in due righe da due: le cose fatte, a colpo d'occhio. */
function griglia(celle: Array<[string, string]>): string {
  if (celle.length === 0) return "";
  const righe: string[] = [];
  for (let i = 0; i < celle.length; i += 2) {
    const coppia = celle.slice(i, i + 2);
    righe.push(`<tr>${coppia
      .map(
        ([n, etichetta]) => `
          <td width="50%" valign="top" style="padding:6px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.card};border:1px solid ${C.border};border-radius:16px;">
              <tr><td style="padding:16px 18px;">
                <div style="font-size:30px;font-weight:800;color:${C.ink};line-height:1.1;">${n}</div>
                <div style="font-size:14px;color:${C.soft};margin-top:4px;">${etichetta}</div>
              </td></tr>
            </table>
          </td>`,
      )
      .join("")}${coppia.length === 1 ? '<td width="50%"></td>' : ""}</tr>`);
  }
  return `
      <tr><td style="padding:0 18px 8px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${righe.join("")}</table>
      </td></tr>`;
}

export interface WrappedEmail {
  subject: string;
  html: string;
  text: string;
}

export function renderWrapped(
  w: Wrapped,
  opts: {
    nome?: string | null;
    lingua?: "it" | "en" | null;
    percentile?: number | null;
    /** Assente nella versione del sito: lì non c'è niente da cui disiscriversi. */
    unsubUrl?: string;
    /** Mostrato dentro il sito: niente piè di pagina, il pulsante apre la pagina che contiene. */
    inSito?: boolean;
  },
): WrappedEmail {
  const en = opts.lingua === "en";
  const L = (it: string, eng: string) => (en ? eng : it);
  const nome = (opts.nome || "").trim().split(/\s+/)[0] || "";
  const ciao = nome ? L(`Ciao ${esc(nome)}`, `Hi ${esc(nome)}`) : L("Ciao", "Hi");
  const anno = w.anno;
  const testo: string[] = [];

  const sezioni: string[] = [];

  // 1. I giorni: il numero che dice «c'eri».
  const sottoGiorni =
    w.serieMassima >= 3
      ? L(`La tua serie più lunga: ${w.serieMassima} giorni di fila. Costanza da campione.`, `Your longest streak: ${w.serieMassima} days in a row. Champion-level consistency.`)
      : L("Ogni volta che sei passato, il tavolo era pronto.", "Every time you came by, the table was ready.");
  sezioni.push(scheda(L("Giorni al tavolo", "Days at the table"), numero(w.giorniAttivi, en), sottoGiorni));
  testo.push(`${L("Giorni al tavolo", "Days at the table")}: ${w.giorniAttivi}`);

  // 2. Le cose fatte.
  const celle: Array<[string, string]> = [];
  if (w.maniGiocate > 0) celle.push([numero(w.maniGiocate, en), L("mani giocate", "hands played")]);
  if (w.aste > 0) celle.push([numero(w.aste, en), L("aste dichiarate", "auctions bid")]);
  if (w.moduli > 0) celle.push([numero(w.moduli, en), L("moduli studiati", "lesson modules")]);
  if (w.minigiochi > 0) celle.push([numero(w.minigiochi, en), L("partite ai minigiochi", "mini-games played")]);
  if (w.badge > 0) celle.push([numero(w.badge, en), L("badge conquistati", "badges earned")]);
  if (w.stelle > 0) celle.push([numero(w.stelle, en), L("stelle raccolte", "stars collected")]);
  sezioni.push(griglia(celle.slice(0, 6)));
  for (const [n, e] of celle) testo.push(`${n} ${e}`);

  // 3. Il contratto del cuore.
  if (w.contrattoPreferito) {
    const c = w.contrattoPreferito.contratto;
    sezioni.push(
      scheda(
        L("Il tuo contratto del cuore", "Your favourite contract"),
        contrattoHtml(c, en),
        `${battutaContratto(c, en)} ${L(`L'hai dichiarato ${w.contrattoPreferito.volte} volte.`, `You bid it ${w.contrattoPreferito.volte} times.`)}`,
      ),
    );
    testo.push(`${L("Contratto del cuore", "Favourite contract")}: ${en ? c.replace("SA", "NT") : c} — ${battutaContratto(c, en)}`);
  }

  // 4. Il gioco preferito.
  if (w.giocoPreferito && w.giocoPreferito.volte >= 3) {
    const nomeGioco = NOMI_GIOCHI[w.giocoPreferito.tipo]?.[en ? 1 : 0] ?? w.giocoPreferito.tipo;
    sezioni.push(
      scheda(
        L("Il tuo gioco preferito", "Your favourite game"),
        `<span style="font-size:30px;">${esc(nomeGioco.charAt(0).toUpperCase() + nomeGioco.slice(1))}</span>`,
        L(`${numero(w.giocoPreferito.volte, en)} volte. Si vede che ti piace.`, `${numero(w.giocoPreferito.volte, en)} times. We can tell you like it.`),
      ),
    );
    testo.push(`${L("Gioco preferito", "Favourite game")}: ${nomeGioco} (${w.giocoPreferito.volte})`);
  }

  // 5. Che tipo di giocatore sei.
  if (w.personaggio) {
    const p = PERSONAGGI[w.personaggio.tipo][en ? "en" : "it"];
    const quota = Math.round(w.personaggio.quota * 100);
    sezioni.push(
      scheda(
        L("Che giocatore sei", "What kind of player you are"),
        `<span style="font-size:30px;">${p[0]}</span>`,
        `${p[1]} <span style="color:${C.gold};font-weight:700;">${L(`Il ${quota}% delle tue partite.`, `${quota}% of your games.`)}</span>`,
      ),
    );
    testo.push(`${p[0]}: ${p[1]} (${quota}%)`);
  }

  // 6. Il mese migliore.
  if (w.meseTop && w.meseTop.volte >= 5) {
    const mese = (en ? MESI_EN : MESI_IT)[w.meseTop.mese - 1];
    sezioni.push(
      scheda(
        L("Il tuo mese d'oro", "Your golden month"),
        `<span style="font-size:34px;">${mese.charAt(0).toUpperCase() + mese.slice(1)}</span>`,
        L(`Il mese in cui hai giocato e studiato di più.`, `The month you played and studied the most.`),
      ),
    );
    testo.push(`${L("Mese d'oro", "Golden month")}: ${mese}`);
  }

  // 7. Il confronto: solo se fa piacere leggerlo.
  if (opts.percentile != null && opts.percentile >= 50) {
    const p = Math.min(opts.percentile, 99);
    sezioni.push(
      scheda(
        L("In classifica", "How you rank"),
        `${p}%`,
        L(`Hai fatto più punti del ${p}% di chi ha giocato su BridgeLab quest'anno.`, `You scored more points than ${p}% of BridgeLab players this year.`),
      ),
    );
    testo.push(L(`Più punti del ${p}% dei giocatori.`, `More points than ${p}% of players.`));
  }

  const subject = L(`Il tuo ${anno} a BridgeLab 🃏`, `Your ${anno} at BridgeLab 🃏`);
  const preheader = L(
    `${w.giorniAttivi} giorni al tavolo, e qualche sorpresa. Il tuo anno di bridge in un minuto.`,
    `${w.giorniAttivi} days at the table, and a few surprises. Your bridge year in one minute.`,
  );

  const html = `<!doctype html>
<html lang="${en ? "en" : "it"}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only">
<title>${esc(subject)}</title>
</head>
<body style="margin:0;padding:0;background:${C.ivory};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${C.ivory};font-size:1px;line-height:1px;">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.ivory};padding:20px 8px;">
  <tr><td align="center">
    <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;font-family:${FONT};">
      <tr><td style="padding:12px 24px 6px;">
        <table role="presentation" width="100%"><tr>
          <td style="font-size:18px;font-weight:800;color:${C.blue};">BridgeLab</td>
          <td align="right" style="font-size:22px;letter-spacing:4px;"><span style="color:${C.ink};">♠</span><span style="color:${C.red};">♥</span><span style="color:${C.red};">♦</span><span style="color:${C.ink};">♣</span></td>
        </tr></table>
      </td></tr>
      <tr><td style="padding:22px 24px 26px;">
        <div style="font-size:15px;font-weight:700;color:${C.gold};letter-spacing:1.4px;text-transform:uppercase;">BridgeLab Wrapped ${anno}</div>
        <h1 style="margin:10px 0 0;font-size:38px;line-height:1.08;font-weight:800;color:${C.ink};letter-spacing:-0.8px;">${ciao}, ${L(`ecco il tuo ${anno} di bridge.`, `here's your ${anno} in bridge.`)}</h1>
        <p style="margin:14px 0 0;font-size:17px;line-height:1.55;color:${C.soft};">${L(
          "Abbiamo contato le carte. Tutte. Ecco cosa ne è venuto fuori.",
          "We counted the cards. All of them. Here's what we found.",
        )}</p>
      </td></tr>
${sezioni.join("\n")}
      <tr><td style="padding:12px 24px 8px;">
        <p style="margin:0;font-size:17px;line-height:1.55;color:${C.ink};">${L(
          `Grazie per aver giocato con noi nel ${anno}. Il tavolo per il ${anno + 1} è già apparecchiato.`,
          `Thanks for playing with us in ${anno}. The table for ${anno + 1} is already set.`,
        )}</p>
      </td></tr>
      <tr><td style="padding:14px 24px 30px;">
        <table role="presentation" cellpadding="0" cellspacing="0"><tr>
          <td style="border-radius:14px;background:${C.blue};">
            <a href="${opts.inSito ? `${SITE}/` : `${SITE}/?utm_source=email&amp;utm_campaign=wrapped-${anno}`}"${opts.inSito ? ' target="_top"' : ""} style="display:inline-block;padding:15px 28px;font-size:16px;font-weight:800;color:#ffffff;text-decoration:none;border-radius:14px;">${L("Gioca una mano", "Play a hand")} →</a>
          </td>
        </tr></table>
      </td></tr>
${opts.inSito || !opts.unsubUrl ? "" : `      <tr><td style="padding:18px 24px;border-top:1px solid ${C.border};">
        <p style="margin:0 0 6px;font-size:12px;line-height:1.5;color:${C.soft};">${L(
          "BridgeLab · la scuola di bridge della Federazione Italiana Gioco Bridge (FIGB), Disciplina Sportiva Associata al CONI.",
          "BridgeLab · the bridge school of the Italian Bridge Federation (FIGB), a sports discipline associated with the Italian Olympic Committee.",
        )}</p>
        <p style="margin:0;font-size:12px;line-height:1.5;color:${C.soft};">
          ${L("Ricevi questa email perché hai accettato le comunicazioni di BridgeLab.", "You get this email because you agreed to BridgeLab communications.")}
          <a href="${opts.unsubUrl}" style="color:${C.soft};text-decoration:underline;">${L("Non voglio più ricevere email", "Unsubscribe")}</a>
        </p>
      </td></tr>
`}    </table>
  </td></tr>
</table>
</body>
</html>`;

  const text = [
    `${nome ? L(`Ciao ${nome}`, `Hi ${nome}`) : L("Ciao", "Hi")}, ${L(`ecco il tuo ${anno} di bridge.`, `here's your ${anno} in bridge.`)}`,
    "",
    ...testo,
    "",
    L(`Il tavolo per il ${anno + 1} è già apparecchiato: ${SITE}`, `The table for ${anno + 1} is already set: ${SITE}`),
    "",
    ...(opts.unsubUrl ? [`${L("Disiscriviti", "Unsubscribe")}: ${opts.unsubUrl}`] : []),
  ].join("\n");

  return { subject, html, text };
}
