import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync("services/hourly-theme.js", "utf8");
const index = readFileSync("index.html", "utf8");
const RealDate = Date;
function dateAt(hour) {
  return class extends RealDate {
    getHours() { return hour; }
  };
}
for (const [hour, expected] of [[0,"dark"],[6,"dark"],[7,"light"],[12,"light"],[18,"light"],[19,"dark"],[23,"dark"]]) {
  const window = {};
  vm.runInNewContext(source, { window, Date: dateAt(hour) });
  assert.equal(window.sibHourlyTheme(), expected, "hour " + hour);
}
assert.ok(index.includes('<script src="./services/hourly-theme.js"></script>'));
assert.ok(index.indexOf("amount-with-currency.js") < index.indexOf("hourly-theme.js"));
assert.ok(index.indexOf("hourly-theme.js") < index.indexOf("const SV0="));
assert.ok(index.includes("function hourlyTheme(){return window.sibHourlyTheme();}"));
console.log("Extracted hourly theme resolver compatibility tests passed.");
