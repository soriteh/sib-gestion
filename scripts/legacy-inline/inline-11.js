
(function(){
 "use strict";
 function initSibGlobalSearch(){
  const input=document.getElementById("sib-global-search");
  const wrap=document.getElementById("sib-global-search-wrap");
  const panel=document.getElementById("sib-global-search-results");
  if(!input||!wrap||!panel||wrap.dataset.ready==="1")return;
  wrap.dataset.ready="1";
  let matches=[];
  const norm=v=>String(v||"").normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").toLowerCase().trim();
  const sectionName=id=>{
   const active=document.querySelector('#nv button[data-v="'+CSS.escape(id)+'"]');
   if(active)return (active.innerText||active.textContent||"").trim();
   const title=document.querySelector("#"+CSS.escape(id)+" h2");
   return title?(title.innerText||title.textContent||"").trim():id;
  };
  function close(){panel.classList.add("hide");input.setAttribute("aria-expanded","false");matches=[];wrap.classList.remove("sib-search-open")}
  function addResult(label,detail,section,el,score){
   matches.push({label,detail,section,el,score});
  }
  function search(q){
   panel.innerHTML="";matches=[];
   const needle=norm(q);
   if(needle.length<2){close();return}
   document.querySelectorAll("main section[id]").forEach(section=>{
    const sid=section.id;
    if(["lgn"].includes(sid))return;
    const candidates=section.querySelectorAll("tr,.box,.k,.card,.panel,article,h2,h3,h4,[data-search]");
    const seen=new Set();
    candidates.forEach(el=>{
     if(seen.size>=8)return;
     if(el.closest("#sib-global-search-results"))return;
     const txt=(el.innerText||el.textContent||"").replace(/\\s+/g," ").trim();
     const n=norm(txt);
     if(!txt||txt.length>900||!n.includes(needle))return;
     let parent=el.parentElement;
     while(parent&&parent!==section&&parent.matches("tr,.box,.k,.card,.panel,article")&&norm(parent.innerText||"").includes(needle)&&((parent.innerText||"").length<900)) {el=parent;parent=el.parentElement}
     const key=sid+"|"+norm((el.innerText||el.textContent||"").slice(0,180));
     if(seen.has(key))return;seen.add(key);
     const excerpt=(el.innerText||el.textContent||"").replace(/\\s+/g," ").trim();
     const idx=norm(excerpt).indexOf(needle);
     const label=excerpt.length>95?excerpt.slice(Math.max(0,idx-30),Math.min(excerpt.length,idx+65)):excerpt;
     addResult(label,sectionName(sid),sid,el,el.tagName==="TR"?0:1);
    });
   });
   const navButtons=[...document.querySelectorAll("#nv button[data-v]")];
   navButtons.forEach(b=>{
    const label=(b.innerText||b.textContent||"").trim();
    if(norm(label).includes(needle))addResult(label,"Ouvrir le module",b.dataset.v,b,2);
   });
   matches.sort((a,b)=>a.score-b.score);
   matches=matches.slice(0,12);
   if(!matches.length){
    panel.innerHTML='<div class="sib-global-search-empty">Aucun résultat trouvé. Essayez un autre terme.</div>';
   }else{
    matches.forEach((m,i)=>{
     const btn=document.createElement("button");btn.type="button";btn.className="sib-global-search-result";btn.setAttribute("role","option");
     const strong=document.createElement("strong");strong.textContent=m.label;
     const small=document.createElement("small");small.textContent=m.detail;
     btn.append(strong,small);
     btn.addEventListener("click",()=>{
      if(typeof window.nav==="function")window.nav(m.section);
      else {const b=document.querySelector('#nv button[data-v="'+CSS.escape(m.section)+'"]');if(b)b.click()}
      close();input.value="";
      if(m.el&&m.el.isConnected){m.el.scrollIntoView({behavior:"smooth",block:"center"});m.el.classList.add("sib-search-hit");setTimeout(()=>m.el&&m.el.classList.remove("sib-search-hit"),1800)}
     });
     panel.appendChild(btn);
    });
   }
   panel.classList.remove("hide");input.setAttribute("aria-expanded","true");
  }
  wrap.addEventListener("click",e=>{if(window.matchMedia&&window.matchMedia("(max-width: 720px)").matches&&!wrap.classList.contains("sib-search-open")){e.preventDefault();wrap.classList.add("sib-search-open");input.focus()}});
  input.addEventListener("input",()=>search(input.value));
  input.addEventListener("keydown",e=>{
   if(e.key==="Escape"){close();input.blur()}
   if(e.key==="Enter"&&matches.length){e.preventDefault();panel.querySelector("button")?.click()}
   if(e.key==="ArrowDown"){e.preventDefault();panel.querySelector("button")?.focus()}
  });
  document.addEventListener("click",e=>{if(!wrap.contains(e.target))close()});
  document.addEventListener("keydown",e=>{
   if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();input.focus();input.select()}
  });
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",initSibGlobalSearch,{once:true});
 else initSibGlobalSearch();
})();
