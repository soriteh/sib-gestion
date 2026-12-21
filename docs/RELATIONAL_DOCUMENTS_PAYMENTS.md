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
- RLS is enabled. Document and line writes are limited to administrator, direction, and commercial roles. Payment insertion permits administrator, direction, accounting, and cash-desk roles. Account creation/update is restricted to administrator, direction, and accounting.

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

1. Add a stable document/line/payment identity and status/type compatibility in a reviewed migration.
2. Seed and provision the three financial accounts with least privilege.
3. Implement transactional document RPCs and migrate quotes/invoices.
4. Implement payment and reversal RPCs with atomic balance recalculation.
5. Add read/write parity tests and controlled browser acceptance tests.
6. Migrate delivery notes and other commercial documents separately.

**Safety boundary:** this plan does not backfill, alter, or delete production data; does not apply SQL; does not change RLS or grants; and does not switch any production read/write path.


## Additive schema proposal (not an active migration)

A draft SQL proposal is stored at `supabase/proposals/20261221090000_add_legacy_ids_finance_documents.sql`, deliberately outside `supabase/migrations/`. It adds nullable `legacy_id` columns and organization-scoped unique indexes for documents, document lines, and payments. It performs no backfill, grants, policy changes, or application cutover.

This is **not applied and must not be moved into the active migrations directory** until it has passed an isolated PostgreSQL/Supabase branch test. Supabase branch creation was blocked because database branching is available only on Pro plans or above. The GitHub CI check is a static safety/contract check; it does not validate SQL execution semantics.
