import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const html = readFileSync("index.html", "utf8");
assert.match(html, /function drawAm\(\)[\s\S]*?can\("set"\)[\s\S]*?data-go="set"[\s\S]*?Paramètres/, "Avatar menu must expose settings for authorized roles.");
assert.match(html, /const can=p=>/, "Settings shortcut must use the app's role permission helper.");
assert.match(html, /\["set","Paramètres"\]/, "Settings navigation must remain registered.");
console.log("SIB avatar settings shortcut regression tests passed.");
