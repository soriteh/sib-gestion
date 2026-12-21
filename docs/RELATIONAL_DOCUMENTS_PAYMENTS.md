# Relational migration plan — documents and payments

**Status: analysis and contract only. No database migration or runtime write path is included in this change.**

## Verified production baseline (read-only, 2026-12-21)

Project: `czixjpeceofdtaqoqtva`.

- `sib_app_state` is the canonical business-state record. Its current JSON object contains one quote in `dv`, no invoice in `fa`, and no cash entries in `e`. The quote line object has the fields `s`, `q`, and `p`.
- Current JSON counts also include two `bl` delivery-note records. The relational `sib_documents`, `sib_document_lines`, `sib_payments`, and `sib_financial_accounts` tables currently contain zero rows.
- The existing browser client mirrors only `c` (clients) and `sv` (services). `saveAppState()` persists the central JSON first and performs that relational mirror as best-effort work.
- Invoice balances are currently calculated from active, non-reversed `S.e` entries of type `recette`, associated by `fac` to the invoice ID. A payment reversal is represented by an entry with `rev`; a separate `gone()` check excludes a receipt when a reversal references it.
- The current payment UI selects one of three labels: `Caisse`, `Banque`, `Mobile Money`. Relational payments require a `financial_account_id`, while there are no financial-account rows yet.

## Existing relational contract

- `sib_documents`: unique `(organization_id, document_number)`; amount fields include `subtotal`, `discount_amount`, `tax_amount`, `total_amount`, `amount_paid`; `amount_paid <= total_amount`.
- Allowed document types are currently `Devis`, `Facture`, `Reçu`, `Bon de commande`, and `Avoir`. There is no `Bon de livraison` type yet.
- Allowed document statuses are `Brouillon`, `Envoyé`, `Accepté`, `Refusé`, `Partiellement payé`, `Payé`, `En retard`, and `Annulé`. The legacy quote workflow also uses `En attente` and `Facturé`; these need an explicit, reviewed mapping (and likely a constraint extension) rather than silent truncation.
- `sib_document_lines` has no legacy line identifier. Lines reference their parent document and optionally a service.
- `sib_payments` requires `financial_account_id`, a positive amount, a payment number unique per organization, a direction of `Entrée` or `Sortie`, a supported payment method, and status `Brouillon`, `Validé`, or `Annulé`.
- `sib_financial_accounts` supports the three UI account types, and enforces unique `(organization_id, account_type, name)`.
- RLS is enabled. Documents and lines are readable by administrator, direction, commercial, and accounting; insert/update is limited to administrator, direction, and commercial. Deletion is restricted to leadership roles and draft documents/lines only.
- Payments are readable and insertable by administrator, direction, accounting, and cash-desk roles. Updates are currently allowed to administrator, direction, and accounting. There is no direct payment-delete policy.
- Financial accounts are readable by administrator, direction, accounting, and cash-desk roles; insert/update is limited to administrator, direction, and accounting. No direct account-delete policy is present.
- An additional MFA policy requires AAL2 for authenticated users who have enrolled a verified MFA factor. RPCs must not bypass this policy or broaden the existing role matrix.
- Read-only catalog inspection found no user-defined triggers on these four finance tables. In particular, the current database does **not** enforce payment immutability through a trigger, and `sib_payments` has no reversal-reference column. A future ledger implementation must add and test explicit reversal linkage and prevent editing/deleting validated payment history; the current RLS update policy alone does not provide immutability.

## Important schema-source reconciliation

The live Supabase catalog was inspected read-only on 2026-12-21. Its document/line/payment columns match the contract above, including `sib_document_lines.organization_id`, `sib_document_lines.discount_amount`, and `sib_payments.financial_account_id`. The same audit found 51 applied migration records, 17 with no exact source file in the repository, and 8 additional source files whose timestamp differs from the applied version. The detailed list is in `supabase/MIGRATION_RECONCILIATION.md`; until that history is reconciled, no schema migration should be applied or promoted.

However, the repository bootstrap file `supabase/01_core_schema.sql` describes an older/different shape: for example, it uses `discount`, `tax`, and `total` on documents, omits `amount_paid`, omits `organization_id` and `discount_amount` on document lines, and calls the payment account FK `account_id`. It also uses lower-case document/status values that do not match the live catalog. **Do not replay that bootstrap file against the existing production project, and do not use it as the authority for this migration.** The live catalog and the actual applied migration history must be reconciled with repository SQL before any schema change is promoted. This mismatch is a separate prerequisite, not something the legacy-ID proposal attempts to repair.

## Required design before implementation

1. **Stable identity and idempotency**
   - Add a nullable legacy identifier to documents and payment entries, and to document lines (or an equally deterministic line identity).
   - Add non-partial unique indexes scoped by organization.
   - Preserve the existing unique document/payment number constraints.
   - Never infer a row identity from array position alone when the legacy object has a stable ID.

2. **Document mapping**
   - Map `dv` to `Devis` and `fa` to `Facture`.
   - Map client references through `sib_clients(organization_id, legacy_id)`; map services only when an exact legacy service match exists.
   - Map line `s/q/p` to `description/quantity/unit_price`; calculate line totals using the same integer-GNF rounding rules as the existing UI.
   - Preserve quote validity, source quote reference, and status history in explicit metadata or dedicated columns before implementation.
   - Extend the document type constraint for delivery notes only as part of the separate BL migration, not implicitly in the invoice rollout.

3. **Payments and reversals**
   - Establish the three account rows per organization with zero opening balance only after validating the account model and role-based provisioning.
   - Map each `S.e` receipt/expense to an immutable relational payment entry with a stable legacy ID.
   - Model reversals explicitly and idempotently. Do not delete posted payments or overwrite a validated payment to conceal its history.
   - Recalculate `amount_paid` from validated, non-reversed receipt entries in the same database transaction as payment insertion/reversal.
   - Reject payments greater than the outstanding invoice balance and reject cross-organization document/account references.

4. **Atomic server operations**
   - Use narrowly scoped Postgres RPC operations with the default `SECURITY INVOKER` behavior and the existing RLS policies; do not introduce a public `SECURITY DEFINER` shortcut.
   - Create/update document header and lines in one transaction.
   - Register/reverse a payment and update the invoice paid amount in one transaction.
   - Validate active organization membership and role, parent/child organization consistency, document status, currency, amount precision, and duplicate legacy IDs server-side.
   - Do not report success to the browser until the RPC returns successfully.

5. **Migration and cutover**
   - Build against a disposable Supabase development branch or isolated database first.
   - Backfill in dry-run mode and compare counts, document numbers, totals, line totals, client links, payment balances, and reversal chains.
   - Keep `sib_app_state` authoritative during the dual-write verification period; do not remove legacy JSON arrays until parity and rollback tests pass.
   - Add negative RLS tests for each role and cross-organization access, idempotency tests, partial-payment tests, reversal tests, and concurrent-payment tests.
   - Only after those checks pass should the read path switch to relational tables. A failed relational write must remain visible and must not be disguised as a successful financial operation.

## Current blockers / next implementation sequence

1. Reconcile the repository bootstrap schema with the actual production catalog and applied migration history.
2. Add a stable document/line/payment identity and status/type compatibility in a reviewed migration.
3. Seed and provision the three financial accounts with least privilege.
4. Implement transactional document RPCs and migrate quotes/invoices.
5. Implement payment and reversal RPCs with atomic balance recalculation.
6. Add read/write parity tests and controlled browser acceptance tests.
7. Migrate delivery notes and other commercial documents separately.

**Safety boundary:** this plan does not backfill, alter, or delete production data; does not apply SQL; does not change RLS or grants; and does not switch any production read/write path.

## Additive schema proposal (not an active migration)

A draft SQL proposal is stored at `supabase/proposals/20261221090000_add_legacy_ids_finance_documents.sql`, deliberately outside `supabase/migrations/`. It adds nullable `legacy_id` columns and organization-scoped unique indexes for documents, document lines, and payments. It performs no backfill, grants, policy changes, or application cutover.

The proposal now has two levels of checks: a static contract test and an ephemeral PostgreSQL 17 integration test in GitHub Actions. The latter uses a disposable fixture aligned with the production catalog's verified finance column names, data types, key foreign keys, status/type constraints, and existing document/payment number uniqueness. It checks SQL execution, nullable legacy IDs, organization-scoped uniqueness for documents/lines/payments, and preservation of pre-existing business rows. This provides a no-cost test route without Supabase database branching; it does **not** replace a final Supabase RLS/role test on a disposable environment.

Supabase database branching was blocked on the Free plan. No paid branch will be created. The proposal remains outside active migrations and must not be applied to production until schema-source reconciliation and isolated Supabase/RLS verification are complete.


## Tenant consistency — additive proposal under test

The read-only production catalog review identified single-column foreign keys for finance relations even though child rows also carry `organization_id`. This means referential existence is enforced, but same-organization ownership is not encoded in those foreign keys.

A second SQL proposal is stored outside active migrations at `supabase/proposals/20261221100000_enforce_finance_tenant_consistency.sql`. It adds organization-scoped unique parent keys and composite foreign keys for:
- documents → clients;
- document lines → documents;
- payments → documents;
- payments → clients;
- payments → financial accounts.

The proposal preserves the existing document-line cascade behavior and uses restrictive deletes for client, document and account references. It validates all new constraints before commit. It does not change RLS, grants, runtime code, or production data.

The PostgreSQL 17 ephemeral integration test now applies both additive proposals to a disposable fixture, verifies normal same-organization references, and expects foreign-key rejection for synthetic cross-organization document, line, payment, client and account references. This test is a schema-level guardrail, not a substitute for JWT/RLS tests.

The proposal must remain outside `supabase/migrations/` until the missing migration history is reconciled and a disposable Supabase environment is available for RLS and role verification. No production SQL has been applied.


## Payment ledger and reversal proposal

A third SQL proposal is stored outside active migrations at `supabase/proposals/20261221110000_immutable_payments_and_reversals.sql`.

The proposal:
- adds a nullable `reversal_of_payment_id` self-reference and `reversal_reason`;
- scopes the self-reference to the same organization;
- permits at most one reversal per original payment;
- requires a reversal to target an existing validated, non-reversal payment;
- requires the reversal to be validated, have the same amount/currency/account/document/client, and use the opposite direction;
- requires a non-empty reason;
- rejects UPDATE and DELETE of any validated payment, including reversal entries.

The trigger function is `SECURITY INVOKER` (the PostgreSQL default) and has an empty search path. It does not grant privileges or bypass RLS. A reversal is an additional ledger entry; it does not mutate the original payment.

The PostgreSQL 17 disposable integration test now exercises a valid reversal, rejects updates/deletes of validated originals and reversals, rejects duplicate reversals, and rejects mismatched reversal amounts. These checks are schema-level only. Role-based RLS, concurrent reversal attempts, and atomic invoice-balance recalculation still require isolated Supabase/JWT tests before production use.

This proposal remains outside `supabase/migrations/`; no production schema or data has been changed.


### Concurrent reversal protection

The PostgreSQL 17 disposable integration script now launches two independent sessions that attempt to reverse the same validated payment at the same time. The expected outcome is exactly one committed reversal and one unique-key rejection. The trigger's row lock serializes access to the original payment; the partial unique index remains the final database-level invariant.

The reversal contract also requires the same document and client as the original payment, in addition to matching amount, currency and financial account with the opposite direction. This prevents a valid reversal from being detached from the original receivable or client ledger.

The current CI run on commit `cff1bbb72b4f60e4f3fd8cb39eeaf6dcbbb9c9a3` has not yet been reported by GitHub Actions. The previous commit's PostgreSQL 17 integration job and security/validation workflows passed, but that does not validate these latest concurrency additions. Vercel's current commit statuses report build-rate-limit failures, which are preview infrastructure limits rather than a successful deployment. No current preview deployment is claimed.
