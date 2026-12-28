import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const client = readFileSync("supabase-client.js", "utf8");
const saveStart = client.indexOf("async function saveAppState(state)");
const saveEnd = client.indexOf("\n  function subscribeAppState", saveStart);
assert.ok(saveStart >= 0 && saveEnd > saveStart, "saveAppState must remain available");
const save = client.slice(saveStart, saveEnd);
assert.match(client, /let lastSyncedCollectionsFingerprint = null/);
assert.match(client, /let lastSavedProfileFingerprint = null/);
assert.match(save, /profileFingerprint !== lastSavedProfileFingerprint/);
assert.match(save, /collectionsFingerprint !== lastSyncedCollectionsFingerprint/);
assert.match(save, /lastSyncedCollectionsFingerprint = collectionsFingerprint/);
assert.match(save, /await syncCoreCollections\(state\)/);
assert.match(save, /await client\.rpc\("sib_save_app_state"/);
assert.ok(save.indexOf('await client.rpc("sib_save_app_state"') < save.indexOf("await syncCoreCollections(state)"), "Canonical JSONB save must succeed before best-effort mirror sync");
assert.match(client, /event === "SIGNED_OUT"[\s\S]*lastSyncedCollectionsFingerprint = null[\s\S]*lastSavedProfileFingerprint = null/);
assert.match(client, /event === "SIGNED_IN"[\s\S]*lastSyncedCollectionsFingerprint = null[\s\S]*lastSavedProfileFingerprint = null/);
console.log("SIB Supabase save deduplication safeguards passed.");
