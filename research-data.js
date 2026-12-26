import {validateCampaign,key,scenarios} from "./analytics-core.js";
import {validateStudy} from "./study-core.js";
import {apiGet,getDataPreference} from "./api-client.js";
const cache=new Map(),sourceStates=new Map();
function reportSource(name,state){
 sourceStates.set(name,state);
 if(typeof document==="undefined")return;
 const footer=document.querySelector("footer");if(!footer)return;
 let status=footer.querySelector(".evidence-source");
 if(!status){status=document.createElement("p");status.className="offline-status evidence-source";status.setAttribute("role","status");footer.append(status);}
 status.textContent=[...sourceStates].map(([label,value])=>label+": "+value).join(" · ");
}
async function evidence(name,endpoint,path,validate){
 if(getDataPreference()==="api"){
  try{const data=validate(await apiGet(endpoint));reportSource(name,"API archive");return data;}
  catch{reportSource(name,"local archive fallback");}
 }
 return validate(await loadJSON(path));
}
export function loadJSON(path){
 if(!cache.has(path))cache.set(path,fetch(new URL(path,import.meta.url)).then(r=>{if(!r.ok)throw Error("Unavailable: "+path);return r.json();}).catch(e=>{cache.delete(path);throw e;}));
 return cache.get(path);
}
export const loadCampaign=()=>evidence("Campaign","/v1/campaign","./campaign.json",validateCampaign);
export const loadStudies=()=>evidence("Studies","/v1/studies","./studies/evidence.json",validateStudy);
export const loadNetwork=()=>evidence("Network","/v1/network","./mh1-comparison.json",validateNetwork);
function validateNetwork(data){
 if(!Array.isArray(data.nodes)||data.nodes.length!==10||!Array.isArray(data.cases)||data.cases.length!==3||!["relaxed_normal","hub_failure","route_blockage"].every(s=>data.cases.some(c=>c.scenario===s)))throw Error("Invalid network evidence");
 return data;
}
export function caseURL(record){
 const url=new URL("./analytics.html",import.meta.url);
 url.searchParams.set("case",typeof record==="string"?record:key(record));
 return url;
}
export {scenarios};
