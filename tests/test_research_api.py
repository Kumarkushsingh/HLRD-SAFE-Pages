import hashlib
import json
from pathlib import Path
import unittest
from fastapi.testclient import TestClient
from api.main import app

ROOT = Path(__file__).resolve().parent.parent
class ResearchAPITest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)
    def test_health_and_manifest(self):
        self.assertEqual(self.client.get("/healthz").json()["status"], "ok")
        m = self.client.get("/v1/manifest").json()
        self.assertEqual(m["counts"]["campaign"], 162)
        for name, path in {"campaign":"campaign.json","network":"mh1-comparison.json","studies":"studies/evidence.json"}.items():
            self.assertEqual(m["sha256"][name], hashlib.sha256((ROOT/path).read_bytes()).hexdigest())
    def test_exact_archive_equality(self):
        for path, filename in (("/v1/campaign","campaign.json"),("/v1/network","mh1-comparison.json"),("/v1/studies","studies/evidence.json")):
            r = self.client.get(path)
            self.assertEqual(r.status_code,200)
            self.assertEqual(r.json(),json.loads((ROOT/filename).read_text()))
    def test_filters_and_pagination(self):
        d = self.client.get("/v1/cases",params={"system":"M2","scenario":"hub_failure","feasible":"true","limit":5,"offset":5}).json()
        self.assertEqual(d["total"],18)
        self.assertEqual(len(d["cases"]),5)
        self.assertTrue(all(r["system"]=="M2" and r["scenario"]=="hub_failure" and r["feasible"] for r in d["cases"]))
        self.assertEqual(self.client.get("/v1/cases?system=M0&feasible=true").json()["total"],0)
    def test_exact_case_and_invalid_inputs(self):
        c = self.client.get("/v1/cases/MH16.route_blockage.M2").json()["case"]
        self.assertEqual(c["profile"], "MH16")
        self.assertEqual(c["scenario"],"route_blockage")
        self.assertEqual(self.client.get("/v1/cases/MH99.standard.M2").status_code,404)
        for q in ("limit=163","offset=-1","profile=MH19","system=M3","scenario=unknown"):
            self.assertEqual(self.client.get("/v1/cases?"+q).status_code,422)
    def test_summaries_and_profiles(self):
        self.assertEqual([x["passed"] for x in self.client.get("/v1/summary").json()["systems"]],[0,51,54])
        p = self.client.get("/v1/profiles").json()["profiles"]
        self.assertEqual(len(p),18)
        self.assertEqual(p[0],{"profile":"MH1","W":100,"p":3,"Ta":8,"Th":10})
        self.assertEqual(p[-1],{"profile":"MH18","W":150,"p":4,"Ta":6,"Th":12})
    def test_network_and_studies(self):
        for scenario in ("relaxed_normal","hub_failure","route_blockage"):
            self.assertEqual(self.client.get("/v1/network/"+scenario).json()["case"]["scenario"],scenario)
        for name,count in (("sensitivity",5),("ablation",135),("demand",90)):
            self.assertEqual(len(self.client.get("/v1/studies/"+name).json()["records"]),count)
    def test_read_only_and_cors(self):
        self.assertEqual(self.client.post("/v1/cases",json={"foo":"bar"}).status_code,405)
        self.assertEqual(self.client.get("/local-runner/runner.py").status_code,404)
        r = self.client.get("/v1/cases",headers={"Origin":"https://hlrd-safe.onrender.com"})
        self.assertEqual(r.headers["access-control-allow-origin"],"https://hlrd-safe.onrender.com")
        self.assertEqual(r.headers["x-content-type-options"],"nosniff")
        self.assertNotIn("access-control-allow-origin",self.client.get("/v1/cases",headers={"Origin":"https://unknown.invalid"}).headers)
    def test_archived_pdf(self):
        r=self.client.get("/v1/reports/campaign.pdf?system=M2&profile=MH1")
        self.assertEqual(r.status_code,200)
        self.assertEqual(r.headers["content-type"],"application/pdf")
        self.assertTrue(r.content.startswith(b"%PDF"))
        self.assertEqual(self.client.get("/v1/reports/campaign.pdf?profile=MH99").status_code,422)
    def test_api_docs(self):
        r=self.client.get("/openapi.json")
        self.assertEqual(r.status_code,200)
        self.assertIn("/v1/cases",r.json()["paths"])

if __name__ == "__main__":
    unittest.main()
