import {profileControls,scaledDemand} from "./study-core.js";
export const bounds={W:{min:1,max:1000,step:1},p:{min:1,max:10,step:1},Ta:{min:1,max:24,step:.5},Th:{min:1,max:24,step:.5}};
export const scenarioNames={standard:"Standard operation",hub_failure:"Hub failure",route_blockage:"Route blockage"};
export const keys=Object.keys(bounds);
export function validateControls(c){return !!c&&keys.every(k=>{const v=c[k],b=bounds[k];return typeof v==="number"&&Number.isFinite(v)&&v>=b.min&&v<=b.max&&Number.isInteger(v/b.step);});}
export function matchingProfile(c){if(!validateControls(c))return null;for(let n=1;n<=18;n++){const p="MH"+n,q=profileControls(p);if(keys.every(k=>c[k]===q[k]))return p;}return null;}
export function checkPlan(plan){const errors=[];if(!validateControls(plan.controls))errors.push("Enter valid values within the displayed bounds.");if(!Object.hasOwn(scenarioNames,plan.scenario))errors.push("Choose a supported scenario.");if(!["M0","M1","M2"].includes(plan.system))errors.push("Choose a supported system.");if(plan.scenario==="hub_failure"&&plan.controls?.p>9)errors.push("With one unavailable hub, at most nine cities can open as hubs.");return errors;}
export function exactEvidence(plan,cases){const profile=matchingProfile(plan.controls);if(!profile||plan.customDemand||plan.disruption||checkPlan(plan).length)return null;return cases.find(r=>r.profile===profile&&r.scenario===plan.scenario&&r.system===plan.system)||null;}
export function deriveDemand(rows,controls){if(!validateControls(controls))throw Error("Invalid planning controls");const data=scaledDemand(rows,controls.W);return {rows:data,total:data.reduce((s,r)=>s+r.tonnes,0),pairCount:data.length};}
export function parsePlan(params){const profile=params.get("profile");if(!/^MH(?:[1-9]|1[0-8])$/.test(profile||""))return null;const system=params.get("system"),scenario=params.get("scenario");if(keys.some(k=>params.has(k))&&!keys.every(k=>params.has(k)))return null;const controls=keys.every(k=>params.has(k))?Object.fromEntries(keys.map(k=>[k,Number(params.get(k))])):profileControls(profile);const plan={profile,system,scenario,controls};return checkPlan(plan).length?null:plan;}
export function planQuery(plan){return new URLSearchParams({profile:plan.profile,system:plan.system,scenario:plan.scenario,...Object.fromEntries(keys.map(k=>[k,String(plan.controls[k])]))}).toString();}

// Uploaded values are relative OD weights, normalized to the configured W.
export function parseDemandCSV(text){
 if(typeof text!=="string"||text.length>65536)throw Error("CSV must be no larger than 64 KiB.");
 const lines=text.replace(/^\uFEFF/,"").trim().split(/\r?\n/);
 if(lines.shift()?.trim().toLowerCase()!=="origin,destination,demand"||lines.length!==90)throw Error("Use origin,destination,demand and exactly 90 ordered city pairs.");
 const rows=[],seen=new Set();for(const line of lines){const parts=line.split(",").map(x=>x.trim());const [origin,destination,raw]=parts;const demand=Number(raw);const key=origin+"-"+destination;if(parts.length!==3||! /^(?:[1-9]|10)$/.test(origin)||! /^(?:[1-9]|10)$/.test(destination)||origin===destination||seen.has(key)||! /^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(raw)||!Number.isFinite(demand)||demand<0||demand>1e9)throw Error("Invalid or duplicate OD row: "+key);seen.add(key);rows.push({origin,destination,demand});}
 if(!rows.some(r=>r.demand>0))throw Error("Total demand must be positive.");return rows;
}
