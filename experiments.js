import {loadStudies} from "./research-data.js";
import {svg} from "./research-ui.js";
import {bindChartExports} from "./chart-tools.js";
import {validateStudy,ablationSummary,pairedTransitions,branchName,branchDesc,names,fmt} from "./study-core.js";
const $=id=>document.getElementById(id);
const ns="http://www.w3.org/2000/svg";
const element=(t,v)=>{let e=document.createElement(t);if(v!==undefined)e.textContent=v;return e;};

const chart=(label)=>svg("svg",{viewBox:"0 0 520 300",role:"group","aria-label":label});
function cellRow(values){const tr=element("tr");for(const value of values)tr.append(element("td",value));return tr;}
function selectPoint(W){$("demand-point").value=String(W);drawSensitivity();}
let data;
const series=[["total_cost","Total cost","#1b997a"],["access_cost","Access cost","#4285aa"],["inter_hub_cost","Inter-hub cost","#bd8a43"]];
const fleetSeries=[["trucks","Truck","#4285aa"],["trailers","Trailer","#bd8a43"],["freight_trains","Freight train","#1b997a"]];
function legend(items){const e=element("div");e.className="legend-row";for(const [,label,color] of items){const s=element("span"),i=element("i");i.className="swatch";i.style.setProperty("--swatch",color);s.append(i,document.createTextNode(label));e.append(s);}return e;}
function interactive(node,r,label){node.setAttribute("role","button");node.setAttribute("tabindex","0");node.setAttribute("aria-label",label);node.setAttribute("aria-pressed",String(r.W===+ $("demand-point").value));node.classList.add("chart-point");node.append(svg("title",{},label));node.addEventListener("click",()=>selectPoint(r.W));node.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();selectPoint(r.W);const replacement=document.querySelector('[aria-label="'+label+'"]');replacement?.focus();}});}
function drawSensitivity(){
 const values=data.sensitivity,chosen=values.find(x=>x.W===+ $("demand-point").value);
 const left=74,right=500,top=26,bottom=238,step=(right-left)/values.length,x=i=>left+(i+.5)*step;
 const mode=$("cost-mode").value,seriesShown=mode==="total"?series.slice(0,1):mode==="components"?series.slice(1):series;
 const maxCost=Math.ceil(Math.max(...values.flatMap(r=>seriesShown.map(([k])=>r[k])))/5000)*5000;
 const y=v=>bottom-v/maxCost*(bottom-top);
 const g=chart("Transportation cost by demand, model cost units");
 g.append(svg("rect",{x:x(values.indexOf(chosen))-step/2+2,y:top,width:step-4,height:bottom-top,fill:"#1b997a","fill-opacity":.09,rx:5}));
 for(let v=0;v<=maxCost;v+=5000)g.append(svg("line",{x1:left,y1:y(v),x2:right,y2:y(v),class:"gridline",stroke:"#dbe5e1"}),svg("text",{x:left-9,y:y(v)+4,"text-anchor":"end","font-size":11},fmt(v,0)));
 g.append(svg("text",{x:13,y:15,"font-size":11,"font-weight":"600"},"Model cost units"));
 for(const [k,label,color] of seriesShown){
  g.append(svg("polyline",{points:values.map((r,i)=>x(i)+","+y(r[k])).join(" "),fill:"none",stroke:color,"stroke-width":k==="total_cost"?3:2.25,"stroke-linejoin":"round","stroke-linecap":"round"}));
  values.forEach((r,i)=>{const point=svg("circle",{cx:x(i),cy:y(r[k]),r:r.W===chosen.W?6:4.5,fill:color,stroke:r.W===chosen.W?"currentColor":color,"stroke-width":1.5});interactive(point,r,r.W+" tonnes, "+label+" "+fmt(r[k]));g.append(point);});
 }
 const fleet=chart("Allocated inter-hub fleet by demand, vehicle count");const maxFleet=Math.ceil(Math.max(...values.map(r=>r.fleet))/2)*2+2,fy=v=>bottom-v/maxFleet*(bottom-top);
 fleet.append(svg("rect",{x:x(values.indexOf(chosen))-step/2+2,y:top,width:step-4,height:bottom-top,fill:"#1b997a","fill-opacity":.09,rx:5}));
 for(let v=0;v<=maxFleet;v+=2)fleet.append(svg("line",{x1:left,y1:fy(v),x2:right,y2:fy(v),class:"gridline",stroke:"#dbe5e1"}),svg("text",{x:left-9,y:fy(v)+4,"text-anchor":"end","font-size":11},v));
 fleet.append(svg("text",{x:13,y:15,"font-size":11,"font-weight":"600"},"Vehicles"));
 values.forEach((r,i)=>{let cumulative=0;const bar=svg("g");for(const [k,label,c] of fleetSeries){const n=r[k];if(n){const rect=svg("rect",{x:x(i)-22,y:fy(cumulative+n),width:44,height:fy(0)-fy(n),fill:c});rect.append(svg("title",{},label+": "+n));bar.append(rect);if(n>=2)bar.append(svg("text",{x:x(i),y:fy(cumulative+n/2)+4,"text-anchor":"middle","font-size":11,fill:"#ffffff","font-weight":"700",style:"fill:#fff"},n));}cumulative+=n;}bar.append(svg("text",{x:x(i),y:fy(cumulative)-8,"text-anchor":"middle","font-size":12,"font-weight":"700"},cumulative));interactive(bar,r,r.W+" tonnes, "+r.fleet+" vehicles");fleet.append(bar);});
 for(const plot of [g,fleet]){values.forEach((r,i)=>plot.append(svg("text",{x:x(i),y:bottom+20,"text-anchor":"middle","font-size":11,"font-weight":r.W===chosen.W?"700":"400"},r.W)));plot.append(svg("text",{x:(left+right)/2,y:282,"text-anchor":"middle","font-size":11},"Demand (tonnes)"));}
 $("cost-chart").replaceChildren(g,legend(seriesShown));$("fleet-chart").replaceChildren(fleet,legend(fleetSeries));
 $("chart-selection").textContent=chosen.W+" t · cost "+fmt(chosen.total_cost)+" model units · "+chosen.fleet+" inter-hub vehicles";
 $("sensitivity-stats").replaceChildren(...[["Total cost (model units)",fmt(chosen.total_cost)],["Access cost",fmt(chosen.access_cost)],["Inter-hub cost",fmt(chosen.inter_hub_cost)],["Allocated fleet",chosen.fleet],["Freight trains",chosen.freight_trains],["Achieved gap",fmt(chosen.achieved_gap_percent,4)+"%"]].map(([k,v])=>{const a=element("article");a.append(element("span",k),element("strong",v));return a;}));
 $("sensitivity-detail").textContent="Open hubs: "+chosen.hubs.map(h=>names[h]).join(", ")+" · Saved primal replay: "+chosen.validation+" · Cost reconciliation: "+chosen.reconciliation+" · Run: "+chosen.run_id;
 $("sensitivity-rows").replaceChildren(...values.map(r=>{let tr=cellRow([r.W,fmt(r.total_cost),fmt(r.access_cost),fmt(r.inter_hub_cost),r.trucks,r.trailers,r.freight_trains,fmt(r.achieved_gap_percent,4)]);tr.setAttribute("aria-selected",String(r.W===chosen.W));return tr;}));
}
function drawAblation(){
 const rows=data.ablation.filter(r=>(!$("ab-profile").value||r.profile===$("ab-profile").value)&&(!$("ab-scenario").value||r.scenario===$("ab-scenario").value));
 const sums=ablationSummary(rows);$("ablation-bars").replaceChildren(...sums.map(r=>{const item=element("div");item.className="study-bar";item.append(element("strong",branchName(r.branch)));for(const [n,label,color] of [[r.valid,"Mathematically valid","#4285aa"],[r.accepted,"Operationally accepted","#1b997a"]]){const col=element("div");const labelEl=element("strong",label+" "+n+"/"+r.n);const track=element("div");track.className="analytics-track";const fill=element("span");fill.style.width=(r.n?n/r.n*100:0)+"%";fill.style.background=color;track.append(fill);col.append(labelEl,track);item.append(col);}item.title=branchDesc[r.branch];return item;}));
 $("ablation-rows").replaceChildren(...sums.map(r=>cellRow([branchName(r.branch)+" · "+branchDesc[r.branch],r.n,r.valid,r.invalid,r.unresolved,r.accepted])));
 $("paired-transition-rows").replaceChildren(...pairedTransitions(rows).map(r=>cellRow([branchName(r.from)+" → "+branchName(r.to),r.n,r.validGained,r.validLost,r.acceptedGained,r.acceptedLost])));
 const selector=$("ab-candidate"),old=selector.value;selector.replaceChildren(...[...new Set(rows.map(r=>r.candidate))].map(v=>{const opt=element("option",v);opt.value=v;return opt;}));if([...selector.options].some(o=>o.value===old))selector.value=old;drawPair();
}
function drawPair(){$("ab-pair").replaceChildren(...data.ablation.filter(r=>r.candidate===$("ab-candidate").value).map(r=>cellRow([branchName(r.branch),r.math.replaceAll("_"," "),r.accepted?"Yes":"No",fmt(r.cvr),r.repairs,r.human_decision||"—"])));}
try{data=await loadStudies();$("demand-point").addEventListener("change",drawSensitivity);$("cost-mode").addEventListener("change",drawSensitivity);bindChartExports();$("ab-profile").addEventListener("change",drawAblation);$("ab-scenario").addEventListener("change",drawAblation);$("ab-candidate").addEventListener("change",drawPair);$("print-studies").addEventListener("click",()=>window.print());drawSensitivity();drawAblation();$("studies").hidden=false;$("study-load").hidden=true;}catch(e){console.error(e);$("study-load").textContent="Supporting study data unavailable or failed integrity validation. Retry the page or open the linked research release.";}
