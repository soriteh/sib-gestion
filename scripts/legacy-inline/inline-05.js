
/* Secours de démarrage : reste actif même si le script principal échoue. */
(function(){
 function showStartupError(message){
  var dash=document.getElementById("dash");
  if(!dash)return;
  dash.classList.remove("hide");
  dash.innerHTML='<div style="margin:24px auto;max-width:900px;padding:22px;border:1px solid #e7a5a5;border-radius:14px;background:#fff7f7;color:#742626"><h2 style="margin-top:0">SIB Gestion n’a pas pu démarrer</h2><p>Une erreur JavaScript empêche le chargement du contenu. Rechargez la page. Si le problème continue, transmettez ce message au support :</p><pre style="white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px">'+String(message||"Erreur inconnue").replace(/[&<>"]/g,function(ch){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[ch]})+'</pre></div>';
 }
 window.addEventListener("error",function(e){
  if(e&&e.message)showStartupError(e.message+(e.filename?" — "+e.filename.split("/").pop():"")+(e.lineno?":"+e.lineno:""));
 });
 window.addEventListener("unhandledrejection",function(e){
  var reason=e&&e.reason;showStartupError(reason&&(reason.stack||reason.message)||reason||"Erreur asynchrone");
 });
})();
