"""Private saved experiment configurations; no execution or solver calls."""
from datetime import datetime, timezone
from functools import lru_cache
import hmac
import os
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Response
from pydantic import BaseModel, ConfigDict, Field, model_validator

router = APIRouter(prefix="/v1/workspace", tags=["Private experiment workspace"])
MAX_RECORDS = 200

class PlanningControls(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, allow_inf_nan=False)
    W: int = Field(ge=1, le=1000)
    p: int = Field(ge=1, le=10)
    Ta: float = Field(ge=1, le=24, multiple_of=0.5)
    Th: float = Field(ge=1, le=24, multiple_of=0.5)

class Experiment(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    title: str = Field(min_length=1, max_length=100)
    profile: str = Field(pattern=r"^MH(?:[1-9]|1[0-8])$")
    scenario: Literal["standard", "hub_failure", "route_blockage"]
    system: Literal["M0", "M1", "M2"]
    notes: str = Field(default="", max_length=1000)
    controls: PlanningControls | None = None

    @model_validator(mode="after")
    def check_hub_availability(self):
        if self.controls and self.scenario == "hub_failure" and self.controls.p > 9:
            raise ValueError("At most nine hubs with one unavailable hub.")
        return self

def configured():
    return bool(os.getenv("HLRD_MONGODB_URI") and len(os.getenv("HLRD_WORKSPACE_KEY", "")) >= 32)

def authorize(authorization: str | None = Header(default=None)):
    key = os.getenv("HLRD_WORKSPACE_KEY", "")
    if not configured():
        raise HTTPException(503, "Cloud workspace is not configured. Local drafts remain available.")
    supplied = authorization or ""
    # Limit comparison input size and use bytes for non-ASCII safety.
    if len(supplied) > 512 or not hmac.compare_digest(supplied.encode(), ("Bearer " + key).encode()):
        raise HTTPException(401, "Workspace access key required.", headers={"WWW-Authenticate": "Bearer"})

@lru_cache(maxsize=1)
def collection():
    from pymongo import MongoClient
    # One client per small Render process; modest pool for occasional owner-only CRUD.
    client = MongoClient(os.environ["HLRD_MONGODB_URI"], appname="hlrd-safe-workspace",
                         maxPoolSize=10, serverSelectionTimeoutMS=5000, timeoutMS=7000)
    return client["hlrd_safe_workspace"]["experiments"]

def store():
    try:
        return MongoStore(collection())
    except Exception:
        raise HTTPException(503, "Cloud storage unavailable.") from None

class MongoStore:
    def __init__(self, coll):
        self.coll = coll

    def list(self, limit, offset):
        try:
            total = self.coll.count_documents({})
            rows = list(self.coll.find({}).sort([("updated_at", -1), ("_id", 1)]).skip(offset).limit(limit))
            return {"total": total, "records": [serialize(r) for r in rows]}
        except Exception:
            raise HTTPException(503, "Cloud storage unavailable.") from None

    def save(self, id, data):
        from pymongo import ReturnDocument
        try:
            existing = self.coll.find_one({"_id": id}, {"_id": 1})
            if existing is None and self.coll.count_documents({}) >= MAX_RECORDS:
                raise HTTPException(409, "Workspace limit reached. Export or remove an old draft first.")
            now = datetime.now(timezone.utc).isoformat()
            row = self.coll.find_one_and_update({"_id": id}, {"$set": {**data, "updated_at": now, "schema_version": 2},
                "$setOnInsert": {"created_at": now, "status": "draft", "release": "v0.1.1"}},
                upsert=True, return_document=ReturnDocument.AFTER)
            return serialize(row)
        except HTTPException:
            raise
        except Exception:
            raise HTTPException(503, "Cloud storage unavailable.") from None

    def delete(self, id):
        try:
            return bool(self.coll.delete_one({"_id": id}).deleted_count)
        except Exception:
            raise HTTPException(503, "Cloud storage unavailable.") from None

def serialize(row):
    return {"id": row["_id"], **{k: row[k] for k in ("title", "profile", "scenario", "system", "notes", "created_at", "updated_at", "schema_version", "status", "release")}, "controls": row.get("controls")}

@router.get("/status")
def status():
    return {"configured": configured(), "mode": "private-drafts", "execution": False}

@router.get("/experiments", dependencies=[Depends(authorize)])
def list_experiments(limit: int = Query(50, ge=1, le=200), offset: int = Query(0, ge=0, le=200), db=Depends(store)):
    return db.list(limit, offset)

@router.put("/experiments/{experiment_id}", dependencies=[Depends(authorize)])
def save_experiment(experiment_id: UUID, data: Experiment, db=Depends(store)):
    return db.save(str(experiment_id), data.model_dump())

@router.delete("/experiments/{experiment_id}", dependencies=[Depends(authorize)], status_code=204)
def delete_experiment(experiment_id: UUID, db=Depends(store)):
    if not db.delete(str(experiment_id)):
        raise HTTPException(404, "Draft not found.")
    return Response(status_code=204)
