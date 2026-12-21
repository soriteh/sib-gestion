import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const client = readFileSync("supabase-client.js", "utf8");
const app = readFileSync("index.html", "utf8");
const core = readFileSync("supabase/01_core_schema.sql", "utf8");
const financial = readFileSync("supabase/migrations/20261026081613_financial_write_integrity.sql", "utf8");
const plan = readFileSync("docs/RELATIONAL_DOCUMENTS_PAYMENTS.md", "utf8");
const paymentLedger = readFileSync("supabase/proposals/20261221110000_immutable_payments_and_reversals.sql", "utf8");

// Lock down the verified legacy workflow: quote/invoice collections and
// partial receipts are stored in the central JSON state, not relational sync.
assert.match(app, /dv:\[\],fa:\[\]/);
assert.match(app, /const paid=f=>S\.e\.filter/);
assert.match(app, /fac==f\.id/);
assert.match(app, /e\.rev/);
assert.match(app, /fpay\(\)[\s\S]*add\(\{t:"recette"/);
assert.match(app, /const AC=\["Caisse","Banque","Mobile Money"\]/);

// The shared Supabase client must not claim document/payment integration until
// a real transactional relational implementation is introduced.
assert.match(client, /async function syncCoreCollections\(state\)/);
assert.match(client, /from\("sib_clients"\)\.upsert/);
assert.match(client, /from\("sib_services"\)\.upsert/);
assert.doesNotMatch(client, /from\("sib_documents"\)|from\("sib_document_lines"\)|from\("sib_payments"\)/);

// Verify the relational schema contracts which the future RPC must respect.
assert.match(core, /create table if not exists public\.sib_documents/);
assert.match(core, /create table if not exists public\.sib_document_lines/);
assert.match(core, /create table if not exists public\.sib_payments/);
assert.match(core, /create table if not exists public\.sib_financial_accounts/);
assert.match(financial, /sib_documents_insert_roles/);
assert.match(financial, /sib_document_lines_insert_roles/);
assert.match(financial, /sib_payments_insert_finance_roles/);
assert.match(financial, /sib_financial_accounts_insert_finance_roles/);
assert.match(plan, /SECURITY INVOKER/);
assert.match(plan, /reversals explicitly and idempotently/i);
assert.match(plan, /same database transaction/i);
assert.match(plan, /zero rows/i);
assert.match(paymentLedger, /reversal_of_payment_id/);
assert.match(paymentLedger, /Validated payments are immutable/i);
assert.match(paymentLedger, /Only a validated original payment can be reversed/i);
assert.match(paymentLedger, /new\.direction = original\.direction/);
assert.match(paymentLedger, /reversal_reason/);
assert.match(paymentLedger, /new\.document_id is distinct from original\.document_id/);
assert.match(paymentLedger, /new\.client_id is distinct from original\.client_id/);

console.log("Relational documents/payments baseline contract checks passed.");
