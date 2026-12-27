import {loadCampaign,caseURL} from "./research-data.js";
import {element as el, renderSystemBars} from "./research-ui.js";
import {drawCaseStages} from "./site.js";
import {systems,names,scenarios,key,outcome,number,label,validateCampaign,filtered,summary,csv} from "./analytics-core.js";
const $=id=>document.getElementById(id);

const fields=["search","system","profile","scenario","outcome","sort"];
const pageSize=18;
let data,records=[],page=0,selected=new Map(),opener,activeCase;
const SAVED_KEY="hlrd-safe-notebook-v1";
let saved=new Set();
try { const value=JSON.parse(localStorage.getItem(SAVED_KEY)||"[]"); if(Array.isArray(value))saved=new Set(value.filter(v=>typeof v==="string").slice(0,162)); } catch {}
function persistSaved(){try{localStorage.setItem(SAVED_KEY,JSON.stringify([...saved]));return true;}catch{return false;}}
const caseLink=caseURL;
function drawSaved(){
 const list=$("saved-list");list.replaceChildren();const rows=data.cases.filter(r=>saved.has(key(r)));
 $("clear-saved").disabled=!rows.length;
 if(!rows.length){list.append(el("p","No saved cases. Open a case from the matrix or explorer and select Save case.","chart-note"));return;}
 for(const r of rows){const card=el("article",undefined,"saved-card"),a=el("a",title(r));a.href=caseLink(r);a.addEventListener("click",e=>{if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();openCase(r,a);}});const remove=el("button","Remove","button secondary");remove.type="button";remove.addEventListener("click",()=>{saved.delete(key(r));persistSaved();drawSaved();});card.append(a,el("p",outcome(r),"chart-note"),remove);list.append(card);}
}
function drawMatrix(){
 const system=$("matrix-system").value,metric=$("matrix-metric").value,subset=data.cases.filter(r=>r.system===system),profiles=[...new Set(subset.map(r=>r.profile))].sort((a,b)=>+a.slice(2)-+b.slice(2));
 const objectives=subset.filter(r=>r.feasible).map(r=>r.objective),lo=Math.min(...objectives),hi=Math.max(...objectives),maxRepairs=Math.max(1,...subset.map(r=>r.codeRepairs));
 const body=$("profile-matrix-rows");body.replaceChildren();
 for(const profile of profiles){const row=el("tr"),th=el("th",profile);th.scope="row";row.append(th);
  for(const scenario of Object.keys(scenarios)){const r=subset.find(r=>r.profile===profile&&r.scenario===scenario),td=el("td");
   if(r){const button=el("button",undefined,"matrix-cell "+(r.feasible?"pass":"fail"));let main,sub,shade=null;
    if(metric==="objective"){main=r.feasible?number(r.objective):"—";sub=r.feasible?"Validated":"Not validated";if(r.feasible)shade=(hi===lo ? .5 :(r.objective-lo)/(hi-lo));}
    else if(metric==="outcome"){main=r.feasible?"Validated":"Not validated";sub=outcome(r);}
    else if(metric==="repairs"){main=r.code==="NOT_RUN"?"—":String(r.codeRepairs);sub=r.code==="NOT_RUN"?"Code not run":"Recorded repairs";if(r.code!=="NOT_RUN")shade=r.codeRepairs/maxRepairs;}
    else{main=label(r[metric]);sub=metric==="structure"?"Structural gate":"Semantic gate";button.className="matrix-cell "+(r[metric]==="PASS"?"pass":r[metric]==="FAIL"?"fail":"");}
    if(shade!==null){button.classList.add("matrix-intensity");button.style.setProperty("--heat",String(Math.round(12+shade*40))+"%");}
    button.type="button";button.setAttribute("aria-label","Inspect "+title(r));button.append(el("strong",main),el("small",sub));button.addEventListener("click",()=>openCase(r,button));td.append(button);}else td.textContent="Unavailable";row.append(td);
  }body.append(row);
 }
 const gateMetric=["structure","semantics"].includes(metric);$("matrix-pass-label").textContent=gateMetric?"Gate passed":"Validated feasible";$("matrix-fail-label").textContent=gateMetric?"Gate failed":"No validated solution";
 $("matrix-note").textContent=metric==="objective"?"Color intensity is relative to feasible objectives within the selected system. Darker means larger recorded cost, not worse performance across scenarios.":metric==="repairs"?"Darker means more recorded code repairs; not-run cases remain distinct.":"Color and labels represent the recorded outcome of the selected gate.";
 const gateRows=[["Semantic check","semantics"],["Structural check","structure"],["Code validation","code"],["Solution validation","validation"]].map(([name,k])=>{const tr=el("tr"),pass=subset.filter(r=>r[k]==="PASS").length,fail=subset.filter(r=>r[k]==="FAIL").length;tr.append(el("th",name),el("td",pass),el("td",fail),el("td",subset.length-pass-fail));return tr;});$("matrix-gates").replaceChildren(...gateRows);
}
const dialog=$("case-dialog");
const reportFields=[["Outcome",r=>outcome(r)],["Objective (model units)",r=>number(r.objective)],["Semantic check",r=>label(r.semantics)],["Structural check",r=>label(r.structure)],["Human review",r=>label(r.review)],["Code validation",r=>label(r.code)],["Code repairs",r=>r.code==="NOT_RUN"?"Not run":r.codeRepairs],["Solver",r=>label(r.solver)],["Solution validation",r=>label(r.validation)],["Failure",r=>label(r.failure)],["Run ID",r=>r.runId]];
const evidence=r=>"https://github.com/Kumarkushsingh/HLRD-SAFE-Research/blob/v0.1.1/results/published/"+r.system+"/"+r.system+".jsonl#L"+r.sourceLine;
const title=r=>r.profile+" · "+r.system+" · "+scenarios[r.scenario];
function facts(r){
 const dl=el("dl",undefined,"case-facts");
 for(const [name,read] of reportFields){const div=el("div");div.append(el("dt",name),el("dd",read(r)));dl.append(div);}return dl;
}
function linkFor(r){const a=el("a","View source record ↗","detail-link");a.href=evidence(r);a.target="_blank";a.rel="noopener noreferrer";return a;}
function state(){return Object.fromEntries(fields.map(id=>[id,$(id).value]));}
function updateUrl(){const url=new URL(location.href);for(const id of fields){url.searchParams.delete(id);if($(id).value&&!(id==="sort"&&$(id).value==="profile"))url.searchParams.set(id,$(id).value);}history.replaceState(null,"",url);}
function renderOverview(){
 const subset=data.cases.filter(r=>!$("chart-scenario").value||r.scenario===$("chart-scenario").value);
 const totals=summary(subset),pass=totals.reduce((n,r)=>n+r.passed,0);
 const stats=[["Archived runs",subset.length],["Evaluated systems",new Set(subset.map(r=>r.system)).size],["Study profiles",new Set(subset.map(r=>r.profile)).size],["Validated solutions",pass]];
 $("kpis").replaceChildren(...stats.map(([k,v])=>{const a=el("article");a.append(el("span",k),el("strong",v));return a;}));
 renderSystemBars($("system-bars"),subset);
 const tbody=$("scenario-matrix").tBodies[0];tbody.replaceChildren();
 for(const sc of Object.keys(scenarios)){if($("chart-scenario").value&&sc!==$("chart-scenario").value)continue;const tr=el("tr");const th=el("th",scenarios[sc]);th.scope="row";tr.append(th);for(const s of summary(data.cases.filter(r=>r.scenario===sc)))tr.append(el("td",s.passed+" / "+s.total+" ("+s.rate.toFixed(1)+"%)"));tbody.append(tr);}
}
function openCase(r,button){
 opener=button;activeCase=r;$("detail-title").textContent=title(r);
 $("save-case").textContent=saved.has(key(r))?"Remove saved case":"Save case";
 $("detail-feedback").textContent="";const network=$("case-network");network.hidden=!(r.system==="M2"&&r.profile==="MH1"&&r.scenario!=="standard");network.href="./lab.html?scenario="+encodeURIComponent(r.scenario)+"#network";
 const fragment=document.createDocumentFragment();const stages=el("details",undefined,"case-stage-expander"),stageBox=el("div");stages.append(el("summary","Inspect verification stages"),stageBox);drawCaseStages(r,stageBox);fragment.append(el("p",outcome(r)),facts(r),stages,linkFor(r));$("detail-content").replaceChildren(fragment);const url=new URL(location.href);url.searchParams.set("case",key(r));history.replaceState(null,"",url);if(!dialog.open)dialog.showModal();
}
function drawTable(){
 const body=$("records");body.replaceChildren();
 const last=Math.max(0,Math.ceil(records.length/pageSize)-1);page=Math.min(page,last);
 for(const r of records.slice(page*pageSize,(page+1)*pageSize)){
  const tr=el("tr"),check=el("input");check.type="checkbox";check.checked=selected.has(key(r));check.setAttribute("aria-label","Compare "+title(r));check.disabled=!check.checked&&selected.size>=2;
  check.addEventListener("change",()=>{if(check.checked)selected.set(key(r),r);else selected.delete(key(r));drawCompare();for(const input of body.querySelectorAll("input[type=checkbox]"))input.disabled=!input.checked&&selected.size>=2;});
  const td=el("td");td.append(check);tr.append(td);
  const caseCell=el("td"),b=el("button",r.profile,"case-button");b.type="button";b.setAttribute("aria-label","Inspect "+title(r));b.addEventListener("click",()=>openCase(r,b));caseCell.append(b);tr.append(caseCell,el("td",r.system),el("td",scenarios[r.scenario]));
  const result=el("td");result.append(el("span",outcome(r),"status-tag "+(r.feasible?"pass":"fail")));tr.append(result,el("td",number(r.objective)),el("td",r.code==="NOT_RUN"?"—":r.codeRepairs));body.append(tr);
 }
 if(!records.length){const tr=el("tr"),td=el("td","No archived cases match these filters.");td.colSpan=7;tr.append(td);body.append(tr);}
 $("result-count").textContent=records.length+" of "+data.cases.length+" archived cases";
 $("page-info").textContent=records.length?"Page "+(page+1)+" of "+(last+1):"No pages";
 $("prev-page").disabled=page===0;$("next-page").disabled=page>=last;
 for(const id of ["export-csv","export-json","print-report"])$(id).disabled=!records.length;
}
function drawCompare(){
 const items=[...selected.values()];$("compare-status").textContent=items.length+" of 2 selected (selection persists across filters).";$("clear-compare").disabled=!items.length;
 const box=$("compare-content");box.replaceChildren();if(!items.length)return;
 const grid=el("div",undefined,"compare-grid");
 for(const r of items){const a=el("article");a.append(el("h4",title(r)),facts(r),linkFor(r));grid.append(a);}box.append(grid);
 if(items.length===2){
  const [a,b]=items;
  const note=a.profile===b.profile&&a.scenario===b.scenario?"Same profile and scenario. Review source evidence and eligibility before interpreting objective differences.":"Different profile or scenario; objective differences are not a like-for-like comparison.";
  box.append(el("p",note,"compare-warning"));
  if(a.profile===b.profile&&a.scenario===b.scenario&&a.feasible&&b.feasible&&Number.isFinite(a.objective)&&Number.isFinite(b.objective)){box.append(el("p","Recorded objective difference (second − first): "+number(b.objective-a.objective)+" model cost units.","compare-warning"));}
 }
}
function refresh(){page=0;records=filtered(data.cases,state());updateUrl();drawTable();}
function download(content,mime,filename){const url=URL.createObjectURL(new Blob([content],{type:mime}));const a=el("a");a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function printCharts(rows){
 const wrap=el("div",undefined,"print-chart-grid");
 const ns="http://www.w3.org/2000/svg";
 const node=(tag,attrs,text)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(text!==undefined)n.textContent=text;return n;};
 const chart=node("svg",{viewBox:"0 0 540 180",role:"img","aria-label":"Validated feasible share for filtered cases"});
 chart.append(node("text",{x:0,y:17,fill:"#18352e","font-size":13,"font-weight":700},"Validated feasible outcomes by system"));
 for(const [i,r] of summary(rows).entries()){
   const y=43+i*43;chart.append(node("text",{x:0,y:y+13,fill:"#18352e","font-size":12},r.system));
   chart.append(node("rect",{x:46,y,width:330,height:15,rx:3,fill:"#e2ebe7"}));
   chart.append(node("rect",{x:46,y,width:330*r.rate/100,height:15,rx:3,fill:["#a95b53","#bd8a43","#198e70"][i]}));
   chart.append(node("text",{x:386,y:y+12,fill:"#18352e","font-size":12},r.total?r.passed+"/"+r.total+" · "+r.rate.toFixed(1)+"%":"No records"));
 }
 const sc=node("svg",{viewBox:"0 0 540 180",role:"img","aria-label":"Filtered feasible counts by scenario"});
 sc.append(node("text",{x:0,y:17,fill:"#18352e","font-size":13,"font-weight":700},"Validated cases by scenario"));
 for(const [i,name] of Object.keys(scenarios).entries()){
   const subset=rows.filter(r=>r.scenario===name),passed=subset.filter(r=>r.feasible).length,y=43+i*43;
   sc.append(node("text",{x:0,y:y+13,fill:"#18352e","font-size":11},scenarios[name]));
   sc.append(node("rect",{x:130,y,width:275,height:15,rx:3,fill:"#e2ebe7"}));
   sc.append(node("rect",{x:130,y,width:subset.length?275*passed/subset.length:0,height:15,rx:3,fill:"#198e70"}));
   sc.append(node("text",{x:415,y:y+12,fill:"#18352e","font-size":12},passed+"/"+subset.length));
 }
 wrap.append(chart,sc);return wrap;
}
function buildPrint(){
 const out=$("print-content");out.replaceChildren(el("h1","HLRD-SAFE · Archived campaign report"),el("p","Research by Kumar Kush Singh and Rony Mitra · "+data.release+" · Generated "+new Date().toISOString().slice(0,10)),el("p","Scope: "+records.length+" of "+data.cases.length+" archived runs. "+Object.entries(state()).filter(([k,v])=>v&&k!=="sort").map(([k,v])=>k+": "+v).join(" · ")),el("p","Archived evidence only. Objectives are model cost units; different scenarios or profiles may not be directly comparable."));
 const totals=summary(records);out.append(el("h2","Validated feasible solutions"),el("p",totals.map(r=>r.system+": "+r.passed+"/"+r.total).join(" · ")),printCharts(records));
 const table=el("table"),head=el("thead"),hr=el("tr");for(const h of ["Profile","System","Scenario","Outcome","Objective","Solver","Validation","Code repairs","Source line"])hr.append(el("th",h));head.append(hr);table.append(head);const body=el("tbody");
 for(const r of records){const tr=el("tr");for(const v of [r.profile,r.system,scenarios[r.scenario],outcome(r),number(r.objective),label(r.solver),label(r.validation),r.code==="NOT_RUN"?"—":r.codeRepairs,r.sourceLine])tr.append(el("td",v));body.append(tr);}table.append(body);out.append(table,el("p","Source: github.com/Kumarkushsingh/HLRD-SAFE-Research · release "+data.release));
 if(selected.size){
  const section=el("section");section.className="print-evidence";section.append(el("h2","Selected case evidence"));
  for(const r of selected.values()){const card=el("article");card.className="print-case";card.append(el("h3",title(r)),facts(r),el("p",evidence(r)));section.append(card);}
  out.append(section);
 }
}
function bind(){
 for(const id of fields)$(id).addEventListener(id==="search"?"input":"change",refresh);
 $("reset-filters").addEventListener("click",()=>{for(const id of fields)$(id).value=id==="sort"?"profile":"";refresh();});
 $("chart-scenario").addEventListener("change",renderOverview);
 $("prev-page").addEventListener("click",()=>{page--;drawTable();});
 $("next-page").addEventListener("click",()=>{page++;drawTable();});
 $("clear-compare").addEventListener("click",()=>{selected.clear();drawCompare();drawTable();});
 $("export-csv").addEventListener("click",()=>download(csv(records),"text/csv;charset=utf-8","hlrd-safe-campaign.csv"));
 $("export-json").addEventListener("click",()=>download(JSON.stringify({release:data.release,filters:state(),cases:records},null,2),"application/json","hlrd-safe-campaign.json"));
 $("print-report").addEventListener("click",()=>{buildPrint();window.print();});
 window.addEventListener("beforeprint",buildPrint);
 $("close-dialog").addEventListener("click",()=>dialog.close());
 $("matrix-system").addEventListener("change",drawMatrix);$("matrix-metric").addEventListener("change",drawMatrix);
 $("clear-saved").addEventListener("click",()=>{saved.clear();persistSaved();drawSaved();});
 $("save-case").addEventListener("click",()=>{if(!activeCase)return;const k=key(activeCase);saved.has(k)?saved.delete(k):saved.add(k);const ok=persistSaved();$("save-case").textContent=saved.has(k)?"Remove saved case":"Save case";$("detail-feedback").textContent=ok?(saved.has(k)?"Saved on this device.":"Removed from notebook."):"Storage unavailable; changes apply only to this session.";drawSaved();});
 $("share-case").addEventListener("click",async()=>{if(!activeCase)return;try{await navigator.clipboard.writeText(caseLink(activeCase).href);$("detail-feedback").textContent="Case link copied.";}catch{$("detail-feedback").replaceChildren(el("a","Open shareable case link"));$("detail-feedback").firstElementChild.href=caseLink(activeCase);}});
 dialog.addEventListener("close",()=>{const url=new URL(location.href);url.searchParams.delete("case");history.replaceState(null,"",url);opener?.focus();});
}
async function init(){
 try{
  data=await loadCampaign();
  $("release-label").textContent=data.release;
  for(const p of [...new Set(data.cases.map(r=>r.profile))].sort((a,b)=>+a.slice(2)-+b.slice(2)))$("profile").append(el("option",p));
  const params=new URLSearchParams(location.search);for(const id of fields){const value=params.get(id);if(value!==null&&($(id).tagName==="INPUT"||Array.from($(id).options).some(o=>o.value===value)))$(id).value=value;}
  bind();renderOverview();refresh();drawCompare();drawMatrix();drawSaved();$("dashboard").hidden=false;$("load-state").hidden=true;
  const requested=data.cases.find(r=>key(r)===params.get("case"));if(requested)openCase(requested,document.querySelector("#matrix-system"));
 }catch(error){console.error(error);const notice=$("load-state");notice.textContent="Archived campaign could not be loaded or failed integrity checks. ";const retry=el("button","Retry","button secondary");retry.type="button";retry.addEventListener("click",()=>location.reload());notice.append(retry);}
}
init();
