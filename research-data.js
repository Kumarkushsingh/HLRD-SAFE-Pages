import {validateCampaign,key,scenarios} from "./analytics-core.js";
import {validateStudy} from "./study-core.js";
const cache=new Map();
export function loadJSON(path){
 if(!cache.has(path))cache.set(path,fetch(new URL(path,import.meta.url)).then(r=>{if(!r.ok)throw Error("Unavailable: "+path);return r.json();}).catch(e=>{cache.delete(path);throw e;}));
 return cache.get(path);
}
export const loadCampaign=()=>loadJSON("./campaign.json").then(validateCampaign);
export const loadStudies=()=>loadJSON("./studies/evidence.json").then(validateStudy);
export async function loadNetwork(){
 const data=await loadJSON("./mh1-comparison.json");
 if(!Array.isArray(data.nodes)||data.nodes.length!==10||!Array.isArray(data.cases)||data.cases.length!==3||!["relaxed_normal","hub_failure","route_blockage"].every(s=>data.cases.some(c=>c.scenario===s)))throw Error("Invalid network evidence");
 return data;
}
export function caseURL(record){
 const url=new URL("./analytics.html",import.meta.url);
 url.searchParams.set("case",typeof record==="string"?record:key(record));
 return url;
}
export {scenarios};
