import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync("index.html", "utf8");
assert.match(html, /u\.id==CU\.id\?\x60<button[^>]*data-u="pw"[^>]*title="Changer mon mot de passe"/,
  "The current user's reset action must open the normal password-change flow.");
assert.match(html, /:\x60<button[^>]*data-a="ureset"[^>]*data-i="\$\{u\.id\}"[^>]*title="Réinitialiser le mot de passe"/,
  "Administrators must retain the secure reset action for other users.");
assert.match(html, /async ureset\(id\)[\s\S]*resetUserPassword\(id\)/,
  "Other-user resets must continue through the authenticated Supabase Edge Function.");
console.log("User password reset UI routing tests passed.");
