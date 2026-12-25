"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "@/components/link";
import { Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useSharedAuth } from "@/contexts/auth-provider";
import { useFriends } from "@/hooks/use-friends";
import { reportError } from "@/lib/report-error";
import {
  chiudiBoard, creaSfida, mieSfide, vistaSfida,
  type RigaSfida, type VistaSfida,
  statoCoda, iscrivitiInCoda, esciDallaCoda, type StatoCoda,
} from "@/lib/sfide-coppie-db";
import { confrontaPunteggi } from "@/lib/sfida-coppie";
import { StatisticheSfidePannello } from "@/components/bridge/statistiche-sfide";
import { Stelle } from "@/components/bridge/stelle";
import { useT } from "@/contexts/traduzioni-provider";
import { TestataPagina } from "@/components/testata-pagina";

/**
 * Sfida 2 contro 2: due coppie, le stesse smazzate.
 *
 * COME SI VINCE, E PERCHÉ SONO DUE NUMERI
 * Gli IMP dicono chi ha vinto l'incontro; le stelle dicono quanto bene si è
 * dichiarato. Servono entrambi perché si può vincere 12-0 con due licite
 * mediocri, se l'altra coppia ha fatto peggio: col solo punteggio si
 * porterebbe a casa la convinzione di aver dichiarato bene.
 *
 * DUE MODI DI COMINCIARE. Con la coda ci si iscrive in DUE e gli avversari li
 * trova il sistema: la prima coppia che si iscrive dopo diventa la vostra.
 * Serviva perché indicare tutte e quattro le persone vuol dire sapere già chi,
 * in quel momento, ha voglia di giocare — al circolo funziona, a distanza no.
 * La scelta diretta resta per chi i quattro ce li ha.
 *
 * NON È DUPLICATO VERO. A squadre le due coppie siedono in linee opposte sulla
 * stessa smazzata; qui giocano tutte e due la stessa linea contro BEN, perché
 * così si può giocare in momenti diversi — e per i nostri iscritti quella è la
 * differenza fra usarlo e non usarlo. Sta scritto anche qui sotto: chi conosce
 * il bridge a squadre non deve credere che sia la stessa cosa.
 */
export default function SfidaCoppiePage() {
  const t = useT();
  const { user } = useSharedAuth();
  // Come in licita-amico: l'elenco serve a scegliere, non a seguire.
  const { friends } = useFriends({ live: false });
  const [elenco, setElenco] = useState<RigaSfida[] | null>(null);
  const [aperta, setAperta] = useState<VistaSfida | null>(null);
  const [compagno, setCompagno] = useState("");
  const [avv1, setAvv1] = useState("");
  const [avv2, setAvv2] = useState("");
  const [creando, setCreando] = useState(false);
  const [errore, setErrore] = useState("");
  /** `null` finché non si sa, o se le funzioni della coda non ci sono ancora. */
  const [coda, setCoda] = useState<StatoCoda | null>(null);
  const [compagnoCoda, setCompagnoCoda] = useState("");
  const [iscrivendo, setIscrivendo] = useState(false);

  const ricarica = useCallback(() => {
    mieSfide().then(setElenco).catch((err) => reportError("sfida-coppie:elenco", err));
  }, []);

  const aggiornaCoda = useCallback(() => {
    statoCoda().then(setCoda).catch((err) => reportError("sfida-coppie:coda", err));
  }, []);

  useEffect(() => {
    if (user) {
      ricarica();
      aggiornaCoda();
    }
  }, [user, ricarica, aggiornaCoda]);

  /**
   * Mentre si aspetta, si guarda ogni tanto se è arrivata una coppia.
   *
   * Il timer parte SOLO durante l'attesa, che è l'unico momento in cui lo
   * stato può cambiare senza che tu tocchi niente — e dura quanto l'attesa,
   * non quanto la pagina. Quindici secondi: l'accoppiamento è un evento raro,
   * e chi aspetta non guarda il cronometro.
   */
  useEffect(() => {
    if (!coda?.inAttesa) return;
    const t = setInterval(() => {
      aggiornaCoda();
      ricarica();
    }, 15_000);
    return () => clearInterval(t);
  }, [coda?.inAttesa, aggiornaCoda, ricarica]);

  /**
   * Apre una sfida e, per prima cosa, chiede al server di registrare le board
   * la cui licita è finita.
   *
   * Si fa qui e non alla fine della licita perché chi chiude l'asta può essere
   * il compagno: se il risultato lo scrivesse solo lui, la sfida resterebbe
   * indietro finché non torna. Chiamarlo due volte non fa danni.
   */
  const apri = async (id: string) => {
    const v = await vistaSfida(id);
    if (!v) { setErrore(t("Questa sfida non è tua.")); return; }
    const daChiudere = v.board.filter((b) => !b.chiusa);
    if (daChiudere.length) {
      await Promise.all(daChiudere.map((b) => chiudiBoard(b.sessioneId)));
      setAperta(await vistaSfida(id));
    } else {
      setAperta(v);
    }
    ricarica();
  };

  const iscriviti = async () => {
    setErrore("");
    if (!compagnoCoda) return;
    setIscrivendo(true);
    const esito = await iscrivitiInCoda(compagnoCoda, 4);
    setIscrivendo(false);
    if (esito.stato === "errore") { setErrore(esito.motivo); return; }
    aggiornaCoda();
    ricarica();
    // Accoppiati subito: si entra nella sfida senza passare da un elenco.
    if (esito.stato === "accoppiata") void apri(esito.sfida);
  };

  const annullaAttesa = async () => {
    setErrore("");
    await esciDallaCoda();
    aggiornaCoda();
  };

  const crea = async () => {
    setErrore("");
    if (!compagno || !avv1 || !avv2) return;
    setCreando(true);
    const id = await creaSfida(compagno, [avv1, avv2], 4);
    setCreando(false);
    if (!id) {
      setErrore(
        t("Non è stato possibile creare la sfida. Il compagno dev'essere un amico, e le quattro persone devono essere diverse.")
      );
      return;
    }
    ricarica();
    void apri(id);
  };

  if (!user) {
    return (
      <div className="min-h-screen px-4 py-12 max-w-sm mx-auto text-center">
        <h1 className="text-2xl font-bold font-display mb-3">{t("Sfida 2 contro 2")}</h1>
        <p className="text-sm text-muted-foreground mb-6">
          {t("Serve l'accesso: una sfida è fra quattro persone, e devono potersi ritrovare.")}
        </p>
        <Link href="/login"><Button>{t("Entra")}</Button></Link>
      </div>
    );
  }

  if (aperta) return <Dettaglio sfida={aperta} onIndietro={() => { setAperta(null); ricarica(); }} />;

  return (
    <div className="mx-auto max-w-3xl px-4 pb-10 pt-5">
      <TestataPagina titolo={t("Sfida 2 contro 2")} sotto={t("Tu e il tuo compagno contro un'altra coppia, sulle stesse smazzate. Si dichiara quando si può: non serve essere collegati insieme.")} gettone="coppie" fondo="picche" indietro={{ href: "/gioca/sfide", testo: t("Sfida un amico") }} className="mb-6" />

      {/* Le sfide in corso */}
      {elenco === null && <p className="text-sm text-muted-foreground">{t("Carico…")}</p>}
      {elenco?.length === 0 && (
        <p className="text-sm text-muted-foreground mb-6">
          {t("Nessuna sfida ancora. Lanciane una qui sotto.")}
        </p>
      )}
      {elenco && elenco.length > 0 && (
        <ul className="space-y-2 mb-8">
          {elenco.map((s) => (
            <li key={s.id}>
              <button
                onClick={() => apri(s.id)}
                className="w-full text-left rounded-2xl border border-border bg-card p-4 hover:border-figb transition-colors"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="font-semibold">
                    {t("contro {avversari}", { avversari: s.avversari.filter(Boolean).join(" · ") || t("una coppia") })}
                  </span>
                  <Badge variant={s.daFare > 0 ? "default" : "secondary"}>
                    {s.daFare > 0 ? t("{n} da fare", { n: s.daFare }) : t("finita")}
                  </Badge>
                </div>
                <span className="text-xs text-muted-foreground">
                  {t("{n} smazzate · coppia {c}", { n: s.totale, c: s.miaCoppia })}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Iscriversi in due e lasciare che sia la coda a trovare gli avversari.
          Compare solo dove le funzioni SQL della coda esistono: `statoCoda`
          risponde `null` finché lo script non è stato eseguito, e una sezione
          che non può funzionare è meglio non mostrarla affatto. */}
      {coda && (
        <section className="rounded-3xl border border-border bg-card p-5 shadow-sm mb-4">
          <h2 className="font-semibold mb-1 flex items-center gap-2">
            <Users className="w-4 h-4 text-primary" aria-hidden="true" />
            {t("Iscrivetevi in due")}
          </h2>

          {coda.inAttesa ? (
            <>
              <p className="text-sm text-muted-foreground mb-3">
                {t("Siete in attesa")}{coda.compagno ? <>{" "}{t("con")}{" "}<strong>{coda.compagno}</strong></> : null}{t(". Appena si iscrive un'altra coppia la sfida parte da sola, e la trovate qui sopra: non serve restare su questa pagina.")}
              </p>
              <Button variant="outline" onClick={annullaAttesa}>
                {t("Non aspettare più")}
              </Button>
            </>
          ) : (
            <>
              <p className="text-sm text-muted-foreground mb-3">
                {t("Scegli il compagno e mettetevi in fila: gli avversari li trova la coda. La prima coppia che si iscrive dopo di voi diventa la vostra.")}
                {coda.coppieInAttesa > 0 && (
                  <>
                    {" "}
                    <strong>
                      {coda.coppieInAttesa === 1
                        ? t("C'è già una coppia in attesa")
                        : t("Ci sono già {n} coppie in attesa", { n: coda.coppieInAttesa })}
                    </strong>
                    {t(": iscrivendovi ora partite subito.")}
                  </>
                )}
              </p>
              {friends.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t("Prima serve almeno un amico da mettere in coppia:")}{" "}
                  <Link href="/amici" className="text-primary hover:underline">
                    {t("aggiungine uno")}
                  </Link>
                  .
                </p>
              ) : (
                <div className="space-y-3">
                  <Scelta
                    etichetta={t("Il tuo compagno")}
                    valore={compagnoCoda}
                    onCambia={setCompagnoCoda}
                    amici={friends}
                  />
                  <Button onClick={iscriviti} disabled={!compagnoCoda || iscrivendo}>
                    {iscrivendo ? t("Vi metto in fila…") : t("Iscriviti con il compagno")}
                  </Button>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* Nuova sfida */}
      <section className="rounded-2xl border border-border bg-card p-5">
        <h2 className="font-semibold mb-1 flex items-center gap-2">
          <Users className="w-4 h-4 text-primary" aria-hidden="true" />
          {coda ? t("Oppure scegli tu tutti e quattro") : t("Nuova sfida")}
        </h2>
        <p className="text-sm text-muted-foreground mb-4">
          {t("Il compagno dev'essere un amico. Gli avversari no: al circolo si sfida anche chi si conosce appena.")}
        </p>

        {friends.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t("Prima serve almeno un amico:")}{" "}
            <Link href="/amici" className="text-primary hover:underline">{t("aggiungine uno")}</Link>.
          </p>
        ) : (
          <div className="space-y-3">
            <Scelta etichetta={t("Il tuo compagno")} valore={compagno} onCambia={setCompagno} amici={friends} />
            <Scelta etichetta={t("Primo avversario")} valore={avv1} onCambia={setAvv1} amici={friends} />
            <Scelta etichetta={t("Secondo avversario")} valore={avv2} onCambia={setAvv2} amici={friends} />
            <Button onClick={crea} disabled={!compagno || !avv1 || !avv2 || creando}>
              {creando ? t("Preparo le mani…") : t("Lancia la sfida (4 smazzate)")}
            </Button>
            {errore && <p className="text-sm text-destructive">{t(errore)}</p>}
          </div>
        )}
      </section>

      <section className="mt-8">
        <h2 className="font-semibold mb-3">{t("Come vai")}</h2>
        <StatisticheSfidePannello />
      </section>

      <p className="text-xs text-muted-foreground mt-6">
        {t("Non è un duplicato vero: a squadre le due coppie siedono in linee opposte, qui giocano entrambe la stessa linea contro il computer. Serve a poter giocare in momenti diversi.")}
      </p>
    </div>
  );
}

function Scelta({
  etichetta, valore, onCambia, amici,
}: {
  etichetta: string;
  valore: string;
  onCambia: (v: string) => void;
  amici: { friend_id: string; user_id: string; profile: { id: string; display_name: string | null } }[];
}) {
  const t = useT();
  return (
    <label className="block">
      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
        {etichetta}
      </span>
      <select
        value={valore}
        onChange={(e) => onCambia(e.target.value)}
        className="mt-1 w-full h-12 px-3 rounded-xl border border-border bg-card"
      >
        <option value="">{t("Scegli…")}</option>
        {amici.map((a) => (
          <option key={a.profile.id} value={a.profile.id}>
            {a.profile.display_name ?? t("Un giocatore")}
          </option>
        ))}
      </select>
    </label>
  );
}

function Dettaglio({ sfida, onIndietro }: { sfida: VistaSfida; onIndietro: () => void }) {
  const t = useT();
  const miei = sfida.miaCoppia === "A" ? sfida.coppiaA : sfida.coppiaB;
  const loro = sfida.miaCoppia === "A" ? sfida.coppiaB : sfida.coppiaA;

  const confronto = confrontaPunteggi(
    sfida.board.map((b) => ({
      mio: b.punteggio ?? 0,
      altro: b.altroPunteggio,
      riferimento: riferimentoDiBoard(b),
    }))
  );

  return (
    <div className="mx-auto max-w-3xl px-4 pb-10 pt-5">
      <button onClick={onIndietro} className="text-sm text-muted-foreground hover:underline mb-4">
        {t("← Le mie sfide")}
      </button>

      <h1 className="text-xl font-bold font-display mb-1">
        {t("{n} contro {m}", { n: miei.filter(Boolean).join(" e "), m: loro.filter(Boolean).join(" e ") })}
      </h1>

      <div className="flex gap-6 my-4">
        <div>
          <p className="text-xs text-muted-foreground uppercase tracking-wider">IMP</p>
          <p className="text-2xl font-bold">
            {confronto.impMiei} <span className="text-muted-foreground">–</span> {confronto.impAltri}
          </p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground uppercase tracking-wider">{t("Le tue stelle")}</p>
          <p className="text-2xl font-bold text-primary flex items-center gap-2">
            {confronto.stelle}
            <Stelle quante={1} su={1} className="[&_svg]:w-6 [&_svg]:h-6" />
          </p>
        </div>
      </div>
      {confronto.confrontate < sfida.board.length && (
        <p className="text-xs text-muted-foreground mb-4">
          {t("Gli IMP contano solo le {n} smazzate finite da entrambe le coppie.", { n: confronto.confrontate })}
        </p>
      )}

      <ul className="space-y-2">
        {sfida.board.map((b, i) => (
          <li key={b.manoId} className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center justify-between gap-3 mb-1">
              <span className="font-semibold">{t("Smazzata {n}", { n: b.numero })}</span>
              {b.chiusa ? (
                <span className="text-sm">
                  {b.contratto ?? "passo"} · {b.punteggio}
                </span>
              ) : (
                <Link href={`/gioca/licita-amico?s=${b.sessioneId}`}>
                  <Button>{t("Dichiara")}</Button>
                </Link>
              )}
            </div>

            {b.chiusa && (
              <p className="text-sm text-muted-foreground">
                {b.altraChiusa ? (
                  <>
                    {t("Loro: {n} · {m} — {k}", { n: b.altroContratto ?? t("passo"), m: b.altroPunteggio ?? "—", k: confronto.board[i].aFavoreDi === "pari"
                      ? t("pari")
                      : t("{n} IMP {m}", { n: confronto.board[i].imp, m: confronto.board[i].aFavoreDi === "mia" ? t("per voi") : t("per loro") }) })}
                  </>
                ) : (
                  t("L'altra coppia non ha ancora dichiarato questa mano.")
                )}
              </p>
            )}
            {b.chiusa && (
              <span className="flex mt-1">
                <Stelle quante={confronto.board[i].stelle} />
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Il metro per le stelle di una board: qui è il par, non il valore atteso.
 *
 * PERCHÉ DIVERSO DAL GIOCO IN SOLITARIA. Il punteggio di una board lo calcola
 * il server dal contratto raggiunto, ed è il punteggio REALE di quella
 * smazzata. Confrontarlo col miglior contratto «in media» sarebbe mettere
 * insieme due metri diversi — il difetto che riempiva di stelle le mani
 * fortunate. Finché la vista della sfida non porta anche le distribuzioni
 * delle prese, il confronto onesto è reale contro reale: il par.
 *
 * Gli IMP, che sono il risultato vero della sfida, non dipendono da questa
 * scelta: si confrontano i due punteggi fra loro.
 */
function riferimentoDiBoard(b: { parScore: number | null }): number {
  return b.parScore ?? 0;
}
