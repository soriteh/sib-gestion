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
    var logoUrl = new URL("/assets/sib-logo-print.webp", window.location.origin).hrefbase64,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";
    var html = '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(title) + ' — ' + esc(ref) + '</title><style>' +
      '@page{size:A4 portrait;margin:14mm}*{box-sizing:border-box}.purchase-watermark{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;z-index:0;pointer-events:none;overflow:hidden}.purchase-watermark img{width:118mm;height:118mm;max-width:68%;max-height:68%;object-fit:contain;opacity:.055;filter:grayscale(1);print-color-adjust:exact;-webkit-print-color-adjust:exact}.document{position:relative;z-index:1;background:transparent}html,body{margin:0;background:#fff;color:#111;font:10pt/1.5 Arial,sans-serif}.document{width:100%;}header{border-bottom:3px solid #0057B9;padding-bottom:10px;margin-bottom:22px;display:flex;align-items:center;gap:18px}header img{display:block;width:58mm;height:30mm;max-height:30mm;object-fit:contain;object-position:left center;flex:0 0 auto;visibility:visible!important;opacity:1!important}header .identity{flex:1;min-width:0}header .identity{font-size:10pt}header b{font-size:15pt;color:#071A36}header small{display:block;margin-top:5px;color:#333}h1{text-align:center;font-size:19pt;margin:24px 0;color:#071A36}p{margin:10px 0}.meta{display:flex;justify-content:space-between;gap:12px}table{width:100%;border-collapse:collapse;margin:18px 0}th,td{border:1px solid #aaa;padding:8px;text-align:left;vertical-align:top}th{background:#eef3f9;color:#071A36}.sum{text-align:right;margin-top:22px;font-size:15pt}.sign{margin-top:55px;text-align:right}.notes{white-space:pre-wrap}@media screen{body{padding:18mm;max-width:210mm;margin:auto;box-shadow:0 0 8px #bbb;min-height:297mm}.toolbar{position:fixed;top:12px;right:12px}.toolbar button{padding:10px 16px;background:#0057B9;color:white;border:0;border-radius:6px;cursor:pointer}}@media print{.toolbar{display:none!important}body{padding:0;box-shadow:none}}' +
      '</style></head><body><div class="purchase-watermark" aria-hidden="true"><img src="' + logoUrl + '" alt=""></div><div class="toolbar"><button id="sib-print-now" type="button">Imprimer / Enregistrer en PDF</button></div><main class="document"><header><img src="' + logoUrl + '" alt="Logo SIB"><div class="identity"><b>SORITECH INNOV BUSINESS</b><br><strong>INNOVER • CONNECTER • DÉVELOPPER</strong><small>Kipé, Ratoma · Conakry, Guinée<br>Tél. : +224 624 89 52 98 / +224 613 14 89 64<br>E-mail : sib.innovbuss@gmail.com</small></div></header><h1>' + esc(title) + '</h1><p class="meta"><span><b>Référence :</b> ' + esc(ref) + '</span><span><b>Date :</b> ' + dateLabel(date) + '</span></p><p><b>Fournisseur :</b> ' + esc(party) + '</p><table><thead><tr><th>N°</th><th>Désignation</th><th>Quantité</th><th>Prix unitaire</th><th>Total</th></tr></thead><tbody>' + rows + '</tbody></table><h2 class="sum">TOTAL : ' + money(amount) + '</h2>' + (notes ? '<p class="notes"><b>Observations :</b><br>' + esc(notes) + '</p>' : '') + '<div class="sign">Établi par SIB<br><br><br>Signature et cachet</div></main></body></html>';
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