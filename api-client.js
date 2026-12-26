export const API_BASE="https://hlrd-safe-api.onrender.com";
const PREF="hlrd-safe-evidence-source";
export function getDataPreference(){try{return localStorage.getItem(PREF)==="api"?"api":"archive";}catch{return "archive";}}
export function setDataPreference(value){try{localStorage.setItem(PREF,value==="api"?"api":"archive");return true;}catch{return false;}}
export async function apiGet(path,{timeout=5000}={}){
 const url=new URL(path,API_BASE);
 if(url.origin!==API_BASE||!["https:"].includes(url.protocol))throw Error("Invalid research API URL");
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
 try{
  const response=await fetch(url,{headers:{Accept:"application/json"},credentials:"omit",signal:controller.signal,cache:"no-store"});
  if(!response.ok)throw Error("HTTP "+response.status);
  if(!response.headers.get("content-type")?.includes("application/json"))throw Error("Unexpected response format");
  return await response.json();
 }catch(e){throw Error(e.name==="AbortError"?"Request timed out; the free service may be waking up.":e.message);}
 finally{clearTimeout(timer);}
}
