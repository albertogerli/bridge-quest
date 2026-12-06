-- ============================================================================
-- La licita delle mani salvate in «Le tue mani»
--
-- ESEGUIRE A MANO su Supabase → SQL Editor.
-- Rollback: `ALTER TABLE public.saved_hands DROP COLUMN IF EXISTS licita;`
-- DOPO: `node scripts/dump-schema.mjs` e committare il baseline (la riga è
-- già stata aggiunta a mano in `000-schema-baseline.sql`: il dump deve
-- lasciarla com'è).
-- Dipende da: `saved_hands` (già nel baseline).
--
-- ----------------------------------------------------------------------------
-- PERCHÉ
--
-- Dal 06/12/2026 il foglio di una mano stampa anche la licita. Ma la mano
-- salvata dal tavolo di studio, o importata da un PBN, la perdeva: l'archivio
-- teneva carte, contratto e posizione, non l'asta. L'insegnante la scriveva al
-- tavolo e una settimana dopo non c'era più.
--
-- `licita` ha la forma di `smazzate.bidding`: {"dealer":"south","bids":[…]}.
-- NULL per le mani senza asta, che sono tutte quelle salvate finora.
--
-- IL CODICE NON ASPETTA QUESTO SCRIPT: finché la colonna manca, l'archivio si
-- legge e si scrive senza licita (vedi `saved-hands.ts`). Niente da
-- sincronizzare con il deploy.
--
-- Nessuna policy da toccare: quelle di `saved_hands` sono per riga.
-- ============================================================================

begin;

ALTER TABLE public.saved_hands ADD COLUMN IF NOT EXISTS licita jsonb;

COMMENT ON COLUMN public.saved_hands.licita IS
  'La licita della mano, se ne ha una: {"dealer": posto, "bids": [dichiarazioni dal mazziere]}.';

insert into public.script_applicati (nome) values ('licita-mani-salvate-2026-12.sql')
on conflict (nome) do nothing;

commit;
