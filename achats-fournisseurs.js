/* SIB Gestion — Module Achats & Fournisseurs
 * Compatible avec l'état central SIB (S) et la sauvegarde Supabase existante.
 * Les réceptions alimentent le stock ; les règlements alimentent la trésorerie.
 */
(function () {
  "use strict";
  if (window.__sibPurchasesModuleLoaded) return;
  window.__sibPurchasesModuleLoaded = true;

  var $ = function (id) { return document.getElementById(id); };
  var root = function () { return $("fo"); };
  var esc = function (v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];
    });
  };
  var today = function () { return new Date().toISOString().slice(0, 10); };
  var money = function (v) { return (Number(v) || 0).toLocaleString("fr-FR") + " " + ((typeof S !== "undefined" && S.set && S.set.sym) || "GNF"); };
  var uid = function (p) { return p + "_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8); };
  var total = function (lines) { return (lines || []).reduce(function (a, x) { return a + (Number(x.qty) || 0) * (Number(x.price) || 0); }, 0); };
  var dateLabel = function (d) { return d ? new Date(d + "T00:00:00").toLocaleDateString("fr-FR") : "—"; };
  var toastMsg = function (m, t) { if (typeof toast === "function") toast(m, t || "ok"); else alert(m); };
  var ensure = function () {
    if (typeof S === "undefined" || !S || typeof S !== "object") return false;
    ["fo", "ac", "st", "e", "n", "purchaseOrders", "purchaseReceipts", "supplierInvoices", "supplierPayments"].forEach(function (k) {
      if (!Array.isArray(S[k])) S[k] = [];
    });
    S.fo.forEach(function (s, i) {
      if (!s || typeof s !== "object") S.fo[i] = {n:String(s || ""),t:"",active:true};
      if (!S.fo[i].id) S.fo[i].id = "sup_legacy_" + i + "_" + String(S.fo[i].n || "fournisseur").replace(/[^a-z0-9]/gi, "").slice(0, 12);
      if (S.fo[i].active == null) S.fo[i].active = true;
    });
    return true;
  };
  var saveState = function () {
    if (typeof save === "function") save();
  };
  var suppliers = function () { return S.fo; };
  var orders = function () { return S.purchaseOrders; };
  var receipts = function () { return S.purchaseReceipts; };
  var invoices = function () { return S.supplierInvoices; };
  var payments = function () { return S.supplierPayments; };
  var supplierById = function (id) { return suppliers().find(function (x) { return String(x.id) === String(id); }); };
  var invoicePaid = function (inv) {
    return payments().filter(function (p) { return String(p.invoiceId) === String(inv.id); })
      .reduce(function (a, p) { return a + (Number(p.amount) || 0); }, 0);
  };
  var invoiceDue = function (inv) { return Math.max(0, (Number(inv.amount) || 0) - invoicePaid(inv)); };
  var statusBadge = function (status) {
    var cls = status === "Payée" || status === "Réceptionné" ? "ok" : status === "En retard" ? "no" : "wa";
    return '<span class="bd ' + cls + '">' + esc(status) + '</span>';
  };
  var lineRow = function (line) {
    line = line || {};
    return '<tr class="sib-purchase-line"><td><input class="sp-name" placeholder="Désignation / article" value="' + esc(line.name || "") + '"></td>' +
      '<td><input class="sp-qty" type="number" min="0.01" step="0.01" value="' + esc(line.qty == null ? 1 : line.qty) + '"></td>' +
      '<td><input class="sp-price" type="number" min="0" step="1" value="' + esc(line.price == null ? 0 : line.price) + '"></td>' +
      '<td class="sp-line-total">0</td><td><button type="button" class="s dg sp-remove-line" title="Retirer">×</button></td></tr>';
  };
  var readLines = function (body) {
    return Array.prototype.slice.call(body ? body.querySelectorAll(".sib-purchase-line") : []).map(function (tr) {
      return {name:tr.querySelector(".sp-name").value.trim(), qty:Number(tr.querySelector(".sp-qty").value), price:Number(tr.querySelector(".sp-price").value)};
    }).filter(function (x) { return x.name && Number.isFinite(x.qty) && x.qty > 0 && Number.isFinite(x.price) && x.price >= 0; });
  };
  var refreshLines = function (body, totalNode) {
    if (!body) return;
    var sum = 0;
    Array.prototype.forEach.call(body.querySelectorAll(".sib-purchase-line"), function (tr) {
      var q = Number(tr.querySelector(".sp-qty").value) || 0;
      var p = Number(tr.querySelector(".sp-price").value) || 0;
      var v = q * p; sum += v;
      tr.querySelector(".sp-line-total").textContent = money(v);
    });
    if (totalNode) totalNode.textContent = money(sum);
  };
  var lineEditor = function (lines, prefix) {
    var rows = lines && lines.length ? lines : [{name:"",qty:1,price:0}];
    return '<div class="sib-purchase-lines"><div class="sib-purchase-line-head"><b>Articles / prestations</b><button type="button" class="s" data-sp-add-line="' + prefix + '">＋ Ajouter une ligne</button></div>' +
      '<div class="tw"><table><thead><tr><th>Désignation</th><th>Quantité</th><th>Prix unitaire</th><th>Total</th><th></th></tr></thead>' +
      '<tbody id="' + prefix + '-lines">' + rows.map(lineRow).join("") + '</tbody><tfoot><tr><th colspan="3">Total général</th><th id="' + prefix + '-total">0 GNF</th><th></th></tr></tfoot></table></div></div>';
  };
  var bindLineEditor = function (prefix) {
    var body = $(prefix + "-lines");
    if (!body) return;
    body.addEventListener("input", function () { refreshLines(body, $(prefix + "-total")); });
    body.addEventListener("click", function (e) {
      var b = e.target.closest(".sp-remove-line");
      if (!b) return;
      if (body.querySelectorAll(".sib-purchase-line").length > 1) b.closest("tr").remove();
      else {
        b.closest("tr").querySelector(".sp-name").value = "";
        b.closest("tr").querySelector(".sp-qty").value = "1";
        b.closest("tr").querySelector(".sp-price").value = "0";
      }
      refreshLines(body, $(prefix + "-total"));
    });
    refreshLines(body, $(prefix + "-total"));
  };
  var supplierOptions = function (selected) {
    return suppliers().filter(function (s) { return s && s.active !== false; }).map(function (s) {
      return '<option value="' + esc(s.id) + '" ' + (String(s.id) === String(selected) ? "selected" : "") + '>' + esc(s.n) + '</option>';
    }).join("");
  };
  var accountOptions = function (selected) {
    var list = Array.isArray(window.AC) ? AC : ["Caisse", "Banque", "Mobile Money"];
    return list.map(function (a) { return '<option ' + (a === selected ? "selected" : "") + '>' + esc(a) + '</option>'; }).join("");
  };
  var orderStatus = function (o) {
    var related = receipts().filter(function (r) { return String(r.orderId) === String(o.id); });
    var anyReceived = false;
    var allReceived = (o.lines || []).length > 0 && (o.lines || []).every(function (line, index) {
      var received = related.reduce(function (sum, receipt) {
        return sum + (receipt.lines || []).filter(function (item) {
          if (item.orderLineIndex != null) return Number(item.orderLineIndex) === index;
          return String(item.name || "").trim().toLowerCase() === String(line.name || "").trim().toLowerCase();
        }).reduce(function (qty, item) { return qty + (Number(item.qty) || 0); }, 0);
      }, 0);
      if (received > 0) anyReceived = true;
      return received >= Number(line.qty || 0);
    });
    if (allReceived) return "Réceptionné";
    if (anyReceived) return "Partiellement reçu";
    return o.status || "Brouillon";
  };
  var render = function () {
    if (!ensure() || !root()) return;
    var supplierRows = suppliers().map(function (s, i) {
      return '<tr><td>' + (i + 1) + '</td><td><b>' + esc(s.n || "") + '</b></td><td>' + esc(s.t || "—") + '</td><td>' + esc(s.mail || "—") + '</td><td>' + esc(s.adr || "—") + '</td><td>' + (s.active === false ? statusBadge("Désactivé") : statusBadge("Actif")) + '</td><td><button class="s" data-sp-supplier-toggle="' + esc(s.id) + '">' + (s.active === false ? "Activer" : "Désactiver") + '</button></td></tr>';
    }).join("");
    var orderRows = orders().slice().reverse().map(function (o, i) {
      var st = orderStatus(o);
      return '<tr><td>' + (orders().length - i) + '</td><td><b>' + esc(o.ref) + '</b></td><td>' + esc(o.supplierName) + '</td><td>' + dateLabel(o.date) + '</td><td>' + dateLabel(o.expectedDate) + '</td><td class="r">' + money(total(o.lines)) + '</td><td>' + statusBadge(st) + '</td><td class="sib-purchase-actions"><button class="s" data-sp-receive="' + esc(o.id) + '">Réceptionner</button> <button class="s" data-sp-invoice-from-order="' + esc(o.id) + '">Facture</button> <button type="button" class="s" data-sp-print-order="' + esc(o.id) + '">PDF</button></td></tr>';
    }).join("");
    var receiptRows = receipts().slice().reverse().map(function (r, i) {
      return '<tr><td>' + (receipts().length - i) + '</td><td><b>' + esc(r.ref) + '</b></td><td>' + esc(r.supplierName) + '</td><td>' + esc(r.orderRef || "Sans commande") + '</td><td>' + dateLabel(r.date) + '</td><td>' + (r.lines || []).map(function (l) { return esc(l.name) + " × " + esc(l.qty); }).join("<br>") + '</td><td class="sib-purchase-actions"><button type="button" class="s" data-sp-print-receipt="' + esc(r.id) + '">PDF</button></td></tr>';
    }).join("");
    var invoiceRows = invoices().slice().reverse().map(function (inv, i) {
      var due = invoiceDue(inv), st = due <= 0 ? "Payée" : (inv.dueDate && inv.dueDate < today() ? "En retard" : "À payer");
      return '<tr><td>' + (invoices().length - i) + '</td><td><b>' + esc(inv.ref) + '</b></td><td>' + esc(inv.supplierName) + '</td><td>' + dateLabel(inv.date) + '</td><td>' + dateLabel(inv.dueDate) + '</td><td class="r">' + money(inv.amount) + '</td><td class="r">' + money(invoicePaid(inv)) + '</td><td class="r"><b>' + money(due) + '</b></td><td>' + statusBadge(st) + '</td><td class="sib-purchase-actions">' + (due > 0 ? '<button class="s" data-sp-pay="' + esc(inv.id) + '">Régler</button>' : '') + ' <button type="button" class="s" data-sp-print-invoice="' + esc(inv.id) + '">PDF</button></td></tr>';
    }).join("");
    var unpaid = invoices().reduce(function (a, inv) { return a + invoiceDue(inv); }, 0);
    var overdue = invoices().filter(function (inv) { return invoiceDue(inv) > 0 && inv.dueDate && inv.dueDate < today(); }).reduce(function (a, inv) { return a + invoiceDue(inv); }, 0);
    var monthOrders = orders().filter(function (o) { return String(o.date || "").slice(0, 7) === today().slice(0, 7); });
    root().innerHTML =
      '<div class="sib-purchase-top"><div><h2>Achats & fournisseurs</h2><p>Suivez les fournisseurs, commandes, réceptions, factures et règlements. Les réceptions mettent à jour le stock et les paiements alimentent la caisse ou la banque.</p></div></div>' + '<div class="box sib-purchase-workflow"><h3>Parcours recommandé d’un achat</h3><p><b>1. Fournisseur</b> → <b>2. Commande fournisseur (BCF)</b> → <b>3. Livraison fournisseur (BL)</b> → <b>4. Réception SIB (BR)</b> → <b>5. Facture</b> → <b>6. Règlement</b>.</p><small>Le BL est le document remis par le fournisseur. Le BR est le contrôle effectué par SIB ; seule la validation du BR augmente le stock.</small></div>' +
      '<div class="sib-purchase-kpis"><div class="k"><span>Fournisseurs actifs</span><b>' + suppliers().filter(function (s) { return s.active !== false; }).length + '</b></div><div class="k"><span>Commandes ce mois</span><b>' + monthOrders.length + '</b></div><div class="k"><span>Dettes fournisseurs</span><b>' + money(unpaid) + '</b></div><div class="k"><span>Échéances dépassées</span><b class="out">' + money(overdue) + '</b></div></div>' +
      '<div class="sib-purchase-tabs"><button type="button" class="s on" data-sp-tab="suppliers">Fournisseurs</button><button type="button" class="s" data-sp-tab="orders">Commandes</button><button type="button" class="s" data-sp-tab="receipts">Réceptions</button><button type="button" class="s" data-sp-tab="invoices">Factures & règlements</button></div>' +
      '<section class="sib-purchase-pane" data-sp-pane="suppliers"><div class="box"><h3>Ajouter un fournisseur</h3><div class="sib-purchase-form"><div><label>Raison sociale / nom</label><input id="sp-s-name" placeholder="Nom du fournisseur"></div><div><label>Téléphone</label><input id="sp-s-phone" placeholder="Téléphone"></div><div><label>E-mail</label><input id="sp-s-mail" type="email" placeholder="Adresse e-mail"></div><div><label>Adresse</label><input id="sp-s-address" placeholder="Adresse"></div><div><label>NIF / RCCM</label><input id="sp-s-tax" placeholder="Identifiant fiscal / RCCM"></div></div><button type="button" class="p" id="sp-s-save">Enregistrer le fournisseur</button></div><div class="box"><h3>Répertoire fournisseurs</h3><div class="tw"><table><thead><tr><th>N°</th><th>Fournisseur</th><th>Téléphone</th><th>E-mail</th><th>Adresse</th><th>État</th><th>Action</th></tr></thead><tbody>' + (supplierRows || '<tr><td colspan="7">Aucun fournisseur enregistré.</td></tr>') + '</tbody></table></div></div></section>' +
      '<section class="sib-purchase-pane hide" data-sp-pane="orders"><div class="box"><h3>Créer une commande fournisseur</h3><div class="sib-purchase-form"><div><label>Fournisseur</label><select id="sp-o-supplier"><option value="">Choisir un fournisseur</option>' + supplierOptions() + '</select></div><div><label>Date de commande</label><input id="sp-o-date" type="date" value="' + today() + '"></div><div><label>Livraison prévue</label><input id="sp-o-expected" type="date"></div><div><label>Référence</label><input id="sp-o-ref" value="' + esc(nextReference("BCF", orders())) + '"></div></div>' + lineEditor([], "sp-o") + '<div class="sib-purchase-form"><div class="wide"><label>Observations / conditions</label><input id="sp-o-notes" placeholder="Conditions de livraison, délai, etc."></div></div><button type="button" class="p" id="sp-o-save">Enregistrer la commande</button></div><div class="box"><h3>Historique des commandes</h3><div class="tw"><table><thead><tr><th>N°</th><th>Référence</th><th>Fournisseur</th><th>Commande</th><th>Prévue</th><th class="r">Montant</th><th>État</th><th>Actions</th></tr></thead><tbody>' + (orderRows || '<tr><td colspan="8">Aucune commande fournisseur.</td></tr>') + '</tbody></table></div></div></section>' +
      '<section class="sib-purchase-pane hide" data-sp-pane="receipts"><div class="box"><h3>Réceptionner une commande</h3><div class="sib-purchase-form"><div><label>Commande fournisseur</label><select id="sp-r-order"><option value="">Choisir une commande</option>' + orders().map(function (o) { return '<option value="' + esc(o.id) + '">' + esc(o.ref + " — " + o.supplierName) + '</option>'; }).join("") + '</select></div><div><label>Date de réception</label><input id="sp-r-date" type="date" value="' + today() + '"></div><div><label>Référence réception</label><input id="sp-r-ref" value="' + esc(nextReference("BR", receipts())) + '"></div></div><div id="sp-r-lines" class="tw"><p class="sib-purchase-muted">Sélectionnez une commande pour afficher les quantités à réceptionner.</p></div><button type="button" class="p" id="sp-r-save">Valider la réception et mettre à jour le stock</button></div><div class="box"><h3>Historique des réceptions</h3><div class="tw"><table><thead><tr><th>N°</th><th>Référence</th><th>Fournisseur</th><th>Commande liée</th><th>Date</th><th>Articles reçus</th><th>Document</th></tr></thead><tbody>' + (receiptRows || '<tr><td colspan="7">Aucune réception enregistrée.</td></tr>') + '</tbody></table></div></div></section>' +
      '<section class="sib-purchase-pane hide" data-sp-pane="invoices"><div class="box"><h3>Enregistrer une facture fournisseur</h3><div class="sib-purchase-form"><div><label>Fournisseur</label><select id="sp-i-supplier"><option value="">Choisir un fournisseur</option>' + supplierOptions() + '</select></div><div><label>Commande liée (facultatif)</label><select id="sp-i-order"><option value="">Sans commande liée</option>' + orders().map(function (o) { return '<option value="' + esc(o.id) + '">' + esc(o.ref + " — " + o.supplierName) + '</option>'; }).join("") + '</select></div><div><label>Référence facture fournisseur</label><input id="sp-i-ref" placeholder="N° de facture fournisseur"></div><div><label>Date facture</label><input id="sp-i-date" type="date" value="' + today() + '"></div><div><label>Échéance</label><input id="sp-i-due" type="date"></div><div><label>Montant total (' + esc((S.set && S.set.sym) || "GNF") + ')</label><input id="sp-i-amount" type="number" min="1" step="1"></div></div><button type="button" class="p" id="sp-i-save">Enregistrer la facture</button></div><div class="box"><h3>Factures fournisseurs et dettes</h3><div class="tw"><table><thead><tr><th>N°</th><th>Référence</th><th>Fournisseur</th><th>Date</th><th>Échéance</th><th class="r">Montant</th><th class="r">Payé</th><th class="r">Reste dû</th><th>État</th><th>Actions</th></tr></thead><tbody>' + (invoiceRows || '<tr><td colspan="10">Aucune facture fournisseur.</td></tr>') + '</tbody></table></div></div><div class="box"><h3>Règlements fournisseurs</h3><div class="tw"><table><thead><tr><th>Date</th><th>Facture</th><th>Fournisseur</th><th>Compte</th><th class="r">Montant</th><th>Référence</th></tr></thead><tbody>' + (payments().slice().reverse().map(function (p) { return '<tr><td>' + dateLabel(p.date) + '</td><td>' + esc(p.invoiceRef) + '</td><td>' + esc(p.supplierName) + '</td><td>' + esc(p.account) + '</td><td class="r">' + money(p.amount) + '</td><td>' + esc(p.reference || "—") + '</td></tr>'; }).join("") || '<tr><td colspan="6">Aucun règlement enregistré.</td></tr>') + '</tbody></table></div></div></section>';
    root().insertAdjacentHTML("beforeend", '<div class="box"><h3>Achats enregistrés avant cette mise à jour</h3><p class="sib-purchase-muted">Historique conservé des achats saisis dans l’ancienne version du module.</p><div class="tw"><table><thead><tr><th>N°</th><th>Date</th><th>Fournisseur</th><th>Article</th><th>Quantité</th><th class="r">Total</th></tr></thead><tbody>' +
      (S.ac.slice().reverse().map(function (a, i) { return '<tr><td>' + (S.ac.length - i) + '</td><td>' + dateLabel(a.d) + '</td><td>' + esc(a.fo) + '</td><td>' + esc(a.art) + '</td><td>' + esc(a.q) + '</td><td class="r">' + money(a.m) + '</td></tr>'; }).join("") || '<tr><td colspan="6">Aucun ancien achat enregistré.</td></tr>') +
      '</tbody></table></div></div>');
    bindLineEditor("sp-o");
    root().querySelectorAll("[data-sp-add-line]").forEach(function (b) {
      b.onclick = function () {
        var body = $(b.dataset.spAddLine + "-lines");
        if (!body) return;
        body.insertAdjacentHTML("beforeend", lineRow({name:"",qty:1,price:0}));
        refreshLines(body, $(b.dataset.spAddLine + "-total"));
      };
    });
    root().querySelectorAll("[data-sp-tab]").forEach(function (b) {
      b.onclick = function () {
        root().querySelectorAll("[data-sp-tab]").forEach(function (x) { x.classList.toggle("on", x === b); });
        root().querySelectorAll("[data-sp-pane]").forEach(function (p) { p.classList.toggle("hide", p.dataset.spPane !== b.dataset.spTab); });
      };
    });
    bindEvents();
  };
  var nextReference = function (prefix, list) {
    var year = new Date().getFullYear();
    var n = list.filter(function (x) { return String(x.ref || "").indexOf(prefix + "/" + year + "/") === 0; }).length + 1;
    return "SIB/" + prefix + "/" + year + "/" + String(n).padStart(4, "0");
  };
  var bindEvents = function () {
    var r = root(); if (!r) return;
    var supplierSave = $("sp-s-save");
    if (supplierSave) supplierSave.onclick = function () {
      var name = $("sp-s-name").value.trim();
      if (!name) return toastMsg("Le nom du fournisseur est obligatoire.", "wa");
      if (suppliers().some(function (s) { return String(s.n).toLowerCase() === name.toLowerCase(); })) return toastMsg("Ce fournisseur existe déjà.", "wa");
      suppliers().push({id:uid("sup"),n:name,t:$("sp-s-phone").value.trim(),mail:$("sp-s-mail").value.trim(),adr:$("sp-s-address").value.trim(),tax:$("sp-s-tax").value.trim(),active:true,createdAt:new Date().toISOString()});
      saveState(); render(); toastMsg("Fournisseur enregistré.");
    };
    var orderSave = $("sp-o-save");
    if (orderSave) orderSave.onclick = function () {
      var supplier = supplierById($("sp-o-supplier").value), lines = readLines($("sp-o-lines"));
      if (!supplier) return toastMsg("Choisissez un fournisseur.", "wa");
      if (!lines.length) return toastMsg("Ajoutez au moins un article avec une quantité et un prix valides.", "wa");
      var ref = $("sp-o-ref").value.trim();
      if (!ref || orders().some(function (o) { return o.ref === ref; })) return toastMsg("La référence est obligatoire et doit être unique.", "wa");
      orders().push({id:uid("po"),ref:ref,supplierId:supplier.id,supplierName:supplier.n,date:$("sp-o-date").value || today(),expectedDate:$("sp-o-expected").value,notes:$("sp-o-notes").value.trim(),lines:lines,status:"Envoyée",createdAt:new Date().toISOString()});
      if (typeof lg === "function") lg("Commande fournisseur créée : " + ref + " · " + supplier.n + " · " + money(total(lines)));
      saveState(); render(); toastMsg("Commande fournisseur enregistrée.");
    };
    var invoiceSupplierSelect = $("sp-i-supplier"), invoiceOrderSelect = $("sp-i-order");
    if (invoiceSupplierSelect && invoiceOrderSelect) {
      invoiceSupplierSelect.onchange = function () {
        var supplierId = invoiceSupplierSelect.value;
        var options = '<option value="">Sans commande liée</option>' + orders().filter(function (o) { return !supplierId || String(o.supplierId) === String(supplierId); }).map(function (o) { return '<option value="' + esc(o.id) + '">' + esc(o.ref + " — " + o.supplierName) + '</option>'; }).join("");
        invoiceOrderSelect.innerHTML = options;
      };
    }
    var orderSelect = $("sp-r-order");
    if (orderSelect) orderSelect.onchange = function () {
      var o = orders().find(function (x) { return String(x.id) === String(orderSelect.value); });
      var box = $("sp-r-lines");
      if (!o || !box) { if (box) box.innerHTML = '<p class="sib-purchase-muted">Sélectionnez une commande.</p>'; return; }
      var rows = (o.lines || []).map(function (l, i) {
        var already = receipts().filter(function (rec) { return String(rec.orderId) === String(o.id); })
          .reduce(function (sum, rec) { return sum + (rec.lines || []).filter(function (x) { return x.orderLineIndex === i; }).reduce(function (a, x) { return a + Number(x.qty || 0); }, 0); }, 0);
        var remaining = Math.max(0, Number(l.qty) - already);
        return '<tr data-order-line="' + i + '"><td>' + esc(l.name) + '</td><td>' + esc(l.qty) + '</td><td>' + esc(already) + '</td><td><input class="sp-receive-qty" type="number" min="0" max="' + remaining + '" step="0.01" value="' + remaining + '"></td></tr>';
      }).join("");
      box.innerHTML = '<table><thead><tr><th>Article</th><th>Commandé</th><th>Déjà reçu</th><th>À réceptionner</th></tr></thead><tbody>' + rows + '</tbody></table>';
    };
    var receiptSave = $("sp-r-save");
    if (receiptSave) receiptSave.onclick = function () {
      var o = orders().find(function (x) { return String(x.id) === String($("sp-r-order").value); });
      if (!o) return toastMsg("Choisissez une commande fournisseur.", "wa");
      var ref = $("sp-r-ref").value.trim();
      if (!ref || receipts().some(function (x) { return x.ref === ref; })) return toastMsg("La référence de réception est obligatoire et unique.", "wa");
      var lines = [];
      var invalidLine = false;
      Array.prototype.forEach.call(($("sp-r-lines") || document).querySelectorAll("tr[data-order-line]"), function (tr) {
        var i = Number(tr.dataset.orderLine), input = tr.querySelector(".sp-receive-qty");
        var raw = input ? input.value.trim() : "", qty = raw === "" ? 0 : Number(raw), source = o.lines[i];
        if (!source || !Number.isInteger(i) || i < 0 || i >= o.lines.length || !Number.isFinite(qty) || qty < 0) {
          invalidLine = true; return;
        }
        if (qty > 0) lines.push({name:source.name,qty:qty,price:Number(source.price)||0,orderLineIndex:i});
      });
      if (invalidLine) return toastMsg("Une quantité de réception est invalide. Vérifiez les lignes saisies.", "wa");
      if (!lines.length) return toastMsg("Saisissez au moins une quantité à réceptionner.", "wa");
      for (var j = 0; j < lines.length; j++) {
        var l = lines[j];
        var already = receipts().filter(function (rec) { return String(rec.orderId) === String(o.id); })
          .reduce(function (sum, rec) { return sum + (rec.lines || []).filter(function (x) { return Number(x.orderLineIndex) === l.orderLineIndex; }).reduce(function (a, x) { return a + Number(x.qty || 0); }, 0); }, 0);
        var ordered = Number(o.lines[l.orderLineIndex].qty) || 0;
        var remaining = Math.max(0, ordered - already);
        if (!Number.isFinite(l.qty) || l.qty <= 0 || l.qty > remaining) return toastMsg("La quantité réceptionnée dépasse le reliquat disponible pour « " + l.name + " ». Quantité restante : " + remaining + ".", "wa");
      }
      lines.forEach(function (l) {
        var stock = S.st.find(function (x) { return String(x.n || "").toLowerCase() === l.name.toLowerCase(); });
        if (!stock) { stock = {n:l.name,q:0,s:0}; S.st.push(stock); }
        stock.q = (Number(stock.q) || 0) + l.qty;
      });
      receipts().push({id:uid("receipt"),ref:ref,orderId:o.id,orderRef:o.ref,supplierId:o.supplierId,supplierName:o.supplierName,date:$("sp-r-date").value || today(),lines:lines,createdAt:new Date().toISOString()});
      if (typeof lg === "function") {
        lines.forEach(function (line) {
          lg("Réception fournisseur " + ref + " · " + line.name + " : +" + line.qty + " unité(s) · " + o.supplierName);
        });
      }
      saveState(); render(); toastMsg("Réception enregistrée : le stock et le journal d’activité ont été mis à jour.");
    };
    var invoiceSave = $("sp-i-save");
    if (invoiceSave) invoiceSave.onclick = function () {
      var supplier = supplierById($("sp-i-supplier").value), orderId = $("sp-i-order").value;
      var order = orders().find(function (x) { return String(x.id) === String(orderId); });
      var ref = $("sp-i-ref").value.trim(), amount = Number($("sp-i-amount").value);
      if (!supplier) return toastMsg("Choisissez le fournisseur de la facture.", "wa");
      if (!ref || invoices().some(function (x) { return x.ref === ref; })) return toastMsg("La référence de facture est obligatoire et unique.", "wa");
      if (!Number.isFinite(amount) || amount <= 0) return toastMsg("Le montant de la facture doit être positif.", "wa");
      if (order && String(order.supplierId) !== String(supplier.id)) return toastMsg("Le fournisseur ne correspond pas à la commande sélectionnée.", "wa");
      if (order && !receipts().some(function (rec) { return String(rec.orderId) === String(order.id); })) return toastMsg("Enregistrez d’abord le bon de réception SIB (BR) de cette commande avant sa facture.", "wa");
      invoices().push({id:uid("inv"),ref:ref,supplierId:supplier.id,supplierName:supplier.n,orderId:order ? order.id : "",orderRef:order ? order.ref : "",date:$("sp-i-date").value || today(),dueDate:$("sp-i-due").value,amount:Math.round(amount),status:"À payer",createdAt:new Date().toISOString()});
      if (typeof lg === "function") lg("Facture fournisseur enregistrée : " + ref + " · " + supplier.n + " · " + money(amount));
      saveState(); render(); toastMsg("Facture fournisseur enregistrée.");
    };
    r.querySelectorAll("[data-sp-supplier-toggle]").forEach(function (b) {
      b.onclick = function () {
        var s = supplierById(b.dataset.spSupplierToggle); if (!s) return;
        s.active = s.active === false; saveState(); render(); toastMsg(s.active ? "Fournisseur activé." : "Fournisseur désactivé.");
      };
    });
    r.querySelectorAll("[data-sp-receive]").forEach(function (b) {
      b.onclick = function () {
        var tab = r.querySelector('[data-sp-tab="receipts"]'); if (tab) tab.click();
        if ($("sp-r-order")) { $("sp-r-order").value = b.dataset.spReceive; $("sp-r-order").onchange(); }
      };
    });
    r.querySelectorAll("[data-sp-invoice-from-order]").forEach(function (b) {
      b.onclick = function () {
        var o = orders().find(function (x) { return String(x.id) === String(b.dataset.spInvoiceFromOrder); });
        var tab = r.querySelector('[data-sp-tab="invoices"]'); if (tab) tab.click();
        if (o && $("sp-i-supplier")) {
          $("sp-i-supplier").value = o.supplierId;
          $("sp-i-order").value = o.id;
          $("sp-i-ref").value = "FAC-FO-" + String(Date.now()).slice(-7);
          $("sp-i-amount").value = total(o.lines);
        }
      };
    });
    r.querySelectorAll("[data-sp-pay]").forEach(function (b) {
      b.onclick = function () { openPaymentForm(b.dataset.spPay); };
    });
    r.querySelectorAll("[data-sp-print-order]").forEach(function (b) {
      b.onclick = function (event) {
        if (event) { event.preventDefault(); event.stopImmediatePropagation(); }
        var o = orders().find(function (x) { return String(x.id) === String(b.dataset.spPrintOrder); });
        if (o) printDocument("Commande fournisseur", o.ref, o.supplierName, o.date, o.lines, total(o.lines), o.notes);
      };
    });
    r.querySelectorAll("[data-sp-print-receipt]").forEach(function (b) {
      b.onclick = function (event) {
        if (event) { event.preventDefault(); event.stopImmediatePropagation(); }
        var x = receipts().find(function (z) { return String(z.id) === String(b.dataset.spPrintReceipt); });
        if (x) printDocument("Bon de réception fournisseur", x.ref, x.supplierName, x.date, x.lines, total(x.lines), x.orderRef ? "Commande liée : " + x.orderRef : "");
      };
    });
    r.querySelectorAll("[data-sp-print-invoice]").forEach(function (b) {
      b.onclick = function (event) {
        if (event) { event.preventDefault(); event.stopImmediatePropagation(); }
        var x = invoices().find(function (z) { return String(z.id) === String(b.dataset.spPrintInvoice); });
        if (x) printDocument("Facture fournisseur", x.ref, x.supplierName, x.date, [{name:"Facture fournisseur",qty:1,price:x.amount}], x.amount, "Échéance : " + (x.dueDate || "Non précisée"));
      };
    });
  };
  var openPaymentForm = function (id) {
    var inv = invoices().find(function (x) { return String(x.id) === String(id); });
    if (!inv) return;
    var due = Number(invoiceDue(inv)) || 0;
    if (due <= 0) return toastMsg("Cette facture est déjà entièrement réglée.", "wa");
    var oldModal = document.getElementById("sib-supplier-payment-modal");
    if (oldModal) oldModal.remove();
    var modal = document.createElement("div");
    modal.id = "sib-supplier-payment-modal";
    modal.className = "sib-payment-overlay";
    modal.innerHTML = '<section class="sib-payment-modal" role="dialog" aria-modal="true" aria-labelledby="sib-payment-title"><header class="sib-payment-head"><div><span class="sib-payment-eyebrow">FOURNISSEURS & ACHATS</span><h2 id="sib-payment-title">Montant du règlement</h2><p>Enregistrer un paiement sur une facture fournisseur</p></div><button type="button" class="sib-payment-close" data-payment-close aria-label="Fermer">×</button></header><div class="sib-payment-summary"><div><span>Facture</span><strong>' + esc(inv.ref || "—") + '</strong></div><div><span>Fournisseur</span><strong>' + esc(inv.supplierName || "—") + '</strong></div><div><span>Montant restant dû</span><strong class="sib-payment-due">' + money(due) + ' GNF</strong></div></div><form id="sib-supplier-payment-form"><label class="sib-payment-field"><span>Montant à régler <b>(GNF)</b> *</span><input id="sib-payment-amount" name="amount" type="number" min="1" max="' + due + '" step="1" inputmode="numeric" value="' + due + '" placeholder="Saisir le montant en GNF" required><small>Maximum autorisé : ' + money(due) + ' GNF</small></label><div class="sib-payment-quick"><span>Montant rapide</span><div><button type="button" data-payment-preset="25">25 %</button><button type="button" data-payment-preset="50">50 %</button><button type="button" data-payment-preset="75">75 %</button><button type="button" data-payment-preset="100">Tout régler</button></div></div><div class="sib-payment-live"><div><span>Montant saisi</span><strong id="sib-payment-entered"> ' + money(due) + ' GNF</strong></div><div><span>Reste après règlement</span><strong id="sib-payment-after">0 GNF</strong></div></div><label class="sib-payment-field"><span>Compte à débiter *</span><select id="sib-payment-account" name="account" required><option value="Caisse">Caisse</option><option value="Banque">Banque</option><option value="Mobile Money">Mobile Money</option></select></label><label class="sib-payment-field"><span>Référence du paiement <small>(facultatif)</small></span><input id="sib-payment-reference" name="reference" type="text" maxlength="100" placeholder="N° de transaction, référence bancaire…"></label><p id="sib-payment-error" class="sib-payment-error" role="alert" hidden></p><footer class="sib-payment-actions"><button type="button" class="btn" data-payment-close>Annuler</button><button type="submit" class="btn primary">Confirmer le règlement</button></footer></form></section>';
    document.body.appendChild(modal);
    var amountInput = modal.querySelector("#sib-payment-amount");
    var accountInput = modal.querySelector("#sib-payment-account");
    var referenceInput = modal.querySelector("#sib-payment-reference");
    var form = modal.querySelector("#sib-supplier-payment-form");
    var error = modal.querySelector("#sib-payment-error");
    var entered = modal.querySelector("#sib-payment-entered");
    var after = modal.querySelector("#sib-payment-after");
    var updatePaymentPreview = function () {
      var n = Number(amountInput.value);
      var valid = Number.isFinite(n) && n > 0 && Math.floor(n) === n && n <= due;
      entered.textContent = valid ? money(n) + " GNF" : "—";
      after.textContent = valid ? money(Math.max(0, due - n)) + " GNF" : "Montant invalide";
      after.classList.toggle("is-zero", valid && due - n === 0);
      after.classList.toggle("is-invalid", !valid);
    };
    amountInput.addEventListener("input", updatePaymentPreview);
    modal.querySelectorAll("[data-payment-preset]").forEach(function (b) {
      b.addEventListener("click", function () {
        var pct = Number(b.dataset.paymentPreset) || 100;
        amountInput.value = String(pct === 100 ? due : Math.max(1, Math.floor(due * pct / 100)));
        updatePaymentPreview(); error.hidden = true; amountInput.focus();
      });
    });
    updatePaymentPreview();
    var close = function () { document.removeEventListener("keydown", onKey); modal.remove(); };
    var onKey = function (e) { if (e.key === "Escape") close(); };
    modal.querySelectorAll("[data-payment-close]").forEach(function (b) { b.addEventListener("click", close); });
    modal.addEventListener("click", function (e) { if (e.target === modal) close(); });
    document.addEventListener("keydown", onKey);
    amountInput.focus();
    amountInput.select();
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var value = Number(amountInput.value);
      var account = accountInput.value;
      if (!Number.isFinite(value) || value <= 0 || value > due || Math.floor(value) !== value) {
        error.textContent = "Saisissez un montant entier positif, inférieur ou égal au reste dû (" + money(due) + " GNF).";
        error.hidden = false; amountInput.focus(); return;
      }
      if (["Caisse", "Banque", "Mobile Money"].indexOf(account) < 0) {
        error.textContent = "Sélectionnez un compte de règlement valide."; error.hidden = false; accountInput.focus(); return;
      }
      if (typeof bal !== "function" || Number(bal()[account]) < value) {
        error.textContent = "Solde insuffisant sur le compte " + account + ".";
        error.hidden = false; accountInput.focus(); return;
      }
      var p = {id:uid("pay"),invoiceId:inv.id,invoiceRef:inv.ref,supplierId:inv.supplierId,supplierName:inv.supplierName,date:today(),account:account,amount:Math.round(value),reference:referenceInput.value.trim()};
      payments().push(p);
      if (typeof add === "function") add({t:"depense",no:typeof num === "function" ? num("ACH") : p.id,m:p.amount,a:account,cat:"Règlement fournisseur",l:"Facture " + inv.ref + " — " + inv.supplierName,supplierInvoiceId:inv.id,supplierPaymentId:p.id});
      else { payments().pop(); error.textContent = "Le journal de trésorerie n’est pas disponible : règlement non enregistré."; error.hidden = false; return; }
      close(); saveState(); render(); toastMsg(invoiceDue(inv) <= 0 ? "Facture fournisseur entièrement réglée." : "Règlement partiel enregistré.");
    });
  };
  var printDocument = function (title, ref, party, date, lines, amount, notes) {
    var rows = (lines || []).map(function (l, i) {
      return "<tr><td>" + (i + 1) + "</td><td>" + esc(l.name) + "</td><td>" + esc(l.qty) + "</td><td>" + money(l.price) + "</td><td>" + money((Number(l.qty) || 0) * (Number(l.price) || 0)) + "</td></tr>";
    }).join("");
    // Ouvrir la fenêtre immédiatement pendant le clic utilisateur pour éviter le blocage popup.
    var printWindow = window.open("", "_blank");
    if (!printWindow) {
      toastMsg("La fenêtre d’impression a été bloquée. Autorisez les fenêtres contextuelles pour SIB Gestion puis réessayez.", "wa");
      return;
    }
    var logoUrl = "data:image/webp;base64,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";
    var html = '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(title) + ' — ' + esc(ref) + '</title><style>' +
      '@page{size:A4 portrait;margin:14mm}*{box-sizing:border-box}html,body{margin:0;background:#fff;color:#111;font:10pt/1.5 Arial,sans-serif}.document{width:100%;}header{border-bottom:3px solid #0057B9;padding-bottom:10px;margin-bottom:22px;display:flex;align-items:center;gap:18px}header img{display:block;width:58mm;height:30mm;max-height:30mm;object-fit:contain;object-position:left center;flex:0 0 auto;visibility:visible!important;opacity:1!important}header .identity{flex:1;min-width:0}header .identity{font-size:10pt}header b{font-size:15pt;color:#071A36}header small{display:block;margin-top:5px;color:#333}h1{text-align:center;font-size:19pt;margin:24px 0;color:#071A36}p{margin:10px 0}.meta{display:flex;justify-content:space-between;gap:12px}table{width:100%;border-collapse:collapse;margin:18px 0}th,td{border:1px solid #aaa;padding:8px;text-align:left;vertical-align:top}th{background:#eef3f9;color:#071A36}.sum{text-align:right;margin-top:22px;font-size:15pt}.sign{margin-top:55px;text-align:right}.notes{white-space:pre-wrap}@media screen{body{padding:18mm;max-width:210mm;margin:auto;box-shadow:0 0 8px #bbb;min-height:297mm}.toolbar{position:fixed;top:12px;right:12px}.toolbar button{padding:10px 16px;background:#0057B9;color:white;border:0;border-radius:6px;cursor:pointer}}@media print{.toolbar{display:none!important}body{padding:0;box-shadow:none}}' +
      '</style></head><body><div class="toolbar"><button id="sib-print-now" type="button">Imprimer / Enregistrer en PDF</button></div><main class="document"><header><img src="' + logoUrl + '" alt="Logo SIB"><div class="identity"><b>SORITECH INNOV BUSINESS</b><br><strong>INNOVER • CONNECTER • DÉVELOPPER</strong><small>Kipé, Ratoma · Conakry, Guinée<br>Tél. : +224 624 89 52 98 / +224 613 14 89 64<br>E-mail : sib.innovbuss@gmail.com</small></div></header><h1>' + esc(title) + '</h1><p class="meta"><span><b>Référence :</b> ' + esc(ref) + '</span><span><b>Date :</b> ' + dateLabel(date) + '</span></p><p><b>Fournisseur :</b> ' + esc(party) + '</p><table><thead><tr><th>N°</th><th>Désignation</th><th>Quantité</th><th>Prix unitaire</th><th>Total</th></tr></thead><tbody>' + rows + '</tbody></table><h2 class="sum">TOTAL : ' + money(amount) + '</h2>' + (notes ? '<p class="notes"><b>Observations :</b><br>' + esc(notes) + '</p>' : '') + '<div class="sign">Établi par SIB<br><br><br>Signature et cachet</div></main></body></html>';
    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
    // Laisser le document s'afficher dans l'onglet avant toute impression.
    // L'utilisateur déclenche ensuite l'impression via le bouton du document.
    var printButton = printWindow.document.getElementById("sib-print-now");
    if (printButton) {
      printButton.addEventListener("click", function () {
        var logo = printWindow.document.querySelector(".document header img");
        var doPrint = function () {
          printWindow.focus();
          printWindow.print();
        };
        if (logo && !logo.complete) {
          logo.addEventListener("load", doPrint, { once: true });
          logo.addEventListener("error", doPrint, { once: true });
        } else if (logo && typeof logo.decode === "function") {
          logo.decode().then(doPrint).catch(doPrint);
        } else {
          doPrint();
        }
      });
    }
  };
  var style = document.createElement("style");
  style.textContent =
    "#sib-supplier-payment-modal{position:fixed;inset:0;z-index:10050;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(4,15,34,.68);backdrop-filter:blur(4px)}#sib-supplier-payment-modal .sib-payment-modal{width:min(100%,540px);max-height:calc(100vh - 36px);overflow:auto;background:var(--card,#fff);color:var(--tx,#071A36);border:1px solid var(--bd,#dce3ed);border-radius:18px;box-shadow:0 24px 80px rgba(0,0,0,.28);padding:24px}#sib-supplier-payment-modal .sib-payment-head{display:flex;justify-content:space-between;gap:16px;align-items:flex-start;margin-bottom:20px}#sib-supplier-payment-modal .sib-payment-eyebrow{font-size:10px;font-weight:800;letter-spacing:1.3px;color:#0057B9}#sib-supplier-payment-modal h2{font-size:22px;margin:5px 0;color:inherit}#sib-supplier-payment-modal .sib-payment-head p{margin:0;color:var(--mu,#64748b);font-size:13px}#sib-supplier-payment-modal .sib-payment-close{border:0;background:var(--bg2,#eef2f7);color:inherit;border-radius:10px;width:36px;height:36px;font-size:24px;cursor:pointer}#sib-supplier-payment-modal .sib-payment-summary{display:grid;grid-template-columns:1fr 1fr;gap:12px;background:var(--bg2,#f3f6fa);border-radius:12px;padding:14px;margin-bottom:18px}#sib-supplier-payment-modal .sib-payment-summary div{min-width:0;display:flex;flex-direction:column;gap:5px}#sib-supplier-payment-modal .sib-payment-summary div:last-child{grid-column:1/-1;border-top:1px solid var(--bd,#dce3ed);padding-top:10px}#sib-supplier-payment-modal .sib-payment-summary span{font-size:11px;color:var(--mu,#64748b)}#sib-supplier-payment-modal .sib-payment-summary strong{font-size:14px;overflow-wrap:anywhere}#sib-supplier-payment-modal .sib-payment-summary .sib-payment-due{font-size:21px;color:#0057B9}#sib-supplier-payment-modal .sib-payment-field{display:flex;flex-direction:column;gap:7px;margin:14px 0;font-size:13px;font-weight:700}#sib-supplier-payment-modal .sib-payment-field small{font-weight:400;color:var(--mu,#64748b)}#sib-supplier-payment-modal .sib-payment-quick{margin:-3px 0 16px}#sib-supplier-payment-modal .sib-payment-quick>span{display:block;font-size:11px;color:var(--mu,#64748b);font-weight:700;margin-bottom:8px}#sib-supplier-payment-modal .sib-payment-quick>div{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px}#sib-supplier-payment-modal .sib-payment-quick button{min-height:36px;border:1px solid var(--bd,#dce3ed);border-radius:8px;background:var(--bg2,#f3f6fa);color:inherit;font-size:12px;font-weight:700;cursor:pointer}#sib-supplier-payment-modal .sib-payment-quick button:last-child{background:rgba(0,87,185,.09);border-color:#0057B9;color:#0057B9}#sib-supplier-payment-modal .sib-payment-live{display:grid;grid-template-columns:1fr 1fr;gap:10px;padding:12px;background:rgba(0,87,185,.06);border:1px solid rgba(0,87,185,.14);border-radius:10px;margin:0 0 16px}#sib-supplier-payment-modal .sib-payment-live div{display:flex;flex-direction:column;gap:5px;min-width:0}#sib-supplier-payment-modal .sib-payment-live span{font-size:11px;color:var(--mu,#64748b)}#sib-supplier-payment-modal .sib-payment-live strong{font-size:14px;overflow-wrap:anywhere;color:var(--tx,#071A36)}#sib-supplier-payment-modal .sib-payment-live strong.is-zero{color:#16803c}#sib-supplier-payment-modal .sib-payment-live strong.is-invalid{color:#b42318}#sib-supplier-payment-modal input,#sib-supplier-payment-modal select{width:100%;min-height:44px;border:1px solid var(--bd,#cbd5e1);border-radius:9px;padding:10px 12px;background:var(--bg,#fff);color:inherit;font:inherit;box-sizing:border-box}#sib-supplier-payment-modal input:focus,#sib-supplier-payment-modal select:focus{outline:2px solid rgba(0,87,185,.2);border-color:#0057B9}#sib-supplier-payment-modal .sib-payment-error{color:#b42318;background:#fff0ee;border:1px solid #f2b8b2;border-radius:8px;padding:10px;font-size:12px}#sib-supplier-payment-modal .sib-payment-actions{display:flex;justify-content:flex-end;gap:10px;margin-top:22px;flex-wrap:wrap}#sib-supplier-payment-modal .sib-payment-actions button{min-height:42px;padding:9px 16px;border-radius:9px;cursor:pointer}#sib-supplier-payment-modal .sib-payment-actions .primary{background:#0057B9;color:#fff;border:1px solid #0057B9;font-weight:700}@media(max-width:520px){#sib-supplier-payment-modal .sib-payment-quick>div{grid-template-columns:repeat(2,minmax(0,1fr))}#sib-supplier-payment-modal{padding:10px;align-items:flex-end}#sib-supplier-payment-modal .sib-payment-modal{padding:18px;border-radius:16px 16px 10px 10px;max-height:calc(100vh - 20px)}#sib-supplier-payment-modal .sib-payment-summary{grid-template-columns:1fr}#sib-supplier-payment-modal .sib-payment-summary div:last-child{grid-column:auto}}#fo{max-width:1500px;margin:auto}#fo .sib-purchase-top p{color:var(--mu);margin:4px 0 14px}#fo .sib-purchase-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:14px 0}#fo .sib-purchase-tabs{display:flex;gap:8px;flex-wrap:wrap;margin:14px 0}#fo .sib-purchase-tabs button.on{background:var(--ac2);border-color:var(--ac);color:var(--ac);font-weight:700}#fo .sib-purchase-pane .box{margin-bottom:14px}#fo .sib-purchase-form{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:12px 0}#fo .sib-purchase-form .wide{grid-column:1/-1}#fo .sib-purchase-form input,#fo .sib-purchase-form select{min-width:0}#fo .sib-purchase-lines{margin:14px 0}#fo .sib-purchase-line-head{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:8px}#fo .sib-purchase-line input{width:100%;min-width:95px}#fo .sib-purchase-line td:first-child input{min-width:180px}#fo .sib-purchase-line td{vertical-align:middle}#fo .sp-line-total{white-space:nowrap;font-weight:600}#fo .sib-purchase-actions{white-space:nowrap}#fo .sib-purchase-muted{color:var(--mu);padding:10px}#fo .bd{white-space:nowrap}#sib-purchase-print{display:none}@media(max-width:850px){#fo .sib-purchase-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}#fo .sib-purchase-form{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:560px){#fo .sib-purchase-form{grid-template-columns:1fr}#fo .sib-purchase-form .wide{grid-column:auto}}@media print{@page{size:A4 portrait;margin:12mm}body *{visibility:hidden!important}#sib-purchase-print,#sib-purchase-print *{visibility:visible!important}#sib-purchase-print{display:block!important;position:absolute!important;inset:0;width:100%;padding:8mm;background:#fff!important;color:#111!important;font:10pt/1.5 Arial,sans-serif}#sib-purchase-print .head{border-bottom:3px solid #0057B9;padding-bottom:10px;margin-bottom:22px}#sib-purchase-print .head img{print-color-adjust:exact;-webkit-print-color-adjust:exact}#sib-purchase-print h1{text-align:center;margin:24px 0}#sib-purchase-print table{width:100%;border-collapse:collapse;margin:18px 0}#sib-purchase-print th,#sib-purchase-print td{border:1px solid #aaa;padding:8px;text-align:left;color:#111!important}#sib-purchase-print .sum{text-align:right}#sib-purchase-print .sign{margin-top:55px;text-align:right}#sib-purchase-print h1,#sib-purchase-print h2,#sib-purchase-print h3,#sib-purchase-print h4,#sib-purchase-print .subtitle,#sib-purchase-print .doc-subtitle{font-weight:800!important}}";
  document.head.appendChild(style);

  var originalDraw = window.draw;
  if (typeof originalDraw === "function" && !window.__sibPurchasesDrawWrapped) {
    window.__sibPurchasesDrawWrapped = true;
    window.draw = function () {
      var result = originalDraw.apply(this, arguments);
      try { render(); } catch (e) { console.error("SIB Achats & Fournisseurs:", e); }
      return result;
    };
  }
  var originalNav = window.nav;
  if (typeof originalNav === "function" && !window.__sibPurchasesNavWrapped) {
    window.__sibPurchasesNavWrapped = true;
    window.nav = function (v) {
      var result = originalNav.apply(this, arguments);
      if (v === "fo") { try { render(); } catch (e) { console.error(e); } }
      return result;
    };
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { if (ensure()) render(); }, {once:true});
  else if (ensure()) render();
})();