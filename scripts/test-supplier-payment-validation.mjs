import assert from "node:assert/strict";
import validate from "../services/supplier-payment-validation.js";

assert.deepEqual(validate({amount:500,due:1000,account:"Caisse",balance:800,balanceAvailable:true}),
  {valid:true,amount:500,account:"Caisse"});
assert.equal(validate({amount:0,due:1000,account:"Caisse",balance:800,balanceAvailable:true}).reason,"invalid-amount");
assert.equal(validate({amount:1001,due:1000,account:"Caisse",balance:2000,balanceAvailable:true}).reason,"invalid-amount");
assert.equal(validate({amount:100.5,due:1000,account:"Caisse",balance:2000,balanceAvailable:true}).reason,"invalid-amount");
assert.equal(validate({amount:100,due:1000,account:"Chèque",balance:2000,balanceAvailable:true}).reason,"invalid-account");
assert.equal(validate({amount:501,due:1000,account:"Banque",balance:500,balanceAvailable:true}).reason,"insufficient-balance");
assert.equal(validate({amount:100,due:1000,account:"Mobile Money",balance:100,balanceAvailable:false}).reason,"insufficient-balance");
console.log("supplier-payment-validation: OK");
