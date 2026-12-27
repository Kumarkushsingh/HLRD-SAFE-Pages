import {downloadNative} from "./result-core.js";
const $=id=>document.getElementById(id), local=location.protocol==="http:"&&location.hostname==="127.0.0.1";
let token="",selected=null,working=false,busy=false;
const create=(tag,value)=>{const e=document.createElement(tag);if(value!==undefined)e.textContent=value;return e;};
const svg=(tag,attrs={},value)=>{const e=document.createElementNS("http://www.w3.org/2000/svg",tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(value!==undefined)e.textContent=value;return e;};
const f=x=>typeof x==="number"&&Number.isFinite(x)?x.toLocaleString("en-US",{maximumFractionDigits:3}):"—";
async function get(path){const r=await fetch(path,{headers:{"X-HLRD-Token":token},cache:"no-store"});if(!r.ok)throw Error("Native evidence unavailable or being written.");return r.json();}
function stat(label,value){const a=create("article");a.append(create("span",label),create("strong",value));return a;}
function stage(label,value){const a=create("div");a.className="studio-stage";a.append(create("strong",label),create("span",value));return a;}
function chart(id,points,series){
 const e=$(id);e.replaceChildren();if(!points.length){e.append(svg("text",{x:20,y:95},"No native time-series observations retained."));return;}
 const vals=points.flatMap(p=>series.map(s=>p[s.key])).filter(Number.isFinite),lo=Math.min(...vals),hi=Math.max(...vals),span=hi-lo||Math.max(Math.abs(hi)*.01,1),end=Math.max(1,...points.map(p=>p.seconds)),x=t=>56+390*t/end,y=v=>160-133*(v-lo)/span;
 for(let i=0;i<4;i++){const v=lo+span*i/3,yy=y(v);e.append(svg("line",{x1:56,x2:446,y1:yy,y2:yy}),svg("text",{x:4,y:yy+4},f(v)));}
 e.append(svg("text",{x:56,y:185},"0 s"),svg("text",{x:412,y:185},f(end)+" s"));
 for(const s of series){const values=points.filter(p=>Number.isFinite(p[s.key]));e.append(svg("polyline",{points:values.map(p=>x(p.seconds)+","+y(p[s.key])).join(" "),stroke:s.color}));if(values.length===1)e.append(svg("circle",{cx:x(values[0].seconds),cy:y(values[0][s.key]),r:4,fill:s.color}));}
}
function show(r){selected=r;const terminal=["PASS","FAIL"].includes(r.status);$("native-state").textContent=r.run_id+" · "+r.system+" / "+r.profile+" / "+r.scenario+" · "+r.status+(r.next_action?" · "+r.next_action.replaceAll("_"," "):"");
 $("native-metrics").replaceChildren(stat("Native incumbent",f(r.metrics.ObjVal)),stat("Native bound",f(r.metrics.ObjBound)),stat("Achieved gap",r.metrics.gap_percent==null?"—":f(r.metrics.gap_percent)+"%"),stat("Solver runtime",r.metrics.Runtime==null?"—":f(r.metrics.Runtime)+" s"));
 $("native-stages").replaceChildren(...(r.stages.length?r.stages.map(x=>stage(x.stage,x.evidence)):[create("p","No checkpoint artifact retained yet.")]));
 $("native-checks").replaceChildren(...(Object.keys(r.checks).length?Object.entries(r.checks).map(([k,v])=>stage(k.replaceAll("_"," "),v)):[create("p","No native verification outcome retained yet.")]));
 chart("native-cost-chart",r.convergence,[{key:"incumbent",color:"#318b88"},{key:"best_bound",color:"#d58b32"}]);chart("native-gap-chart",r.convergence,[{key:"gap_percent",color:"#318b88"}]);$("native-convergence-note").textContent=r.convergence.length?r.convergence.length+" actual rows in the latest invocation's Gurobi MIP table. No interpolation.":"The qualified reviewer may buffer or omit native solver logs. Final metrics are shown only when recorded; missing progress is not estimated.";
 $("native-review-state").textContent=r.review_pending?"Native M2 review pause · open the current dossier and queue the terminal questionnaire.":terminal?"Terminal result retained · "+(r.import_eligible?"hash-bound validated result can be exported.":"not eligible for validated notebook import."):"No current formulation-approval pause.";
 for(const id of ["native-review","native-decision","native-resume"])$(id).disabled=busy||!r.review_pending;
 $("native-dossier-pdf").disabled=!r.review_pdf_available;$("native-report").disabled=busy||!terminal;$("native-report-pdf").disabled=!r.report_pdf_available;$("native-export").disabled=!r.import_eligible;
}
function clear(){selected=null;$("native-metrics").replaceChildren();$("native-stages").replaceChildren();$("native-checks").replaceChildren();chart("native-cost-chart",[],[]);chart("native-gap-chart",[],[]);for(const id of ["native-review","native-decision","native-resume","native-dossier-pdf","native-report","native-report-pdf","native-export"])$(id).disabled=true;}
async function poll(){if(!local||working)return;working=true;try{const s=await fetch("/api/status",{cache:"no-store"}).then(r=>r.json());if(!s.local||!s.token)throw Error("Local connection required.");token=s.token;busy=["pending","running"].includes(s.phase);$("native-studio").hidden=false;const data=await get("/api/runs"),select=$("native-run"),prev=select.value;
 const options=data.runs.map(r=>new Option(r.system+" · "+r.profile+" · "+r.scenario+" · "+r.status+" · "+r.run_id.slice(-10),r.run_id));select.replaceChildren(new Option("Select a native run",""),...options);select.value=data.runs.some(r=>r.run_id===prev)?prev:data.runs[0]?.run_id||"";
 if(select.value)show(await get("/api/run?id="+encodeURIComponent(select.value)));else{clear();$("native-state").textContent="No fresh reviewer run found. Queue a fresh frozen case above.";}
 }catch(e){clear();$("native-state").textContent=e.message;}finally{working=false;}}
$("native-run").addEventListener("change",()=>{clear();poll();});
async function queue(action){if(!selected||busy)return;busy=true;const id=selected.run_id;try{const r=await fetch("/api/queue",{method:"POST",headers:{"Content-Type":"application/json","X-HLRD-Token":token},body:JSON.stringify({action,run_dir:"outputs/reviewer96/runs/"+id})});if(!r.ok)throw Error("Native operation rejected.");$("native-review-state").textContent="Queued "+action+". Confirm the exact operation in your terminal.";}catch(e){$("native-review-state").textContent=e.message;}finally{poll();}}
for(const [id,action] of [["native-review","review"],["native-decision","decide"],["native-resume","resume"],["native-report","report"]])$(id).addEventListener("click",()=>queue(action));
async function pdf(kind){if(!selected)return;try{const r=await fetch("/api/run/pdf?id="+encodeURIComponent(selected.run_id)+"&kind="+kind,{headers:{"X-HLRD-Token":token},cache:"no-store"});if(!r.ok)throw Error("Current bound native PDF unavailable.");const url=URL.createObjectURL(await r.blob()),a=create("a");a.href=url;a.download=selected.run_id+"-"+kind+".pdf";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(e){$("native-review-state").textContent=e.message;}}
$("native-dossier-pdf").addEventListener("click",()=>pdf("review"));$("native-report-pdf").addEventListener("click",()=>pdf("report"));$("native-export").addEventListener("click",()=>{try{downloadNative(selected.import_record);}catch(e){$("native-review-state").textContent=e.message;}});
if(local){poll();setInterval(poll,3000);}
