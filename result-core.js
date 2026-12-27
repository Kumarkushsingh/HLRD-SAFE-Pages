// Import only the narrow local native summary; no arbitrary paths, prompts or code.
export const RESULT_SCHEMA="hlrd-safe-native-result-v1";
const digest=/^[a-f0-9]{64}$/;
const keys=["schema","run_id","system","profile","scenario","spec_sha256","identity_sha256","qualification_sha256","result_sha256","solution_sha256","status","solution_validation_status","validated_feasible","objective","solver_status","native_runtime_seconds","gap_percent"];
const statuses=new Set(["OPTIMAL","TIME_LIMIT","FEASIBLE","SUBOPTIMAL","INTERRUPTED",null]);
const num=(x)=>typeof x==="number"&&Number.isFinite(x)&&Math.abs(x)<=1e15;
export function validateNativeResult(r){
 if(!r||typeof r!=="object"||Array.isArray(r)||Object.keys(r).some(k=>!keys.includes(k))||keys.some(k=>!Object.hasOwn(r,k)))throw Error("Unsupported result schema or fields.");
 if(r.schema!==RESULT_SCHEMA||!/^reviewer96_(?:m0|m1|m2)_\d{8}T\d{6}Z_[a-f0-9]{10}$/.test(r.run_id)||!["M0","M1","M2"].includes(r.system)||!r.run_id.startsWith("reviewer96_"+r.system.toLowerCase()+"_")||!/^MH(?:[1-9]|1[0-8])$/.test(r.profile)||!["standard","hub_failure","route_blockage"].includes(r.scenario))throw Error("Invalid native run identity.");
 if(!["spec_sha256","identity_sha256","qualification_sha256","result_sha256","solution_sha256"].every(k=>typeof r[k]==="string"&&digest.test(r[k])))throw Error("Missing artifact identity.");
 if(r.status!=="PASS"||r.solution_validation_status!=="PASS"||r.validated_feasible!==true||!num(r.objective)||!statuses.has(r.solver_status)||![r.native_runtime_seconds,r.gap_percent].every(v=>v===null||num(v)&&v>=0))throw Error("Only completed, recorded feasible native results are admitted.");
 return Object.fromEntries(keys.map(k=>[k,r[k]]));
}
export function downloadNative(r){const data=validateNativeResult(r);const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download=data.run_id+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
