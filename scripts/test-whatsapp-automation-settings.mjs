import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const html=readFileSync("index.html","utf8");
assert.match(html,/Automatisations WhatsApp Business/);
for(const key of ["invoice_created","quote_created","payment_received","payment_due","stock_low","hr_alert"]){
 assert.ok(html.includes("wa_evt_"+key),"Missing event toggle: "+key);
 assert.ok(html.includes("wa_tpl_"+key),"Missing approved template field: "+key);
}
assert.match(html,/n\.whatsappAutomation=waConfig/,"WhatsApp settings must persist in central app settings.");
assert.match(html,/JSON\.stringify\(s\.whatsappAutomation\|\|\{\}\)!==JSON\.stringify\(n\.whatsappAutomation\)/,"Changes must be detected and saved.");
assert.match(html,/ne déclenchent aucun envoi tant que le workflow serveur sécurisé/,"UI must not claim automatic sends before backend integration.");
console.log("SIB WhatsApp automation settings regression tests passed.");
