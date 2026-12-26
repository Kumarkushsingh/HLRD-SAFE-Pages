"""End-to-end loopback-to-terminal dispatch using a harmless fixture reviewer.
This does not exercise a real LLM, Docker or Gurobi."""
import json
import os
import pty
import signal
import socket
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path
from urllib.request import Request, urlopen

class DispatchTest(unittest.TestCase):
    def test_terminal_confirmation_dispatches_fixture_cli(self):
        runner=Path(__file__).resolve().parent.parent/"local-runner"/"runner.py"
        with tempfile.TemporaryDirectory() as folder:
            repo=Path(folder)
            (repo/"reviewer.py").write_text("import sys,json,pathlib\npathlib.Path('fixture-args.json').write_text(json.dumps(sys.argv[1:]))\n")
            with socket.socket() as sock:
                sock.bind(("127.0.0.1",0));port=sock.getsockname()[1]
            base=f"http://127.0.0.1:{port}"
            master,slave=pty.openpty()
            proc=subprocess.Popen([sys.executable,str(runner),"--repo",str(repo),"--port",str(port)],stdin=slave,stdout=slave,stderr=slave,start_new_session=True)
            os.close(slave)
            try:
                def status():
                    with urlopen(base+"/api/status",timeout=1) as res:return json.load(res)
                for _ in range(70):
                    try:s=status();break
                    except OSError:time.sleep(.1)
                else:self.fail("Local runner did not start")
                body=json.dumps({"action":"setup","system":"M2"}).encode()
                with urlopen(Request(base+"/api/queue",data=body,headers={"Content-Type":"application/json","Origin":base,"X-HLRD-Token":s["token"]}),timeout=2) as res:self.assertEqual(res.status,202)
                self.assertEqual(status()["phase"],"pending")
                self.assertFalse((repo/"fixture-args.json").exists(),"command ran without confirmation")
                os.write(master,b"YES\n")
                for _ in range(70):
                    s=status()
                    if s["phase"] in {"finished","failed","cancelled"}:break
                    time.sleep(.1)
                self.assertEqual(s["phase"],"finished");self.assertEqual(s["exit_code"],0)
                self.assertEqual(json.loads((repo/"fixture-args.json").read_text()),["setup","--system","M2"])
            finally:
                try:os.killpg(proc.pid,signal.SIGINT)
                except ProcessLookupError:pass
                try:proc.wait(timeout=5)
                except subprocess.TimeoutExpired:proc.kill();proc.wait()
                os.close(master)
if __name__=="__main__":unittest.main()
