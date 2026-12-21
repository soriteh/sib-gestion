import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  "supabase/migrations/20261026011936_role_scoped_sensitive_data_policies.sql",
  "utf8"
);

assert.match(migration, /drop policy if exists sib_user_profiles_org_member_all/i);
assert.match(migration, /create policy sib_user_profiles_select_self[\s\S]*user_id = \(select auth\.uid\(\)\)/i);
assert.match(migration, /create policy sib_user_profiles_insert_self[\s\S]*user_id = \(select auth\.uid\(\)\)/i);
assert.match(migration, /create policy sib_user_profiles_update_self[\s\S]*user_id = \(select auth\.uid\(\)\)/i);

assert.match(migration, /drop policy if exists sib_employees_org_member_all/i);
assert.match(migration, /create policy sib_employees_admin_hr_direction_all[\s\S]*'direction','rh'/i);
assert.match(migration, /create policy sib_employees_read_self[\s\S]*user_id = \(select auth\.uid\(\)\)/i);

assert.match(migration, /drop policy if exists sib_attendance_org_member_all/i);
assert.match(migration, /create policy sib_attendance_admin_hr_direction_all[\s\S]*'direction','rh'/i);
assert.match(migration, /create policy sib_attendance_read_self[\s\S]*e\.user_id = \(select auth\.uid\(\)\)/i);

assert.match(migration, /drop policy if exists sib_audit_log_org_member_all/i);
assert.match(migration, /create policy sib_audit_log_admin_read/i);
assert.match(migration, /revoke update, delete on public\.sib_audit_log from authenticated/i);
assert.doesNotMatch(migration, /\b(drop table|truncate|delete from)\b/i,
  "The security migration must not remove business data");
assert.match(migration, /begin;[\s\S]*commit;/i);


function policy(name) {
  const match = migration.match(new RegExp(
    "create\\s+policy\\s+" + name + "[\\s\\S]*?;", "i"
  ));
  assert.ok(match, "Missing policy " + name);
  return match[0];
}

const profileUpdate = policy("sib_user_profiles_update_self");
assert.match(profileUpdate, /using\s*\([\s\S]*?user_id\s*=\s*\(select auth\.uid\(\)\)/i);
assert.match(profileUpdate, /with check\s*\([\s\S]*?user_id\s*=\s*\(select auth\.uid\(\)\)/i);
assert.match(profileUpdate, /organization_memberships[\s\S]*?m\.active\s*=\s*true/i);

for (const name of ["sib_employees_admin_hr_direction_all", "sib_attendance_admin_hr_direction_all"]) {
  const adminPolicy = policy(name);
  assert.match(adminPolicy, /using\s*\([\s\S]*?m\.active\s*=\s*true/i,
    name + " must require active membership for existing rows");
  assert.match(adminPolicy, /with check\s*\([\s\S]*?m\.active\s*=\s*true/i,
    name + " must require active membership for inserted or reassigned rows");
  assert.match(adminPolicy, /'admin','administrateur','super_admin','super admin','direction','rh'/i,
    name + " must retain the explicit administrative role allowlist");
}

const attendanceSelf = policy("sib_attendance_read_self");
assert.match(attendanceSelf, /sib_employees[\s\S]*?e\.organization_id\s*=\s*sib_attendance\.organization_id/i,
  "Self attendance access must be scoped to the same organization");
assert.match(attendanceSelf, /e\.user_id\s*=\s*\(select auth\.uid\(\)\)/i);

const auditRead = policy("sib_audit_log_admin_read");
assert.match(auditRead, /m\.active\s*=\s*true/i);
assert.match(auditRead, /'admin','administrateur','super_admin','super admin','direction'/i);
const auditInsert = policy("sib_audit_log_admin_insert");
assert.match(auditInsert, /actor_user_id\s*=\s*\(select auth\.uid\(\)\)/i,
  "Audit inserts must bind actor_user_id to the authenticated user");
assert.match(auditInsert, /m\.active\s*=\s*true/i);
assert.match(migration, /grant select,\s*insert on public\.sib_audit_log to authenticated/i);
assert.doesNotMatch(migration, /grant\s+[^;]*\b(update|delete|all)\b[^;]*sib_audit_log/i,
  "Authenticated clients must not receive audit update/delete privileges");

const publicCoursePolicy = readFileSync(
  "supabase/migrations/20261128143730_split_public_course_rls_policy.sql",
  "utf8"
);
assert.match(publicCoursePolicy, /create policy "Public can read published formation courses"[\s\S]*to anon[\s\S]*using \(published = true\)/i);
assert.match(publicCoursePolicy, /create policy "Authenticated can read published formation courses"[\s\S]*to authenticated[\s\S]*private\.sib_is_site_admin\(\)/i);
const anonCoursePolicy = publicCoursePolicy.match(/create policy "Public can read published formation courses"[\s\S]*?;/i)?.[0] || "";
assert.doesNotMatch(anonCoursePolicy, /private\./i,
  "Anonymous course reads must not call functions in the private schema");

console.log("Role-scoped profile, HR, attendance, audit and public-course access tests passed.");
