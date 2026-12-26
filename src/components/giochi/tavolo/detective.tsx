"use client";

import { useMemo, useState } from "react";
import { ScenaPanno } from "@/components/bridge/scena-panno";
import { TestoSemi } from "@/components/bridge/testo-semi";
import { premia, SceltaLivello } from "@/components/giochi/serie-domande";
import { Esito } from "@/components/giochi/tavolo/esito";
import { FineSerie, salva, scegliSalvato, segnaRecord } from "@/components/giochi/tavolo/serie";
import { TavoloGuidato } from "@/components/giochi/tavolo/tavolo-guidato";
import { useT } from "@/contexts/traduzioni-provider";
import casi from "@/data/giochi/detective.json";
import { useContrattoLeggibile } from "@/hooks/use-contratto-leggibile";
import { useGameResults } from "@/hooks/use-game-results";
import { useRouter } from "@/hooks/use-router-lingua";
import { useSound } from "@/hooks/use-sound";
import { useTavoloGuidato } from "@/hooks/use-tavolo-guidato";
import { suitSymbol, type Position, type Suit } from "@/lib/bridge-engine";
import { indiziDi, puntiDetective, SBAGLIO } from "@/lib/detective";
import { hapticError, hapticSuccess } from "@/lib/native-bridge";
import { DA_LETTERA, manoIntera, type Posizione } from "@/lib/posizioni-gioco";
import { pesca } from "@/lib/serie-domande";

type Caso = Posizione & { colore: string; dama: string; chi: string; detto: string; prova: string; visti: number; quote: number[] };
const QUANTI = 5;
const LIVELLI = ["taccuino", "memoria"];
const SEME: Record<string, Suit> = { S: "spade", H: "heart", D: "diamond", C: "club" };
const SEMI: Suit[] = ["spade", "heart", "diamond", "club"];
const nuovoSeme = () => Math.floor(Math.random() * 1_000_000);

/**
 * DETECTIVE (25/12/2026): la mano si gioca da sola e manca una Dama. Prima si
 * risponde più punti si fanno, ma chi sbaglia ne perde: all'inizio è un tiro di
 * moneta, dopo sette prese è quasi una certezza. Le prove sono vere: la quota
 * mostrata alla fine è calcolata su tutte le distribuzioni possibili.
 */
export function GiocoDetective() {
  const t = useT();
  const { play } = useSound();
  const { saveGameResult } = useGameResults();
  const [livello, setLivello] = useState(() => scegliSalvato("bq_livello_detective", LIVELLI));
  const [seme, setSeme] = useState(nuovoSeme);
  const [indice, setIndice] = useState(0);
  const [punti, setPunti] = useState<number[]>([]);
  const [fine, setFine] = useState<{ xp: number; prima: number | null } | null>(null);
  const caso = pesca(casi as Caso[], () => true, seme, indice)!;
  const totale = punti.reduce((a, b) => a + b, 0);
  const presi = punti.filter((p) => p > 0).length;

  const ricomincia = (l = livello) => {
    salva("bq_livello_detective", l);
    setLivello(l); setSeme(nuovoSeme()); setIndice(0); setPunti([]); setFine(null);
  };
  const avanti = () => {
    if (indice + 1 < QUANTI) return setIndice(indice + 1);
    const xp = presi ? premia(presi * (livello === "memoria" ? 14 : 10)) : 0;
    setFine({ xp, prima: segnaRecord(`bq_record_detective_${livello}`, totale) });
    play(presi >= 4 ? "contractMade" : "contractFailed");
    // `game_type` è un elenco chiuso nel database: i giochi delle prese stanno insieme.
    saveGameResult({ gameType: "quiz-prese", score: xp, details: { gioco: "detective", casi: QUANTI, presi, punti: totale, livello } });
  };

  if (fine)
    return (
      <FineSerie
        id="detective"
        gioco={t("Detective")}
        stelle={presi === QUANTI ? 3 : presi >= 4 ? 2 : presi >= 3 ? 1 : 0}
        grande={totale}
        frase={presi === QUANTI ? t("Cinque Dame su cinque: caso chiuso") : t("Dame trovate: {n} su {m}", { n: presi, m: QUANTI })}
        record={fine.prima === null ? undefined : totale > fine.prima ? t("Nuovo record!") : t("Il tuo record: {n}", { n: fine.prima })}
        xp={fine.xp}
        ancora={() => ricomincia()}
      />
    );
  return (
    <Indagine
      key={`${caso.id}-${seme}`}
      caso={caso}
      numero={indice + 1}
      totale={totale}
      taccuino={livello === "taccuino"}
      livelli={<SceltaLivello livelli={[{ id: "taccuino", nome: t("Col taccuino") }, { id: "memoria", nome: t("A memoria") }]} valore={livello} onScegli={ricomincia} />}
      onRisposta={(p) => setPunti([...punti, p])}
      avanti={avanti}
    />
  );
}

function Indagine({ caso, numero, totale, taccuino, livelli, onRisposta, avanti }: {
  caso: Caso; numero: number; totale: number; taccuino: boolean; livelli: React.ReactNode; onRisposta: (punti: number) => void; avanti: () => void;
}) {
  const t = useT();
  const router = useRouter();
  const contratto = useContrattoLeggibile();
  const { play } = useSound();
  const { inizio, giocate } = useMemo(() => manoIntera(caso), [caso]);
  const [risposta, setRisposta] = useState<{ chi: Position; punti: number; dopo: number } | null>(null);
  const tavolo = useTavoloGuidato({
    inizio,
    umani: [],
    scegli: (_, passo) => giocate[passo].card,
    attesa: 420,
    ferma: !!risposta,
    // Finite le carte in programma si aspetta la risposta, con la Dama ancora coperta.
    fino: giocate.length,
  });
  const { stato, passi } = tavolo;
  const prese = stato.tricks.length;
  const inPalio = puntiDetective(prese);
  const seme = SEME[caso.colore];
  const dama = `${suitSymbol(seme)}Q`;
  const vera = DA_LETTERA[caso.dama];
  const nome = (p: Position) => (p === "west" ? t("Ovest") : t("Est"));
  const chi = nome(DA_LETTERA[caso.chi]);
  const detto = caso.detto === "passo"
    ? t("{chi} ha passato di mano: non ha 12 punti.", { chi })
    : t("{chi} ha aperto di 1{seme}: ha almeno 12 punti.", { chi, seme: suitSymbol(SEME[caso.detto]) });
  const indizi = useMemo(() => indiziDi(giocate.slice(0, passi.length - 1)), [giocate, passi.length]);

  const accusa = (p: Position) => {
    const ok = p === vera;
    const punti = ok ? inPalio : -SBAGLIO;
    setRisposta({ chi: p, punti, dopo: prese });
    onRisposta(punti);
    play(ok ? "trickWon" : "trickLost");
    if (ok) hapticSuccess(); else hapticError();
  };

  const altro = nome(DA_LETTERA[caso.chi === "O" ? "E" : "O"]);
  const spiega = caso.prova === "passo"
    ? t("{chi} ha passato di mano e ha mostrato {n} punti. Con la Dama ne avrebbe almeno {m}, e avrebbe aperto: è da {altro}.", { chi, n: caso.visti, m: caso.visti + 2, altro })
    : caso.prova === "apertura"
      ? t("{chi} ha aperto con almeno 12 punti. Anche dandogli tutti gli altri onori ancora coperti, senza la Dama non ci arriva.", { chi })
      : t("Conta le carte: negli altri colori {chi} ne ha mostrate di più, quindi in {seme} ne ha meno. La Dama sta quasi sempre dov'è più lungo.", { chi: nome(vera === "west" ? "east" : "west"), seme: suitSymbol(seme) });
  const quota = risposta ? (vera === "west" ? caso.quote[risposta.dopo] : 100 - caso.quote[risposta.dopo]) : 0;

  return (
    <ScenaPanno
      indietro={() => router.push("/gioca")}
      etichettaIndietro={t("Torna ai giochi")}
      etichetta={t("Detective")}
      occhiello={<>{t("Caso {n} di {m}", { n: numero, m: QUANTI })} · {contratto(caso.contratto)} · {t("{n} punti", { n: totale })}</>}
      titolo={<TestoSemi panno testo={t("Chi ha la {dama}?", { dama })} />}
      destra={livelli}
      panno={<TavoloGuidato tavolo={tavolo} coperti={risposta ? [] : ["east", "west"]} />}
      piede={
        <div className="mx-auto w-full max-w-md">
          {risposta ? (
            <Esito
              bene={risposta.punti > 0}
              titolo={risposta.punti > 0 ? t("Trovata: era a {chi}", { chi: nome(vera) }) : t("Era a {chi}", { chi: nome(vera) })}
              destra={<span className="shrink-0 tabular-nums">{risposta.punti > 0 ? "+" : "−"}{Math.abs(risposta.punti)}</span>}
              testo={spiega}
            >
              <p className="mt-1 text-sm text-muted-foreground max-lg:[@media(max-height:700px)]:hidden">{t("Quando hai risposto, le carte viste dicevano {chi} al {n}%.", { chi: nome(vera), n: quota })}</p>
            </Esito>
          ) : (
            <div className="grid gap-2">
              <p className="text-center text-base font-semibold leading-snug"><TestoSemi panno testo={detto} /></p>
              {taccuino && (
                <dl className="grid grid-cols-2 gap-2 text-center text-sm tabular-nums">
                  {(["west", "east"] as const).map((p) => (
                    <div key={p} className="rounded-lg bg-current/10 px-2 py-1">
                      <dt className="sr-only">{nome(p)}</dt>
                      <dd>
                        <span className="flex justify-center gap-2 font-semibold">
                          {SEMI.map((s) => (
                            <span key={s} className={indizi[p].finiti.has(s) ? "underline decoration-2 underline-offset-4" : ""}>
                              <TestoSemi panno testo={`${suitSymbol(s)}${indizi[p].carte[s]}`} />
                            </span>
                          ))}
                        </span>
                        {t("{n} punti visti", { n: indizi[p].punti })}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
              <div className="grid grid-cols-2 gap-2">
                {(["west", "east"] as const).map((p) => (
                  <button key={p} type="button" onClick={() => accusa(p)} className="flex h-16 flex-col items-center justify-center rounded-xl border border-border bg-card text-lg font-bold leading-tight text-foreground transition-transform hover:bg-muted active:scale-[0.97]">
                    {nome(p)}
                    <span className="text-sm font-semibold tabular-nums text-muted-foreground">+{inPalio} / −{SBAGLIO}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      }
      azioni={risposta && [{ etichetta: numero >= QUANTI ? t("Vedi il risultato") : t("Prossimo caso"), onClick: avanti }]}
    />
  );
}
