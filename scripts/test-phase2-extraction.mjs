import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

const html = readFileSync("index.html", "utf8");
const css = readFileSync("styles/app.css", "utf8");
const styleTags = [...html.matchAll(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi)];
const scripts = [...html.matchAll(/<script\b([^>]*)>[\s\S]*?<\/script\s*>/gi)];
const inlineScripts = scripts.filter(match => !/\bsrc\s*=/.test(match[1]) && match[0].replace(/<script\b[^>]*>|<\/script\s*>/gi, "").trim());
assert.equal(styleTags.length, 0, "All static CSS blocks must live in styles/app.css");
assert.ok(html.includes("./styles/app.css?v=20261228-phase2-2"), "Extracted stylesheet must be loaded");
assert.ok(css.includes(":root") && css.includes("#lgn") && css.includes("@media"), "Core theme, login and responsive rules must remain");
assert.equal(inlineScripts.length, 0, "All non-empty inline scripts must be externalized");
const coreScripts = scripts.filter(match => /legacy-inline\/|supabase-js@2|supabase-config\.js|supabase-client\.js|offline-register\.js/i.test(match[1]));
const optionalScripts = scripts.filter(match => /ai-agent\.js|documents-administratifs\.js|bons-commande-livraison\.js|achats-fournisseurs\.js|gestion-contrats\.js|badges-professionnels\.js/i.test(match[1]));
assert.equal(coreScripts.length, 15, "Supabase and legacy bootstrap scripts must remain synchronous");
assert.ok(coreScripts.every(match => !/\bdefer\b/i.test(match[1])), "Core bootstrap execution order must remain synchronous");
assert.equal(optionalScripts.length, 6, "All six non-essential feature modules must be present");
assert.ok(optionalScripts.every(match => /\bdefer\b/i.test(match[1])), "Only non-essential feature modules should be deferred");

const legacy = readdirSync("scripts/legacy-inline").filter(name => name.endsWith(".js")).sort();
assert.equal(legacy.length, 11, "All 11 legacy inline scripts must be present");
for (const name of legacy) {
  const source = readFileSync(resolve("scripts/legacy-inline", name), "utf8");
  assert.ok(source.trim(), name + " must not be empty");
  assert.ok(html.includes("./scripts/legacy-inline/" + name + "?v=20261228-phase2-2"), name + " must be loaded by index.html");
}
const core = [
  "./scripts/legacy-inline/inline-01.js?v=20261228-phase2-2",
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2",
  "./supabase-config.js",
  "./supabase-client.js?v=20261217-session-restore-retry-1"
].map(src => html.indexOf('src="' + src + '"'));
assert.ok(core.every(x => x >= 0) && core.every((x, i) => i === 0 || core[i - 1] < x), "Supabase core and initial bootstrap order must be preserved");
assert.match(html, /id="sib-internal-communication" src="\.\/scripts\/legacy-inline\/inline-07\.js/);
assert.match(html, /id="sib-global-search-script" src="\.\/scripts\/legacy-inline\/inline-11\.js/);
console.log("SIB Phase 2 HTML/CSS/JavaScript extraction safeguards passed.");
