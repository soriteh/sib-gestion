import assert from "node:assert/strict";
import getQuantity from "../services/purchase-received-quantity.js";
const receipts=[
 {orderId:"A",lines:[{orderLineIndex:0,qty:2},{orderLineIndex:1,qty:1}]},
 {orderId:"A",lines:[{orderLineIndex:0,qty:3}]},
 {orderId:"B",lines:[{orderLineIndex:0,qty:100}]}
];
assert.equal(getQuantity("A",0,receipts),5);
assert.equal(getQuantity("A",1,receipts),1);
assert.equal(getQuantity("B",0,receipts),100);
assert.equal(getQuantity("missing",0,receipts),0);
assert.equal(getQuantity("A",0,null),0);
console.log("purchase-received-quantity: OK");
