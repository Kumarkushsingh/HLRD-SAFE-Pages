// GitHub Pages is static; resolve old homepage permalinks before rendering.
(() => {
 function routeLegacy(){
 const url=new URL(location.href), params=url.searchParams, hash=url.hash.slice(1);
 const requested=params.get("case");
 const valid=/^MH(?:[1-9]|1[0-8])\.(?:standard|hub_failure|route_blockage)\.M[012]$/;
 let path,anchor=hash;
 if(requested&&valid.test(requested)){path="analytics.html";anchor="";}
 else if(["framework","framework-title","architecture-player","architecture-graph","framework-summary","formulation-repair","repair-title","code-repair","code-repair-title","case-study","replay-card","demo-scenarios"].includes(hash))path="framework.html";
 else if(["reproduce","reproduce-title"].includes(hash))path="reproducibility.html";
 else if(["maharashtra","network-title","network-plot","disruption","route-blockage"].includes(hash)){path="lab.html";if(hash.startsWith("network"))anchor="maharashtra";}
 else if(["explorer","case-detail","explorer-filters","campaign-interactive","campaign-chart","system-overview","overview-bars","campaign-preview"].includes(hash)){path="analytics.html";anchor=hash.startsWith("campaign")?"objective-profile":hash==="system-overview"||hash==="overview-bars"?"dashboard":"cases";}
 else if(["workspace","download"].includes(hash)){path="live.html";anchor="download";}
 if(path){const next=new URL("./"+path,url);next.search=url.search;next.hash=anchor;location.replace(next.href);}
 }
 window.addEventListener("hashchange",routeLegacy);
 routeLegacy();
})();
