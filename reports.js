import {loadCampaign,loadStudies} from "./research-data.js";
import {API_BASE} from "./api-client.js";
import {fmt} from "./study-core.js";
const $=id=>document.getElementById(id);
let cases=[],studies=null,ready=false;
const filterIds=["system","profile","scenario"];
for(let i=1;i<=18;i++)$("report-profile").add(new Option("MH"+i,"MH"+i));
function row(values){const tr=document.createElement("tr");for(const value of values){const td=document.createElement("td");td.textContent=value;tr.append(td);}return tr;}
function selected(skipSystem=false){return cases.filter(r=>filterIds.every(k=>skipSystem&&k==="system"||!$("report-"+k).value||r[k]===$("report-"+k).value));}
function update(){
 const rows=selected(),passed=rows.filter(r=>r.feasible).length;
 $("report-stats").replaceChildren(...[["Retained cases",rows.length],["Validated feasible",passed],["Feasible model rate",rows.length?fmt(100*passed/rows.length,1)+"%":"—"]].map(([label,value])=>{const article=document.createElement("article"),span=document.createElement("span"),strong=document.createElement("strong");span.textContent=label;strong.textContent=value;article.append(span,strong);return article;}));
 const params=new URLSearchParams();for(const k of filterIds){const v=$("report-"+k).value;if(v)params.set(k,v);}
 if(ready&&rows.length){$("report-pdf").href=API_BASE+"/v1/reports/campaign.pdf?"+params;$("report-json").disabled=false;}else{$("report-pdf").removeAttribute("href");$("report-json").disabled=true;}
 $("report-state").textContent=ready?rows.length+" archived cases selected.":"Campaign unavailable.";
 const avail=studies?.ablation.filter(r=>Number.isFinite(r.cvr))||[];
 $("report-coverage").replaceChildren(...[
 ["Feasible model rate",ready?passed+"/"+rows.length+" selected runs":"Unavailable","Validated feasibility; not a guarantee for new inputs."],
 ["Constraint violation rate (CVR)",studies?avail.length+"/135 separate ablation evaluations":"Unavailable",avail.length?"Available-record mean: "+fmt(avail.reduce((s,r)=>s+r.cvr,0)/avail.length)+"%. Pooled across paired branches; inspect ablation for branch-specific analysis.":"Not retained."],
 ["Achieved solver gap",studies?studies.sensitivity.length+" supporting sensitivity runs":"Unavailable","Native solver gap; not the campaign objective difference."],
 ["Native runtime",studies?studies.sensitivity.length+" supporting sensitivity runs":"Unavailable","Separate fixed-control study."],
 ["LLM token count / temperature","Not retained in bundled archive","No invented values or uncertainty estimates."],
 ["Statistical inference","Not provided","The paired ablation and campaign do not establish independent replicates for arbitrary confidence intervals."]
 ].map(row));
 const all=selected(true),by=new Map(all.map(r=>[r.system+"-"+r.profile+"-"+r.scenario,r]));
 const pairs=all.filter(r=>r.system==="M1"&&r.feasible).flatMap(r=>{const b=by.get("M2-"+r.profile+"-"+r.scenario);return b?.feasible?[row([r.profile,r.scenario.replaceAll("_"," "),fmt(r.objective,4),fmt(b.objective,4),fmt(b.objective-r.objective,4)])]:[];});
 $("report-pairs").replaceChildren(...(pairs.length?pairs:[row(["No matched validated pair","—","—","—","—"])]));
}
for(const k of filterIds)$("report-"+k).addEventListener("change",update);
$("report-json").addEventListener("click",()=>{const url=URL.createObjectURL(new Blob([JSON.stringify({release:"v0.1.1",mode:"archive-only",cases:selected()},null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="hlrd-safe-evidence-selection.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
const results=await Promise.allSettled([loadCampaign(),loadStudies()]);if(results[0].status==="fulfilled"){cases=results[0].value.cases;ready=true;}if(results[1].status==="fulfilled")studies=results[1].value;update();
