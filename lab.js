import {loadStudies,loadNetwork} from "./research-data.js";
import {svg} from "./research-ui.js";
import {validateStudy,scaledDemand,profileControls,names,fmt} from "./study-core.js";
const $=id=>document.getElementById(id);
const el=(t,v)=>{let n=document.createElement(t);if(v!==undefined)n.textContent=v;return n;};
const NS="http://www.w3.org/2000/svg";

const constraints=[
 ["Set and index grounding","N,  Pₖ,  Πₖₗ,  Vπ","N contains ten study cities; Pₖ contains grounded access routes ending at hub k, Πₖₗ eligible inter-hub routes, and Vπ compatible vehicles. Route eligibility is established before model generation.","Grounding · route eligibility"],
 ["Cost minimization","min  Σρ cρ zρ + Σπ,v cπᵛ uπᵛ","Minimize access-route costs and inter-hub vehicle costs. zρ selects an access route; uπᵛ dimensions vehicles on an eligible hub route. Coefficients and route options depend on the grounded instance.","Objective · cost consistency"],
 ["Exact hub count","Σₖ∈N xₖₖ = p","Exactly p cities operate as hubs. The diagonal assignment xₖₖ identifies hub opening.","Structural invariant · hub count"],
 ["Assignment and opening","Σₖ∈N xᵢₖ = 1;  xᵢₖ ≤ xₖₖ","Every city is assigned to one opened hub, including hub self-assignment. An unavailable hub cannot be selected but its demand must still be served.","Structural invariant · assignment"],
 ["Access route consistency","xᵢₖ = Σρ∈Pₖ: i∈ρ zρ   (i ≠ k)","Each non-hub city assignment must be backed by a selected grounded access route containing that city and ending at its assigned hub. This is the relationship demonstrated in the archived formulation repair example.","Structural verification · I2_ASSIGNMENT_ROUTE_EQUIVALENCE"],
 ["Service eligibility","tρ ≤ Tₐ;  tπ ≤ Tₕ","Access and inter-hub routes must satisfy their respective grounded travel-time limits. Strict one-vehicle and relaxed multi-vehicle access pools differ; these inequalities summarize the eligibility condition, not the full model.","Grounding · travel-time filters"],
 ["Demand and OD routing","wᵢⱼ = W dᵢⱼ / Σₐ≠ᵦ dₐᵦ","All ninety ordered OD pairs preserve their original shares. Inter-hub routing variables link shipment origins and destinations to assigned hubs; flow conservation and path eligibility are required.","Demand grounding · flow conservation"],
 ["Fleet capacity","allocated capacity ≥ freight carried","Compatible integer vehicle counts on eligible inter-hub routes must cover the associated freight. The full model uses route/subpath incidence to account for shared capacity.","Capacity and integrality · numerical validation"]
];
function stats(target,rows){$(target).replaceChildren(...rows.map(([k,v])=>{let a=el("article");a.append(el("span",k),el("strong",v));return a;}));}
for(let n=1;n<=18;n++)$("lab-profile").append(el("option","MH"+n));
for(const id of ["origin-city","network-city"]){for(const [k,name] of Object.entries(names)){const o=el("option",name);o.value=k;$(id).append(o);}}
function selectEquation(i){for(const [index,b] of [...$("equation-list").children].entries())b.setAttribute("aria-pressed",String(i===index));const [title,eq,desc,check]=constraints[i];const box=$("equation-detail");const code=el("div",eq);code.className="equation";const note=el("p",check);note.className="mini-status";box.replaceChildren(el("h3",title),code,el("p",desc),el("hr"),note);}
constraints.forEach(([title],i)=>{const b=el("button",title);b.type="button";b.addEventListener("click",()=>selectEquation(i));$("equation-list").append(b);});selectEquation(0);
function profile(){const c=profileControls($("lab-profile").value);stats("profile-stats",[["Total demand",c.W+" t"],["Selected hubs",c.p],["Access / inter-hub limits",c.Ta+" / "+c.Th+" h"]]);const scenario=$("lab-scenario").value;$("policy").textContent=scenario==="standard"?"Strict one-vehicle access; time and compatibility limits apply.":scenario==="hub_failure"?"Relaxed multi-vehicle access; the frozen failed hub loses its hub role, but its city demand remains.":"Relaxed multi-vehicle access; eligible routes crossing the frozen blocked connection in either direction are removed. No OD demand is removed."; $("demand-slider").value=c.W;drawDemand();}
$("lab-profile").addEventListener("change",profile);$("lab-scenario").addEventListener("change",profile);
let studies,network;
function drawDemand(){if(!studies)return;const W=+$("demand-slider").value;const scaled=scaledDemand(studies.demand,W);const rows=scaled.filter(r=>r.origin===$("origin-city").value);stats("demand-stats",[["Total scaled demand",fmt(scaled.reduce((s,r)=>s+r.tonnes,0),4)+" t"],["Origin outbound",fmt(rows.reduce((s,r)=>s+r.tonnes,0),4)+" t"],["Ordered OD pairs",scaled.length]]);$("od-rows").replaceChildren(...rows.map(r=>{const tr=el("tr");tr.append(el("td",names[r.destination]),el("td",fmt(r.demand,5)),el("td",fmt(r.tonnes,5)));return tr;}));}
$("demand-slider").addEventListener("input",drawDemand);$("origin-city").addEventListener("change",drawDemand);profile();
function updateMap(){
 const record=network.cases.find(r=>r.scenario===$("network-scenario").value),nodeMap=new Map(network.nodes.map(n=>[n.id,n])),focus=$("network-city").value;
 const points=new Map(network.nodes.map(n=>[n.id,[42+(n.lon-72.5)*61,35+(21.5-n.lat)*64]]));
 const g=svg("svg",{viewBox:"0 0 500 390",role:"group","aria-label":"Interactive schematic of archived Maharashtra plan"}),defs=svg("defs"),arrow=svg("marker",{id:"route-arrow",viewBox:"0 0 10 10",refX:9,refY:5,markerWidth:4,markerHeight:4,orient:"auto-start-reverse"});arrow.append(svg("path",{d:"M0 0L10 5L0 10Z",fill:"#4285aa"}));defs.append(arrow);g.append(defs);
 for(let i=30;i<500;i+=40)g.append(svg("line",{x1:i,y1:0,x2:i,y2:390,stroke:"var(--line)","stroke-opacity":.5}));
 for(let i=30;i<390;i+=40)g.append(svg("line",{x1:0,y1:i,x2:500,y2:i,stroke:"var(--line)","stroke-opacity":.5}));
 function pathLine(path,stroke,width,dash,arrowed=false){const a={points:path.map(id=>points.get(id).join(",")).join(" "),fill:"none",stroke,"stroke-width":width,"stroke-linecap":"round","stroke-linejoin":"round"};if(dash)a["stroke-dasharray"]=dash;if(arrowed)a["marker-end"]="url(#route-arrow)";g.append(svg("polyline",a));}
 const visible=record.paths.filter(r=>r.tonnes>=+$("network-threshold").value);
 if($("freight-layer").checked)for(const r of visible)pathLine(r.nodes,"#4285aa",1.2+Math.min(5,r.tonnes/6),null,true);
 const access=record.accessPaths[focus];if(access&&$("access-layer").checked)pathLine(access,"#a785d4",3,"5 4");
 if(record.blockedLink)pathLine(record.blockedLink,"#d36262",4,"6 5");
 const position={Mumbai:[10,-9],Pune:[9,17],Nagpur:[-53,-13],Nashik:[-42,-13],Aurangabad:[-47,19],Amravati:[10,-12],Kolhapur:[10,15],Solapur:[9,15],Akola:[-32,18],Jalgaon:[-25,-14]};
 for(const n of network.nodes){const [x,y]=points.get(n.id),isHub=record.hubs.includes(n.id),failed=record.failedHubs.includes(n.id);const item=svg("g",{tabindex:0,role:"button","aria-label":n.name+(isHub?" open hub":failed?" unavailable as hub":" study city"),"aria-pressed":String(n.id===focus)});if(n.id===focus)item.append(svg("circle",{cx:x,cy:y,r:16,fill:"none",stroke:"var(--accent)","stroke-width":2}));item.append(svg("circle",{cx:x,cy:y,r:isHub?9:6,fill:failed?"#d36262":isHub?"#229b7d":"#7e9a9a",stroke:"var(--paper)","stroke-width":2}));if(failed)item.append(svg("text",{x,y:y+3,"text-anchor":"middle"},"×"));const [dx,dy]=position[n.name]||[10,-10];item.append(svg("text",{x:x+dx,y:y+dy},n.name));const choose=()=>{$("network-city").value=n.id;updateMap();};item.addEventListener("click",choose);item.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();choose();}});g.append(item);}
 $("network-map").replaceChildren(g);
 const baseline=network.cases.find(r=>r.scenario==="relaxed_normal");stats("network-stats",[["Objective",fmt(record.objective)],["Change vs reference",(100*(record.objective/baseline.objective-1)).toFixed(2)+"%"],["Opened hubs",record.hubs.length],["Inter-hub vehicles",Object.values(record.fleet).reduce((a,b)=>a+b,0)]]);
 $("city-title").textContent=names[focus];$("city-info").textContent="Assigned hub: "+names[record.assignments[focus]]+" · "+(access?"Access path: "+access.map(id=>names[id]).join(" → "):"Hub self-assignment")+" · "+(record.failedHubs.includes(focus)?"Unavailable as a candidate hub":"Eligible city");
 const block=record.blockedLink;const usedPaths=[...record.paths.map(x=>x.nodes),...Object.values(record.accessPaths)];
 const traversed=block&&usedPaths.some(path=>path.some((id,i)=>i>0&&((id===block[0]&&path[i-1]===block[1])||(id===block[1]&&path[i-1]===block[0]))));
 const checks=[["Exactly p hubs",record.hubs.length===record.controls.p],["All cities assigned to opened hubs",network.nodes.every(n=>record.hubs.includes(record.assignments[n.id]))],["Unavailable hubs not opened",!record.failedHubs.some(h=>record.hubs.includes(h))],["Blocked connection absent in listed paths",!traversed]];
 $("network-checks").replaceChildren(...checks.map(([s,pass])=>el("p",(pass?"✓ ":"✗ ")+s)));
 $("network-routes").replaceChildren(...visible.map(r=>{const tr=el("tr");tr.append(el("td",r.nodes.map(id=>names[id]).join(" → ")),el("td",fmt(r.tonnes,4)));return tr;}));if(!visible.length){const r=el("tr"),td=el("td","No archived paths meet this filter.");td.colSpan=2;r.append(td);$("network-routes").append(r);}
}

try{studies=await loadStudies();drawDemand();}catch(e){$("demand-stats").textContent="Demand archive unavailable.";}
try{network=await loadNetwork();const scenario=new URLSearchParams(location.search).get("scenario");if(network.cases.some(r=>r.scenario===scenario))$("network-scenario").value=scenario;for(const id of ["network-scenario","network-city","network-threshold","access-layer","freight-layer"])$(id).addEventListener("change",updateMap);updateMap();$("network-load").hidden=true;$("network-body").hidden=false;}catch(e){console.error(e);$("network-load").textContent="Archived network could not be loaded.";}
