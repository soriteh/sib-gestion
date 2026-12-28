
/* SIB — effet de déplacement du curseur, uniquement souris/stylet sur écran compatible */
(function(){
  "use strict";
  if(!window.matchMedia || !window.matchMedia("(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)").matches)return;
  document.addEventListener("DOMContentLoaded",function(){
    if(!document.body)return;
    var halo=document.createElement("div");
    halo.className="sib-cursor-halo";
    halo.setAttribute("aria-hidden","true");
    document.body.appendChild(halo);
    var raf=0,x=0,y=0;
    document.addEventListener("pointermove",function(e){
      if(e.pointerType==="touch")return;
      x=e.clientX;y=e.clientY;
      if(!raf)raf=requestAnimationFrame(function(){halo.style.left=x+"px";halo.style.top=y+"px";halo.classList.add("is-visible");raf=0;});
    },{passive:true});
    document.addEventListener("pointerleave",function(){halo.classList.remove("is-visible");});
    document.addEventListener("pointerdown",function(){halo.style.width="10px";halo.style.height="10px";});
    document.addEventListener("pointerup",function(){halo.style.width="14px";halo.style.height="14px";});
  },{once:true});
})();
