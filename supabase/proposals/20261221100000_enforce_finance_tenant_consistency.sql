-- PROPOSAL ONLY — DO NOT APPLY AUTOMATICALLY.
-- Keep outside supabase/migrations/ until migration history is reconciled
-- and the proposal has passed disposable PostgreSQL and isolated RLS tests.
--
-- Purpose: ensure every finance child reference belongs to the same
-- organization_id as the child row. Existing single-column FKs are retained
-- during the review period; these composite FKs add tenant consistency.

begin;

-- Composite FK targets must have matching unique keys.
create unique index if not exists sib_clients_org_id_id_uidx
  on public.sib_clients (organization_id, id);

create unique index if not exists sib_documents_org_id_id_uidx
  on public.sib_documents (organization_id, id);

create unique index if not exists sib_financial_accounts_org_id_id_uidx
  on public.sib_financial_accounts (organization_id, id);

-- Documents must not reference a client from another organization.
alter table public.sib_documents
  add constraint sib_documents_org_client_fk
  foreign key (organization_id, client_id)
  references public.sib_clients (organization_id, id)
  on delete restrict
  not valid;

-- A document line must belong to the same organization as its parent.
-- Preserve the existing ON DELETE CASCADE behavior of document lines.
alter table public.sib_document_lines
  add constraint sib_document_lines_org_document_fk
  foreign key (organization_id, document_id)
  references public.sib_documents (organization_id, id)
  on delete cascade
  not valid;

-- A payment's optional document/client and required financial account must
-- all be in the payment's organization.
alter table public.sib_payments
  add constraint sib_payments_org_document_fk
  foreign key (organization_id, document_id)
  references public.sib_documents (organization_id, id)
  on delete restrict
  not valid;

alter table public.sib_payments
  add constraint sib_payments_org_client_fk
  foreign key (organization_id, client_id)
  references public.sib_clients (organization_id, id)
  on delete restrict
  not valid;

alter table public.sib_payments
  add constraint sib_payments_org_financial_account_fk
  foreign key (organization_id, financial_account_id)
  references public.sib_financial_accounts (organization_id, id)
  on delete restrict
  not valid;

-- Explicit validation makes pre-existing inconsistent rows a hard failure.
alter table public.sib_documents
  validate constraint sib_documents_org_client_fk;
alter table public.sib_document_lines
  validate constraint sib_document_lines_org_document_fk;
alter table public.sib_payments
  validate constraint sib_payments_org_document_fk;
alter table public.sib_payments
  validate constraint sib_payments_org_client_fk;
alter table public.sib_payments
  validate constraint sib_payments_org_financial_account_fk;

commit;
