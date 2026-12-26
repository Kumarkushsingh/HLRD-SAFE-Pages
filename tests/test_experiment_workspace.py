import os
import unittest
from unittest.mock import patch
from fastapi.testclient import TestClient
from api.main import app
from api.experiments import store

ID="866360ec-acfc-476e-b3da-92f5bae02994"
TOKEN="test-only-owner-key-not-a-production-secret"
PAYLOAD={"title":"MH1 baseline", "profile":"MH1","scenario":"standard","system":"M2","notes":""}
class Memory:
    def __init__(self):self.rows={}
    def list(self,limit,offset):return {"total":len(self.rows),"records":list(self.rows.values())[offset:offset+limit]}
    def save(self,id,data):
        self.rows[id]={"id":id,**data,"status":"draft","release":"v0.1.1"}
        return self.rows[id]
    def delete(self,id):return self.rows.pop(id,None) is not None

class WorkspaceTests(unittest.TestCase):
    def setUp(self):
        self.env=patch.dict(os.environ,{"HLRD_WORKSPACE_KEY":TOKEN,"HLRD_MONGODB_URI":"mongodb://invalid"});self.env.start()
        self.mem=Memory()
        app.dependency_overrides[store]=lambda:self.mem
        self.client=TestClient(app)
        self.headers={"Authorization":"Bearer "+TOKEN}
    def tearDown(self):
        app.dependency_overrides.clear();self.env.stop()
    def test_status_and_auth(self):
        self.assertTrue(self.client.get("/v1/workspace/status").json()["configured"])
        self.assertEqual(self.client.get("/v1/workspace/experiments").status_code,401)
        self.assertEqual(self.client.get("/v1/workspace/experiments",headers={"Authorization":"Bearer wrong"}).status_code,401)
        self.assertEqual(self.client.put("/v1/workspace/experiments/"+ID,json=PAYLOAD).status_code,401)
    def test_save_update_list_delete(self):
        path="/v1/workspace/experiments/"+ID
        r=self.client.put(path,headers=self.headers,json=PAYLOAD)
        self.assertEqual(r.status_code,200);self.assertEqual(r.json()["status"],"draft")
        self.assertEqual(r.headers["cache-control"],"no-store")
        self.assertEqual(self.client.put(path,headers=self.headers,json={**PAYLOAD,"title":"New title"}).status_code,200)
        rows=self.client.get("/v1/workspace/experiments",headers=self.headers).json()
        self.assertEqual(rows["total"],1);self.assertEqual(rows["records"][0]["title"],"New title")
        self.assertEqual(self.client.delete(path,headers=self.headers).status_code,204)
        self.assertEqual(self.client.delete(path,headers=self.headers).status_code,404)
    def test_invalid_and_oversized(self):
        path="/v1/workspace/experiments/"+ID
        for invalid in ({"profile":"MH19"},{"system":"M3"},{"status":"executed"},{"notes":"x"*1001}):
            self.assertEqual(self.client.put(path,headers=self.headers,json={**PAYLOAD,**invalid}).status_code,422)
        self.assertEqual(self.client.put(path,headers=self.headers,json={**PAYLOAD,"notes":"x"*17000}).status_code,413)
    def test_custom_controls_and_legacy_drafts(self):
        path="/v1/workspace/experiments/"+ID
        c={"W":175,"p":4,"Ta":7.5,"Th":11}
        r=self.client.put(path,headers=self.headers,json={**PAYLOAD,"controls":c})
        self.assertEqual(r.status_code,200)
        self.assertEqual(r.json()["controls"],c)
        for bad in ({**c,"W":0},{**c,"Ta":7.25},{**c,"p":11},{**c,"W":True}):
            self.assertEqual(self.client.put(path,headers=self.headers,json={**PAYLOAD,"controls":bad}).status_code,422)
        self.assertEqual(self.client.put(path,headers=self.headers,json={**PAYLOAD,"scenario":"hub_failure","controls":{**c,"p":10}}).status_code,422)
        self.assertIsNone(self.client.put(path,headers=self.headers,json=PAYLOAD).json()["controls"])
    def test_cloud_off_and_public_archive(self):
        with patch.dict(os.environ,{"HLRD_MONGODB_URI":""}):
            self.assertFalse(self.client.get("/v1/workspace/status").json()["configured"])
            self.assertEqual(self.client.get("/v1/workspace/experiments",headers=self.headers).status_code,503)
            self.assertEqual(self.client.get("/healthz").status_code,200)
    def test_cors_private(self):
        r=self.client.options("/v1/workspace/experiments/"+ID,headers={"Origin":"https://hlrd-safe.onrender.com","Access-Control-Request-Method":"PUT","Access-Control-Request-Headers":"authorization,content-type"})
        self.assertEqual(r.status_code,200)
        self.assertEqual(r.headers["access-control-allow-origin"],"https://hlrd-safe.onrender.com")
        self.assertNotIn("access-control-allow-origin",self.client.options("/v1/workspace/experiments/"+ID,headers={"Origin":"https://other.invalid","Access-Control-Request-Method":"PUT"}).headers)
