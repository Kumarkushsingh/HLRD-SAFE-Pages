import {API_BASE,apiGet,getDataPreference,setDataPreference} from "./api-client.js";
const $=id=>document.getElementById(id);
const source=$("api-source"),endpoint=$("api-endpoint"),filters=$("api-filters"),response=$("api-response"),result=$("api-result-status"),send=$("api-send"),copy=$("api-copy");
let json="";
for(let n=1;n<=18;n++)$("api-profile").add(new Option("MH"+n,"MH"+n));
source.value=getDataPreference();
source.addEventListener("change",()=>{$("api-preference").textContent=setDataPreference(source.value)?"Saved. Research pages will use this preference when next loaded.":"Browser storage unavailable; preference could not be saved.";});
function path(){
 const url=new URL(endpoint.value,API_BASE);
 if(endpoint.value==="/v1/cases")for(const field of ["system","profile","scenario","feasible","limit","offset"]){const value=$("api-"+field).value;if(value!=="")url.searchParams.set(field,value);}
 return url.pathname+url.search;
}
function update(){filters.hidden=endpoint.value!=="/v1/cases";for(const input of filters.querySelectorAll("input,select"))input.disabled=filters.hidden;$("api-url").textContent=API_BASE+path();}
$("api-form").addEventListener("input",update);update();
$("api-check").addEventListener("click",async()=>{
 const button=$("api-check"),status=$("api-health");button.disabled=true;status.textContent="Connecting… the service may be waking up.";
 try{const d=await apiGet("/healthz",{timeout:65000});if(d.status!=="ok"||d.release!=="v0.1.1"||d.validated_at_startup!==true||d.mode!=="archived-read-only")throw Error("Unexpected health response");status.textContent="Connected · "+d.release+" · validated archive · read only";}
 catch(e){status.textContent="Unavailable: "+e.message+" The bundled archive remains available.";}
 finally{button.disabled=false;}
});
$("api-form").addEventListener("submit",async e=>{
 e.preventDefault();send.disabled=true;copy.disabled=true;json="";response.textContent="Waiting for response…";result.textContent="Request in progress.";
 const start=performance.now(),request=path();
 try{const data=await apiGet(request,{timeout:65000});json=JSON.stringify(data,null,2);response.textContent=json;result.textContent="Request succeeded · "+Math.round(performance.now()-start)+" ms"+(Number.isInteger(data.total)?" · "+data.total+" matching cases":"");copy.disabled=!navigator.clipboard;}
 catch(e){response.textContent="No remote response available.";result.textContent="Request failed: "+e.message+" Use the bundled research pages for offline access.";}
 finally{send.disabled=false;}
});
copy.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(json);result.textContent="JSON copied.";}catch{result.textContent="Could not copy automatically. Select the JSON to copy manually.";}});
