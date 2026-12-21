import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const proposal = readFileSync(
  "supabase/proposals/20261221090000_add_legacy_ids_finance_documents.sql",
  "utf8"
);

assert.match(proposal, /PROPOSAL ONLY/);
assert.match(proposal, /outside supabase\/migrations/);
for (const table of ["sib_documents", "sib_document_lines", "sib_payments"]) {
  assert.match(proposal, new RegExp("alter table public\\." + table + "[\\s\\S]*?add column if not exists legacy_id text", "i"));
  assert.match(proposal, new RegExp("create unique index if not exists " + table + "_org_legacy_id_uidx", "i"));
  assert.match(proposal, new RegExp("on public\\." + table + " \\(organization_id, legacy_id\\)", "i"));
}
assert.doesNotMatch(proposal, /drop table|truncate|delete from|update public\./i);
assert.doesNotMatch(proposal, /grant\s|revoke\s|create policy|drop policy/i);
assert.match(proposal, /begin;[\s\S]*commit;/i);

console.log("Proposed legacy-ID schema change is additive, isolated, and non-destructive.");
