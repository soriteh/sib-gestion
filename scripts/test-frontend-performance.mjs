import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync("index.html", "utf8");
const core = [
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2",
  "./supabase-config.js",
  "./supabase-client.js?v=20261217-session-restore-retry-1"
];
const positions = core.map((src) => html.indexOf('src="' + src + '"'));
assert.ok(positions.every((position) => position >= 0), "Supabase core scripts must remain present");
assert.ok(positions[0] < positions[1] && positions[1] < positions[2], "Supabase dependency order must remain unchanged");

const optionalModules = [
  "./documents-administratifs.js?v=20261105-bold-document-headings-1",
  "./bons-commande-livraison.js?v=20261105-bold-document-headings-1",
  "./achats-fournisseurs.js?v=20261217-logo-embedded-7",
  "./gestion-contrats.js?v=20261105-signature-same-line-8",
  "./badges-professionnels.js?v=20261228-1",
  "./ai-agent.js?v=20261029-maya-firefox-audio-1"
];
for (const src of optionalModules) {
  const escaped = src.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  assert.match(html, new RegExp('<script\\b(?=[^>]*\\bsrc="' + escaped + '")(?=[^>]*\\bdefer(?:\\s|>|=))[^>]*>'), src + " must be deferred");
}
assert.match(html, /rel="preconnect" href="https:\/\/czixjpeceofdtaqoqtva\.supabase\.co" crossorigin/);
assert.match(html, /name="viewport"/);
assert.match(html, /display=swap/);
console.log("SIB frontend loading performance safeguards passed.");
