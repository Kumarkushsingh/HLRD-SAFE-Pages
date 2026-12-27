"""Read-only, bounded native reviewer evidence projection. No raw prompts/logs/keys."""
import hashlib
import json
import math
import re
from datetime import datetime, timezone
from pathlib import Path

RUN_ID = re.compile(r"reviewer96_(?:m0|m1|m2)_\d{8}T\d{6}Z_[a-f0-9]{10}\Z")
DIGEST = re.compile(r"[a-f0-9]{64}\Z")
MAX_JSON = 24 * 1024 * 1024
MAX_PDF = 64 * 1024 * 1024
MAX_LOG = 2 * 1024 * 1024
STATES = {"PASS","FAIL","VALID","INVALID","OPTIMAL","TIME_LIMIT","INFEASIBLE","INF_OR_UNBD","UNBOUNDED","INTERRUPTED","NOT_RUN","BLOCKED","AWAITING_RETRY","AWAITING_HITL","AWAITING_HUMAN","COMPLETED","PENDING","RUNNING","ACCEPTED","REJECTED","APPROVED","NEEDS_REVISION","FEASIBLE","SUBOPTIMAL","ERROR","REPRESENTATION_UNRESOLVED"}
NEXT = {"await_hitl_review","await_human_clarification","await_human_repair_feedback","complete","await_retry"}
CONFIG = {"M0":"standalone_llm","M1":"llm_plus_verification","M2":"hlrd_safe_agentic"}

def number(x):
    return x if type(x) in (int,float) and math.isfinite(x) and abs(x)<=1e15 else None

def status(x):
    return x if isinstance(x,str) and x in STATES else None

def safe_file(path, root, size=MAX_JSON):
    path,root=Path(path),Path(root)
    if not path.is_file() or path.is_symlink() or not path.resolve().is_relative_to(root.resolve()):
        raise ValueError("Missing or unsafe evidence file.")
    # Reject a symlink anywhere beneath root, even if it resolves inside root.
    relative=path.relative_to(root)
    parent=root
    for part in relative.parts:
        parent=parent/part
        if parent.is_symlink():raise ValueError("Linked evidence is not accepted.")
    if path.stat().st_size>size:raise ValueError("Evidence file exceeds inspection limit.")
    with path.open("rb") as f:
        raw=f.read(size+1)
    if len(raw)>size:raise ValueError("Evidence file exceeds inspection limit.")
    return raw

def load(path,root):
    raw=safe_file(path,root)
    value=json.loads(raw)
    if not isinstance(value,dict):raise ValueError("Expected native JSON object.")
    return value,hashlib.sha256(raw).hexdigest()

def root_for(repo):
    root=Path(repo)/"outputs"/"reviewer96"
    if root.is_symlink() or root.resolve()!=root:raise ValueError("Linked reviewer output root.")
    return root

def run_for(repo,rid):
    if not isinstance(rid,str) or not RUN_ID.fullmatch(rid):raise ValueError("Invalid reviewer run identifier.")
    root=root_for(repo)/"runs"
    p=root/rid
    if p.is_symlink() or not p.is_dir() or p.resolve()!=p:raise ValueError("Unknown reviewer run.")
    return p

def identity(repo,rid):
    run=run_for(repo,rid)
    ident,ih=load(run/"reviewer96_run.json",run)
    spec,sh=load(run/"run_spec.json",run)
    system=ident.get("system")
    if ident.get("included_in_published_results") is not False or ident.get("version")!="5.42.96" or ident.get("run_id")!=rid or spec.get("run_id")!=rid or ident.get("spec_sha256")!=sh or system not in CONFIG or spec.get("configuration")!=CONFIG[system]:
        raise ValueError("Native run identity/specification mismatch.")
    profile=(spec.get("instance") or {}).get("instance_id");scenario=spec.get("scenario")
    if not isinstance(profile,str) or not re.fullmatch(r"MH(?:[1-9]|1[0-8])",profile) or scenario not in ("standard","hub_failure","route_blockage"):
        raise ValueError("Unsupported native run configuration.")
    qualification=ident.get("qualification_sha256")
    if not isinstance(qualification,str) or not DIGEST.fullmatch(qualification):raise ValueError("Missing qualification identity.")
    return run,ident,spec,{"run_id":rid,"system":system,"profile":profile,"scenario":scenario,"spec_sha256":sh,"identity_sha256":ih,"qualification_sha256":qualification}

def optional(path,root):
    if not path.exists():return {},None
    return load(path,root)

def list_runs(repo):
    root=root_for(repo)/"runs"
    if not root.is_dir():return []
    rows=[]
    for p in sorted(root.iterdir(),key=lambda p:p.name,reverse=True)[:200]:
        if len(rows)>=100:break
        if not RUN_ID.fullmatch(p.name):continue
        try:
            _,_,_,meta=identity(repo,p.name)
            result,_=optional(p/"run_result.json",p)
            if result and result.get("run_id")!=p.name:continue
            rows.append({**meta,"status":status(result.get("status")) or "Unreported","validated_feasible":result.get("validated_feasible") is True})
        except (OSError,ValueError,TypeError,AttributeError):continue
    return rows

# Gurobi native MIP table rows only. Never forward arbitrary log text.
MIP_HEADER="Incumbent    BestBd   Gap"
MIP_ROW=re.compile(r"^\s*[H*]?\s*\d+\s+\d+\s+.*?\s+([-+\d.eE]+)\s+([-+\d.eE]+)\s+([\d.]+)%\s+(?:[\d.]+|-)\s+(\d+)s\s*$")
def parse_mip_table(text):
    active=False;points=[]
    for line in text.splitlines():
        if "Incumbent" in line and "BestBd" in line and "Gap" in line:
            active=True;points=[];continue
        if not active:continue
        if line.startswith(("Explored ","Solution count","Optimal solution","Time limit reached","Best objective")):
            active=False;continue
        m=MIP_ROW.fullmatch(line)
        if not m:continue
        try:
            incumbent,bound,gap,seconds=(float(v) for v in m.groups())
            if any(number(x) is None for x in (incumbent,bound,gap,seconds)) or gap<0 or seconds<0 or (points and seconds<points[-1]["seconds"]):continue
            points.append({"seconds":seconds,"incumbent":incumbent,"best_bound":bound,"gap_percent":gap})
        except ValueError:continue
    return points[-500:]

def convergence(run):
    logs=sorted((p for p in run.glob("invocation_*.log") if not p.is_symlink() and p.is_file()),key=lambda p:p.stat().st_mtime,reverse=True)
    if not logs:return []
    p=logs[0]
    if p.stat().st_size>MAX_LOG:return []
    return parse_mip_table(safe_file(p,run,MAX_LOG).decode("utf-8",errors="replace"))

def bound_payload(run,result):
    bound=((result.get("terminal_stage_evidence") or {}).get("solver_execution") or {}).get("container_result_binding") or {}
    raw_path=bound.get("path");expected=bound.get("sha256")
    if not isinstance(raw_path,str) or not isinstance(expected,str) or not DIGEST.fullmatch(expected):return None
    p=Path(raw_path)
    if p.is_absolute():
        # Only relocate a recorded path by the exact run ID, never follow external paths.
        if run.name not in p.parts:return None
        p=run.joinpath(*p.parts[p.parts.index(run.name)+1:])
    else:p=run/p
    try:
        payload,digest=load(p,run)
        if digest!=expected:return None
        return payload,digest
    except (ValueError,OSError,TypeError):return None

def manifest_pdf(repo,run,kind,state_sha=None):
    root=root_for(repo)/("reports" if kind=="report" else "reviews")
    if not root.is_dir() or root.is_symlink():return None
    filename="REPORT_MANIFEST.json" if kind=="report" else "COMPLETE_MANIFEST.json"
    pdfname="FINAL_RUN_REPORT.pdf" if kind=="report" else "COMPLETE_DOSSIER.pdf"
    directories=sorted((p for p in root.iterdir() if p.is_dir() and not p.is_symlink()),key=lambda p:p.stat().st_mtime,reverse=True)[:150]
    # Review render may nest the presentation one level below the presentation root.
    for folder in directories:
        candidates=[folder/filename]
        if kind=="review":candidates.extend(p/filename for p in list(folder.iterdir())[:100] if p.is_dir() and not p.is_symlink())
        for path in candidates:
            if not path.is_file():continue
            try:
                m,_=load(path,root)
                if m.get("run_id")!=run.name:continue
                pdf=path.parent/pdfname
                if kind=="report":
                    if m.get("status")!="FINAL_REPORT_CREATED" or (m.get("compilation") or {}).get("status")!="COMPILED":continue
                    files=m.get("input_files") or {}
                    # Bind PDF to the actual current native run, not merely a matching name.
                    if any(files.get(n)!=hashlib.sha256(safe_file(run/n,run)).hexdigest() for n in ("reviewer96_run.json","run_spec.json","run_result.json")):continue
                    expected=(m.get("outputs") or {}).get(pdfname)
                else:
                    if m.get("status")!="COMPILED" or not state_sha or (m.get("identity") or {}).get("state_sha256")!=state_sha:continue
                    expected=m.get("pdf_sha256")
                    if (m.get("immutable_outputs") or {}).get(pdfname)!=expected:continue
                raw=safe_file(pdf,root,MAX_PDF)
                if raw.startswith(b"%PDF-") and hashlib.sha256(raw).hexdigest()==expected:return raw
            except (OSError,ValueError,TypeError,AttributeError):continue
    return None

def inspect(repo,rid,include_pdf=False):
    run,ident,spec,meta=identity(repo,rid)
    states=list((run/"state").glob("*.json"))
    if len(states)>1:raise ValueError("Ambiguous native state.")
    state,sth=optional(states[0],run) if states else ({},None)
    result,rh=optional(run/"run_result.json",run)
    if result and result.get("run_id")!=rid:raise ValueError("Native result identity differs.")
    stages=[]
    for label,key in (("Grounding","grounded_context"),("Formulation","formulation"),("Formulation repair","repair_attempts"),("Human decision","hitl_decision"),("Code repair","code_repair_attempts"),("Solver execution","code_execution_report"),("Solution payload","solution")):
        if state.get(key):stages.append({"stage":label,"evidence":"Native state field retained","field":key})
    checks={}
    for key in ("final_semantic_status","final_structural_status","code_validation_status","solution_validation_status","solver_status"):
        value=status(result.get(key))
        if value:checks[key]=value
    native=((state.get("code_execution_report") or {}).get("security_boundary") or (result.get("details") or {}).get("execution_security_boundary") or {}).get("native_solver_attributes") or {}
    metrics={k:number(native.get(k)) for k in ("Runtime","MIPGap","ObjVal","ObjBound","NodeCount")}
    if metrics["MIPGap"] is not None:metrics["gap_percent"]=metrics["MIPGap"]*100
    solution=state.get("solution") or {}
    binding=bound_payload(run,result)
    if binding:
        payload,digest=binding;solution=payload.get("solution") or {}
    objective=number(solution.get("objective_value")) if isinstance(solution,dict) else None
    admitted=bool(result.get("status")=="PASS" and result.get("validated_feasible") is True and result.get("solver_executed") is True and checks.get("solution_validation_status")=="PASS" and binding and objective is not None)
    next_action=state.get("next_action") or result.get("next_action")
    # No raw formulation, prompts, errors, path, endpoint, credentials, or agent reasoning.
    summary={**meta,"status":status(result.get("status")) or "Unreported","next_action":next_action if next_action in NEXT else None,"stages":stages,"checks":checks,"metrics":metrics,"convergence":convergence(run),"review_pending":ident["system"]=="M2" and next_action=="await_hitl_review" and result.get("status") not in ("PASS","FAIL"),"result_sha256":rh,"state_sha256":sth,"recorded_validated_feasible":result.get("validated_feasible") is True,"import_eligible":admitted}
    if admitted:
        summary["import_record"]={**meta,"schema":"hlrd-safe-native-result-v1","result_sha256":rh,"solution_sha256":binding[1],"status":"PASS","solution_validation_status":"PASS","validated_feasible":True,"objective":objective,"solver_status":checks.get("solver_status"),"native_runtime_seconds":metrics["Runtime"],"gap_percent":metrics.get("gap_percent")}
    if include_pdf:
        summary["review_pdf_available"]=bool(manifest_pdf(repo,run,"review",sth)) if summary["review_pending"] else False
        summary["report_pdf_available"]=bool(manifest_pdf(repo,run,"report")) if result.get("status") in ("PASS","FAIL") else False
    return summary
