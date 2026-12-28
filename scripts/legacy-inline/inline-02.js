
/* SIB startup guard: keep a JavaScript parse/runtime failure from trapping the user behind the splash screen. */
(function () {
  "use strict";
  var startupError = "";
  window.addEventListener("error", function (event) {
    var message = event && (event.message || (event.error && event.error.message));
    if (message) startupError = String(message).slice(0, 500);
  });
  window.addEventListener("unhandledrejection", function (event) {
    var reason = event && event.reason;
    startupError = "Erreur asynchrone : " + String(reason && (reason.message || reason) || "inconnue").slice(0, 450);
  });
  function revealStartupFailure() {
    var splash = document.getElementById("sib-startup");
    if (!splash || !document.documentElement.contains(splash)) return;
    splash.classList.add("sib-startup-recovery");
    splash.style.cssText += ";position:fixed!important;inset:0!important;z-index:2147483647!important;display:grid!important;place-items:center!important;opacity:1!important;visibility:visible!important;background:#0b1426!important;color:#fff!important;padding:24px!important";
    var message = startupError || "Le démarrage n’a pas répondu dans le délai prévu. Vérifiez la connexion Internet et la disponibilité du service de données.";
    splash.innerHTML = '<div role="alert" style="width:min(520px,100%);padding:28px;border:1px solid #42516b;border-radius:16px;background:#14223a;color:#fff;font:15px/1.6 system-ui,sans-serif;box-shadow:0 18px 60px #0006"><h2 style="margin:0 0 10px;font-size:22px">SIB Gestion n’a pas démarré</h2><p style="margin:0 0 12px">L’application a détecté un problème pendant le chargement. Aucune donnée métier n’est conservée dans le navigateur ; les données enregistrées dans Supabase restent intactes.</p><p style="margin:0 0 18px;padding:12px;border-radius:8px;background:#0b1426;overflow-wrap:anywhere;font-size:13px"></p><button type="button" id="sib-startup-retry" style="border:0;border-radius:8px;padding:11px 16px;background:#4f8df7;color:#fff;font-weight:700;cursor:pointer">Recharger l’application</button></div>';
    var details = splash.querySelector("p:nth-of-type(2)");
    if (details) details.textContent = message;
    var retry = document.getElementById("sib-startup-retry");
    if (retry) retry.addEventListener("click", function () { window.location.reload(); });
  }
  document.addEventListener("DOMContentLoaded", function () {
    window.setTimeout(revealStartupFailure, 26000);
  }, { once: true });
})();
