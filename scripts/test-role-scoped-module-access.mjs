import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const path = new URL("../supabase/migrations/20261026081355_role_scoped_module_access.sql", import.meta.url);
const sql = readFileSync(path, "utf8");

assert.match(sql, /^-- Role-scoped access/m);
assert.match(sql, /\bbegin\s*;/i);
assert.match(sql, /\bcommit\s*;/i);
assert.doesNotMatch(sql, /\bdrop\s+(table|schema|database)\b/i, "Migration must not drop tables or data.");
assert.match(sql, /create or replace function public\.sib_has_active_role/i);
assert.match(sql, /security invoker/i);
assert.match(sql, /revoke all on function public\.sib_has_active_role\(uuid, text\[\]\) from public, anon/i);

const requiredPolicies = [
  "organizations_read_active_membership",
  "sib_clients_admin_direction_commercial_all",
  "sib_documents_role_scoped_all",
  "sib_payments_finance_all",
  "sib_expenses_finance_all",
  "sib_financial_accounts_finance_all",
  "sib_leaves_hr_direction_admin_all",
  "sib_leaves_read_self",
  "sib_leaves_insert_self",
  "sib_payroll_items_hr_admin_direction_all",
  "sib_payroll_items_accounting_read",
  "sib_payroll_items_read_self",
  "sib_payroll_periods_hr_admin_direction_all",
  "sib_projects_admin_direction_technical_all",
  "sib_projects_commercial_read_assigned",
  "sib_project_tasks_admin_direction_technical_all",
  "sib_stock_categories_inventory_all",
  "sib_stock_categories_commercial_read",
  "sib_stock_items_inventory_all",
  "sib_stock_movements_inventory_all",
  "sib_students_training_staff_all",
  "sib_trainings_training_staff_all",
  "sib_training_enrollments_training_staff_all",
  "sib_training_enrollments_accounting_read",
];

for (const policy of requiredPolicies) {
  assert.match(sql, new RegExp(`create policy ${policy}\\b`, "i"), `Missing policy: ${policy}`);
}

const broadPolicies = [
  "sib_leaves_org_member_all",
  "sib_payroll_items_org_member_all",
  "sib_payroll_periods_org_member_all",
  "sib_projects_org_member_all",
  "sib_project_tasks_org_member_all",
  "sib_stock_categories_org_member_all",
  "sib_stock_items_org_member_all",
  "sib_stock_movements_org_member_all",
  "sib_students_org_member_all",
  "sib_trainings_org_member_all",
  "sib_training_enrollments_org_member_all",
];

for (const policy of broadPolicies) {
  assert.match(sql, new RegExp(`drop policy if exists ${policy}\\b`, "i"), `Must remove broad policy: ${policy}`);
}


const integrityPath = new URL("../supabase/migrations/20261026081613_financial_write_integrity.sql", import.meta.url);
const integritySql = readFileSync(integrityPath, "utf8");
assert.match(integritySql, /\bbegin\s*;/i);
assert.match(integritySql, /\bcommit\s*;/i);
assert.doesNotMatch(integritySql, /\bdrop\s+(table|schema|database)\b/i, "Integrity migration must preserve data and schema.");
assert.match(integritySql, /create policy sib_documents_delete_drafts_leadership[\s\S]*?lower\(trim\(status\)\) = any\(array\['draft','brouillon'\]\)/i);
for (const policy of [
  "sib_payments_update_leadership_accounting",
  "sib_expenses_update_leadership_accounting",
  "sib_financial_accounts_update_finance_roles",
  "sib_leaves_hr_direction_admin_update",
  "sib_payroll_items_hr_admin_direction_update",
  "sib_payroll_periods_hr_admin_direction_update",
]) {
  assert.match(integritySql, new RegExp(`create policy ${policy}\\b`, "i"), `Missing controlled update policy: ${policy}`);
}
assert.doesNotMatch(integritySql, /create policy sib_(?:payments|expenses|financial_accounts|payroll_items|payroll_periods|leaves)_[a-z0-9_]+\s+on\s+public\.sib_[a-z_]+\s+for all/i, "Sensitive financial/HR tables must not regain broad ALL policies.");
for (const table of ["sib_payments", "sib_expenses", "sib_financial_accounts", "sib_payroll_items", "sib_payroll_periods", "sib_leaves"]) {
  assert.match(integritySql, new RegExp(`drop policy if exists [a-z0-9_]+ on public\\.${table}`, "i"), `Expected replacement of prior broad policies for ${table}`);
}


const indexPath = new URL("../supabase/migrations/20261026081655_index_uncovered_foreign_keys.sql", import.meta.url);
const indexSql = readFileSync(indexPath, "utf8");
assert.match(indexSql, /\bbegin\s*;/i);
assert.match(indexSql, /\bcommit\s*;/i);
assert.doesNotMatch(indexSql, /\bdrop\s+(table|schema|database)\b/i, "Index migration must not drop data or schema.");
assert.match(indexSql, /create index if not exists/i);
assert.match(indexSql, /cardinality\(c\.conkey\) = 1/i);
assert.match(indexSql, /i\.indisvalid[\s\S]*?i\.indkey\[0\] = c\.conkey\[1\]/i);


const appPath = new URL("../index.html", import.meta.url);
const appHtml =readFileSync(appPath, "utf8") + Array.from({ length: 11 }, (_, i) => readFileSync(new URL(`../scripts/legacy-inline/inline-${String(i + 1).padStart(2, "0")}.js`, import.meta.url), "utf8")).join("\n");
assert.ok(
  appHtml.includes("emailField.validity.valid") && appHtml.includes("normalize(\"NFKC\")"),
  "User invitation form must normalize email input and use native email validity."
);
const emailPattern = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
assert.equal(emailPattern.test("mariacires244@gmail.com"), true, "A standard Gmail address must be accepted.");
assert.equal(emailPattern.test("user name@gmail.com"), false, "Whitespace must be rejected.");
assert.equal(emailPattern.test("user@domain"), false, "A domain suffix is required.");

console.log(`Role-scoped module access, financial integrity and FK index migrations checked (${requiredPolicies.length} role policies plus finance controls).`);
