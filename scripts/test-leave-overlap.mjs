import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const window = {};
vm.runInNewContext(readFileSync("services/leave-overlap.js", "utf8"), { window, Array });
const requests = [
  { id: "pending", emp: "e1", st: "En attente", d1: "2026-12-10", d2: "2026-12-12" },
  { id: "approved", emp: "e1", st: "Approuvé", d1: "2026-12-20", d2: "2026-12-22" },
  { id: "refused", emp: "e1", st: "Refusé", d1: "2026-12-11", d2: "2026-12-14" },
  { id: "cancelled", emp: "e1", st: "Annulé", d1: "2026-12-11", d2: "2026-12-14" },
  { id: "other", emp: "e2", st: "Approuvé", d1: "2026-12-11", d2: "2026-12-14" }
];
const find = window.sibFindLeaveOverlap;
assert.equal(find(requests, "e1", "2026-12-12", "2026-12-15").id, "pending");
assert.equal(find(requests, "e1", "2026-12-15", "2026-12-20").id, "approved");
assert.equal(find(requests, "e1", "2026-12-13", "2026-12-19"), undefined);
assert.equal(find(requests, "e2", "2026-12-12", "2026-12-15").id, "other");
assert.equal(find(requests, "e3", "2026-12-12", "2026-12-15"), undefined);
assert.equal(find(requests, "e1", "", "2026-12-15"), undefined);
assert.equal(find(null, "e1", "2026-12-12", "2026-12-15"), undefined);
const index = readFileSync("index.html", "utf8");
assert.ok(index.includes('<script src="./services/leave-overlap.js"></script>'));
assert.ok(index.includes("window.sibFindLeaveOverlap(S.cg,e.id,d1,d2)"));
console.log("Leave overlap service tests passed.");
