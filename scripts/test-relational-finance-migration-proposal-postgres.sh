#!/usr/bin/env bash
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL must point to the ephemeral PostgreSQL test service}"

psql "$DATABASE_URL" -v ON_ERROR_STOP=1 <<'SQL'
CREATE TABLE public.sib_documents (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  organization_id uuid NOT NULL,
  document_number text NOT NULL
);
CREATE TABLE public.sib_document_lines (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  organization_id uuid NOT NULL,
  document_id bigint NOT NULL,
  description text NOT NULL
);
CREATE TABLE public.sib_payments (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  organization_id uuid NOT NULL,
  payment_number text NOT NULL
);

INSERT INTO public.sib_documents (organization_id, document_number)
VALUES ('00000000-0000-0000-0000-000000000001', 'DEV-001');
INSERT INTO public.sib_document_lines (organization_id, document_id, description)
VALUES ('00000000-0000-0000-0000-000000000001', 1, 'Existing line');
INSERT INTO public.sib_payments (organization_id, payment_number)
VALUES ('00000000-0000-0000-0000-000000000001', 'PAY-001');
SQL

psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/proposals/20261221090000_add_legacy_ids_finance_documents.sql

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
        AND c.is_nullable = 'YES'
    ) THEN
      RAISE EXCEPTION 'Missing nullable legacy_id on %', v_table_name;
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM pg_indexes i
      WHERE i.schemaname = 'public'
        AND i.indexname = v_table_name || '_org_legacy_id_uidx'
    ) THEN
      RAISE EXCEPTION 'Missing organization-scoped legacy index on %', v_table_name;
    END IF;
  END LOOP;
END $$;

-- Multiple NULL legacy IDs remain valid, while non-NULL IDs are unique per org.
INSERT INTO public.sib_documents (organization_id, document_number, legacy_id)
VALUES
  ('00000000-0000-0000-0000-000000000001', 'DEV-002', NULL),
  ('00000000-0000-0000-0000-000000000001', 'DEV-003', NULL),
  ('00000000-0000-0000-0000-000000000001', 'DEV-004', 'legacy-quote-1'),
  ('00000000-0000-0000-0000-000000000002', 'DEV-005', 'legacy-quote-1');

DO $$
BEGIN
  BEGIN
    INSERT INTO public.sib_documents (organization_id, document_number, legacy_id)
    VALUES ('00000000-0000-0000-0000-000000000001', 'DEV-DUP', 'legacy-quote-1');
    RAISE EXCEPTION 'Duplicate legacy ID unexpectedly accepted';
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;
END $$;

-- Existing rows and their original values must survive the additive proposal.
DO $$
BEGIN
  IF (SELECT count(*) FROM public.sib_documents WHERE document_number = 'DEV-001') <> 1
     OR (SELECT count(*) FROM public.sib_document_lines WHERE description = 'Existing line') <> 1
     OR (SELECT count(*) FROM public.sib_payments WHERE payment_number = 'PAY-001') <> 1 THEN
    RAISE EXCEPTION 'Existing fixture rows were not preserved';
  END IF;
END $$;
SQL

echo "PostgreSQL migration proposal integration checks passed."
