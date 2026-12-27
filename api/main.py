"""Versioned, read-only API. Does not import or invoke the local research runner."""
from pathlib import Path
from typing import Literal
import hashlib
import json
import math
import os
from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from functools import lru_cache
from .reports import render_report
from .experiments import router as workspace_router

ROOT = Path(__file__).resolve().parent.parent
RELEASE = "v0.1.1"
SYSTEMS = ("M0", "M1", "M2")
SCENARIOS = ("standard", "hub_failure", "route_blockage")
PROFILES = tuple(f"MH{i}" for i in range(1, 19))
NETWORK_SCENARIOS = ("relaxed_normal", "hub_failure", "route_blockage")
PROVENANCE = "https://github.com/Kumarkushsingh/HLRD-SAFE-Research/releases/tag/v0.1.1"
FILES = {"campaign": "campaign.json", "network": "mh1-comparison.json", "studies": "studies/evidence.json"}

def strict_json(path: Path):
    raw = path.read_bytes()
    def reject_constant(value):
        raise ValueError(f"Non-finite JSON value: {value}")
    return json.loads(raw, parse_constant=reject_constant), hashlib.sha256(raw).hexdigest()

def case_key(record):
    return f"{record['profile']}.{record['scenario']}.{record['system']}"

def require(condition, detail):
    if not condition:
        raise RuntimeError("Archive validation failed: " + detail)

def load_archives():
    data, digests = {}, {}
    for name, filename in FILES.items():
        data[name], digests[name] = strict_json(ROOT / filename)
    campaign, network, studies = data["campaign"], data["network"], data["studies"]
    rows = campaign["cases"]
    require(campaign["release"] == RELEASE, "campaign release")
    require(len(rows) == 162 and {case_key(r) for r in rows} == {f"{p}.{s}.{m}" for p in PROFILES for s in SCENARIOS for m in SYSTEMS}, "campaign identity")
    require(all(type(r.get("feasible")) is bool and isinstance(r.get("sourceLine"), int) and r["sourceLine"] > 0 and r.get("caseId") and r.get("runId") and (not r["feasible"] or (isinstance(r.get("objective"), (int, float)) and math.isfinite(r["objective"]) and r["validation"] == "PASS")) for r in rows), "campaign fields")
    require([(sum(r["system"] == m for r in rows), sum(r["system"] == m and r["feasible"] for r in rows)) for m in SYSTEMS] == [(54, 0), (54, 51), (54, 54)], "archived outcome totals")
    require(len(network["nodes"]) == 10 and len({n["id"] for n in network["nodes"]}) == 10 and len(network["cases"]) == 3 and {c["scenario"] for c in network["cases"]} == set(NETWORK_SCENARIOS), "network identity")
    require(studies["release"] == RELEASE and len(studies["sensitivity"]) == 5 and len(studies["ablation"]) == 135 and len(studies["demand"]) == 90, "study counts")
    require(len({(r["candidate"], r["branch"]) for r in studies["ablation"]}) == 135 and len({r["candidate"] for r in studies["ablation"]}) == 27, "paired ablation")
    require(len({(r["origin"], r["destination"]) for r in studies["demand"]}) == 90 and all(r["origin"] != r["destination"] and math.isfinite(r["demand"]) and r["demand"] >= 0 for r in studies["demand"]), "OD identity")
    require(all(r["W"] == 50 + 25*i and r["validation"] == "PASS" and r["reconciliation"] == "PASS" and abs(r["total_cost"] - r["access_cost"] - r["inter_hub_cost"]) < 1e-6 and r["fleet"] == r["trucks"] + r["trailers"] + r["freight_trains"] for i,r in enumerate(studies["sensitivity"])), "sensitivity reconciliation")
    return data, digests

ARCHIVES, DIGESTS = load_archives()
CASES = ARCHIVES["campaign"]["cases"]
CASE_INDEX = {case_key(r): r for r in CASES}

app = FastAPI(
    title="HLRD-SAFE Research API", version="1.0.0",
    description="Read-only access to archived HLRD-SAFE v0.1.1 experimental evidence. No live LLM, Gurobi or execution. Optional private saved experiment configurations are separate from archived evidence. Objectives are model cost units; compare only aligned assumptions.",
    docs_url="/docs", redoc_url="/redoc",
)
origins = ["https://hlrd-safe.onrender.com", "https://kumarkushsingh.github.io"]
extra = [o.strip() for o in os.getenv("HLRD_ALLOWED_ORIGINS", "").split(",") if o.strip()]
app.add_middleware(CORSMiddleware, allow_origins=origins + extra, allow_methods=["GET", "HEAD", "OPTIONS", "PUT", "DELETE"], allow_headers=["Accept", "Authorization", "Content-Type"], allow_credentials=False)

app.include_router(workspace_router)

@app.middleware("http")
async def response_headers(request: Request, call_next):
    if request.url.path.startswith("/v1/workspace/") and request.method == "PUT":
        # The only write body is a small validated draft. Reject missing/oversized length.
        length = request.headers.get("content-length", "")
        if not length.isdecimal() or int(length) > 16384:
            return JSONResponse({"detail": "Draft body exceeds the supported size or lacks Content-Length."}, status_code=413, headers={"Cache-Control": "no-store"})
    result = await call_next(request)
    result.headers["X-Content-Type-Options"] = "nosniff"
    result.headers["Referrer-Policy"] = "no-referrer"
    result.headers["X-Frame-Options"] = "DENY"
    result.headers["Cache-Control"] = "no-store" if request.url.path == "/healthz" or request.url.path.startswith("/v1/workspace/") or result.status_code >= 400 else "public, max-age=300"
    return result

@app.get("/", tags=["Service"])
def root():
    return {"service": "HLRD-SAFE Research API", "version": app.version, "release": RELEASE, "mode": "archived-read-only", "docs": "/docs", "health": "/healthz", "manifest": "/v1/manifest"}

@app.get("/healthz", tags=["Service"])
def health():
    return {"status": "ok", "release": RELEASE, "mode": "archived-read-only", "validated_at_startup": True}

@app.get("/v1/manifest", tags=["Service"])
def manifest():
    return {"release": RELEASE, "provenance": PROVENANCE, "mode": "archived-read-only", "counts": {"campaign": len(CASES), "profiles": len(PROFILES), "network_designs": 3, "sensitivity": 5, "paired_ablation": 135, "ordered_od_pairs": 90}, "sha256": DIGESTS}

@app.get("/v1/campaign", tags=["Campaign"])
def campaign():
    return ARCHIVES["campaign"]

def select_cases(system=None, profile=None, scenario=None, feasible=None):
    return [r for r in CASES if (system is None or r["system"] == system) and (profile is None or r["profile"] == profile) and (scenario is None or r["scenario"] == scenario) and (feasible is None or r["feasible"] == feasible)]

@app.get("/v1/cases", tags=["Campaign"])
def cases(system: Literal["M0","M1","M2"] | None = None, profile: str | None = Query(default=None, pattern=r"^MH(?:[1-9]|1[0-8])$"), scenario: Literal["standard","hub_failure","route_blockage"] | None = None, feasible: bool | None = None, offset: int = Query(0, ge=0, le=162), limit: int = Query(18, ge=1, le=162)):
    rows = select_cases(system, profile, scenario, feasible)
    return {"release": RELEASE, "total": len(rows), "offset": offset, "limit": limit, "cases": rows[offset:offset+limit]}

@app.get("/v1/cases/{case_id}", tags=["Campaign"])
def get_case(case_id: str):
    record = CASE_INDEX.get(case_id)
    if record is None:
        raise HTTPException(404, "Archived case not found. Use profile.scenario.system, e.g. MH1.standard.M2.")
    return {"release": RELEASE, "case": record}

@app.get("/v1/summary", tags=["Campaign"])
def summary(scenario: Literal["standard","hub_failure","route_blockage"] | None = None):
    rows = select_cases(scenario=scenario)
    result = []
    for system in SYSTEMS:
        group = [r for r in rows if r["system"] == system]
        passed = sum(r["feasible"] for r in group)
        result.append({"system": system, "total": len(group), "passed": passed, "rate": passed / len(group) * 100 if group else 0})
    return {"release": RELEASE, "scenario": scenario, "systems": result, "caveat": "Whole-system comparison; not an isolated causal effect or a fresh execution."}

@app.get("/v1/profiles", tags=["Campaign"])
def profiles():
    limits = [(8, 10), (7, 11), (6, 12)]
    rows = []
    for n,p in enumerate(PROFILES):
        ta,th = limits[(n % 6)//2]
        rows.append({"profile": p, "W": 100+25*(n//6), "p": 3+n%2, "Ta": ta, "Th": th})
    return {"release": RELEASE, "profiles": rows, "caveat": "Frozen campaign controls. Standard operation has a different access policy from relaxed-normal disruption reference."}

@app.get("/v1/network", tags=["Network"])
def network():
    return ARCHIVES["network"]

@app.get("/v1/network/{scenario}", tags=["Network"])
def network_design(scenario: Literal["relaxed_normal", "hub_failure", "route_blockage"]):
    data = ARCHIVES["network"]
    return {"release": RELEASE, "nodes": data["nodes"], "case": next(c for c in data["cases"] if c["scenario"] == scenario), "caveat": "The relaxed-normal reference is reconstructed with certified hubs fixed; not the standard-operation run."}

@app.get("/v1/studies", tags=["Supporting studies"])
def studies():
    return ARCHIVES["studies"]

@app.get("/v1/studies/{study}", tags=["Supporting studies"])
def study(study: Literal["sensitivity", "ablation", "demand"]):
    data = ARCHIVES["studies"]
    return {"release": RELEASE, "study": study, "records": data[study], "sources": data["sources"]}


@lru_cache(maxsize=24)
def archived_report(system, profile, scenario):
    rows = select_cases(system=system, profile=profile, scenario=scenario)
    selection = " / ".join((system or "All systems", profile or "All profiles", scenario or "All scenarios"))
    return render_report(rows, ARCHIVES, DIGESTS, RELEASE, selection)

@app.get("/v1/reports/campaign.pdf", tags=["Reports"])
def campaign_report(system: Literal["M0","M1","M2"] | None = None, profile: str | None = Query(default=None, pattern=r"^MH(?:[1-9]|1[0-8])$"), scenario: Literal["standard","hub_failure","route_blockage"] | None = None):
    return Response(archived_report(system,profile,scenario), media_type="application/pdf",headers={"Content-Disposition":"attachment; filename=hlrd-safe-archived-report.pdf"})
