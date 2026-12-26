import {validateStudy,ablationSummary,branchName,branchDesc,names,fmt} from "./study-core.js";
const $=id=>document.getElementById(id);
const ns="http://www.w3.org/2000/svg";
const element=(t,v)=>{let e=document.createElement(t);if(v!==undefined)e.textContent=v;return e;};
function svg(t,attrs={},value){const e=document.createElementNS(ns,t);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(value!==undefined)e.textContent=value;return e;}
const chart=(label)=>svg("svg",{viewBox:"0 0 500 260",role:"img","aria-label":label});
function cellRow(values){const tr=element("tr");for(const value of values)tr.append(element("td",value));return tr;}
function selectPoint(W){$("demand-point").value=String(W);drawSensitivity();}
let data;
function drawSensitivity(){
 const values=data.sensitivity,chosen=values.find(x=>x.W===+$("demand-point").value);
 const g=chart("Transportation cost by demand, cost in model units");const x=i=>66+i*98,y=v=>210-v/20000*180;
 for(let v=0;v<=20000;v+=5000){g.append(svg("line",{x1:62,y1:y(v),x2:474,y2:y(v),class:"gridline"}),svg("text",{x:57,y:y(v)+4,"text-anchor":"end","font-size":10},fmt(v,0)));}
 for(const [k,color] of [["total_cost","#1b997a"],["access_cost","#4285aa"],["inter_hub_cost","#bd8a43"]]){
  g.append(svg("polyline",{points:values.map((r,i)=>x(i)+","+y(r[k])).join(" "),fill:"none",stroke:color,"stroke-width":k==="total_cost"?3:2}));
  values.forEach((r,i)=>{const point=svg("circle",{cx:x(i),cy:y(r[k]),r:r.W===chosen.W?6:4,fill:color,stroke:r.W===chosen.W?"currentColor":color,"stroke-width":1.5,tabindex:0,role:"button","aria-label":r.W+" tonnes, "+k.replaceAll("_"," ")+" "+fmt(r[k]),class:"chart-point"});point.append(svg("title",{},fmt(r[k])));point.addEventListener("click",()=>selectPoint(r.W));point.addEventListener("keydown",ev=>{if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();selectPoint(r.W);}});g.append(point);});
 }
 values.forEach((r,i)=>g.append(svg("text",{x:x(i),y:232,"text-anchor":"middle","font-size":11},r.W)));
 g.append(svg("text",{x:265,y:250,"text-anchor":"middle","font-size":11},"Demand (tonnes)"));$("cost-chart").replaceChildren(g);
 const legend=element("div");legend.className="legend-row";for(let [k,c] of [["Total cost","#1b997a"],["Access","#4285aa"],["Inter-hub","#bd8a43"]]){let s=element("span"),i=element("i");i.className="swatch";i.style.setProperty("--swatch",c);s.append(i,document.createTextNode(k));legend.append(s);}$("cost-chart").append(legend);
 const fleet=chart("Allocated inter-hub vehicle counts by demand");const fy=v=>210-v/8*180;
 for(let v=0;v<=8;v+=2)fleet.append(svg("line",{x1:62,y1:fy(v),x2:474,y2:fy(v),class:"gridline"}),svg("text",{x:54,y:fy(v)+4,"text-anchor":"end","font-size":11},v));
 values.forEach((r,i)=>{let cumulative=0;for(let [k,c] of [["trucks","#4285aa"],["trailers","#bd8a43"],["freight_trains","#1b997a"]]){if(r[k])fleet.append(svg("rect",{x:x(i)-20,y:fy(cumulative+r[k]),width:40,height:r[k]*180/8,fill:c}));cumulative+=r[k];}fleet.append(svg("text",{x:x(i),y:fy(cumulative)-7,"text-anchor":"middle","font-size":12},cumulative),svg("text",{x:x(i),y:232,"text-anchor":"middle","font-size":11},r.W));});
 fleet.append(svg("text",{x:265,y:250,"text-anchor":"middle","font-size":11},"Demand (tonnes)"));$("fleet-chart").replaceChildren(fleet);
 $("sensitivity-stats").replaceChildren(...[["Total cost (model units)",fmt(chosen.total_cost)],["Access cost",fmt(chosen.access_cost)],["Inter-hub cost",fmt(chosen.inter_hub_cost)],["Allocated fleet",chosen.fleet],["Freight trains",chosen.freight_trains],["Achieved gap",fmt(chosen.achieved_gap_percent,4)+"%"]].map(([k,v])=>{const a=element("article");a.append(element("span",k),element("strong",v));return a;}));
 $("sensitivity-detail").textContent="Open hubs: "+chosen.hubs.map(h=>names[h]).join(", ")+" · Saved primal replay: "+chosen.validation+" · Cost reconciliation: "+chosen.reconciliation+" · Run: "+chosen.run_id;
 $("sensitivity-rows").replaceChildren(...values.map(r=>{let tr=cellRow([r.W,fmt(r.total_cost),fmt(r.access_cost),fmt(r.inter_hub_cost),r.trucks,r.trailers,r.freight_trains,fmt(r.achieved_gap_percent,4)]);tr.setAttribute("aria-selected",String(r.W===chosen.W));return tr;}));
}
function drawAblation(){
 const rows=data.ablation.filter(r=>(!$("ab-profile").value||r.profile===$("ab-profile").value)&&(!$("ab-scenario").value||r.scenario===$("ab-scenario").value));
 const sums=ablationSummary(rows);$("ablation-bars").replaceChildren(...sums.map(r=>{const item=element("div");item.className="study-bar";item.append(element("strong",branchName(r.branch)));for(const [n,label,color] of [[r.valid,"Mathematically valid","#4285aa"],[r.accepted,"Operationally accepted","#1b997a"]]){const col=element("div");const labelEl=element("strong",label+" "+n+"/"+r.n);const track=element("div");track.className="analytics-track";const fill=element("span");fill.style.width=(r.n?n/r.n*100:0)+"%";fill.style.background=color;track.append(fill);col.append(labelEl,track);item.append(col);}item.title=branchDesc[r.branch];return item;}));
 $("ablation-rows").replaceChildren(...sums.map(r=>cellRow([branchName(r.branch)+" · "+branchDesc[r.branch],r.n,r.valid,r.invalid,r.unresolved,r.accepted])));
 const selector=$("ab-candidate"),old=selector.value;selector.replaceChildren(...[...new Set(rows.map(r=>r.candidate))].map(v=>{const opt=element("option",v);opt.value=v;return opt;}));if([...selector.options].some(o=>o.value===old))selector.value=old;drawPair();
}
function drawPair(){$("ab-pair").replaceChildren(...data.ablation.filter(r=>r.candidate===$("ab-candidate").value).map(r=>cellRow([branchName(r.branch),r.math.replaceAll("_"," "),r.accepted?"Yes":"No",fmt(r.cvr),r.repairs,r.human_decision||"—"])));}
try{const r=await fetch("./studies/evidence.json");if(!r.ok)throw Error("Data unavailable");data=validateStudy(await r.json());$("demand-point").addEventListener("change",drawSensitivity);$("ab-profile").addEventListener("change",drawAblation);$("ab-scenario").addEventListener("change",drawAblation);$("ab-candidate").addEventListener("change",drawPair);$("print-studies").addEventListener("click",()=>window.print());drawSensitivity();drawAblation();$("studies").hidden=false;$("study-load").hidden=true;}catch(e){console.error(e);$("study-load").textContent="Supporting study data unavailable or failed integrity validation. Retry the page or open the linked research release.";}
