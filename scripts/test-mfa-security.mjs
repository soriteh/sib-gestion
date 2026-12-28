import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const client = readFileSync("supabase-client.js", "utf8");
const index = readFileSync("index.html", "utf8") + Array.from({ length: 11 }, (_, i) => readFileSync(`scripts/legacy-inline/inline-${String(i + 1).padStart(2, "0")}.js`, "utf8")).join("\n");
const migration = readFileSync(
  "supabase/migrations/20261129002000_require_aal2_for_enrolled_mfa_users.sql",
  "utf8"
);

assert.match(client, /async function ensureMfaIfRequired\(session\)/);
assert.match(client, /getAuthenticatorAssuranceLevel\(\)/);
assert.match(client, /listFactors\(\)/);
assert.match(client, /mfa\.challenge\(\{ factorId: factor\.id \}\)/);
assert.match(client, /mfa\.verify\(\{[\s\S]*challengeId: challenge\.data\.id[\s\S]*code/);
assert.match(client, /async function manageMfa\(\)/);
assert.match(client, /factorType: "totp"/);
assert.match(client, /await ensureMfaIfRequired\(data\.session\);[\s\S]*initializeSessionPolicy\(data\.session, true\)/,
  "Password login must complete MFA before initializing the authenticated workspace");
assert.match(client, /await ensureMfaIfRequired\(data\.session\);[\s\S]*if \(!initializeSessionPolicy\(data\.session, false\)\)/,
  "Restored sessions must also complete MFA before protected data access");

assert.match(index, /data-a="mfamanage"/);
assert.match(index, /async mfamanage\(\)/);
assert.match(index, /double authentification|second facteur|MFA/);

assert.match(migration, /create policy %I on %I\.%I as restrictive for all to authenticated/i);
assert.match(migration, /private\.sib_has_verified_mfa_factor/);
assert.match(migration, /auth\.mfa_factors/);
assert.match(migration, /f\.status = 'verified'/);
assert.match(migration, /auth\.jwt\(\) ->> ''aal''/);
assert.match(migration, /grant execute on function private\.sib_has_verified_mfa_factor\(\) to authenticated/i);
assert.match(migration, /revoke all on function private\.sib_has_verified_mfa_factor\(\) from public, anon/i);
assert.match(migration, /as \$function\$/);
assert.match(migration, /do \$policies\$/);
assert.match(migration, /drop policy if exists %I on %I\.%I/i);
assert.match(migration, /c\.relrowsecurity/);
assert.match(migration, /begin;[\s\S]*commit;/i);
assert.doesNotMatch(migration, /\b(drop table|truncate|delete from)\b/i,
  "MFA enforcement must not delete business records");

console.log("TOTP enrollment, AAL2 challenge and restrictive RLS policy tests passed.");
