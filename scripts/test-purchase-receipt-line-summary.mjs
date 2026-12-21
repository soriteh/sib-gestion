import assert from "node:assert/strict";
import buildSummary from "../services/purchase-receipt-line-summary.js";

const order = {id:"PO-1",lines:[
  {name:"Routeur",qty:10},
  {name:"Switch",qty:4},
  {name:"Caméra",qty:2}
]};
const receipts = [{orderId:"PO-1",lines:[{orderLineIndex:0,qty:3},{orderLineIndex:1,qty:4}]}];
const summary = buildSummary(order, receipts, (id,index,history) =>
  history.filter(r => String(r.orderId) === String(id))
    .flatMap(r => r.lines || [])
    .filter(line => line.orderLineIndex === index)
    .reduce((sum,line) => sum + Number(line.qty || 0),0)
);
assert.deepEqual(summary, [
  {index:0,name:"Routeur",ordered:10,received:3,remaining:7},
  {index:1,name:"Switch",ordered:4,received:4,remaining:0},
  {index:2,name:"Caméra",ordered:2,received:0,remaining:2}
]);
assert.deepEqual(buildSummary(null, [], null), []);
assert.deepEqual(buildSummary({id:"empty",lines:[]}, [], null), []);
console.log("purchase-receipt-line-summary: OK");
