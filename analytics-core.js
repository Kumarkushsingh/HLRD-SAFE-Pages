export const systems = ["M0","M1","M2"];
export const names = {M0:"Standalone LLM",M1:"LLM + Verification & Repair",M2:"HLRD-SAFE"};
export const scenarios = {standard:"Standard operation",hub_failure:"Hub failure",route_blockage:"Route blockage"};
export const key = r => [r.profile,r.scenario,r.system].join(".");
export const outcome = r => r.feasible ? "Validated feasible" : r.failure === "invalid_formulation" ? "Stopped at formulation" : r.validation === "FAIL" ? "Validation failed" : r.solver === "INFEASIBLE" ? "Solver infeasible" : "No validated solution";
export const number = v => typeof v === "number" && Number.isFinite(v) ? new Intl.NumberFormat("en-US",{maximumFractionDigits:4}).format(v) : "—";
export const label = v => v == null ? "Not recorded" : v === "NOT_RUN" ? "Not run" : String(v);
export function validateCampaign(data){
  if (!data || data.release !== "v0.1.1" || !Array.isArray(data.cases) || data.cases.length !== 162) throw Error("Unexpected or incomplete campaign data.");
  const seen = new Set();
  for(const r of data.cases){
    if(!systems.includes(r.system)||!Object.hasOwn(scenarios,r.scenario)||!/^MH(?:[1-9]|1[0-8])$/.test(r.profile)||typeof r.feasible!=="boolean"||!Number.isInteger(r.sourceLine)||r.sourceLine<1||!r.caseId||!r.runId||typeof r.codeRepairs!=="number"||(r.feasible&&(!Number.isFinite(r.objective)||r.validation!=="PASS"))) throw Error("Invalid campaign record.");
    if(seen.has(key(r))) throw Error("Duplicate campaign record.");
    seen.add(key(r));
  }
  return data;
}
export function filtered(cases, filters={}){
  const query=(filters.search||"").trim().toLowerCase();
  const out=cases.filter(r => (!filters.system||r.system===filters.system)&&(!filters.profile||r.profile===filters.profile)&&(!filters.scenario||r.scenario===filters.scenario)&&(!filters.outcome||(filters.outcome==="pass")===r.feasible)&&(!query||[r.profile,r.system,scenarios[r.scenario],r.scenario,r.caseId,r.runId,outcome(r),r.solver].join(" ").toLowerCase().includes(query)));
  const normal=(a,b)=>Number(a.profile.slice(2))-Number(b.profile.slice(2))||Object.keys(scenarios).indexOf(a.scenario)-Object.keys(scenarios).indexOf(b.scenario)||a.system.localeCompare(b.system);
  return out.sort((a,b)=>{
    if(filters.sort==="repairs") return b.codeRepairs-a.codeRepairs||normal(a,b);
    if(filters.sort?.startsWith("objective")){
      const af=Number.isFinite(a.objective),bf=Number.isFinite(b.objective);
      if(af!==bf)return af?-1:1;
      if(af&&bf)return (filters.sort==="objective-asc"?a.objective-b.objective:b.objective-a.objective)||normal(a,b);
    }
    return normal(a,b);
  });
}
export const summary=cases=>systems.map(system=>{const rows=cases.filter(r=>r.system===system);const passed=rows.filter(r=>r.feasible).length;return {system,total:rows.length,passed,rate:rows.length?passed/rows.length*100:0};});
export function csv(records){
  const fields=["system","profile","scenario","feasible","objective","solver","validation","structure","semantics","review","code","codeRepairs","caseId","runId","sourceLine","failure"];
  const quote=v=>{let s=v==null?"":String(v);if(typeof v==="string"&&/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
  return [fields.join(","),...records.map(r=>fields.map(f=>quote(r[f])).join(","))].join("\r\n");
}
