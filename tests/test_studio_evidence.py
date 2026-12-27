import hashlib, json, tempfile, unittest, sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"local-runner"))
import studio_evidence as e

class NativeProjectionTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.repo=Path(self.temp.name).resolve()
        self.rid="reviewer96_m2_20261227T000000Z_0123456789"
        self.run=self.repo/"outputs"/"reviewer96"/"runs"/self.rid
        self.run.mkdir(parents=True)
        sh=self.write("run_spec.json",{"run_id":self.rid,"configuration":"hlrd_safe_agentic","instance":{"instance_id":"MH1"},"scenario":"standard"})
        self.write("reviewer96_run.json",{"run_id":self.rid,"system":"M2","version":"5.42.96","included_in_published_results":False,"spec_sha256":sh,"qualification_sha256":"f"*64})
        self.write("state/native.json",{"grounded_context":{"private":"not exposed"},"formulation":{"private":"not exposed"}})
        self.payload_sha=self.write("artifacts/result.json",{"solution":{"objective_value":1000}})
        self.write("run_result.json",{"run_id":self.rid,"status":"PASS","validated_feasible":True,"solver_executed":True,"solution_validation_status":"PASS","solver_status":"OPTIMAL","terminal_stage_evidence":{"solver_execution":{"container_result_binding":{"path":"artifacts/result.json","sha256":self.payload_sha}}}})
    def write(self,path,value):
        f=self.run/path; f.parent.mkdir(exist_ok=True,parents=True)
        raw=json.dumps(value).encode(); f.write_bytes(raw)
        return hashlib.sha256(raw).hexdigest()
    def test_valid_projection_and_private_fields(self):
        p=e.inspect(self.repo,self.rid)
        self.assertTrue(p["import_eligible"])
        self.assertEqual(p["import_record"]["objective"],1000)
        self.assertNotIn("not exposed",json.dumps(p))
        self.assertEqual(len(e.list_runs(self.repo)),1)
    def test_changed_solution_not_admitted(self):
        self.write("artifacts/result.json",{"solution":{"objective_value":5}})
        self.assertFalse(e.inspect(self.repo,self.rid)["import_eligible"])
    def test_invalid_identity_rejected(self):
        self.write("run_spec.json",{"run_id":self.rid})
        with self.assertRaises(ValueError): e.inspect(self.repo,self.rid)
    def test_native_log_projection(self):
        points=e.parse_mip_table("Incumbent    BestBd   Gap\n  0  0  100.0  0  1  120.0  100.0  16.7%  -  0s\nBest objective\n 0 0 100 0 1 120 100 16.7% - 1s")
        self.assertEqual(points,[{"seconds":0.0,"incumbent":120.0,"best_bound":100.0,"gap_percent":16.7}])
