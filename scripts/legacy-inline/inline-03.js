
/* Thème automatique selon l'heure, avec bascule manuelle par icône. */
(function(){
 "use strict";
 function initThemeControl(){
  var root=document.documentElement;
  var button=document.getElementById("themeModeButton");
  if(!button||button.dataset.themeReady==="1")return;
  button.dataset.themeReady="1";
  var manualMode=null;
  try{manualMode=localStorage.getItem("sib-theme-manual");}catch(e){}
  if(manualMode!=="light"&&manualMode!=="dark")manualMode=null;
  var icons={
   sun:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>',
   moon:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z"/></svg>',
   auto:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>'
  };
  function hourlyTheme(){var h=new Date().getHours();return(h>=7&&h<19)?"light":"dark";}
  function renderTheme(){
   var theme=manualMode||hourlyTheme();
   var previousTheme=root.getAttribute("data-theme");
   if(previousTheme!==theme){
    root.setAttribute("data-theme",theme);
    root.style.colorScheme=theme;
    root.classList.remove("sib-theme-enter-dark","sib-theme-enter-light");
    void root.offsetWidth;
    /* Une même transition de chargement pour le thème clair et le thème sombre. */
    root.classList.add(theme==="dark"?"sib-theme-enter-dark":"sib-theme-enter-light");
    window.setTimeout(function(){
     root.classList.remove("sib-theme-enter-dark","sib-theme-enter-light");
    },520);
   }
   button.innerHTML=manualMode===null?icons.auto:(manualMode==="light"?icons.sun:icons.moon);
   button.title=manualMode===null
    ?"Mode automatique selon l’heure. Cliquer pour forcer le thème clair ou sombre."
    :(manualMode==="light"?"Mode manuel : thème clair. Cliquer pour passer au sombre.":"Mode manuel : thème sombre. Cliquer pour revenir au mode automatique.");
   button.setAttribute("aria-label",button.title);
   button.setAttribute("aria-pressed",manualMode===null?"false":"true");
   button.dataset.mode=manualMode||"auto";
  }
  button.addEventListener("click",function(){
   if(manualMode===null)manualMode=hourlyTheme()==="light"?"dark":"light";
   else if(manualMode==="light")manualMode="dark";
   else manualMode=null;
   try{if(manualMode===null)localStorage.removeItem("sib-theme-manual");else localStorage.setItem("sib-theme-manual",manualMode);}catch(e){}
   renderTheme();
  });
  renderTheme();
  window.addEventListener("focus",renderTheme);
  document.addEventListener("visibilitychange",function(){if(!document.hidden)renderTheme();});
  window.setInterval(renderTheme,30000);
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",initThemeControl,{once:true});
 else initThemeControl();
})();