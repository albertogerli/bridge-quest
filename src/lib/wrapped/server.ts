/**
 * La lettura dal database per il Wrapped: la usano l'invio per email
 * (`/api/admin/wrapped`) e la pagina del sito (`/api/wrapped`), così i numeri
 * nella casella e sul sito sono gli stessi.
 *
 * SOLO SERVER: usa il client con la chiave di servizio.
 */

import type { createAdminSupabaseClient } from "@/lib/supabase/admin";
import type { RigheAnno } from "./calcola";

export const ANNO_WRAPPED = 2026;
const DAL = `${ANNO_WRAPPED}-01-01T00:00:00Z`;
const AL = `${ANNO_WRAPPED + 1}-01-01T00:00:00Z`;

type Db = ReturnType<typeof createAdminSupabaseClient>;

/** Tutte le righe dell'anno di una tabella per un gruppo di persone, a pagine da mille. */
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
export async function righePer(db: Db, ids: string[]): Promise<Map<string, RigheAnno>> {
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

/**
 * I punti di tutti quelli che hanno giocato (ospiti esclusi): il termine di
 * paragone della scheda «In classifica». Lo stesso insieme per l'email e per
 * il sito, altrimenti la stessa persona leggerebbe due percentuali diverse.
 */
export async function xpDiTutti(db: Db): Promise<number[]> {
  const out: number[] = [];
  for (let da = 0; ; da += 1000) {
    const { data, error } = await db
      .from("profiles")
      .select("xp")
      .gt("xp", 0)
      .or("ospite.is.null,ospite.eq.false")
      .range(da, da + 999);
    if (error) throw new Error(`profiles: ${error.message}`);
    out.push(...(data ?? []).map((r) => (r.xp as number) ?? 0));
    if (!data || data.length < 1000) break;
  }
  return out;
}
