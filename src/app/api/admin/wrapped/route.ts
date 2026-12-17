import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { sendPreparedEmail, unsubscribeUrl } from "@/lib/email/send";
import { renderWrapped } from "@/lib/email/wrapped";
import { calcolaWrapped, percentile, vale, type RigheAnno } from "@/lib/wrapped/calcola";
import { reportError } from "@/lib/report-error";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * BridgeLab Wrapped: l'anno di ciascuno, per email, una volta sola.
 *
 * SOLO AMMINISTRATORI, quattro modi (corpo JSON):
 *   { "modo": "conta" }                 quanti lo riceverebbero, nessun invio
 *   { "modo": "anteprima", "per"?: id } l'HTML, per vederlo nel browser
 *                                       (di chi chiama, o della persona `per`)
 *   { "modo": "prova", "per"?: id }     lo manda soltanto a chi chiama
 *   { "modo": "invia", "quanti"?: n }   lo manda ai prossimi `n` (max 150)
 *
 * `invia` lavora a blocchi perché una chiamata ha cinque minuti e Resend
 * accetta due email al secondo. Chi l'ha già ricevuto sta in `email_events`:
 * si richiama finché `restano` è zero, senza doppioni.
 *
 * DESTINATARI: chi ha detto sì alle comunicazioni (`marketing_consent`), non
 * è un ospite, e nell'anno ha fatto abbastanza da avere qualcosa da leggere
 * (`vale`). Chi non ha risposto alla domanda sul consenso NON lo riceve: è
 * un'email promozionale, e il silenzio non è un sì.
 */
const ANNO = 2026;
const TIPO = `wrapped_${ANNO}`;
const DAL = `${ANNO}-01-01T00:00:00Z`;
const AL = `${ANNO + 1}-01-01T00:00:00Z`;
const DI_PROVA = /@(example\.com|bridgelab-audit\.invalid|bridgelab-test\.invalid)$|\.invalid$/i;
const QUANTI_MAX = 150;

type Db = ReturnType<typeof createAdminSupabaseClient>;

/** Tutte le righe di una tabella per un gruppo di persone, a pagine da mille. */
async function righe<T>(db: Db, tabella: string, colonne: string, campoData: string, ids: string[]): Promise<Array<T & { user_id: string }>> {
  const out: Array<T & { user_id: string }> = [];
  for (let da = 0; ; da += 1000) {
    const { data, error } = await db
      .from(tabella)
      .select(`user_id, ${colonne}`)
      .in("user_id", ids)
      .gte(campoData, DAL)
      .lt(campoData, AL)
      .order(campoData)
      .range(da, da + 999);
    if (error) throw new Error(`${tabella}: ${error.message}`);
    out.push(...((data ?? []) as unknown as Array<T & { user_id: string }>));
    if (!data || data.length < 1000) break;
  }
  return out;
}

/** Le righe dell'anno, raggruppate per persona. */
async function righePer(db: Db, ids: string[]): Promise<Map<string, RigheAnno>> {
  const [moduli, giochi, mani, torneo, badge, accessi] = await Promise.all([
    righe<{ completed_at: string }>(db, "completed_modules", "completed_at", "completed_at", ids),
    righe<{ game_type: string; created_at: string }>(db, "game_results", "game_type, created_at", "created_at", ids),
    righe<{ contratto: string | null; stelle: number | null; created_at: string }>(db, "risultati_mano", "contratto, stelle, created_at", "created_at", ids),
    righe<{ contratto: string | null; stelle: number | null; created_at: string }>(db, "risultati_torneo", "contratto, stelle, created_at", "created_at", ids),
    righe<{ earned_at: string }>(db, "badges", "earned_at", "earned_at", ids),
    righe<{ logged_in_at: string }>(db, "login_history", "logged_in_at", "logged_in_at", ids),
  ]);
  const per = new Map<string, RigheAnno>(ids.map((id) => [id, { moduli: [], giochi: [], aste: [], badge: [], accessi: [] }]));
  for (const r of moduli) per.get(r.user_id)?.moduli.push(r);
  for (const r of giochi) per.get(r.user_id)?.giochi.push(r);
  for (const r of [...mani, ...torneo]) per.get(r.user_id)?.aste.push(r);
  for (const r of badge) per.get(r.user_id)?.badge.push(r);
  for (const r of accessi) per.get(r.user_id)?.accessi.push(r);
  return per;
}

interface Persona {
  id: string;
  display_name: string | null;
  lingua: string | null;
  xp: number | null;
}

export async function POST(req: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  const { data: admin, error: erroreRuolo } = await supabase.rpc("is_admin");
  if (erroreRuolo) {
    reportError("api:wrapped", erroreRuolo);
    return NextResponse.json({ error: "Verifica del ruolo non riuscita" }, { status: 500 });
  }
  if (!admin) return NextResponse.json({ error: "Solo amministratori" }, { status: 403 });

  const corpo = (await req.json().catch(() => ({}))) as { modo?: string; per?: string; quanti?: number };
  const modo = corpo.modo;
  if (modo !== "conta" && modo !== "anteprima" && modo !== "prova" && modo !== "invia") {
    return NextResponse.json({ error: "modo: conta | anteprima | prova | invia" }, { status: 400 });
  }

  const db = createAdminSupabaseClient();

  try {
    // Chi ha detto sì: l'insieme su cui si calcola anche il confronto in classifica.
    const consenzienti: Persona[] = [];
    for (let da = 0; ; da += 1000) {
      const { data, error } = await db
        .from("profiles")
        .select("id, display_name, lingua, xp")
        .eq("marketing_consent", true)
        .or("ospite.is.null,ospite.eq.false")
        .range(da, da + 999);
      if (error) throw new Error(`profiles: ${error.message}`);
      consenzienti.push(...((data ?? []) as Persona[]));
      if (!data || data.length < 1000) break;
    }
    const tuttiXp = consenzienti.map((p) => p.xp ?? 0).filter((x) => x > 0);

    // Anteprima e prova: una persona sola, anche senza consenso (è chi
    // amministra che guarda), e nessuna riga in `email_events`.
    if (modo === "anteprima" || modo === "prova") {
      const id = typeof corpo.per === "string" && /^[0-9a-f-]{36}$/.test(corpo.per) ? corpo.per : user.id;
      const { data: p } = await db.from("profiles").select("id, display_name, lingua, xp").eq("id", id).maybeSingle();
      const persona = (p as Persona | null) ?? { id, display_name: null, lingua: "it", xp: 0 };
      const w = calcolaWrapped((await righePer(db, [id])).get(id)!, ANNO);
      const email = renderWrapped(w, {
        nome: persona.display_name,
        lingua: persona.lingua === "en" ? "en" : "it",
        percentile: percentile(persona.xp ?? 0, tuttiXp),
        unsubUrl: unsubscribeUrl(id),
      });
      if (modo === "anteprima") {
        return NextResponse.json({ modo, vale: vale(w), numeri: w, subject: email.subject, html: email.html });
      }
      if (!user.email) return NextResponse.json({ error: "Il tuo account non ha un indirizzo email" }, { status: 400 });
      const esito = await sendPreparedEmail({ to: user.email, tag: TIPO, ...email, unsubUrl: unsubscribeUrl(id) });
      return NextResponse.json({ modo, a: user.email, esito });
    }

    // conta / invia: chi non l'ha ancora ricevuto.
    const { data: giaInviate, error: erroreEventi } = await db.from("email_events").select("user_id").eq("email_type", TIPO);
    if (erroreEventi) throw new Error(`email_events: ${erroreEventi.message}`);
    const fatti = new Set((giaInviate ?? []).map((e) => e.user_id as string));
    const daFare = consenzienti.filter((p) => !fatti.has(p.id) && (p.xp ?? 0) > 0);

    if (modo === "conta") {
      return NextResponse.json({
        modo,
        consenso: consenzienti.length,
        giaInviate: fatti.size,
        candidati: daFare.length,
        nota: "I candidati con troppo poca attività nell'anno vengono saltati al momento dell'invio.",
      });
    }

    // invia
    const quanti = Math.min(Math.max(Number(corpo.quanti) || 50, 1), QUANTI_MAX);
    const blocco = daFare.slice(0, quanti);
    const indirizzi = new Map<string, string>();
    for (const p of blocco) {
      const { data } = await db.auth.admin.getUserById(p.id);
      const email = data?.user?.email;
      if (email && !DI_PROVA.test(email)) indirizzi.set(p.id, email);
    }
    const datiBlocco = await righePer(db, blocco.map((p) => p.id));

    let inviate = 0;
    let saltate = 0;
    const errori: string[] = [];
    for (const p of blocco) {
      const w = calcolaWrapped(datiBlocco.get(p.id)!, ANNO);
      const a = indirizzi.get(p.id);
      // Saltata per sempre (riga con `saltata`), così non torna in ogni blocco.
      if (!a || !vale(w)) {
        saltate++;
        await db.from("email_events").insert({ user_id: p.id, email_type: TIPO, meta: { saltata: !a ? "senza-email" : "poca-attivita" } });
        continue;
      }
      const unsub = unsubscribeUrl(p.id);
      const email = renderWrapped(w, {
        nome: p.display_name,
        lingua: p.lingua === "en" ? "en" : "it",
        percentile: percentile(p.xp ?? 0, tuttiXp),
        unsubUrl: unsub,
      });
      const r = await sendPreparedEmail({ to: a, tag: TIPO, ...email, unsubUrl: unsub });
      if (r.ok) {
        inviate++;
        const { error } = await db.from("email_events").insert({ user_id: p.id, email_type: TIPO, meta: { provider_id: r.id ?? null } });
        if (error) reportError("api:wrapped", error);
      } else {
        errori.push(r.skipped ?? r.error ?? "ignoto");
        if (r.skipped) break; // invio disattivato o chiave assente: inutile insistere
      }
      // Resend accetta due richieste al secondo.
      await new Promise((ok) => setTimeout(ok, 600));
    }
    return NextResponse.json({ modo, nelBlocco: blocco.length, inviate, saltate, errori, restano: Math.max(daFare.length - blocco.length, 0) });
  } catch (e) {
    reportError("api:wrapped", e);
    return NextResponse.json({ error: e instanceof Error ? e.message : "errore" }, { status: 500 });
  }
}
