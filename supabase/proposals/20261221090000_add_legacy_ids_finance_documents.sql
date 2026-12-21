-- PROPOSAL ONLY — DO NOT APPLY AUTOMATICALLY.
-- This file is intentionally outside supabase/migrations/.
-- Apply only after a disposable PostgreSQL/Supabase branch test and review.
--
-- Purpose: introduce stable legacy identifiers for idempotent document/payment
-- backfills. No rows are populated, no RLS/grants are changed, and no existing
-- application read/write path is switched by this proposal.

begin;

alter table public.sib_documents
  add column if not exists legacy_id text;

alter table public.sib_document_lines
  add column if not exists legacy_id text;

alter table public.sib_payments
  add column if not exists legacy_id text;

-- PostgreSQL unique indexes allow multiple NULL values, so existing rows remain
-- valid until a controlled backfill assigns deterministic identifiers.
create unique index if not exists sib_documents_org_legacy_id_uidx
  on public.sib_documents (organization_id, legacy_id);

create unique index if not exists sib_document_lines_org_legacy_id_uidx
  on public.sib_document_lines (organization_id, legacy_id);

create unique index if not exists sib_payments_org_legacy_id_uidx
  on public.sib_payments (organization_id, legacy_id);

comment on column public.sib_documents.legacy_id is
  'Stable identifier of the source document in the legacy SIB app state; populated only during a verified idempotent backfill.';

comment on column public.sib_document_lines.legacy_id is
  'Stable identifier of the source document line; never derive identity from array position alone.';

comment on column public.sib_payments.legacy_id is
  'Stable identifier of the source payment/receipt entry; reversal entries retain their own source identity.';

commit;
