
(function(){
  const isCancel=b=>{
    if(!b||b.tagName!=="BUTTON")return false;
    const values=[b.innerText,b.textContent,b.getAttribute("aria-label"),b.getAttribute("title"),b.getAttribute("data-action"),b.getAttribute("data-a"),b.getAttribute("data-u")]
      .filter(Boolean).join(" ").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
    return /annuler|cancel/.test(values);
  };
  const scan=root=>{
    if(!root)return;
    if(root.nodeType===1&&isCancel(root))root.classList.add("sib-cancel-yellow");
    root.querySelectorAll?.("button").forEach(b=>{if(isCancel(b))b.classList.add("sib-cancel-yellow");});
  };
  const start=()=>{
    scan(document);
    new MutationObserver(records=>records.forEach(r=>{
      if(r.type==="childList")r.addedNodes.forEach(scan);
      if(r.type==="characterData")scan(r.target.parentElement);
      if(r.type==="attributes")scan(r.target);
    })).observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:["aria-label","title","data-action","data-a","data-u"]});
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});else start();
})();
