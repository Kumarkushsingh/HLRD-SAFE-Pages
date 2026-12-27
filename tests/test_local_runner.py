import importlib.util
import json
import tempfile
import threading
import unittest
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError
from http.server import ThreadingHTTPServer

spec=importlib.util.spec_from_file_location("runner",Path(__file__).resolve().parent.parent/"local-runner"/"runner.py")
runner=importlib.util.module_from_spec(spec)
spec.loader.exec_module(runner)
class RunnerTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.repo=Path(self.tmp.name)
        (self.repo/"reviewer.py").touch()
        (self.repo/"runs").mkdir()
    def tearDown(self):
        self.tmp.cleanup()
    def test_fixed_cli_and_provider(self):
        p={"action":"run","system":"M2","profile":"MH1","scenario":"standard","model":"test-model","endpoint":"https://provider.example/v1"}
        cmd=runner.build_command(self.repo,p)
        self.assertEqual(cmd[1],str(self.repo/"reviewer.py"))
        self.assertEqual(cmd[-1],"--live")
        for bad in ["https://a:b@provider.example/v1","http://provider.example","https://provider.example?secret=1"]:
            with self.assertRaises(ValueError):runner.build_command(self.repo,{**p,"endpoint":bad})
        with self.assertRaises(ValueError):runner.build_command(self.repo,{**p,"profile":"MH99"})
    def test_review_and_traversal(self):
        self.assertIn("--open",runner.build_command(self.repo,{"action":"review","run_dir":"runs"}))
        with self.assertRaises(ValueError):runner.build_command(self.repo,{"action":"resume","run_dir":"../"})
    def test_audit_persistence_and_redaction(self):
        path=self.repo/"audit.json"
        ctl=runner.Controller(self.repo,0,path)
        ctl.enqueue({"action":"run","system":"M2","profile":"MH1","scenario":"standard","model":"private-model","endpoint":"https://provider.example/v1"})
        ctl.update(phase="running")
        ctl.update(phase="finished",exit_code=0)
        audit=runner.Controller(self.repo,0,path).audit()
        self.assertEqual([e["phase"] for e in audit["operations"][0]["events"]],["pending","running","finished"])
        self.assertNotIn("provider.example",path.read_text())
        self.assertNotIn("private-model",path.read_text())
    def test_http_authorization_and_queue(self):
        ctl=runner.Controller(self.repo,0)
        server=ThreadingHTTPServer(("127.0.0.1",0),runner.handler_for(ctl))
        ctl.port=server.server_port
        t=threading.Thread(target=server.serve_forever,daemon=True);t.start()
        base=f"http://127.0.0.1:{ctl.port}"
        try:
            with urlopen(base+"/api/status") as res:
                status=json.load(res)
            self.assertTrue(status["local"])
            body=json.dumps({"action":"setup","system":"M2"}).encode()
            def post(token,origin):
                return urlopen(Request(base+"/api/queue",data=body,headers={"Content-Type":"application/json","Origin":origin,"X-HLRD-Token":token}))
            with self.assertRaises(HTTPError) as ctx:post("bad",base)
            self.assertEqual(ctx.exception.code,403)
            with self.assertRaises(HTTPError) as ctx:post(ctl.token,"https://example.org")
            self.assertEqual(ctx.exception.code,403)
            with post(ctl.token,base) as res:self.assertEqual(res.status,202)
            self.assertEqual(ctl.status()["phase"],"pending")
            with self.assertRaises(HTTPError) as ctx:urlopen(base+"/api/history")
            self.assertEqual(ctx.exception.code,403)
            with urlopen(Request(base+"/api/history",headers={"X-HLRD-Token":ctl.token})) as res:self.assertEqual(json.load(res)["operations"][0]["phase"],"pending")
            self.assertEqual(ctl.jobs.get_nowait()[-3:],["setup","--system","M2"])
            with self.assertRaises(HTTPError) as ctx:urlopen(base+"/local-runner/runner.py")
            self.assertEqual(ctx.exception.code,404)
        finally:
            server.shutdown();server.server_close();t.join()
if __name__=="__main__":unittest.main()
