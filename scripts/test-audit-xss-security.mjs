import assert from "node:assert/strict";
import fs from "node:fs";

const migration = fs.readFileSync(
  new URL("../supabase/migrations/20261129005000_lock_sib_audit_log_to_trigger_writes.sql", import.meta.url),
  "utf8"
);
const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8") + Array.from({ length: 11 }, (_, i) => fs.readFileSync(new URL(`../scripts/legacy-inline/inline-${String(i + 1).padStart(2, "0")}.js`, import.meta.url), "utf8")).join("\n");

assert.match(migration, /drop policy if exists sib_audit_log_admin_insert/i);
assert.match(migration, /revoke insert, update, delete on public\.sib_audit_log from anon, authenticated/i);
assert.match(migration, /grant select on public\.sib_audit_log to authenticated/i);
assert.match(html, /S\.jr\.map\(j=>\x60<tr><td>\$\{new Date\(j\.d\)\.toLocaleString\("fr-FR"\)\}<\/td><td>\$\{esc\(j\.u\|\|""\)\}<\/td><td>\$\{esc\(j\.a\|\|""\)\}<\/td><\/tr>\x60\)/);
assert.doesNotMatch(html, /<td>\$\{j\.u\}<\/td>/);

console.log("SIB audit-log and XSS static security checks passed.");
