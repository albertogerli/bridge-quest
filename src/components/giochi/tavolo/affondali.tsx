"use client";

import { useMemo, useState } from "react";
import { ScenaPanno } from "@/components/bridge/scena-panno";
import { TestoSemi } from "@/components/bridge/testo-semi";
import { premia, SceltaLivello } from "@/components/giochi/serie-domande";
import { Esito } from "@/components/giochi/tavolo/esito";
import { FineSerie, salva, scegliSalvato, segnaRecord, Tacche } from "@/components/giochi/tavolo/serie";
import { TavoloGuidato } from "@/components/giochi/tavolo/tavolo-guidato";
import { useT } from "@/contexts/traduzioni-provider";
import posizioni from "@/data/giochi/affondali.json";
import { useContrattoLeggibile } from "@/hooks/use-contratto-leggibile";
import { useGameResults } from "@/hooks/use-game-results";
import { useRouter } from "@/hooks/use-router-lingua";
import { useSound } from "@/hooks/use-sound";
import { useTavoloGuidato } from "@/hooks/use-tavolo-guidato";
import { cardToString, parseContract, type Card } from "@/lib/bridge-engine";
import { hapticError, hapticSuccess } from "@/lib/native-bridge";
import { carteDi, cartaDelMotore, riprendi, stessa, type Posizione } from "@/lib/posizioni-gioco";
import { pesca, stelleSerie } from "@/lib/serie-domande";

type Problema = Posizione & { livello: number; dich: string; giuste: string };
const QUANTE = 6;
const LIVELLI = ["1", "2", "3"];
const XP: Record<string, number> = { "1": 8, "2": 12, "3": 16 };
const nuovoSeme = () => Math.floor(Math.random() * 1_000_000);

/**
 * AFFONDALI! (25/12/2026): il dichiarante sta per farcela, e una sola carta
 * lo ferma. La si tocca, e il motore finisce la mano per far vedere che è vero.
 * Dopo un errore si torna indietro e gioca la carta giusta.
 */
export function GiocoAffondali() {
  const t = useT();
  const { play } = useSound();
  const { saveGameResult } = useGameResults();
  const [livello, setLivello] = useState(() => scegliSalvato("bq_livello_affondali", LIVELLI));
  const [seme, setSeme] = useState(nuovoSeme);
  const [indice, setIndice] = useState(0);
  const [esiti, setEsiti] = useState<boolean[]>([]);
  const [fine, setFine] = useState<{ xp: number; prima: number | null } | null>(null);
  const problema = pesca(posizioni as Problema[], (p) => String(p.livello) === livello, seme, indice)!;
  const giuste = esiti.filter(Boolean).length;

  const ricomincia = (l = livello) => {
    salva("bq_livello_affondali", l);
    setLivello(l); setSeme(nuovoSeme()); setIndice(0); setEsiti([]); setFine(null);
  };
  const avanti = () => {
    if (indice + 1 < QUANTE) return setIndice(indice + 1);
    const xp = giuste ? premia(giuste * XP[livello]) : 0;
    setFine({ xp, prima: segnaRecord(`bq_record_affondali_${livello}`, giuste) });
    play(giuste >= 4 ? "contractMade" : "contractFailed");
    // `game_type` è un elenco chiuso nel database: i giochi delle prese stanno insieme.
    saveGameResult({ gameType: "quiz-prese", score: xp, details: { gioco: "affondali", mani: QUANTE, giuste, livello } });
  };

  if (fine)
    return (
      <FineSerie
        id="affondali"
        gioco={t("Affondali!")}
        stelle={stelleSerie(giuste, QUANTE)}
        grande={t("{n} su {m}", { n: giuste, m: QUANTE })}
        frase={giuste === QUANTE ? t("Tutti a fondo!") : giuste >= 4 ? t("Difesa solida") : giuste >= 2 ? t("Qualcuno è passato") : t("Oggi navigavano bene loro")}
        record={fine.prima === null ? undefined : giuste > fine.prima ? t("Nuovo record!") : t("Il tuo record: {n}", { n: fine.prima })}
        xp={fine.xp}
        ancora={() => ricomincia()}
      />
    );
  return (
    <Mano
      key={`${problema.id}-${seme}`}
      problema={problema}
      esiti={esiti}
      livelli={<SceltaLivello livelli={[{ id: "1", nome: t("Facile") }, { id: "2", nome: t("Medio") }, { id: "3", nome: t("Difficile") }]} valore={livello} onScegli={ricomincia} />}
      onRisposta={(ok) => setEsiti([...esiti, ok])}
      ultima={indice + 1 >= QUANTE}
      avanti={avanti}
    />
  );
}

function Mano({ problema, esiti, livelli, onRisposta, ultima, avanti }: {
  problema: Problema; esiti: boolean[]; livelli: React.ReactNode; onRisposta: (ok: boolean) => void; ultima: boolean; avanti: () => void;
}) {
  const t = useT();
  const router = useRouter();
  const contratto = useContrattoLeggibile();
  const { play } = useSound();
  const inizio = useMemo(() => riprendi(problema), [problema]);
  const giuste = useMemo(() => carteDi(problema.giuste), [problema]);
  const [scelta, setScelta] = useState<Card | null>(null);
  const bene = !!scelta && giuste.some((c) => stessa(c, scelta));

  const tavolo = useTavoloGuidato({
    inizio,
    umani: scelta ? [] : ["south"],
    // Dopo un errore la mano riparte da qui: prima la carta giusta, poi il motore per tutti.
    scegli: (s, passo) => (passo === 0 ? giuste[0] : cartaDelMotore(s)),
  });
  const gioca = (c: Card) => {
    const ok = giuste.some((g) => stessa(g, c));
    setScelta(c);
    onRisposta(ok);
    if (ok) { tavolo.gioca(c); hapticSuccess(); play("trickWon"); }
    else { hapticError(); play("trickLost"); }
  };

  const { tricksNeeded } = parseContract(problema.contratto);
  const { stato } = tavolo;
  const servono = Math.max(0, 14 - tricksNeeded - stato.trickCount.ns);
  const chi = problema.dich === "E" ? t("Est") : t("Ovest");
  const battuto = servono === 0;
  const dove = stato.currentTrick.length === 0 && !scelta;

  return (
    <ScenaPanno
      indietro={() => router.push("/gioca")}
      etichettaIndietro={t("Torna ai giochi")}
      etichetta={t("Affondali!")}
      occhiello={<>{t("Affondali!")}<Tacche quante={QUANTE} esiti={esiti} /></>}
      titolo={battuto ? t("{contratto} di {chi}: affondato", { contratto: contratto(problema.contratto), chi }) : t("{contratto} di {chi}", { contratto: contratto(problema.contratto), chi })}
      destra={livelli}
      panno={<TavoloGuidato tavolo={{ ...tavolo, gioca }} contratto={problema.contratto} messaggio={scelta ? undefined : dove ? t("Sei di mano: quale carta li ferma?") : t("Tocca a te: quale carta li ferma?")} />}
      piede={
        <div className="mx-auto w-full max-w-md">
          {scelta ? (
            <Esito
              bene={bene}
              titolo={bene ? t("Colpito!") : t("Con {carta} ce la fanno", { carta: cardToString(scelta) })}
              testo={bene
                ? giuste.length > 1
                  ? t("{carte} qui valgono uguale: con ogni altra carta il contratto si faceva.", { carte: giuste.map(cardToString).join(` ${t("e")} `) })
                  : t("Era l'unica: con ogni altra carta il contratto si faceva.")
                : t("La carta era {carta}. Guarda come finisce.", { carta: giuste.map(cardToString).join(` ${t("oppure")} `) })}
            />
          ) : (
            <p className="py-2 text-center text-base font-semibold"><TestoSemi panno testo={`${servono === 1 ? t("Vi serve ancora 1 presa.") : t("Vi servono ancora {n} prese.", { n: servono })} ${t("Trova la carta che batte il contratto.")}`} /></p>
          )}
        </div>
      }
      azioni={scelta && [{ etichetta: ultima ? t("Vedi il risultato") : t("Avanti"), onClick: avanti }]}
    />
  );
}
