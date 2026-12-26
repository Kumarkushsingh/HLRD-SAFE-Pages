#!/usr/bin/env python3
"""Loopback-only browser control panel for the pinned HLRD-SAFE reviewer CLI.

No credentials, subprocess stdin, or solver output are sent to the browser.
The local operator must confirm each queued command in their own terminal.
"""
import argparse
import json
import os
from pathlib import Path
import queue
import re
import secrets
import subprocess
import sys
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

PROFILES = {f"MH{i}" for i in range(1, 19)}
SCENARIOS = {"standard", "hub_failure", "route_blockage"}
SYSTEMS = {"M0", "M1", "M2"}
ACTIONS = {"setup", "run", "review", "decide", "resume", "report", "clarify", "clarify_live", "feedback", "recover"}
SITE = Path(__file__).resolve().parent.parent
STATIC = {"planner.html", "planner.js", "planner-core.js", "planner.css", "notebook.html", "notebook.js", "api.html", "api.js", "api-client.js", "runner.html", "runner.js", "shell.js", "shell.css", "site.css", "theme.js", "theme.css", "analytics.css", "research.css",
          "index.html", "framework.html", "reproducibility.html", "legacy-links.js", "research-data.js", "research-ui.js", "site.js", "overview.js", "framework.js", "framework.css", "formulation-repair.css",
          "intermodal-yard.webp", "live.html", "workspace.js", "campaign.json", "mh1-comparison.json",
          "analytics.html", "analytics.js", "analytics-core.js", "experiments.html", "experiments.js",
          "lab.html", "lab.js", "study-core.js", "offline.js", "sw.js", "downloads/release.json",
          "studies/evidence.json", "studies/sensitivity.csv", "studies/ablation.csv", "studies/demand.csv"}

def build_command(repo, request):
    if not isinstance(request, dict):
        raise ValueError("Expected a JSON object.")
    action = request.get("action")
    if action not in ACTIONS:
        raise ValueError("Unsupported action.")
    command = [sys.executable, str(repo / "reviewer.py")]
    if action in ("setup", "run"):
        system = request.get("system")
        if system not in SYSTEMS:
            raise ValueError("Select M0, M1 or M2.")
        command += [action, "--system", system]
        if action == "run":
            profile, scenario = request.get("profile"), request.get("scenario")
            model, endpoint = request.get("model"), request.get("endpoint")
            if profile not in PROFILES or scenario not in SCENARIOS:
                raise ValueError("Unsupported profile or scenario.")
            if not isinstance(model, str) or not re.fullmatch(r"[A-Za-z0-9_.:/-]{1,120}", model):
                raise ValueError("Enter a valid model identifier.")
            if not isinstance(endpoint, str) or len(endpoint) > 300:
                raise ValueError("Enter a valid HTTPS provider endpoint.")
            url = urlsplit(endpoint)
            if url.scheme != "https" or not url.hostname or url.username or url.password or url.query or url.fragment:
                raise ValueError("Endpoint must be HTTPS with no credentials, query or fragment.")
            command += ["--profile", profile, "--scenario", scenario, "--model", model, "--endpoint", endpoint, "--live"]
        return command
    raw = request.get("run_dir")
    if not isinstance(raw, str) or not raw or len(raw) > 1024 or "\0" in raw:
        raise ValueError("Enter an existing run directory relative to the research checkout.")
    run_dir = (repo / raw).resolve()
    if not run_dir.is_relative_to(repo) or run_dir == repo or not run_dir.is_dir():
        raise ValueError("Run directory must be an existing subdirectory of the research checkout.")
    command += [("clarify" if action == "clarify_live" else action), "--run-dir", str(run_dir)]
    if action in {"review","report"}:
        command.append("--open")
    if action in {"resume","clarify_live","feedback","recover"}:
        command.append("--live")
    return command

class Controller:
    def __init__(self, repo, port):
        self.repo, self.port = repo, port
        self.token = secrets.token_urlsafe(32)
        self.jobs = queue.Queue(maxsize=1)
        self.lock = threading.Lock()
        self.state = {"phase":"idle","message":"Ready. Queue an operation, then confirm it in the terminal.","exit_code":None,"action":None}
    def status(self):
        with self.lock:
            return dict(self.state)
    def enqueue(self, request):
        command = build_command(self.repo, request)
        with self.lock:
            if self.state["phase"] in {"pending", "running"}:
                raise ValueError("Another operation is pending or running.")
            self.state = {"phase":"pending","message":"Waiting for explicit terminal confirmation.","exit_code":None,"action":request["action"]}
            self.jobs.put_nowait(command)
    def update(self, **kwargs):
        with self.lock:
            self.state.update(kwargs)

def handler_for(controller):
    class Handler(SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=str(SITE), **kwargs)
        def host_ok(self):
            return self.headers.get("Host") == f"127.0.0.1:{controller.port}"
        def send_json(self, data, code=200):
            body = json.dumps(data).encode()
            self.send_response(code)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.end_headers()
            self.wfile.write(body)
        def do_GET(self):
            if not self.host_ok():
                return self.send_error(403)
            path = urlsplit(self.path).path
            if path == "/api/status":
                return self.send_json({"local":True,"token":controller.token,**controller.status()})
            if path == "/":
                self.path = "/runner.html"
                path = "/runner.html"
            if path.lstrip("/") not in STATIC:
                return self.send_error(404)
            super().do_GET()
        def do_HEAD(self):
            if not self.host_ok() or urlsplit(self.path).path.lstrip("/") not in STATIC:
                return self.send_error(404)
            super().do_HEAD()
        def do_POST(self):
            if not self.host_ok() or self.headers.get("Origin") != f"http://127.0.0.1:{controller.port}" or not secrets.compare_digest(self.headers.get("X-HLRD-Token",""),controller.token):
                return self.send_json({"error":"Local authorization required."},403)
            if self.path != "/api/queue":
                return self.send_json({"error":"Unknown endpoint."},404)
            try:
                size = int(self.headers.get("Content-Length","0"))
                if not 0 < size <= 8192 or self.headers.get_content_type() != "application/json":
                    raise ValueError("Invalid request.")
                controller.enqueue(json.loads(self.rfile.read(size)))
                self.send_json(controller.status(),202)
            except (ValueError, TypeError, OSError, queue.Full) as exc:
                self.send_json({"error":str(exc)},400)
        def log_message(self, format, *args):
            # Avoid logging the local token or input fields.
            pass
    return Handler

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo",required=True,type=Path,help="Local HLRD-SAFE-Research checkout (v0.1.1 recommended).")
    parser.add_argument("--port",type=int,default=8765)
    args = parser.parse_args()
    repo = args.repo.expanduser().resolve()
    if not (repo / "reviewer.py").is_file():
        parser.error("Research checkout must contain reviewer.py.")
    if not sys.stdin.isatty():
        parser.error("Run this from an interactive terminal; confirmations and CLI prompts require it.")
    if not 1024 <= args.port <= 65535:
        parser.error("Use a local port between 1024 and 65535.")
    ctl = Controller(repo,args.port)
    server = ThreadingHTTPServer(("127.0.0.1",args.port), handler_for(ctl))
    thread = threading.Thread(target=server.serve_forever,daemon=True)
    thread.start()
    print(f"HLRD-SAFE local control panel: http://127.0.0.1:{args.port}/\nResearch checkout: {repo}\nKeep this terminal open. No operation runs without terminal confirmation.")
    try:
        while True:
            try:
                command = ctl.jobs.get(timeout=0.5)
            except queue.Empty:
                continue
            print("\nQueued reviewer operation:")
            import shlex
            print(shlex.join(command))
            if input("Run this exact operation? Type YES to confirm: ").strip() != "YES":
                ctl.update(phase="cancelled",message="Operator declined. No CLI command executed.")
                continue
            ctl.update(phase="running",message="Reviewer CLI running in your terminal. Follow its prompts; credentials and output stay local.")
            try:
                result = subprocess.run(command,cwd=repo,check=False)
                ctl.update(phase="finished" if result.returncode==0 else "failed",exit_code=result.returncode,message="CLI exited. Inspect terminal output and saved run evidence; exit code alone is not solution validation.")
            except OSError as exc:
                ctl.update(phase="failed",message=f"Could not start reviewer: {exc}")
    except KeyboardInterrupt:
        print("\nStopping local workspace.")
    finally:
        server.shutdown()
        server.server_close()
if __name__ == "__main__":
    main()
