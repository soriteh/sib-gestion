import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const window={};
vm.runInNewContext(fs.readFileSync(new URL("../services/order-lines.js",import.meta.url),"utf8"),{window});
const {parseLines,lineText}=window.sibOrderLines;
const eq=(a,b)=>assert.deepEqual(JSON.parse(JSON.stringify(a)),b);
eq(parseLines(" Article A | 2 | 1500 \n\n Article B | -3 | 200 \nArticle C | 1.5 | -4\n | 4 | 10\nArticle D | abc | 9"),[
 {name:"Article A",qty:2,price:1500},{name:"Article C",qty:1.5,price:0}
]);
eq(parseLines(""),[]);
assert.equal(lineText([{name:"Article A",qty:2,price:1500},{name:"Article B",qty:1,price:0}]),"Article A | 2 | 1500\nArticle B | 1 | 0");
assert.equal(lineText(undefined),"");
assert.throws(()=>parseLines(null),TypeError);
console.log("order-lines: OK");
