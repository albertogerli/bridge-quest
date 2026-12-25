import { notFound } from "next/navigation";
import { tServer } from "@/lib/traduzioni-server";
import { ModuloAdesione } from "@/components/modulo-adesione";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { MANO_ESEMPIO, Ventaglio } from "@/components/bridge/ventaglio";
import type { TestiLocandina } from "@/lib/locandina";

/**
 * Dove atterra chi inquadra la locandina.
 *
 * PERCHÉ NON PORTAVA QUI PRIMA. Il QR mandava a `/classi?codice=`, dove si
 * legge «Iscriviti con il codice del tuo istruttore»: ogni parola presuppone
 * che tu abbia già un insegnante, sappia cosa sia una classe e abbia un codice.
 * Chi ha inquadrato un cartello in una sala d'attesa non ha nessuna delle tre
 * cose — e `/classi` non è nemmeno pubblica, quindi finiva prima al login.
 * Quella persona non si lamenta: se ne va, e nessuno lo viene a sapere.
 *
 * SI LEGGE SENZA ACCOUNT. Prima si racconta la serata — cos'è, quando, dove,
 * chi la fa — e solo dopo si propone di venire. L'iscrizione è la conseguenza
 * di aver capito, non la premessa per capire.
 *
 * RESA DAL SERVER, e non è un dettaglio: il contesto reale è un telefono in
 * sala d'attesa, con due minuti prima che chiamino e la rete del posto. Una
 * pagina che arriva già scritta nell'HTML si legge subito; una che deve
 * scaricare l'applicazione, autenticarsi e poi chiedere i dati, no.
 *
 * NON ESPONE LA CLASSE. La funzione `evento_da_codice` restituisce i soli campi
 * della locandina — cioè quello che è già scritto su un cartello appeso in
 * bacheca. Chi ha il codice ha un volantino, non una chiave.
 */

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ codice: string }> }) {
  const evento = await leggiEvento((await params).codice);
  if (!evento) return { title: "Evento non trovato" };
  return {
    title: `${evento.titolo} — ${evento.associazione}`,
    description: [evento.quando, evento.dove].filter(Boolean).join(" · "),
  };
}

type StatoEvento = "aperto" | "chiuso" | "scaduto";

async function leggiEvento(
  codice: string,
): Promise<(TestiLocandina & { stato: StatoEvento }) | null> {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("evento_da_codice", { p_codice: codice });
  if (error || !data) return null;
  return data as TestiLocandina & { stato: StatoEvento };
}

export default async function EventoPage({ params }: { params: Promise<{ codice: string }> }) {
  // Componente SERVER: `useT` è un hook e qui non gira. `tServer()` legge la
  // lingua dall'intestazione che mette il proxy — vedi traduzioni-server.ts.
  // Questa pagina è l'indirizzo del QR sulla locandina: è la prima cosa che
  // vede chi arriva da fuori, e se arriva da fuori può benissimo non essere
  // italiano.
  const t = await tServer();
  const { codice } = await params;
  const evento = await leggiEvento(codice);
  if (!evento) notFound();

  return (
    <main className="mx-auto min-h-svh w-full max-w-xl px-4 py-5">
      <header className="panno-bg overflow-hidden rounded-3xl p-5 text-white shadow-xl sm:p-8">
        <div className="mx-auto mb-5 max-w-sm" aria-hidden="true"><Ventaglio carte={MANO_ESEMPIO} /></div>
        {evento.evento && <p className="text-base font-semibold text-white/90">{evento.evento}</p>}
        <h1 className="mt-1 font-display text-4xl font-bold leading-[1.05] text-balance">{evento.titolo}</h1>
        {evento.sottotitolo && <p className="mt-3 text-lg leading-relaxed text-white/90 text-pretty">{evento.sottotitolo}</p>}
      </header>

      <div className="mt-5 space-y-3 rounded-3xl border border-border bg-card p-5">
        {evento.quando && (
          <p className="text-xl font-bold text-primary">{evento.quando}</p>
        )}
        {evento.dove && <p className="whitespace-pre-line text-base">{evento.dove}</p>}
        <div className="border-t border-border pt-3 text-base text-muted-foreground">
          {evento.associazione && <p className="text-base font-semibold text-foreground">{evento.associazione}</p>}
          {evento.insegnante && <p>{t("Con {nome}").replace("{nome}", evento.insegnante)}</p>}
          {evento.corso && <p>{evento.corso}</p>}
        </div>
      </div>

      {evento.note && (
        <p className="mt-4 whitespace-pre-line rounded-xl border-l-4 border-[#c8a44e] bg-muted/50 p-4 text-sm">
          {evento.note}
        </p>
      )}

      {/*
        «Vengo» viene DOPO aver letto di cosa si tratta, e porta al posto dove
        ci si iscrive con il codice già in mano — chi arriva di qui non deve
        digitarlo né sapere di averlo.

        SE LE ISCRIZIONI SONO CHIUSE NON SI DICE «non trovato». Chi ha in mano
        il cartello non sa che l'evento è chiuso: una pagina vuota gli fa
        concludere che il QR sia rotto o che il portale non funzioni, e allora
        non ci riprova e non chiama nemmeno l'ASD. Dirlo trasforma un vicolo
        cieco in un'informazione — e il contatto, se c'è, resta la via d'uscita.
      */}
      <div className="mt-8">
        {evento.stato === "aperto" ? (
          // Il modulo, non un collegamento: mandare a `/classi` significava
          // chiedere di registrarsi, cioè rimettere il muro un passo più avanti.
          <ModuloAdesione codice={codice} />
        ) : (
          <div className="rounded-xl border border-border bg-muted/50 p-4 text-center">
            <p className="font-semibold">{t("Le iscrizioni a questa serata sono chiuse.")}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {evento.associazione
                ? t("Per sapere se ce ne sarà un'altra, chiedi a {chi}.").replace("{chi}", evento.associazione)
                : t("Per sapere se ce ne sarà un'altra, chiedi all'associazione che organizza.")}
            </p>
          </div>
        )}
        {evento.contatti && (
          <p className="mt-3 text-center text-sm text-muted-foreground">{evento.contatti}</p>
        )}
      </div>

      <p className="mt-10 text-center text-xs text-muted-foreground">
        {t("bridgelab.it — Federazione Italiana Gioco Bridge")}
      </p>
    </main>
  );
}
