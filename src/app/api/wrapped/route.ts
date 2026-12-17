import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { renderWrapped } from "@/lib/email/wrapped";
import { calcolaWrapped, percentile, vale } from "@/lib/wrapped/calcola";
import { ANNO_WRAPPED, righePer, xpDiTutti } from "@/lib/wrapped/server";
import { reportError } from "@/lib/report-error";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Il Wrapped di chi è collegato, da aprire nel sito.
 *
 * Risponde `{ disponibile: false }` agli ospiti e a chi nell'anno ha fatto
 * troppo poco: la striscia in alto e la pagina usano questa risposta per
 * decidere se farsi vedere, così nessuno apre un riassunto pieno di zeri.
 *
 * Legge con la chiave di servizio, ma SOLO le righe dell'utente della
 * sessione: l'identificativo non arriva mai dalla richiesta.
 */
export async function GET() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ disponibile: false }, { status: 401 });

  try {
    const db = createAdminSupabaseClient();
    const { data: p } = await db
      .from("profiles")
      .select("display_name, lingua, xp, ospite")
      .eq("id", user.id)
      .maybeSingle();
    if (!p || p.ospite) return NextResponse.json({ disponibile: false });

    const w = calcolaWrapped((await righePer(db, [user.id])).get(user.id)!, ANNO_WRAPPED);
    if (!vale(w)) return NextResponse.json({ disponibile: false });

    const email = renderWrapped(w, {
      nome: p.display_name,
      lingua: p.lingua === "en" ? "en" : "it",
      percentile: percentile(p.xp ?? 0, await xpDiTutti(db)),
      inSito: true,
    });
    return NextResponse.json(
      { disponibile: true, anno: ANNO_WRAPPED, html: email.html },
      { headers: { "Cache-Control": "private, max-age=600" } },
    );
  } catch (e) {
    reportError("api:wrapped", e);
    return NextResponse.json({ disponibile: false }, { status: 500 });
  }
}
