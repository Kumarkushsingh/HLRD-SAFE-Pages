# HLRD-SAFE browser control panel

This local-only bridge queues operations for the existing reviewer CLI. It is not a hosted optimizer and does not replace the underlying research package. The operator confirms each exact command in the terminal; all provider credentials and licence prompts stay there.

1. Download or clone HLRD-SAFE-Pages and obtain the separately pinned HLRD-SAFE-Research v0.1.1 checkout.
2. On the documented qualified Mac configuration, install Python 3.12 and start Docker Desktop. Prepare a compatible host named-user Gurobi licence and provider key.
3. In an interactive terminal, from the Pages checkout run:

```sh
python3 local-runner/runner.py --repo /absolute/path/to/HLRD-SAFE-Research
```

4. Open http://127.0.0.1:8765/. Queue Setup, then a Fresh case; confirm each command in the terminal by typing YES. Follow terminal prompts. For M2, review the dossier and record a decision before explicitly resuming. Paste existing run-directory paths from terminal output (must be inside the research checkout).
5. Use Report to open saved evidence. A zero CLI exit code does not imply a validated feasible solution.

The HTTP server binds to 127.0.0.1, rejects unexpected Host/Origin and unauthorized POST requests, serves only allowed static files from Pages, and launches the fixed reviewer executable with validated arguments (no shell execution). It does not send credentials or stdout/stderr to the browser. Stop with Ctrl+C. Do not expose the port publicly or tunnel it.

The bridge itself can be tested without Docker or Gurobi; actual provider/solver qualification requires the documented research environment, and fresh execution has not been performed by the website.

The browser now displays real bridge lifecycle events and a searchable, exportable audit of the last 100 operations. The audit is stored locally under ~/.hlrd-safe/operations using a checkout-specific identifier and restrictive file permissions. It excludes raw terminal output, commands, paths, endpoints, provider keys and licence details. Interrupted commands are marked interrupted at restart; a successful process exit is not a certificate.

## Native evidence monitor (read-only)
The studio discovers fresh reviewer96 runs under the existing research checkout, checks run and specification hashes, and projects only allowlisted native checkpoint fields and solver attributes. If the latest invocation retains a Gurobi MIP table, numeric rows are charted without returning raw logs. No fabricated or interpolated observations. The browser cannot submit LLM prompts, solver code, licence paths, or raw logs. Review and report generation still use the native CLI (including the explicit terminal decision questionnaire). Hash-bound PDFs may be downloaded through the local session. A validated summary export requires a native PASS, a feasible result, successful solution validation, recorded solver execution, and a matching container result hash. Import the JSON into the website notebook on your device; the import is a local attestation, not independent verification. This does not modify the reviewer, engine, qualification, or archival evidence. Actual native Gurobi/LLM execution and artifact compatibility require testing on the qualified host.
