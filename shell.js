"use strict";
(() => {
 const pages=[
  {label:"Research overview",detail:"Framework, evidence and research release",url:"./index.html",keywords:"home overview framework paper"},
  {label:"Framework walkthrough",detail:"Interactive multi-agent architecture",url:"./framework.html",keywords:"architecture agents verification repair"},
  {label:"Campaign analytics",detail:"162 archived system runs",url:"./analytics.html",keywords:"campaign results cases dashboard report"},
  {label:"Demand sensitivity",detail:"Five archived supporting runs",url:"./experiments.html#sensitivity",keywords:"demand cost fleet results"},
  {label:"Paired formulation ablation",detail:"27 paired sets and 135 branch evaluations",url:"./experiments.html#ablation",keywords:"ablation A0 A1 A2 A3 mathematical acceptance"},
  {label:"Mathematical model lab",detail:"Constraints, profile controls and OD grounding",url:"./lab.html#formulation",keywords:"model equations formulation mathematical demand"},
  {label:"Network explorer",detail:"Archived MH1 disruption plans",url:"./lab.html#network",keywords:"network map hubs route blockage freight"},
  {label:"Live workspace",detail:"Local reviewer setup and execution guide",url:"./live.html",keywords:"run solver gurobi provider local"},
  {label:"Research notebook",detail:"Saved cases on this device",url:"./analytics.html#saved-cases",keywords:"saved bookmark notebook"},
  {label:"Optimization planner",detail:"Custom planning controls, case comparison and OD network",url:"./planner.html",keywords:"optimization planner what-if demand scenario compare"},
  {label:"Experiment notebook",detail:"Save private planning configurations and drafts",url:"./notebook.html",keywords:"notebook draft experiment cloud storage"},
  {label:"Guided research demonstration",detail:"Reviewer walkthrough and hashed public archives",url:"./guide.html",keywords:"demo presentation reproducibility bundle"},
  {label:"Research reports",detail:"Server PDF, archived metric coverage and matched objectives",url:"./reports.html",keywords:"report PDF export audit CVR gap runtime"},
  {label:"Research API",detail:"Versioned queries, release manifest and API documentation",url:"./api.html",keywords:"API backend JSON endpoint"},
  {label:"Reproduce the research",detail:"Pinned release and offline reproduction",url:"./reproducibility.html",keywords:"reproduce source citation"}
 ];
 const $=id=>document.getElementById(id);
 const element=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
 const scenario={standard:"Standard operation",hub_failure:"Hub failure",route_blockage:"Route blockage"};
 const header=document.querySelector(".header");
 if(!header)return;
 const nav=header.querySelector("nav");
 const toggle=$("nav-toggle");
 const search=$("global-search");
 const panel=$("global-command");
 let archive=[],loaded=false,source;
 async function loadCases(){
  if(loaded)return;loaded=true;
  try{const {loadCampaign,caseURL}=await import("./research-data.js");
   const {cases}=await loadCampaign();
   archive=cases.map(c=>({label:c.profile+" · "+c.system+" · "+scenario[c.scenario],detail:c.feasible?"Validated feasible":"No validated solution",url:caseURL(c).href,keywords:c.caseId+" "+c.runId+" "+c.scenario+" "+c.profile+" "+c.system}));
  }catch{}finally{if(panel?.open)draw();}
 }
 function navOpen(open){header.dataset.mobileOpen=String(open);toggle?.setAttribute("aria-expanded",String(open));}
 toggle?.addEventListener("click",()=>navOpen(header.dataset.mobileOpen!=="true"));
 nav?.querySelectorAll("a").forEach(a=>a.addEventListener("click",()=>navOpen(false)));
 window.addEventListener("resize",()=>{if(innerWidth>1100)navOpen(false);});
 function draw(){
  const q=$("command-input").value.trim().toLowerCase(),tokens=q.split(/\s+/).filter(Boolean);
  const items=q?[...pages,...archive].filter(item=>tokens.every(t=>(item.label+" "+item.detail+" "+item.keywords).toLowerCase().includes(t))).slice(0,18):pages.slice(0,8);
  $("command-results").replaceChildren();
  if(!items.length){$("command-results").append(element("p","No matching research pages or archived cases.","command-empty"));return;}
  for(const item of items){const a=element("a",undefined,"command-result");a.href=item.url;const content=element("span");content.append(element("strong",item.label),element("small",item.detail));a.append(content,element("span","↗","command-arrow"));$("command-results").append(a);}
 }
 function open(){
  if(!panel||panel.open)return;
  source=document.activeElement;navOpen(false);panel.showModal();$("command-input").value="";draw();$("command-input").focus();loadCases();
 }
 search?.addEventListener("click",open);
 $("command-input")?.addEventListener("input",draw);
 $("command-close")?.addEventListener("click",()=>panel.close());
 panel?.addEventListener("close",()=>source?.focus());
 panel?.addEventListener("click",e=>{if(e.target===panel)panel.close();});
 $("command-results")?.addEventListener("click",e=>{const link=e.target.closest("a");if(link&&panel.open)panel.close();});
 document.addEventListener("keydown",e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==="k"){e.preventDefault();panel.open?panel.close():open();}else if(e.key==="Escape"&&header.dataset.mobileOpen==="true")navOpen(false);});
 panel?.addEventListener("keydown",e=>{
  if(!["ArrowDown","ArrowUp"].includes(e.key))return;
  const links=[...$("command-results").querySelectorAll("a")];if(!links.length)return;
  const i=links.indexOf(document.activeElement);let next=e.key==="ArrowDown"?(i+1)%links.length:i<0?links.length-1:i-1;
  e.preventDefault();if(next<0)$("command-input").focus();else links[next].focus();
 });
 const progress=$("reading-progress");let scheduled=false;
 function paint(){scheduled=false;const max=document.documentElement.scrollHeight-innerHeight;progress?.style.setProperty("--progress",max>0?Math.min(100,scrollY/max*100)+"%":"0%");const top=$("back-top");if(top)top.hidden=scrollY<700;}
 window.addEventListener("scroll",()=>{if(!scheduled){scheduled=true;requestAnimationFrame(paint);}},{passive:true});paint();
 $("back-top")?.addEventListener("click",()=>window.scrollTo({top:0,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"}));
})();
