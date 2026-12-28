
(function(){
  function markCancelButtons(root){
    const nodes=[];
    if(root instanceof Element&&root.matches("button"))nodes.push(root);
    if(root&&root.querySelectorAll)nodes.push(...root.querySelectorAll("button"));
    for(const button of nodes){
      const labels=[button.innerText,button.textContent,button.getAttribute("aria-label"),button.getAttribute("title")]
        .filter(Boolean).map(value=>value.trim().toLowerCase());
      if(labels.some(label=>label.startsWith("annuler")||label.startsWith("cancel")))button.classList.add("sib-cancel-yellow");
    }
  }
  function start(){
    markCancelButtons(document);
    if(document.documentElement&&window.MutationObserver){
      new MutationObserver(records=>{for(const record of records){for(const node of record.addedNodes)if(node.nodeType===1)markCancelButtons(node);if(record.type==="characterData"&&record.target.parentElement)markCancelButtons(record.target.parentElement);}})
        .observe(document.documentElement,{childList:true,subtree:true,characterData:true});
    }
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});else start();
})();