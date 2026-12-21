-- PROPOSAL ONLY — DO NOT APPLY AUTOMATICALLY.
-- Keep outside supabase/migrations/ until migration history is reconciled
-- and disposable PostgreSQL plus isolated Supabase/RLS tests are complete.
--
-- Validated payments are immutable. A correction is a new opposite-direction
-- entry linked to the original. The original row is never edited or deleted.

begin;

alter table public.sib_payments
  add column if not exists reversal_of_payment_id uuid;

alter table public.sib_payments
  add column if not exists reversal_reason text;

-- One reversal at most for each original payment, scoped to its organization.
-- Required unique target for the organization-scoped self-referencing FK.
create unique index if not exists sib_payments_org_id_id_uidx
  on public.sib_payments (organization_id, id);

create unique index if not exists sib_payments_org_reversal_once_uidx
  on public.sib_payments (organization_id, reversal_of_payment_id)
  where reversal_of_payment_id is not null;

-- A reversal can only reference a payment from the same organization.
alter table public.sib_payments
  add constraint sib_payments_org_reversal_fk
  foreign key (organization_id, reversal_of_payment_id)
  references public.sib_payments (organization_id, id)
  on delete restrict
  not valid;

alter table public.sib_payments
  validate constraint sib_payments_org_reversal_fk;

create or replace function public.sib_guard_payment_ledger()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  original public.sib_payments%rowtype;
begin
  if tg_op = 'UPDATE' and old.status = 'Validé' then
    raise exception 'Validated payments are immutable; create a reversal entry'
      using errcode = '55000';
  end if;

  if tg_op = 'DELETE' and old.status = 'Validé' then
    raise exception 'Validated payments cannot be deleted; create a reversal entry'
      using errcode = '55000';
  end if;

  if tg_op <> 'DELETE' and new.reversal_of_payment_id is not null then
    if new.reversal_of_payment_id = new.id then
      raise exception 'A payment cannot reverse itself'
        using errcode = '23514';
    end if;

    select p.* into original
    from public.sib_payments p
    where p.id = new.reversal_of_payment_id
      and p.organization_id = new.organization_id
    for update;

    if not found then
      raise exception 'Original payment not found in the same organization'
        using errcode = '23503';
    end if;

    if original.status <> 'Validé' or original.reversal_of_payment_id is not null then
      raise exception 'Only a validated original payment can be reversed'
        using errcode = '23514';
    end if;

    if new.status <> 'Validé'
       or new.amount <> original.amount
       or new.currency <> original.currency
       or new.financial_account_id <> original.financial_account_id
       or new.document_id is distinct from original.document_id
       or new.client_id is distinct from original.client_id
       or new.direction = original.direction then
      raise exception 'Reversal must be validated, equal in amount/currency/account, and opposite in direction'
        using errcode = '23514';
    end if;

    if nullif(btrim(coalesce(new.reversal_reason, '')), '') is null then
      raise exception 'A reversal reason is required'
        using errcode = '23514';
    end if;
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_sib_guard_payment_ledger on public.sib_payments;
create trigger trg_sib_guard_payment_ledger
before insert or update or delete on public.sib_payments
for each row execute function public.sib_guard_payment_ledger();

comment on column public.sib_payments.reversal_of_payment_id is
  'Original validated payment ID for an immutable opposite-direction reversal entry.';
comment on column public.sib_payments.reversal_reason is
  'Mandatory explanation for a payment reversal.';

commit;
