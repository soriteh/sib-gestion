/* SIB Gestion — Bons de commande et bons de livraison */
(function(){
 "use strict";
 const $=id=>document.getElementById(id), esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const today=()=>new Date().toISOString().slice(0,10), money=n=>(Number(n)||0).toLocaleString("fr-FR")+" GNF";
 const orders=()=>{if(!Array.isArray(S.orders))S.orders=[];return S.orders;};
 const deliveries=()=>{if(!Array.isArray(S.deliveries))S.deliveries=[];return S.deliveries;};
 const uid=p=>p+"_"+Date.now()+"_"+Math.random().toString(36).slice(2,7);
 const total=lines=>lines.reduce((a,l)=>a+(Number(l.qty)||0)*(Number(l.price)||0),0);
 const normName=s=>String(s||"").trim().toLocaleLowerCase("fr");
 const countedDelivery=d=>d&&["Partiellement livré","Livré"].includes(d.status);
 const deliveredQty=(orderId,name,excludeId)=>deliveries().filter(d=>d.orderId===orderId&&d.id!==excludeId&&countedDelivery(d)).reduce((n,d)=>n+(d.lines||[]).filter(l=>normName(l.name)===normName(name)).reduce((a,l)=>a+(Number(l.qty)||0),0),0);
 const remainingLines=(order,excludeId)=> (order.lines||[]).map(l=>({...l,qty:Math.max(0,(Number(l.qty)||0)-deliveredQty(order.id,l.name,excludeId))})).filter(l=>l.qty>0);
 const orderProgress=order=>{const lines=order.lines||[],totalQty=lines.reduce((n,l)=>n+(Number(l.qty)||0),0),done=lines.reduce((n,l)=>n+Math.min(Number(l.qty)||0,deliveredQty(order.id,l.name)),0);return {total:totalQty,delivered:done,remaining:Math.max(0,totalQty-done),status:order.status==="Annulé"?"Annulé":done<=0?(order.status||"Brouillon"):done+0.000001>=totalQty?"Livré":"Partiellement livré"};};
 const refreshOrderStatuses=()=>orders().forEach(o=>{if(o.type!=="client"||o.status==="Annulé")return;const p=orderProgress(o);if(p.delivered>0)o.status=p.status;else if(["Partiellement livré","Livré"].includes(o.status))o.status="Confirmé";});
 const next=(kind,list)=>{const y=new Date().getFullYear(),prefix=kind==="order"?"BC":"BL";const n=list.filter(x=>String(x.ref||"").includes("/"+y+"/")).length+1;return "SIB/"+prefix+"/"+y+"/"+String(n).padStart(4,"0");};
 const parseLines=raw=>raw.split("\n").map(line=>line.trim()).filter(Boolean).map(line=>{const a=line.split("|").map(x=>x.trim());return {name:a[0]||"",qty:Math.max(0,Number(a[1])||0),price:Math.max(0,Number(a[2])||0)};}).filter(x=>x.name&&x.qty>0);
 const lineText=lines=>(lines||[]).map(x=>[x.name,x.qty,x.price].join(" | ")).join("\n");
 function lineEditorHTML(prefix,lines){
  const rows=Array.isArray(lines)&&lines.length?lines:[{name:"",qty:1,price:0}];
  return '<div class="wide sib-lines-wrap"><div class="sib-lines-title"><label>Éléments du document</label><button type="button" class="s" id="'+prefix+'AddLine">＋ Ajouter un élément</button></div><div class="sib-lines-scroll"><table class="sib-lines-table"><thead><tr><th>Désignation</th><th>Quantité</th><th>Prix unitaire (GNF)</th><th>Total (GNF)</th><th></th></tr></thead><tbody id="'+prefix+'LinesBody">'+rows.map(lineRow).join("")+'</tbody><tfoot><tr><th colspan="3">Total général</th><th id="'+prefix+'GrandTotal">0 GNF</th><th></th></tr></tfoot></table></div></div>';
 }
 function lineRow(x){return '<tr class="sib-line-row"><td><input class="line-name" type="text" placeholder="Nom de l’article ou prestation" value="'+esc(x.name||"")+'"></td><td><input class="line-qty" type="number" min="0" step="0.01" value="'+esc(x.qty??1)+'"></td><td><input class="line-price" type="number" min="0" step="1" value="'+esc(x.price??0)+'"></td><td class="line-total">0 GNF</td><td><button type="button" class="s dg line-remove" title="Supprimer cet élément">✕</button></td></tr>';}
 function readLineRows(prefix){return Array.from($(prefix+"LinesBody")?.querySelectorAll(".sib-line-row")||[]).map(row=>({name:row.querySelector(".line-name").value.trim(),qty:Math.max(0,Number(row.querySelector(".line-qty").value)||0),price:Math.max(0,Number(row.querySelector(".line-price").value)||0)})).filter(x=>x.name&&x.qty>0);}
 function refreshLineTotals(prefix){const body=$(prefix+"LinesBody");if(!body)return;let sum=0;body.querySelectorAll(".sib-line-row").forEach(row=>{const qty=Math.max(0,Number(row.querySelector(".line-qty").value)||0),price=Math.max(0,Number(row.querySelector(".line-price").value)||0),v=qty*price;sum+=v;row.querySelector(".line-total").textContent=money(v);});const totalEl=$(prefix+"GrandTotal");if(totalEl)totalEl.textContent=money(sum);}
 function bindLineEditor(prefix,lines){const body=$(prefix+"LinesBody"),add=$(prefix+"AddLine");if(!body||!add)return;add.onclick=()=>{body.insertAdjacentHTML("beforeend",lineRow({name:"",qty:1,price:0}));refreshLineTotals(prefix);};body.addEventListener("input",()=>refreshLineTotals(prefix));body.addEventListener("click",e=>{const b=e.target.closest(".line-remove");if(!b)return;const rows=body.querySelectorAll(".sib-line-row");if(rows.length>1)b.closest("tr").remove();else{b.closest("tr").querySelector(".line-name").value="";b.closest("tr").querySelector(".line-qty").value="1";b.closest("tr").querySelector(".line-price").value="0";}refreshLineTotals(prefix);});refreshLineTotals(prefix);}

 function ensureSection(id){let el=$(id);if(!el){el=document.createElement("section");el.id=id;el.className="hide";document.querySelector("main")?.appendChild(el);}return el;}
 function init(){
  if(typeof S==="undefined"||typeof P==="undefined"||typeof GR==="undefined")return;
  orders();deliveries();
  [["bc","Bons de commande"],["bl","Bons de livraison"]].forEach(x=>{if(!P.some(p=>p[0]===x[0]))P.push(x);});
  let group=GR.find(x=>String(x[0]).toLowerCase()==="ventes");if(!group){group=["Ventes",[]];GR.push(group);}["bc","bl"].forEach(id=>{if(!group[1].includes(id))group[1].push(id);});
  ["Direction","Commercial","Comptable","Magasinier","Administrateur","Super Administrateur"].forEach(role=>{if(PM[role]&&Array.isArray(PM[role])&&!PM[role].includes("bc"))PM[role].push("bc");if(PM[role]&&Array.isArray(PM[role])&&!PM[role].includes("bl"))PM[role].push("bl");});
  if(typeof IC!=="undefined"){IC.bc="M3 4h2l2.2 10.5a2 2 0 002 1.5h8.9a2 2 0 002-1.6L22 8H6M9 20h.01M18 20h.01M9 11h7";IC.bl="M2 7h12v11H2zM14 11h4l4 4v3h-8zM6 20a2 2 0 100-4 2 2 0 000 4zM18 20a2 2 0 100-4 2 2 0 000 4z";}
  ensureSection("bc");ensureSection("bl");
  const style=document.createElement("style");style.textContent=`
  #bc,#bl{max-width:1250px;margin:auto}#bc .doc-head,#bl .doc-head{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:16px}#bc .doc-head p,#bl .doc-head p{margin:4px 0;color:var(--mu)}.sib-lines-title{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:8px 0}.sib-lines-scroll{overflow-x:auto}.sib-lines-table{width:100%;min-width:650px;border-collapse:collapse}.sib-lines-table th,.sib-lines-table td{padding:8px;border-bottom:1px solid var(--ln);text-align:left}.sib-lines-table input{width:100%;min-width:90px;padding:9px;border:1px solid var(--ln);border-radius:8px;background:var(--bg);color:var(--tx)}.sib-lines-table .line-name{min-width:200px}.sib-lines-table .line-total{white-space:nowrap;font-weight:600}.sib-lines-table tfoot th{border-top:2px solid var(--ln);font-weight:700}.sib-doc-tools{display:flex;gap:10px;flex-wrap:wrap;margin:12px 0}.sib-doc-tools input,.sib-doc-tools select{flex:1;min-width:180px}.sib-doc-form{background:var(--sf);border:1px solid var(--ln);border-radius:14px;padding:18px;margin:14px 0}.sib-doc-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.sib-doc-grid .wide{grid-column:1/-1}.sib-doc-grid textarea{width:100%;min-height:125px;padding:10px;border:1px solid var(--ln);border-radius:9px;background:var(--bg);color:var(--tx);font:inherit}.sib-doc-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}.sib-doc-card{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;padding:14px;margin:10px 0;background:var(--sf);border:1px solid var(--ln);border-radius:12px}.sib-doc-card p{margin:4px 0;color:var(--mu)}.sib-doc-card .actions{display:flex;gap:7px;flex-wrap:wrap}.sib-doc-empty{text-align:center;padding:30px;color:var(--mu)}@media(max-width:650px){.sib-doc-grid{grid-template-columns:1fr}.sib-doc-grid .wide{grid-column:auto}}.sib-bl-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:14px 0 18px}.sib-bl-stat{padding:15px 17px;border:1px solid var(--ln);border-radius:12px;background:var(--sf);display:flex;flex-direction:column;gap:7px;min-width:0}.sib-bl-stat span{font-size:12px;color:var(--mu)}.sib-bl-stat b{font-size:20px;color:var(--tx);overflow-wrap:anywhere}.sib-bl-table-wrap{width:100%;overflow-x:auto;border:1px solid var(--ln);border-radius:12px;background:var(--sf)}.sib-bl-table{width:100%;border-collapse:collapse;min-width:900px}.sib-bl-table th,.sib-bl-table td{padding:12px 10px;text-align:left;border-bottom:1px solid var(--ln);vertical-align:middle;font-size:13px}.sib-bl-table thead th{font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:var(--mu);background:var(--bg);white-space:nowrap}.sib-bl-table tbody tr:hover{background:var(--bg)}.sib-bl-amount{font-weight:700;white-space:nowrap}.sib-bl-status{display:inline-flex;padding:5px 9px;border-radius:20px;font-size:11px;font-weight:700;white-space:nowrap;background:var(--bg);color:var(--mu)}.sib-bl-status.is-done{background:#e7f7ed;color:#167342}.sib-bl-status.is-cancelled{background:#fdeaea;color:#b42318}.sib-bl-status.is-pending{background:#fff4dc;color:#946200}.sib-bl-actions{display:flex;gap:5px;flex-wrap:wrap;min-width:245px}.sib-bl-actions button{font-size:11px;padding:7px 9px}.sib-bl-detail-head{display:flex;align-items:center;justify-content:space-between;gap:12px}.sib-bl-detail-meta{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:15px 0}.sib-bl-detail-meta>div{display:flex;flex-direction:column;gap:5px;padding:10px;border:1px solid var(--ln);border-radius:9px;min-width:0}.sib-bl-detail-meta small{color:var(--mu)}.sib-bl-detail-meta b{overflow-wrap:anywhere}
 

  /* Refonte complète de la page Bons de commande */
  #bc{max-width:1440px!important;margin:0 auto!important;padding:4px 0 28px}
  #bc .sib-bc-page{display:flex;flex-direction:column;gap:20px}
  #bc .sib-bc-hero{display:flex;align-items:center;justify-content:space-between;gap:20px;padding:24px 26px;border:1px solid var(--ln);border-radius:16px;background:linear-gradient(120deg,rgba(0,87,185,.10),rgba(255,120,0,.045)),var(--sf)}
  #bc .sib-bc-eyebrow{font-size:10px;font-weight:800;letter-spacing:.13em;color:#0057B9;margin-bottom:8px}
  #bc .sib-bc-hero h2{font-size:25px;line-height:1.2;margin:0;color:var(--tx)}
  #bc .sib-bc-hero p{margin:7px 0 0;color:var(--mu);font-size:13px}
  #bc .sib-bc-primary{white-space:nowrap;min-height:42px}
  #bc .sib-bc-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:13px;margin:0}
  #bc .sib-bc-stat{padding:16px 18px;border:1px solid var(--ln);border-radius:13px;background:var(--sf);min-width:0;display:flex;flex-direction:column;gap:5px}
  #bc .sib-bc-stat span{display:flex;align-items:center;gap:8px;font-size:12px;font-weight:600;color:var(--mu)}
  #bc .sib-bc-stat span i{font-style:normal;color:#0057B9;font-size:16px}
  #bc .sib-bc-stat b{font-size:23px;line-height:1.25;color:var(--tx);overflow-wrap:anywhere}
  #bc .sib-bc-stat small{font-size:11px;color:var(--mu)}
  #bc .sib-bc-workspace{border:1px solid var(--ln);border-radius:15px;background:var(--sf);overflow:hidden}
  #bc .sib-bc-toolbar{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:19px 20px;border-bottom:1px solid var(--ln)}
  #bc .sib-bc-toolbar h3{font-size:16px;margin:0;color:var(--tx)}
  #bc .sib-bc-toolbar p{font-size:12px;color:var(--mu);margin:5px 0 0}
  #bc .sib-bc-filters{display:flex;gap:9px;min-width:min(620px,65%)}
  #bc .sib-bc-filters input,#bc .sib-bc-filters select{min-height:40px;border:1px solid var(--ln);border-radius:9px;background:var(--bg);color:var(--tx);padding:8px 11px;min-width:0}
  #bc .sib-bc-filters input{flex:1}
  #bc .sib-bc-filters select{width:155px}
  #bc .sib-bc-table-wrap{border:0;border-radius:0;background:transparent;overflow-x:auto}
  #bc .sib-bc-table{width:100%;border-collapse:collapse;min-width:980px}
  #bc .sib-bc-table th,#bc .sib-bc-table td{padding:13px 12px;text-align:left;border-bottom:1px solid var(--ln);vertical-align:middle;font-size:12px}
  #bc .sib-bc-table thead th{font-size:10px;text-transform:uppercase;letter-spacing:.05em;color:var(--mu);background:var(--bg);white-space:nowrap}
  #bc .sib-bc-ref{color:#0057B9;font-size:12px}
  #bc .sib-bc-sub{display:block;margin-top:4px;color:var(--mu);font-size:10px}
  #bc .sib-bc-type,#bc .sib-bc-status{display:inline-flex;padding:5px 9px;border-radius:20px;font-size:10px;font-weight:700;white-space:nowrap;background:var(--bg);color:var(--mu)}
  #bc .sib-bc-type.is-client{background:rgba(0,87,185,.10);color:#0057B9}
  #bc .sib-bc-type.is-supplier{background:rgba(255,120,0,.12);color:#b65a00}
  #bc .sib-bc-status.is-done{background:#e7f7ed;color:#167342}
  #bc .sib-bc-status.is-cancelled{background:#fdeaea;color:#b42318}
  #bc .sib-bc-status.is-pending{background:#fff4dc;color:#946200}
  #bc .sib-bc-amount{font-weight:700;white-space:nowrap}
  #bc .sib-bc-actions{display:flex;gap:5px;flex-wrap:nowrap;min-width:0}
  #bc .sib-bc-actions button{font-size:11px;padding:7px 9px;white-space:nowrap}
  #bc .sib-bc-empty{text-align:center;padding:48px 18px}
  #bc .sib-bc-empty-icon{display:grid;place-items:center;width:54px;height:54px;margin:0 auto 13px;border-radius:15px;background:rgba(0,87,185,.09);color:#0057B9;font-size:25px}
  #bc .sib-bc-empty h3{font-size:16px;margin:0 0 7px}
  #bc .sib-bc-empty p{font-size:12px;color:var(--mu);margin:0 auto;max-width:420px}
  #bc #bcEditor{padding:18px}
  #bc #bcEditor .sib-doc-form{margin:0}
  @media(max-width:1000px){#bc .sib-bc-toolbar{align-items:stretch;flex-direction:column}#bc .sib-bc-filters{min-width:0;width:100%}}
  @media(max-width:900px){#bc .sib-bc-stats{grid-template-columns:repeat(2,minmax(0,1fr))}}
  @media(max-width:600px){#bc .sib-bc-hero{align-items:flex-start;flex-direction:column;padding:19px}#bc .sib-bc-hero h2{font-size:21px}#bc .sib-bc-primary{width:100%}#bc .sib-bc-stats{gap:8px}#bc .sib-bc-stat{padding:12px}#bc .sib-bc-stat b{font-size:18px}#bc .sib-bc-toolbar{padding:15px}#bc .sib-bc-filters{flex-direction:column}#bc .sib-bc-filters select{width:100%}#bc #bcEditor{padding:10px}}

  /* Refonte complète de la page Bons de livraison */
  #bl{max-width:1440px!important;margin:0 auto!important;padding:4px 0 28px}
  #bl .sib-bl-page{display:flex;flex-direction:column;gap:20px}
  #bl .sib-bl-hero{display:flex;align-items:center;justify-content:space-between;gap:20px;padding:24px 26px;border:1px solid var(--ln);border-radius:16px;background:linear-gradient(120deg,rgba(0,87,185,.10),rgba(255,120,0,.045)),var(--sf)}
  #bl .sib-bl-eyebrow{font-size:10px;font-weight:800;letter-spacing:.13em;color:#0057B9;margin-bottom:8px}
  #bl .sib-bl-hero h2{font-size:25px;line-height:1.2;margin:0;color:var(--tx)}
  #bl .sib-bl-hero p{margin:7px 0 0;color:var(--mu);font-size:13px}
  #bl .sib-bl-primary{white-space:nowrap;min-height:42px}
  #bl .sib-bl-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:13px;margin:0}
  #bl .sib-bl-stat{padding:16px 18px;border:1px solid var(--ln);border-radius:13px;background:var(--sf);min-width:0;gap:5px}
  #bl .sib-bl-stat span{display:flex;align-items:center;gap:8px;font-size:12px;font-weight:600;color:var(--mu)}
  #bl .sib-bl-stat span i{font-style:normal;color:#0057B9;font-size:16px}
  #bl .sib-bl-stat b{font-size:23px;line-height:1.25;color:var(--tx)}
  #bl .sib-bl-stat small{font-size:11px;color:var(--mu)}
  #bl .sib-bl-workspace{border:1px solid var(--ln);border-radius:15px;background:var(--sf);overflow:hidden}
  #bl .sib-bl-toolbar{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:19px 20px;border-bottom:1px solid var(--ln)}
  #bl .sib-bl-toolbar h3{font-size:16px;margin:0;color:var(--tx)}
  #bl .sib-bl-toolbar p{font-size:12px;color:var(--mu);margin:5px 0 0}
  #bl .sib-bl-filters{display:flex;gap:9px;min-width:min(520px,55%)}
  #bl .sib-bl-filters input,#bl .sib-bl-filters select{min-height:40px;border:1px solid var(--ln);border-radius:9px;background:var(--bg);color:var(--tx);padding:8px 11px;min-width:0}
  #bl .sib-bl-filters input{flex:1}
  #bl .sib-bl-filters select{width:175px}
  #bl .sib-bl-table-wrap{border:0;border-radius:0;background:transparent;overflow-x:auto}
  #bl .sib-bl-table{min-width:850px}
  #bl .sib-bl-table th{padding:13px 14px;background:var(--bg);font-size:10px;letter-spacing:.06em}
  #bl .sib-bl-table td{padding:14px;font-size:12px}
  #bl .sib-bl-ref{color:#0057B9;font-size:12px}
  #bl .sib-bl-sub{display:block;margin-top:4px;color:var(--mu);font-size:10px}
  #bl .sib-bl-actions{min-width:0;flex-wrap:nowrap}
  #bl .sib-bl-actions button{white-space:nowrap}
  #bl .sib-bl-empty{text-align:center;padding:48px 18px}
  #bl .sib-bl-empty-icon{display:grid;place-items:center;width:54px;height:54px;margin:0 auto 13px;border-radius:15px;background:rgba(0,87,185,.09);color:#0057B9;font-size:25px}
  #bl .sib-bl-empty h3{font-size:16px;margin:0 0 7px}
  #bl .sib-bl-empty p{font-size:12px;color:var(--mu);margin:0 auto 16px;max-width:420px}
  #bl #blEditor{padding:18px}
  #bl #blEditor .sib-doc-form{margin:0}
  @media(max-width:900px){#bl .sib-bl-stats{grid-template-columns:repeat(2,minmax(0,1fr))}#bl .sib-bl-toolbar{align-items:stretch;flex-direction:column}#bl .sib-bl-filters{min-width:0;width:100%}}
  @media(max-width:600px){#bl .sib-bl-hero{align-items:flex-start;flex-direction:column;padding:19px}#bl .sib-bl-hero h2{font-size:21px}#bl .sib-bl-primary{width:100%}#bl .sib-bl-stats{grid-template-columns:1fr 1fr;gap:8px}#bl .sib-bl-stat{padding:12px}#bl .sib-bl-stat b{font-size:18px}#bl .sib-bl-toolbar{padding:15px}#bl .sib-bl-filters{flex-direction:column}#bl .sib-bl-filters select{width:100%}#bl #blEditor{padding:10px}}
 
  /* Présentation des articles du bon de livraison */
  #blEditor .sib-lines-wrap{width:100%;min-width:0;margin-top:8px}
  #blEditor .sib-lines-title{padding:12px 14px;margin:0;background:var(--bg);border:1px solid var(--ln);border-bottom:0;border-radius:10px 10px 0 0}
  #blEditor .sib-lines-title label{font-size:14px;font-weight:700;color:var(--tx)}
  #blEditor .sib-lines-scroll{border:1px solid var(--ln);border-radius:0 0 10px 10px;background:var(--sf)}
  #blEditor .sib-lines-table{width:100%;min-width:720px;table-layout:fixed;border-collapse:separate;border-spacing:0}
  #blEditor .sib-lines-table th{padding:12px 10px;background:var(--bg);color:var(--mu);font-size:11px;font-weight:700;white-space:normal;line-height:1.3}
  #blEditor .sib-lines-table th:nth-child(1){width:38%}
  #blEditor .sib-lines-table th:nth-child(2){width:12%}
  #blEditor .sib-lines-table th:nth-child(3){width:20%}
  #blEditor .sib-lines-table th:nth-child(4){width:22%}
  #blEditor .sib-lines-table th:nth-child(5){width:8%}
  #blEditor .sib-lines-table td{padding:9px 8px;vertical-align:middle}
  #blEditor .sib-lines-table input{box-sizing:border-box;width:100%;min-width:0;height:42px;padding:9px 10px;font-size:13px}
  #blEditor .sib-lines-table .line-name{min-width:0}
  #blEditor .sib-lines-table .line-total{font-size:13px;font-weight:700;white-space:normal;overflow-wrap:anywhere}
  #blEditor .sib-lines-table tfoot th{padding:13px 10px;background:var(--bg);font-size:13px}
  #blEditor .sib-lines-table .line-remove{min-width:34px;height:34px;padding:4px}
  #blEditor .sib-bl-items-note{font-size:11px;color:var(--mu);padding:8px 12px}
  .sib-bl-detail .sib-lines-scroll{border:1px solid var(--ln);border-radius:10px;background:var(--sf)}
  .sib-bl-detail .sib-lines-table{width:100%;min-width:580px}
  .sib-bl-detail .sib-lines-table th{background:var(--bg);color:var(--mu);font-size:11px;text-transform:uppercase}
  .sib-bl-detail .sib-lines-table td,.sib-bl-detail .sib-lines-table th{padding:12px 10px}
  .sib-bl-detail .sib-lines-table tfoot th{background:var(--bg);font-size:13px}
  @media(max-width:700px){
    #blEditor .sib-lines-title{align-items:flex-start;flex-direction:column}
    #blEditor .sib-lines-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch}
    #blEditor .sib-lines-table{min-width:680px}
    .sib-bl-detail .sib-lines-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch}
  }@media(max-width:760px){.sib-bl-stats{grid-template-columns:1fr}.sib-bl-detail-meta{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:520px){.sib-bl-detail-meta{grid-template-columns:1fr}.sib-bl-detail-head{align-items:flex-start;flex-direction:column}}
  /* Le document PDF reste masqué dans l’interface et n’apparaît qu’à l’impression. */
  #sibDocPrint{display:none!important}
  @page sibA4{size:A4 portrait;margin:12mm}
  @media print{
    @page{size:A4 portrait;margin:12mm}
    html,body{width:100%!important;min-width:0!important;height:auto!important;min-height:0!important;margin:0!important;padding:0!important;overflow:visible!important;background:#fff!important;background-image:none!important;color:#111!important;color-scheme:light!important}
    body::before,body::after{display:none!important;content:none!important;background:none!important}
    body> *:not(#sibDocPrint){display:none!important}
    body *{visibility:hidden!important}
    #sibDocPrint,#sibDocPrint *{visibility:visible!important}
    #sibDocPrint,#sibDocPrint *{color:#111!important;background-color:transparent!important;background-image:none!important;box-shadow:none!important;text-shadow:none!important;color-scheme:light!important}
    #sibDocPrint table,#sibDocPrint tr,#sibDocPrint td{background:#fff!important}
    #sibDocPrint th{background:#f2f5fa!important}
    #sibDocPrint{
      display:block!important;position:absolute!important;left:0!important;top:0!important;
      box-sizing:border-box!important;width:100%!important;max-width:none!important;min-width:0!important;
      margin:0!important;padding:0!important;overflow:visible!important;transform:none!important;
      color:#111!important;background:#fff!important;font:10pt/1.4 Arial,sans-serif!important;
      zoom:.88!important;page-break-after:avoid!important;break-after:avoid-page!important;
      -webkit-print-color-adjust:exact;print-color-adjust:exact
    }
    #sibDocPrint .head{display:flex!important;align-items:center!important;justify-content:flex-start!important;gap:14px!important;width:100%!important;box-sizing:border-box!important;border-bottom:3px solid #0057B9!important;padding:0 0 10px!important;margin:0 0 18px!important;break-inside:avoid}
    #sibDocPrint .sib-official-print-logo{display:block!important;width:auto!important;max-width:180px!important;height:auto!important;max-height:68px!important;object-fit:contain!important;flex:0 0 auto!important}
    #sibDocPrint .sib-print-company{line-height:1.45!important;min-width:0!important}
    #sibDocPrint .sib-print-company b{font-size:12pt!important;color:#071A36!important}
    #sibDocPrint .sib-print-company span{font-size:8.5pt!important;color:#0057B9!important}
    #sibDocPrint .sib-print-company small{font-size:8pt!important;color:#333!important}
    #sibDocPrint h1{text-align:center!important;font-size:18pt!important;margin:20px 0 18px!important;color:#071A36!important;white-space:normal!important}
    #sibDocPrint p{display:block!important;width:100%!important;margin:8px 0!important;overflow-wrap:anywhere!important}
    #sibDocPrint p span[style*="float:right"]{float:right!important;display:inline-block!important;margin-left:12px!important}
    #sibDocPrint table{display:table!important;width:100%!important;min-width:100%!important;max-width:100%!important;table-layout:fixed!important;border-collapse:collapse!important;margin:16px 0!important;font-size:9pt!important}
    #sibDocPrint thead{display:table-header-group!important}
    #sibDocPrint tbody{display:table-row-group!important}
    #sibDocPrint tr{break-inside:avoid!important}
    #sibDocPrint th,#sibDocPrint td{display:table-cell!important;box-sizing:border-box!important;border:1px solid #bbb!important;padding:8px 7px!important;text-align:left!important;white-space:normal!important;word-break:normal!important;overflow-wrap:break-word!important;hyphens:none!important;vertical-align:middle!important}
    #sibDocPrint th{font-size:8pt!important;line-height:1.2!important;font-weight:700!important;background:#f2f5fa!important}
    #sibDocPrint th:nth-child(1),#sibDocPrint td:nth-child(1){width:7%!important;text-align:center!important}
    #sibDocPrint th:nth-child(2),#sibDocPrint td:nth-child(2){width:43%!important}
    #sibDocPrint th:nth-child(3),#sibDocPrint td:nth-child(3){width:10%!important;text-align:center!important}
    #sibDocPrint th:nth-child(4),#sibDocPrint td:nth-child(4){width:20%!important}
    #sibDocPrint th:nth-child(5),#sibDocPrint td:nth-child(5){width:20%!important}
    #sibDocPrint .sum{text-align:right!important;font-weight:bold!important;font-size:12pt!important;margin-top:14px!important;white-space:normal!important}
    #sibDocPrint .sign{display:flex!important;justify-content:space-between!important;gap:24px!important;margin-top:28px!important;break-inside:avoid!important;page-break-inside:avoid!important}
    #sibDocPrint .sign>div{width:50%!important;min-width:0!important}
    #sibDocPrint .foot{margin-top:14px!important;padding-top:8px!important;border-top:1px solid #bbb!important;text-align:center!important;font-size:8pt!important}
    #sibDocPrint h1,#sibDocPrint h2,#sibDocPrint h3,#sibDocPrint h4{font-weight:800!important}
    #sibDocPrint.sib-order-a4,#sibDocPrint.sib-delivery-a4{page:sibA4!important}
  }
  `;document.head.appendChild(style);
  renderOrders();renderDeliveries();
  const old=window.nav;if(!window.__sibOrdersNavWrapped&&typeof old==="function"){window.__sibOrdersNavWrapped=true;window.nav=function(v){old(v);if(v==="bc")renderOrders();if(v==="bl")renderDeliveries();};}
  if(typeof mk==="function")mk();
 }
 function head(id,title,desc,button){return '<div class="doc-head"><div><h2>'+title+'</h2><p>'+desc+'</p></div><button class="p" id="'+button+'">＋ Nouveau document</button></div><div class="sib-doc-tools"><input id="'+id+'Search" placeholder="Rechercher par référence, tiers ou statut…"><select id="'+id+'Filter"><option value="">Tous les statuts</option>'+["Brouillon","Envoyé","Confirmé","Partiellement livré","Livré","Annulé"].map(x=>'<option>'+x+'</option>').join("")+'</select></div><div id="'+id+'Editor" class="hide"></div><div id="'+id+'List"></div>';}
 function renderOrders(){
  const sec=$("bc");if(!sec)return;
  sec.innerHTML='<div class="sib-bc-page"><header class="sib-bc-hero"><div><div class="sib-bc-eyebrow">GESTION COMMERCIALE · ACHATS & VENTES</div><h2>Bons de commande</h2><p>Centralisez les commandes clients et fournisseurs, de leur création à leur livraison.</p></div><button class="p sib-bc-primary" id="bcNew">＋ Nouveau bon de commande</button></header><div id="bcStats" class="sib-bc-stats"></div><section class="sib-bc-workspace"><div class="sib-bc-toolbar"><div><h3>Registre des commandes</h3><p>Consultez et gérez les bons de commande enregistrés.</p></div><div class="sib-bc-filters"><input id="bcSearch" type="search" placeholder="⌕ Rechercher une référence, un tiers…"><select id="bcTypeFilter"><option value="">Tous les types</option><option value="client">Commandes clients</option><option value="fournisseur">Commandes fournisseurs</option></select><select id="bcFilter"><option value="">Tous les statuts</option>'+["Brouillon","Envoyé","Confirmé","Partiellement livré","Livré","Annulé"].map(x=>'<option>'+x+'</option>').join("")+'</select></div></div><div id="bcEditor" class="hide"></div><div id="bcList"></div></section></div>';
  $("bcNew").onclick=()=>orderEditor();$("bcSearch").oninput=orderList;$("bcFilter").onchange=orderList;$("bcTypeFilter").onchange=orderList;orderList();
 }
 function orderList(){
  const all=orders(),q=($("bcSearch")?.value||"").trim().toLowerCase(),f=$("bcFilter")?.value||"",type=$("bcTypeFilter")?.value||"";
  const rows=all.filter(x=>{const st=x.type==="client"?orderProgress(x).status:(x.status||"Brouillon");return (!f||st===f)&&(!type||x.type===type)&&[x.ref,x.party,st,x.type].some(v=>String(v||"").toLowerCase().includes(q));});
  const clients=all.filter(x=>x.type==="client").length,suppliers=all.filter(x=>x.type==="fournisseur").length,amount=all.reduce((s,x)=>s+total(x.lines||[]),0),stats=$("bcStats");
  if(stats)stats.innerHTML='<div class="sib-bc-stat"><span><i>▤</i> Bons enregistrés</span><b>'+all.length+'</b><small>Total des commandes</small></div><div class="sib-bc-stat"><span><i>♙</i> Commandes clients</span><b>'+clients+'</b><small>Demandes clients</small></div><div class="sib-bc-stat"><span><i>▣</i> Commandes fournisseurs</span><b>'+suppliers+'</b><small>Achats fournisseurs</small></div><div class="sib-bc-stat"><span><i>₣</i> Valeur totale</span><b>'+money(amount)+'</b><small>Cumul des commandes</small></div>';
  const list=$("bcList");if(!list)return;
  list.innerHTML=rows.length?'<div class="sib-bc-table-wrap"><table class="sib-bc-table"><thead><tr><th>Document</th><th>Type</th><th>Client / Fournisseur</th><th>Date commande</th><th>Date prévue</th><th>Montant</th><th>Statut</th><th>Actions</th></tr></thead><tbody>'+rows.map(x=>'<tr><td><strong class="sib-bc-ref">'+esc(x.ref)+'</strong><small class="sib-bc-sub">'+(x.lines||[]).length+' élément(s)</small></td><td><span class="sib-bc-type '+(x.type==="fournisseur"?"is-supplier":"is-client")+'">'+(x.type==="fournisseur"?"Fournisseur":"Client")+'</span></td><td><strong>'+esc(x.party)+'</strong></td><td>'+esc(x.date||"—")+'</td><td>'+esc(x.due||"—")+'</td><td class="sib-bc-amount">'+money(total(x.lines||[]))+'</td><td><span class="sib-bc-status '+((x.type==="client"?orderProgress(x).status:x.status)==="Livré"?"is-done":(x.type==="client"?orderProgress(x).status:x.status)==="Annulé"?"is-cancelled":"is-pending")+'">'+esc(x.type==="client"?orderProgress(x).status:(x.status||"Brouillon"))+'</span></td><td><div class="sib-bc-actions"><button class="s" data-edit="'+esc(x.id)+'">Modifier</button><button class="s" data-print="'+esc(x.id)+'">PDF</button><button class="s dg" data-del="'+esc(x.id)+'" title="Supprimer">✕</button></div></td></tr>').join("")+'</tbody></table></div>':'<div class="sib-bc-empty"><div class="sib-bc-empty-icon">▤</div><h3>'+(all.length?"Aucun résultat trouvé":"Aucun bon de commande pour le moment")+'</h3><p>'+(all.length?"Modifiez votre recherche ou vos filtres.":"Créez votre premier bon de commande pour suivre vos achats et vos ventes.")+'</p></div>';
  list.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>orderEditor(orders().find(x=>x.id===b.dataset.edit)));
  list.querySelectorAll("[data-print]").forEach(b=>b.onclick=()=>printDoc("order",orders().find(x=>x.id===b.dataset.print)));
  list.querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>removeDoc("order",b.dataset.del));
 }
 function orderEditor(d){d=d||{};const ed=$("bcEditor");ed.classList.remove("hide");ed.innerHTML='<div class="sib-doc-form"><h3>'+(d.id?"Modifier le bon de commande":"Nouveau bon de commande")+'</h3><div class="sib-doc-grid"><div><label>Type</label><select id="bcType"><option value="client" '+(d.type!=="fournisseur"?"selected":"")+'>Commande client</option><option value="fournisseur" '+(d.type==="fournisseur"?"selected":"")+'>Commande fournisseur</option></select></div><div><label>Référence</label><input id="bcRef" value="'+esc(d.ref||next("order",orders()))+'"></div><div><label>Client / Fournisseur</label><input id="bcParty" value="'+esc(d.party||"")+'" placeholder="Nom du client ou fournisseur"></div><div><label>Date de commande</label><input id="bcDate" type="date" value="'+esc(d.date||today())+'"></div><div><label>Date prévue</label><input id="bcDue" type="date" value="'+esc(d.due||"")+'"></div><div><label>Statut</label><select id="bcStatus">'+["Brouillon","Envoyé","Confirmé","Partiellement livré","Livré","Annulé"].map(x=>'<option '+((d.status||"Brouillon")===x?"selected":"")+'>'+x+'</option>').join("")+'</select></div>'+lineEditorHTML("bc",d.lines||[])+'<div class="wide"><label>Conditions / observations</label><textarea id="bcNotes">'+esc(d.notes||"")+'</textarea></div></div><div class="sib-doc-actions"><button class="p" id="bcSave">Enregistrer</button><button class="s" id="bcPrint">Aperçu / PDF</button><button class="s" id="bcCancel">Annuler</button></div></div>';
  bindLineEditor("bc",d.lines||[]);
  const read=()=>({id:d.id||uid("bc"),ref:$("bcRef").value.trim(),type:$("bcType").value,party:$("bcParty").value.trim(),date:$("bcDate").value,due:$("bcDue").value,status:$("bcStatus").value,lines:readLineRows("bc"),notes:$("bcNotes").value.trim(),updatedAt:new Date().toISOString()});
  $("bcSave").onclick=()=>{const x=read();if(!x.ref||!x.party||!x.lines.length)return toast("Renseignez la référence, le client/fournisseur et au moins un article valide (Désignation | Quantité | Prix).","wa");const i=orders().findIndex(z=>z.id===x.id);if(i<0)orders().unshift(x);else orders()[i]=x;save();ed.classList.add("hide");orderList();toast("Bon de commande enregistré.","ok");};
  $("bcPrint").onclick=()=>{const x=read();if(!x.party||!x.lines.length)return toast("Complétez le tiers et les articles avant l’impression.","wa");printDoc("order",x);};$("bcCancel").onclick=()=>ed.classList.add("hide");
 }
 function renderDeliveries(){
  const sec=$("bl");if(!sec)return;
  sec.innerHTML='<div class="sib-bl-page"><header class="sib-bl-hero"><div class="sib-bl-hero-copy"><div class="sib-bl-eyebrow">GESTION COMMERCIALE · VENTES</div><h2>Bons de livraison</h2><p>Créez, suivez et consultez les livraisons destinées à vos clients.</p></div><button class="p sib-bl-primary" id="blNew">＋ Nouveau bon de livraison</button></header><div id="blStats" class="sib-bl-stats"></div><section class="sib-bl-workspace"><div class="sib-bl-toolbar"><div><h3>Registre des livraisons</h3><p>Historique et suivi de tous les bons de livraison.</p></div><div class="sib-bl-filters"><input id="blSearch" type="search" placeholder="⌕ Rechercher une référence, un client…"><select id="blFilter"><option value="">Tous les statuts</option>'+["Brouillon","Envoyé","Confirmé","Partiellement livré","Livré","Annulé"].map(x=>'<option>'+x+'</option>').join("")+'</select></div></div><div id="blEditor" class="hide"></div><div id="blList"></div></section></div>';
  $("blNew").onclick=()=>deliveryEditor();
  $("blSearch").oninput=deliveryList;$("blFilter").onchange=deliveryList;
  deliveryList();
 }
 function deliveryList(){
  const all=deliveries(),q=($("blSearch")?.value||"").trim().toLowerCase(),f=$("blFilter")?.value||"";
  const rows=all.filter(x=>(!f||x.status===f)&&[x.ref,x.party,x.status,x.orderRef,x.date].some(v=>String(v||"").toLowerCase().includes(q)));
  const delivered=all.filter(x=>x.status==="Livré"),pending=all.filter(x=>!["Livré","Annulé"].includes(x.status));
  const amount=all.reduce((s,x)=>s+total(x.lines||[]),0),stats=$("blStats");
  if(stats)stats.innerHTML='<div class="sib-bl-stat"><span><i>▤</i> Bons enregistrés</span><b>'+all.length+'</b><small>Documents créés</small></div><div class="sib-bl-stat"><span><i>✓</i> Livraisons effectuées</span><b>'+delivered.length+'</b><small>Statut livré</small></div><div class="sib-bl-stat"><span><i>◷</i> En cours</span><b>'+pending.length+'</b><small>À suivre ou à finaliser</small></div><div class="sib-bl-stat"><span><i>₣</i> Valeur totale</span><b>'+money(amount)+'</b><small>Cumul des bons enregistrés</small></div>';
  const list=$("blList");if(!list)return;
  list.innerHTML=rows.length?'<div class="sib-bl-table-wrap"><table class="sib-bl-table"><thead><tr><th>Document</th><th>Client</th><th>Date</th><th>Commande liée</th><th>Montant</th><th>Statut</th><th>Actions</th></tr></thead><tbody>'+rows.map(x=>'<tr><td><strong class="sib-bl-ref">'+esc(x.ref)+'</strong><small class="sib-bl-sub">'+(x.lines||[]).length+' élément(s)</small></td><td><strong>'+esc(x.party)+'</strong></td><td>'+esc(x.date||"—")+'</td><td>'+esc(x.orderRef||"—")+'</td><td class="sib-bl-amount">'+money(total(x.lines||[]))+'</td><td><span class="sib-bl-status '+(x.status==="Livré"?"is-done":x.status==="Annulé"?"is-cancelled":"is-pending")+'">'+esc(x.status||"Brouillon")+'</span></td><td><div class="sib-bl-actions"><button class="s" data-view="'+esc(x.id)+'">Voir</button><button class="s" data-edit="'+esc(x.id)+'">Modifier</button><button class="s" data-print="'+esc(x.id)+'" title="Imprimer">PDF</button><button class="s dg" data-del="'+esc(x.id)+'" title="Supprimer">✕</button></div></td></tr>').join("")+'</tbody></table></div>':'<div class="sib-bl-empty"><div class="sib-bl-empty-icon">▤</div><h3>'+(all.length?"Aucun résultat trouvé":"Aucun bon de livraison pour le moment")+'</h3><p>'+(all.length?"Modifiez votre recherche ou le filtre de statut.":"Créez votre premier bon de livraison pour commencer le suivi des expéditions.")+'</p>'+'</div>';
  list.querySelectorAll("[data-view]").forEach(b=>b.onclick=()=>viewDelivery(deliveries().find(x=>x.id===b.dataset.view)));
  list.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>deliveryEditor(deliveries().find(x=>x.id===b.dataset.edit)));
  list.querySelectorAll("[data-print]").forEach(b=>b.onclick=()=>printDoc("delivery",deliveries().find(x=>x.id===b.dataset.print)));
  list.querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>removeDoc("delivery",b.dataset.del));
 }
 function viewDelivery(d){if(!d)return;const ed=$("blEditor");ed.classList.remove("hide");const lines=d.lines||[];ed.innerHTML='<div class="sib-doc-form sib-bl-detail"><div class="sib-bl-detail-head"><h3>Détail du bon de livraison</h3><button type="button" class="s" id="blViewClose">Fermer</button></div><div class="sib-bl-detail-meta"><div><small>Référence</small><b>'+esc(d.ref)+'</b></div><div><small>Client</small><b>'+esc(d.party)+'</b></div><div><small>Date de livraison</small><b>'+esc(d.date||"—")+'</b></div><div><small>Commande liée</small><b>'+esc(d.orderRef||"Aucune")+'</b></div><div><small>Statut</small><b>'+esc(d.status||"Brouillon")+'</b></div></div><div class="sib-lines-scroll"><table class="sib-lines-table"><thead><tr><th>Désignation</th><th>Quantité</th><th>Prix unitaire</th><th>Total</th></tr></thead><tbody>'+lines.map(x=>'<tr><td>'+esc(x.name)+'</td><td>'+esc(x.qty)+'</td><td>'+money(x.price)+'</td><td>'+money((Number(x.qty)||0)*(Number(x.price)||0))+'</td></tr>').join("")+'</tbody><tfoot><tr><th colspan="3">Total général</th><th>'+money(total(lines))+'</th></tr></tfoot></table></div>'+(d.notes?'<p><b>Observations :</b><br>'+esc(d.notes).replace(/\n/g,"<br>")+'</p>':"")+'<div class="sib-doc-actions"><button class="p" id="blViewPrint">Imprimer le bon</button><button class="s" id="blViewEdit">Modifier</button></div></div>';$("blViewClose").onclick=()=>ed.classList.add("hide");$("blViewPrint").onclick=()=>printDoc("delivery",d);$("blViewEdit").onclick=()=>deliveryEditor(d);ed.scrollIntoView({behavior:"smooth",block:"start"});}
 function deliveryEditor(d){d=d||{};const ed=$("blEditor");ed.classList.remove("hide");const opts=orders().filter(x=>x.type==="client"&&x.status!=="Annulé"&&(remainingLines(x,d.id).length||x.id===d.orderId)).map(x=>'<option value="'+esc(x.id)+'" '+(d.orderId===x.id?"selected":"")+'>'+esc(x.ref)+' — '+esc(x.party)+'</option>').join("");ed.innerHTML='<div class="sib-doc-form"><h3>'+(d.id?"Modifier le bon de livraison":"Nouveau bon de livraison")+'</h3><div class="sib-doc-grid"><div><label>Commande client liée (facultatif)</label><select id="blOrder"><option value="">Sans commande liée</option>'+opts+'</select></div><div><label>Référence</label><input id="blRef" value="'+esc(d.ref||next("delivery",deliveries()))+'"></div><div><label>Client</label><input id="blParty" value="'+esc(d.party||"")+'"></div><div><label>Date de livraison</label><input id="blDate" type="date" value="'+esc(d.date||today())+'"></div><div><label>Statut</label><select id="blStatus">'+["Brouillon","Envoyé","Confirmé","Partiellement livré","Livré","Annulé"].map(x=>'<option '+((d.status||"Brouillon")===x?"selected":"")+'>'+x+'</option>').join("")+'</select></div><div class="wide" id="blRemainingInfo"></div>'+lineEditorHTML("bl",d.lines||[])+'<div class="wide"><label>Observations / réserves</label><textarea id="blNotes">'+esc(d.notes||"")+'</textarea></div></div><div class="sib-doc-actions"><button class="p" id="blSave">Enregistrer</button><button class="s" id="blPrint">Aperçu / PDF</button><button class="s" id="blCancel">Annuler</button></div></div>';
  bindLineEditor("bl",d.lines||[]);
  const order=$("blOrder");const sync=()=>{const o=orders().find(x=>x.id===order.value);if(o){$("blParty").value=o.party;const lines=remainingLines(o,d.id),editorLines=d.id&&d.orderId===o.id?(d.lines||[]):lines,body=$("blLinesBody");if(body){body.innerHTML=(editorLines.length?editorLines:[{name:"",qty:1,price:0}]).map(lineRow).join("");refreshLineTotals("bl");}const info=$("blRemainingInfo");if(info)info.innerHTML='<div class="sib-bl-remaining"><b>Quantités encore à livrer</b><div>'+(lines.length?lines.map(l=>'<span>'+esc(l.name)+' : <strong>'+l.qty+'</strong></span>').join(" · "):"Toutes les quantités sont déjà livrées.")+'</div></div>';}};order.onchange=sync;if(order.value)sync();
  const read=()=>({id:d.id||uid("bl"),ref:$("blRef").value.trim(),orderId:order.value,orderRef:orders().find(x=>x.id===order.value)?.ref||"",party:$("blParty").value.trim(),date:$("blDate").value,status:$("blStatus").value,lines:readLineRows("bl"),notes:$("blNotes").value.trim(),updatedAt:new Date().toISOString()});
  $("blSave").onclick=()=>{const x=read();if(!x.ref||!x.party||!x.lines.length)return toast("Renseignez la référence, le client et au moins un article livré.","wa");if(x.orderId){const o=orders().find(z=>z.id===x.orderId);if(!o||o.status==="Annulé")return toast("Cette commande est introuvable ou annulée.","wa");const remaining=remainingLines(o,x.id);for(const line of x.lines){const available=remaining.find(l=>normName(l.name)===normName(line.name));if(!available||Number(line.qty)>Number(available.qty)+0.000001)return toast("Quantité invalide pour « "+line.name+" ». Quantité encore disponible : "+(available?available.qty:0)+".","wa");}}const i=deliveries().findIndex(z=>z.id===x.id);if(i<0)deliveries().unshift(x);else deliveries()[i]=x;refreshOrderStatuses();save();ed.classList.add("hide");deliveryList();toast("Bon de livraison enregistré.","ok");};
  $("blPrint").onclick=()=>{const x=read();if(!x.party||!x.lines.length)return toast("Complétez le client et les articles avant l’impression.","wa");printDoc("delivery",x);};$("blCancel").onclick=()=>ed.classList.add("hide");
 }
 function confirmDocumentDeletion(doc,type){
  return new Promise(resolve=>{
   const styleId="sib-delete-confirm-style";
   if(!document.getElementById(styleId)){
    const style=document.createElement("style");style.id=styleId;
    style.textContent=".sib-delete-overlay{position:fixed;inset:0;z-index:100000;display:grid;place-items:center;padding:20px;background:rgba(7,18,38,.68);backdrop-filter:blur(5px);animation:sibDeleteFade .16s ease}.sib-delete-dialog{width:min(440px,100%);background:var(--sf,#fff);color:var(--tx,#14213a);border:1px solid var(--ln,#e0e6f0);border-radius:18px;padding:24px;box-shadow:0 24px 70px rgba(0,0,0,.3);animation:sibDeleteIn .2s ease}.sib-delete-icon{width:46px;height:46px;display:grid;place-items:center;border-radius:14px;background:rgba(196,55,44,.12);color:#c4372c;font-size:23px;margin-bottom:15px}.sib-delete-dialog h3{margin:0 0 8px;font-size:19px;font-weight:800}.sib-delete-dialog p{margin:0;color:var(--mu,#62718a);line-height:1.55}.sib-delete-doc{display:block;margin-top:12px;padding:11px 12px;border:1px solid var(--ln,#e0e6f0);border-radius:10px;background:var(--bg,#f2f5fa);font-weight:700;overflow-wrap:anywhere}.sib-delete-warning{margin-top:13px!important;font-size:12px}.sib-delete-actions{display:flex;justify-content:flex-end;gap:10px;margin-top:22px}.sib-delete-actions button{min-height:42px;padding:9px 15px;border-radius:9px;font:inherit;font-weight:700;cursor:pointer}.sib-delete-cancel{background:var(--sf,#fff);color:var(--tx,#14213a);border:1px solid var(--ln,#cbd5e1)}.sib-delete-confirm{background:#b91c1c;color:#fff;border:1px solid #b91c1c}.sib-delete-confirm:hover{background:#991b1b}.sib-delete-actions button:focus-visible{outline:3px solid #ff7800;outline-offset:3px}@keyframes sibDeleteFade{from{opacity:0}to{opacity:1}}@keyframes sibDeleteIn{from{opacity:0;transform:translateY(8px) scale(.98)}to{opacity:1;transform:translateY(0) scale(1)}}@media(max-width:480px){.sib-delete-dialog{padding:20px}.sib-delete-actions{flex-direction:column-reverse}.sib-delete-actions button{width:100%}}";
    document.head.appendChild(style);
   }
   const overlay=document.createElement("div");overlay.className="sib-delete-overlay";
   const dialog=document.createElement("div");dialog.className="sib-delete-dialog";dialog.setAttribute("role","alertdialog");dialog.setAttribute("aria-modal","true");dialog.setAttribute("aria-labelledby","sib-delete-title");dialog.setAttribute("aria-describedby","sib-delete-description");
   const icon=document.createElement("div");icon.className="sib-delete-icon";icon.setAttribute("aria-hidden","true");icon.textContent="!";
   const title=document.createElement("h3");title.id="sib-delete-title";title.textContent="Confirmer la suppression";
   const desc=document.createElement("p");desc.id="sib-delete-description";desc.textContent="Voulez-vous vraiment supprimer définitivement ce document ?";
   const item=document.createElement("strong");item.className="sib-delete-doc";item.textContent=(type==="order"?"Bon de commande":"Bon de livraison")+" · "+(doc?.ref||"Document sans référence");
   const warning=document.createElement("p");warning.className="sib-delete-warning";warning.textContent="Cette action est irréversible. Le document sera retiré de la liste après confirmation.";
   const actions=document.createElement("div");actions.className="sib-delete-actions";
   const cancel=document.createElement("button");cancel.type="button";cancel.className="sib-delete-cancel";cancel.textContent="Annuler";
   const confirm=document.createElement("button");confirm.type="button";confirm.className="sib-delete-confirm";confirm.textContent="Confirmer la suppression";
   actions.append(cancel,confirm);dialog.append(icon,title,desc,item,warning,actions);overlay.appendChild(dialog);document.body.appendChild(overlay);
   let settled=false;
   const finish=value=>{if(settled)return;settled=true;document.removeEventListener("keydown",onKey);overlay.remove();resolve(value);};
   const onKey=e=>{if(e.key==="Escape"){e.preventDefault();finish(false);}if(e.key==="Tab"){const active=document.activeElement;if(e.shiftKey&&active===cancel){e.preventDefault();confirm.focus();}else if(!e.shiftKey&&active===confirm){e.preventDefault();cancel.focus();}}};
   cancel.addEventListener("click",()=>finish(false));confirm.addEventListener("click",()=>finish(true));overlay.addEventListener("click",e=>{if(e.target===overlay)finish(false);});
   document.addEventListener("keydown",onKey);cancel.focus();
  });
 }
 async function removeDoc(type,id){
  const doc=type==="order"?orders().find(x=>x.id===id):deliveries().find(x=>x.id===id);
  if(!doc)return;
  if(!await confirmDocumentDeletion(doc,type))return;
  if(type==="order"){S.orders=orders().filter(x=>x.id!==id);renderOrders();}
  else{S.deliveries=deliveries().filter(x=>x.id!==id);refreshOrderStatuses();renderDeliveries();}
  save();toast("Document supprimé.","ok");
 }
 function printDoc(type,d){
  if(!d)return;
  const isOrder=type==="order",label=isOrder?"BON DE COMMANDE":"BON DE LIVRAISON";
  const settings=window.S?.set||{},partyLabel=isOrder?(d.type==="fournisseur"?"Fournisseur":"Client"):"Client";
  const rows=(d.lines||[]).map((l,i)=>'<tr><td>'+(i+1)+'</td><td>'+esc(l.name)+'</td><td class="r">'+esc(l.qty)+'</td><td class="r">'+money(l.price)+'</td><td class="r">'+money(l.qty*l.price)+'</td></tr>').join("");
  const amount=total(d.lines||[]);
  const amountWords=typeof window.montantEnLettresAvecDevise==="function"?window.montantEnLettresAvecDevise(amount):"";
  const companyHead=typeof window.coHead==="function"?window.coHead():'<div class="sib-doc-head"><img src="'+new URL("/assets/sib-logo-print.webp",window.location.origin).href+'" alt="Logo SIB" style="display:block;height:52px;max-width:125px;object-fit:contain"><div><b>'+esc(settings.nom||"Soritech Innov Business")+'</b><br>'+[settings.adr,settings.ville,settings.pays,settings.tel,settings.mail,settings.web].filter(Boolean).map(esc).join(" · ")+'</div></div>';
  const footer='<footer class="doc-footer"><strong>'+esc(settings.nom||"Soritech Innov Business")+'</strong><br>'+[settings.adr,settings.ville,settings.pays,settings.tel,settings.mail,settings.web,settings.rccm?"RCCM : "+settings.rccm:"",settings.nif?"NIF : "+settings.nif:""].filter(Boolean).map(esc).join(" · ")+'<br><span>Merci pour votre confiance.</span></footer>';
  const html='<div class="box print-doc"><h2 style="text-align:center">'+label+' · '+esc(d.ref)+'</h2>'+companyHead+'<div class="row"><div><b>'+partyLabel+'</b><br>'+esc(d.party)+'</div><div><b>Date d’émission</b><br>'+esc(d.date||"—")+'</div><div><b>'+(isOrder?"Date prévue":"Date de livraison")+'</b><br>'+esc(d.due||"—")+'</div></div><hr><table><thead><tr><th>N°</th><th>Désignation</th><th class="r">Qté</th><th class="r">Prix unitaire</th><th class="r">Total</th></tr></thead><tbody>'+rows+'</tbody></table><div class="tot">Total : '+money(amount)+'</div>'+(amountWords?'<p><b>Arrêté le présent document à la somme de :</b><br>'+esc(amountWords)+'.</p>':'')+(d.notes?'<p><b>Conditions et notes :</b><br>'+esc(d.notes).replace(/\n/g,"<br>")+'</p>':'')+'<div class="a5-parties" style="display:flex;gap:18px;justify-content:space-between;margin-top:14px;padding:10px;border:1px solid #cbd5e1;border-radius:5px;font-size:10px;break-inside:avoid"><div style="flex:1"><b>Document établi par</b><br>'+esc(window.CU?.nom||"Utilisateur non identifié")+'<br><span>Poste : '+esc(typeof window.sibLoggedEmployeePoste==="function"?window.sibLoggedEmployeePoste():"")+'</span></div><div style="flex:1"><b>'+partyLabel+'</b><br>'+esc(d.party)+'<br><span>Contact / validation</span></div></div><div class="row signature-block" style="margin-top:34px;gap:24px;break-inside:avoid"><div style="flex:1;min-width:0;border:1px solid #cbd5e1;border-radius:6px;padding:10px;min-height:112px"><b>Émetteur</b><p style="margin:8px 0 4px">Nom et qualité :</p><div style="border-bottom:1px solid #64748b;height:18px"></div><p style="margin:8px 0 4px">Cachet et signature :</p><div style="height:42px"></div></div><div style="flex:1;min-width:0;border:1px solid #cbd5e1;border-radius:6px;padding:10px;min-height:112px"><b>'+ (isOrder?"Bon pour accord / confirmation":"Réception / validation")+'</b><p style="margin:8px 0 4px">Nom :</p><div style="border-bottom:1px solid #64748b;height:18px"></div><p style="margin:8px 0 4px">Date, signature et cachet :</p><div style="height:42px"></div></div></div>'+footer+'</div>';
  const host=document.createElement("div");host.innerHTML=html;const node=host.firstElementChild;
  if(typeof window.printSibDocument==="function"){window.printSibDocument(node,isOrder?"order":"delivery",(isOrder?"Bon_de_commande_":"Bon_de_livraison_")+String(d.ref||"SIB"));return;}
  toast("Le moteur d’impression SIB est indisponible. Actualisez l’application puis réessayez.","er");
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();