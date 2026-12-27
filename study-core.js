export const branches=["A0","A1","A2","A2plus","A3"];
export const branchName=b=>b==="A2plus"?"A2+":b;
export const branchDesc={A0:"Raw generation",A1:"Verification only",A2:"Up to two automatic repairs",A2plus:"One additional automatic repair",A3:"Human review / guided revision"};
export const names={"1":"Mumbai","2":"Pune","3":"Nagpur","4":"Nashik","5":"Aurangabad","6":"Amravati","7":"Kolhapur","8":"Solapur","9":"Akola","10":"Jalgaon"};
export const fmt=(x,d=2)=>Number.isFinite(x)?x.toLocaleString("en-US",{maximumFractionDigits:d}):"—";
export function validateStudy(data){
 if(data.release!=="v0.1.1"||data.sensitivity?.length!==5||data.ablation?.length!==135||data.demand?.length!==90)throw Error("Incomplete study archive");
 if(new Set(data.demand.map(r=>r.origin+"-"+r.destination)).size!==90||data.demand.some(r=>r.origin===r.destination||!Number.isFinite(r.demand)||r.demand<0))throw Error("Invalid demand matrix");
 if(new Set(data.ablation.map(r=>r.candidate+"-"+r.branch)).size!==135||new Set(data.ablation.map(r=>r.candidate)).size!==27)throw Error("Duplicate or missing paired record");
 if(data.sensitivity.some((r,i)=>r.W!==50+25*i||r.p!==3||r.Ta!==7||r.Th!==11||r.validation!=="PASS"||r.reconciliation!=="PASS"||Math.abs(r.total_cost-r.access_cost-r.inter_hub_cost)>1e-6||r.fleet!==r.trucks+r.trailers+r.freight_trains))throw Error("Sensitivity reconciliation failed");
 return data;
}
export function ablationSummary(rows){
 return branches.map(branch=>{const a=rows.filter(r=>r.branch===branch);return {branch,n:a.length,valid:a.filter(r=>r.math==="VALID").length,invalid:a.filter(r=>r.math==="INVALID").length,unresolved:a.filter(r=>r.math==="REPRESENTATION_UNRESOLVED").length,accepted:a.filter(r=>r.accepted).length};});
}
export function scaledDemand(rows,W){
 if(!Number.isFinite(W)||W<=0)throw Error("Demand must be positive");
 const sum=rows.reduce((s,r)=>s+r.demand,0);
 return rows.map(r=>({...r,tonnes:W*r.demand/sum}));
}
export function profileControls(profile){
 const n=Number(profile.replace("MH",""))-1;if(!Number.isInteger(n)||n<0||n>17)throw Error("Unknown profile");
 const [Ta,Th]=[[8,10],[7,11],[6,12]][Math.floor(n%6/2)];
 return {W:100+25*Math.floor(n/6),p:n%2?4:3,Ta,Th};
}

export function pairedTransitions(rows){
 const pairings=branches.slice(1).map((b,i)=>[branches[i],b]);
 return pairings.map(([from,to])=>{
  const start=rows.filter(r=>r.branch===from),end=new Map(rows.filter(r=>r.branch===to).map(r=>[r.candidate,r]));
  const pairs=start.filter(r=>end.has(r.candidate)).map(r=>[r,end.get(r.candidate)]);
  const counts=f=>[pairs.filter(([a,b])=>!f(a)&&f(b)).length,pairs.filter(([a,b])=>f(a)&&!f(b)).length];
  const [validGained,validLost]=counts(r=>r.math==="VALID"),[acceptedGained,acceptedLost]=counts(r=>r.accepted===true);
  return {from,to,n:pairs.length,validGained,validLost,acceptedGained,acceptedLost};
 });
}
