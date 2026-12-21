import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../formation/index.html", import.meta.url), "utf8");

assert.match(html, /\.\.\/supabase-config\.js/, "The public Supabase configuration must be loaded.");
assert.match(html, /rest\/v1\/sib_formation_inquiries/, "The form must submit to the Supabase inquiry endpoint.");
for (const column of ["full_name", "phone", "email", "level", "course", "message"]) {
  assert.match(html, new RegExp("\\b" + column + "\\s*:"), `Missing payload field: ${column}`);
}
assert.match(html, /Prefer:\s*'return=minimal'/, "The client must wait for a successful server response.");
assert.match(html, /if\(!response\.ok\)/, "HTTP errors must not be presented as successful submissions.");
assert.doesNotMatch(html, /localStorage|sessionStorage/, "Public inquiries must never be persisted in browser storage.");
assert.doesNotMatch(html, /id="export"|id="clear"|demandes enregistrées sur cet appareil/i, "The local-only demo administration must be removed.");

console.log("Formation inquiry form: online-only submission checks passed.");
