/* SIB Gestion — parsing et sérialisation des lignes de commande/livraison */
(function(root){
 "use strict";
 const parseLines=raw=>raw.split("\n").map(line=>line.trim()).filter(Boolean).map(line=>{const a=line.split("|").map(x=>x.trim());return {name:a[0]||"",qty:Math.max(0,Number(a[1])||0),price:Math.max(0,Number(a[2])||0)};}).filter(x=>x.name&&x.qty>0);
 const lineText=lines=>(lines||[]).map(x=>[x.name,x.qty,x.price].join(" | ")).join("\n");
 root.sibOrderLines={parseLines,lineText};
})(window);
