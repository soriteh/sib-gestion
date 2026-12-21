import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const report = readFileSync("supabase/MIGRATION_RECONCILIATION.md", "utf8");

// Snapshot from the read-only production migration ledger on 2026-12-21.
// Keep missing historical sources explicit; never invent no-op replacements.
const missingSources = [
  "20261023044528_initialize_sib_gestion_core",
  "20261023045320_fix_membership_rls_recursion",
  "20261023045759_create_sib_business_module_tables",
  "20261024014403_attendance_checkin_0830",
  "20261024023947_sib_whatsapp_rls_policy_fix",
  "20261024032842_create_public_formation_inquiries",
  "20261024033859_sib_formation_admin_portal",
  "20261025012147_fix_user_profile_missing_columns",
  "20261025150303_reconcile_core_collections_verify",
  "20261028014348_add_super_administrator_role",
  "20261028014439_allow_super_administrator_in_rls",
  "20261029100636_allow_super_administrateur_shared_state",
  "20261031003248_sib_user_retention_alerts",
  "20261031235118_enable_app_state_realtime",
  "20261102012427_publish_safe_branding_for_login",
  "20261129003704_require_aal2_in_service_role_edge_actions",
  "20261129003916_serialize_formation_inquiry_rate_limits",
];

const timestampMismatches = [
  ["20261126165345_notification_dismissal", "20261126170000_notification_dismissal.sql"],
  ["20261129000333_lock_first_admin_bootstrap", "20261129001000_lock_first_admin_bootstrap.sql"],
  ["20261129001451_require_aal2_for_enrolled_mfa_users", "20261129002000_require_aal2_for_enrolled_mfa_users.sql"],
  ["20261129003804_require_aal2_for_privileged_edge_actions", "20261129003000_require_aal2_for_privileged_edge_actions.sql"],
  ["20261129003845_validate_and_rate_limit_public_formation_inquiries", "20261129004000_validate_and_rate_limit_public_formation_inquiries.sql"],
  ["20261129005017_lock_sib_audit_log_to_trigger_writes", "20261129005000_lock_sib_audit_log_to_trigger_writes.sql"],
  ["20261129005836_audit_central_app_state_changes", "20261129006000_audit_central_app_state_changes.sql"],
  ["20261129005904_enforce_audit_log_immutability", "20261129006100_enforce_audit_log_immutability.sql"],
];

assert.match(report, /51 migrations appliquées/i);
assert.match(report, /34 fichiers SQL/i);
assert.match(report, /17 migrations appliquées sans fichier source/i);
assert.match(report, /8 ont un fichier de contenu.*horodatage différent/i);

for (const source of missingSources) {
  assert.ok(report.includes(source), `Missing migration source not documented: ${source}`);
}

for (const [applied, file] of timestampMismatches) {
  assert.ok(report.includes(applied), `Applied migration version not documented: ${applied}`);
  assert.ok(report.includes(file), `Mismatched repository filename not documented: ${file}`);
}

assert.match(report, /Ne pas lancer `supabase db push`/);
assert.match(report, /Ne pas renommer automatiquement les 8 fichiers/);

console.log("Supabase migration-history reconciliation snapshot checks passed.");
