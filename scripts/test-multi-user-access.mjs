import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const client = readFileSync("supabase-client.js", "utf8");
const app = readFileSync("index.html", "utf8") + Array.from({ length: 11 }, (_, i) => readFileSync(`scripts/legacy-inline/inline-${String(i + 1).padStart(2, "0")}.js`, "utf8")).join("\n");

assert.match(client, /if \(isAdminRole\(membership\.role\)\)\s*\{\s*try\s*\{\s*appState = await loadAppState\(\)/,
  "Only administrator roles may load the shared JSON state");
assert.match(client, /getMembership,\s*isAdminRole,/,
  "The role policy must be available to the app shell");

assert.match(app, /const currentIsAdmin=window\.SIBCloud\.isAdminRole\(current\.membership\.role\)/,
  "Boot must determine whether the session may access shared state");
assert.match(app, /const remote=window\.SIBCloud\.isAdminRole\(current\.membership\.role\)\?await window\.SIBCloud\.loadAppState\(\):null/,
  "Only administrators may load the shared state during boot");
assert.match(app, /S=currentIsAdmin&&remote\?\.state\?repairState\(remote\.state\):D0\(\);/,
  "Restricted users must hydrate from a fresh empty state, never administrator data");
assert.doesNotMatch(app, /localStorage\.setItem\("sib-offline-state-v1"/,
  "Shared JSON state must not be cached for offline access");
assert.match(app, /const restrictedCloudUser=!!\(CU\?\.cloud&&window\.SIBCloud\?\.ready&&!window\.SIBCloud\.isAdminRole\(RO\)\)/,
  "Cloud non-admin users must receive the restricted navigation");
assert.match(app, /!\["prof","com"\]\.includes\(v\)/,
  "Restricted users must not open unsupported business modules");
assert.match(app, /if\(CU\?\.cloud&&!window\.SIBCloud\.isAdminRole\(RO\)\)return Promise\.resolve\(false\)/,
  "Restricted users must not write the shared finance/HR state");
assert.match(app, /if\(!navigator\.onLine\)throw new Error\("Connexion Internet requise : la modification du profil n’a pas été enregistrée\."/,
  "Restricted profile updates must use authenticated online persistence");

console.log("Multi-user restricted workspace and shared-state isolation tests passed.");
