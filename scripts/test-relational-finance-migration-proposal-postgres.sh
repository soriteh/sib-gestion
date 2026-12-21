#!/usr/bin/env bash
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL must point to the ephemeral PostgreSQL test service}"

# Disposable fixture mirrors the verified production column names/types and
# relevant uniqueness/FK contracts. It is not a replay of the incomplete
# bootstrap SQL and never connects to the production Supabase project.
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 <<'SQL'
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE SCHEMA IF NOT EXISTS auth;
CREATE TABLE auth.users (id uuid PRIMARY KEY);
CREATE TABLE public.organizations (id uuid PRIMARY KEY);
CREATE TABLE public.sib_clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT
);
CREATE TABLE public.sib_services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid()
);
CREATE TABLE public.sib_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  client_id uuid REFERENCES public.sib_clients(id) ON DELETE RESTRICT,
  document_type text NOT NULL CHECK (document_type IN ('Devis','Facture','Reçu','Bon de commande','Avoir')),
  document_number text NOT NULL,
  status text NOT NULL DEFAULT 'Brouillon'
    CHECK (status IN ('Brouillon','Envoyé','Accepté','Refusé','Partiellement payé','Payé','En retard','Annulé')),
  issue_date date NOT NULL DEFAULT CURRENT_DATE,
  due_date date,
  currency text NOT NULL DEFAULT 'GNF' CHECK (currency = 'GNF'),
  subtotal numeric NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  discount_amount numeric NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  tax_amount numeric NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
  total_amount numeric NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  amount_paid numeric NOT NULL DEFAULT 0 CHECK (amount_paid >= 0 AND amount_paid <= total_amount),
  notes text,
  terms text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, document_number)
);
CREATE TABLE public.sib_document_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  document_id uuid NOT NULL REFERENCES public.sib_documents(id) ON DELETE CASCADE,
  service_id uuid REFERENCES public.sib_services(id) ON DELETE SET NULL,
  description text NOT NULL,
  quantity numeric NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit_price numeric NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
  discount_amount numeric NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  line_total numeric NOT NULL DEFAULT 0 CHECK (line_total >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.sib_financial_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  account_type text NOT NULL CHECK (account_type IN ('Caisse','Banque','Mobile Money')),
  name text NOT NULL,
  bank_name text,
  account_number_masked text,
  opening_balance numeric NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'GNF' CHECK (currency = 'GNF'),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, account_type, name)
);
CREATE TABLE public.sib_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  document_id uuid REFERENCES public.sib_documents(id) ON DELETE RESTRICT,
  client_id uuid REFERENCES public.sib_clients(id) ON DELETE RESTRICT,
  financial_account_id uuid NOT NULL REFERENCES public.sib_financial_accounts(id) ON DELETE RESTRICT,
  payment_number text,
  direction text NOT NULL DEFAULT 'Entrée' CHECK (direction IN ('Entrée','Sortie')),
  payment_method text NOT NULL DEFAULT 'Espèces'
    CHECK (payment_method IN ('Espèces','Virement','Chèque','Mobile Money','Carte','Autre')),
  amount numeric NOT NULL CHECK (amount > 0),
  currency text NOT NULL DEFAULT 'GNF' CHECK (currency = 'GNF'),
  payment_date timestamptz NOT NULL DEFAULT now(),
  reference text,
  description text,
  status text NOT NULL DEFAULT 'Validé' CHECK (status IN ('Brouillon','Validé','Annulé')),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, payment_number)
);

INSERT INTO public.organizations (id) VALUES
  ('00000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000000002');
INSERT INTO public.sib_documents (organization_id, document_type, document_number, subtotal, total_amount)
VALUES ('00000000-0000-0000-0000-000000000001', 'Devis', 'DEV-001', 125000, 125000);
INSERT INTO public.sib_document_lines (organization_id, document_id, description, quantity, unit_price, line_total)
SELECT organization_id, id, 'Existing line', 1, 125000, 125000
FROM public.sib_documents WHERE document_number = 'DEV-001';
INSERT INTO public.sib_financial_accounts (organization_id, account_type, name)
VALUES ('00000000-0000-0000-0000-000000000001', 'Caisse', 'Caisse principale');
INSERT INTO public.sib_payments (organization_id, document_id, financial_account_id, payment_number, amount)
SELECT d.organization_id, d.id, a.id, 'PAY-001', 25000
FROM public.sib_documents d
JOIN public.sib_financial_accounts a ON a.organization_id = d.organization_id
WHERE d.document_number = 'DEV-001';
SQL

psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/proposals/20261221090000_add_legacy_ids_finance_documents.sql

psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/proposals/20261221100000_enforce_finance_tenant_consistency.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/proposals/20261221110000_immutable_payments_and_reversals.sql

psql "$DATABASE_URL" -v ON_ERROR_STOP=1 <<'SQL'
-- Prepare valid parent rows in both synthetic organizations.
INSERT INTO public.sib_clients (organization_id)
VALUES
  ('00000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000000002');

INSERT INTO public.sib_financial_accounts (organization_id, account_type, name)
VALUES ('00000000-0000-0000-0000-000000000002', 'Caisse', 'Other organization cash');

INSERT INTO public.sib_documents (organization_id, document_type, document_number, total_amount)
VALUES ('00000000-0000-0000-0000-000000000002', 'Devis', 'DEV-ORG-2', 1000);

-- A document cannot point to a client from another organization.
DO $tenantcheck$
DECLARE other_client uuid;
BEGIN
  SELECT id INTO other_client FROM public.sib_clients
  WHERE organization_id = '00000000-0000-0000-0000-000000000002';
  BEGIN
    INSERT INTO public.sib_documents (organization_id, client_id, document_type, document_number)
    VALUES ('00000000-0000-0000-0000-000000000001', other_client, 'Devis', 'DEV-CROSS-CLIENT');
    RAISE EXCEPTION 'Cross-organization document/client reference unexpectedly accepted';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;
END $tenantcheck$;

-- A line cannot point to a document from another organization.
DO $tenantcheck$
DECLARE other_document uuid;
BEGIN
  SELECT id INTO other_document FROM public.sib_documents WHERE document_number = 'DEV-ORG-2';
  BEGIN
    INSERT INTO public.sib_document_lines (organization_id, document_id, description)
    VALUES ('00000000-0000-0000-0000-000000000001', other_document, 'Cross-organization line');
    RAISE EXCEPTION 'Cross-organization line/document reference unexpectedly accepted';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;
END $tenantcheck$;

-- A payment cannot point to a document, client or financial account
-- belonging to another organization.
DO $tenantcheck$
DECLARE
  other_document uuid;
  other_client uuid;
  other_account uuid;
  own_document uuid;
  own_account uuid;
  own_client uuid;
BEGIN
  SELECT id INTO other_document FROM public.sib_documents WHERE document_number = 'DEV-ORG-2';
  SELECT id INTO other_client FROM public.sib_clients
    WHERE organization_id = '00000000-0000-0000-0000-000000000002';
  SELECT id INTO other_account FROM public.sib_financial_accounts
    WHERE organization_id = '00000000-0000-0000-0000-000000000002';
  SELECT id INTO own_document FROM public.sib_documents WHERE document_number = 'DEV-001';
  SELECT id INTO own_account FROM public.sib_financial_accounts
    WHERE organization_id = '00000000-0000-0000-0000-000000000001';
  SELECT id INTO own_client FROM public.sib_clients
    WHERE organization_id = '00000000-0000-0000-0000-000000000001';

  BEGIN
    INSERT INTO public.sib_payments (organization_id, document_id, financial_account_id, payment_number, amount)
    VALUES ('00000000-0000-0000-0000-000000000001', other_document, own_account, 'PAY-CROSS-DOC', 1);
    RAISE EXCEPTION 'Cross-organization payment/document reference unexpectedly accepted';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;

  BEGIN
    INSERT INTO public.sib_payments (organization_id, document_id, financial_account_id, payment_number, amount)
    VALUES ('00000000-0000-0000-0000-000000000001', own_document, other_account, 'PAY-CROSS-ACCOUNT', 1);
    RAISE EXCEPTION 'Cross-organization payment/account reference unexpectedly accepted';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;

  BEGIN
    INSERT INTO public.sib_payments (organization_id, client_id, document_id, financial_account_id, payment_number, amount)
    VALUES ('00000000-0000-0000-0000-000000000001', other_client, own_document, own_account, 'PAY-CROSS-CLIENT', 1);
    RAISE EXCEPTION 'Cross-organization payment/client reference unexpectedly accepted';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;

  -- Same-organization composite references remain valid.
  INSERT INTO public.sib_payments (
    organization_id, client_id, document_id, financial_account_id, payment_number, amount
  ) VALUES (
    '00000000-0000-0000-0000-000000000001', own_client, own_document, own_account, 'PAY-SAME-ORG', 1
  );
END $tenantcheck$;
SQL


psql "$DATABASE_URL" -v ON_ERROR_STOP=1 <<'SQL'
DO $$
DECLARE
  v_table_name text;
  expected_tables text[] := ARRAY['sib_documents', 'sib_document_lines', 'sib_payments'];
BEGIN
  FOREACH v_table_name IN ARRAY expected_tables LOOP
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.columns c
      WHERE c.table_schema = 'public'
        AND c.table_name = v_table_name
        AND c.column_name = 'legacy_id'
        AND c.data_type = 'text'
        AND c.is_nullable = 'YES'
    ) THEN
      RAISE EXCEPTION 'Missing nullable text legacy_id on %', v_table_name;
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM pg_indexes i
      WHERE i.schemaname = 'public'
        AND i.indexname = v_table_name || '_org_legacy_id_uidx'
        AND i.indexdef ILIKE '%(organization_id, legacy_id)%'
        AND i.indexdef ILIKE '%UNIQUE%'
    ) THEN
      RAISE EXCEPTION 'Missing organization-scoped unique legacy index on %', v_table_name;
    END IF;
  END LOOP;
END $$;

-- Multiple NULL values and reuse in another organization are valid.
INSERT INTO public.sib_documents (organization_id, document_type, document_number, legacy_id)
VALUES
  ('00000000-0000-0000-0000-000000000001', 'Devis', 'DEV-002', NULL),
  ('00000000-0000-0000-0000-000000000001', 'Devis', 'DEV-003', NULL),
  ('00000000-0000-0000-0000-000000000001', 'Devis', 'DEV-004', 'legacy-quote-1'),
  ('00000000-0000-0000-0000-000000000002', 'Devis', 'DEV-005', 'legacy-quote-1');

DO $$
BEGIN
  BEGIN
    INSERT INTO public.sib_documents (organization_id, document_type, document_number, legacy_id)
    VALUES ('00000000-0000-0000-0000-000000000001', 'Devis', 'DEV-DUP', 'legacy-quote-1');
    RAISE EXCEPTION 'Duplicate legacy ID unexpectedly accepted';
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;
END $$;

-- Each target table enforces legacy identity per organization, not globally.
INSERT INTO public.sib_document_lines (organization_id, document_id, description, legacy_id)
SELECT organization_id, id, 'Legacy line identity', 'legacy-line-1'
FROM public.sib_documents WHERE document_number = 'DEV-001';
INSERT INTO public.sib_payments (
  organization_id, document_id, financial_account_id, payment_number, amount, legacy_id
)
SELECT d.organization_id, d.id, a.id, 'PAY-LEGACY-1', 1000, 'legacy-payment-1'
FROM public.sib_documents d
JOIN public.sib_financial_accounts a ON a.organization_id = d.organization_id
WHERE d.document_number = 'DEV-001';

DO $$
BEGIN
  BEGIN
    INSERT INTO public.sib_document_lines (organization_id, document_id, description, legacy_id)
    SELECT organization_id, id, 'Duplicate line', 'legacy-line-1'
    FROM public.sib_documents WHERE document_number = 'DEV-001';
    RAISE EXCEPTION 'Duplicate line legacy ID unexpectedly accepted';
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;
  BEGIN
    INSERT INTO public.sib_payments (
      organization_id, document_id, financial_account_id, payment_number, amount, legacy_id
    )
    SELECT d.organization_id, d.id, a.id, 'PAY-LEGACY-2', 1000, 'legacy-payment-1'
    FROM public.sib_documents d
    JOIN public.sib_financial_accounts a ON a.organization_id = d.organization_id
    WHERE d.document_number = 'DEV-001';
    RAISE EXCEPTION 'Duplicate payment legacy ID unexpectedly accepted';
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;
END $$;


-- Validated payment history is append-only; corrections are opposite entries.
DO $ledger$
DECLARE
  original_id uuid;
  account_id uuid;
BEGIN
  SELECT p.id, p.financial_account_id INTO original_id, account_id
  FROM public.sib_payments p WHERE p.payment_number = 'PAY-001';

  INSERT INTO public.sib_payments (
    organization_id, document_id, financial_account_id, payment_number,
    direction, payment_method, amount, currency, status, reversal_of_payment_id, reversal_reason
  )
  SELECT organization_id, document_id, account_id, 'PAY-001-REV',
         'Sortie', payment_method, amount, currency, 'Validé', original_id,
         'Correction de test'
  FROM public.sib_payments WHERE id = original_id;

  -- A validated original cannot be changed or deleted.
  BEGIN
    UPDATE public.sib_payments SET amount = 1 WHERE id = original_id;
    RAISE EXCEPTION 'Validated payment update unexpectedly accepted';
  EXCEPTION WHEN SQLSTATE '55000' THEN NULL;
  END;
  BEGIN
    DELETE FROM public.sib_payments WHERE id = original_id;
    RAISE EXCEPTION 'Validated payment delete unexpectedly accepted';
  EXCEPTION WHEN SQLSTATE '55000' THEN NULL;
  END;

  -- A validated reversal is itself immutable.
  BEGIN
    UPDATE public.sib_payments SET reversal_reason = 'Changed'
    WHERE payment_number = 'PAY-001-REV';
    RAISE EXCEPTION 'Validated reversal update unexpectedly accepted';
  EXCEPTION WHEN SQLSTATE '55000' THEN NULL;
  END;

  -- Only one reversal may exist for an original payment.
  BEGIN
    INSERT INTO public.sib_payments (
      organization_id, document_id, financial_account_id, payment_number,
      direction, payment_method, amount, currency, status, reversal_of_payment_id, reversal_reason
    )
    SELECT organization_id, document_id, financial_account_id, 'PAY-001-REV-DUP',
           'Sortie', payment_method, amount, currency, 'Validé', id,
           'Duplicate reversal'
    FROM public.sib_payments WHERE id = original_id;
    RAISE EXCEPTION 'Duplicate reversal unexpectedly accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;

  -- A reversal with a different amount must be rejected.
  BEGIN
    INSERT INTO public.sib_payments (
      organization_id, document_id, financial_account_id, payment_number,
      direction, payment_method, amount, currency, status, reversal_of_payment_id, reversal_reason
    )
    SELECT organization_id, document_id, financial_account_id, 'PAY-001-REV-BAD',
           'Sortie', payment_method, amount - 1, currency, 'Validé', id,
           'Incorrect amount'
    FROM public.sib_payments WHERE id = original_id;
    RAISE EXCEPTION 'Mismatched reversal amount unexpectedly accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
END $ledger$;

-- All pre-existing business rows and their values must survive unchanged.
DO $$
BEGIN
  IF (SELECT count(*) FROM public.sib_documents
      WHERE document_number = 'DEV-001' AND total_amount = 125000) <> 1
     OR (SELECT count(*) FROM public.sib_document_lines
         WHERE description = 'Existing line' AND line_total = 125000) <> 1
     OR (SELECT count(*) FROM public.sib_payments
         WHERE payment_number = 'PAY-001' AND amount = 25000) <> 1
     OR (SELECT count(*) FROM public.sib_financial_accounts
         WHERE name = 'Caisse principale') <> 1 THEN
    RAISE EXCEPTION 'Existing fixture rows or values were not preserved';
  END IF;
END $$;

-- Confirm the proposal did not alter the existing document/payment constraints.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.sib_documents'::regclass
      AND conname = 'sib_documents_organization_id_document_number_key'
  ) THEN
    RAISE EXCEPTION 'Existing document-number uniqueness constraint was lost';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.sib_payments'::regclass
      AND conname = 'sib_payments_organization_id_payment_number_key'
  ) THEN
    RAISE EXCEPTION 'Existing payment-number uniqueness constraint was lost';
  END IF;
END $$;
SQL


# Concurrency regression: two sessions race to reverse one validated payment.
# Exactly one insert may commit; the second must fail on the unique reversal key.
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 <<'SQL'
INSERT INTO public.sib_payments (
  organization_id, document_id, financial_account_id, payment_number,
  direction, payment_method, amount, currency, status
)
SELECT organization_id, document_id, financial_account_id, 'PAY-RACE-ORIG',
       direction, payment_method, amount, currency, status
FROM public.sib_payments WHERE payment_number = 'PAY-001';
SQL

psql "$DATABASE_URL" -v ON_ERROR_STOP=1 > /tmp/sib-reversal-race-first.log 2>&1 <<'SQL' &
BEGIN;
INSERT INTO public.sib_payments (
  organization_id, document_id, financial_account_id, payment_number,
  direction, payment_method, amount, currency, status, reversal_of_payment_id, reversal_reason
)
SELECT organization_id, document_id, financial_account_id, 'PAY-RACE-REV-A',
       'Sortie', payment_method, amount, currency, 'Validé', id, 'Concurrent reversal A'
FROM public.sib_payments WHERE payment_number = 'PAY-RACE-ORIG';
SELECT pg_sleep(2);
COMMIT;
SQL
first_pid=$!

sleep 0.4
set +e
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 > /tmp/sib-reversal-race-second.log 2>&1 <<'SQL'
INSERT INTO public.sib_payments (
  organization_id, document_id, financial_account_id, payment_number,
  direction, payment_method, amount, currency, status, reversal_of_payment_id, reversal_reason
)
SELECT organization_id, document_id, financial_account_id, 'PAY-RACE-REV-B',
       'Sortie', payment_method, amount, currency, 'Validé', id, 'Concurrent reversal B'
FROM public.sib_payments WHERE payment_number = 'PAY-RACE-ORIG';
SQL
second_status=$?
wait "$first_pid"
first_status=$?
set -e

if [ "$first_status" -ne 0 ]; then
  cat /tmp/sib-reversal-race-first.log
  echo "First concurrent reversal unexpectedly failed" >&2
  exit 1
fi
if [ "$second_status" -eq 0 ]; then
  cat /tmp/sib-reversal-race-second.log
  echo "Both concurrent reversals committed; expected one unique-key rejection" >&2
  exit 1
fi
if ! grep -Eqi 'duplicate key|unique constraint' /tmp/sib-reversal-race-second.log; then
  cat /tmp/sib-reversal-race-second.log
  echo "Second reversal failed for an unexpected reason" >&2
  exit 1
fi

psql "$DATABASE_URL" -v ON_ERROR_STOP=1 <<'SQL'
DO $racecheck$
BEGIN
  IF (SELECT count(*) FROM public.sib_payments
      WHERE payment_number IN ('PAY-RACE-REV-A','PAY-RACE-REV-B')) <> 1 THEN
    RAISE EXCEPTION 'Concurrent reversal race did not leave exactly one reversal';
  END IF;
END $racecheck$;
SQL

echo "PostgreSQL migration proposal integration checks passed against the verified production schema shape."
