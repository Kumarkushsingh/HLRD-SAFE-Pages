# HLRD-SAFE-Pages

Public static research demonstrator for **HLRD-SAFE**, by Kumar Kush Singh and Rony Mitra.

**Website:** https://kumarkushsingh.github.io/HLRD-SAFE-Pages/

## Platform structure

| Page | Purpose |
| --- | --- |
| `index.html` | Concise landing overview and research entry points |
| `framework.html` | Interactive architecture, formulation/code repair, archived workflow replay |
| `analytics.html` | Canonical campaign explorer, objective chart, all-system matrix, notebook and reports |
| `experiments.html` | Supporting sensitivity and paired ablation |
| `lab.html` | Mathematical guide, OD calculator, network explorer, selectable side-by-side comparisons and study topology |
| `reproducibility.html` | Source files, release provenance, offline summary regeneration and citation |
| `live.html` | Qualified local runner setup |

Legacy homepage case permalinks and section hashes are mapped to their new locations by `legacy-links.js`. The shared `research-data.js` loader and `research-ui.js` rendering helpers reuse the pinned evidence across pages without separate copies.

## Features

- Interactive framework architecture and formulation/code-repair walkthroughs.
- Maharashtra disruption comparisons and archived M2 evidence replay.
- Research analytics: all 162 archived records, scenario-specific feasibility comparison, search/filter/sort, case inspection and side-by-side comparison.
- Filtered CSV and JSON exports, and print-ready reports via the browser's Save as PDF option.
- System-aware, persistent light/dark mode.
- Local reviewer bridge setup (source available; the static public website does not execute Gurobi or call an LLM).

Data is pinned to [HLRD-SAFE Research v0.1.1](https://github.com/Kumarkushsingh/HLRD-SAFE-Research/releases/tag/v0.1.1). Results are archived, not fresh executions. The reconstructed relaxed-normal MH1 reference is distinct from the archived standard-operation case. Do not directly compare objectives across incompatible assumptions.

## Local preview and checks

Requires Python 3 for the local server, and Node.js 22+ for tests. No package installation or build is required.

```sh
python -m http.server 8000 --bind 127.0.0.1
node --test tests/campaign.test.mjs
```

Open http://127.0.0.1:8000/ or /analytics.html. Use a local HTTP server rather than opening the HTML file directly because archived JSON is fetched by the browser.

The static files are deployed via GitHub Pages. Only the public Pages repository contains this implementation; the source research and archived evidence repositories are not modified by this site.

## Supporting studies and model lab

- `experiments.html`: demand sensitivity (five supporting runs) and paired formulation ablation (27 initial candidates, 135 dependent branches). Metrics and qualifications are derived from the pinned study records, not synthesized.
- `lab.html`: educational model constraint families; proportional OD demand scaling on the original 90 ordered pairs; interactive MH1 network with archived route flows, selectable layers, and limited display checks.
- `studies/evidence.json`: browser-ready projection of the three unchanged CSV files in `studies/`, each copied from the pinned v0.1.1 source listed under its `sources` property. The original CSVs retain full source fields.
- `analytics.html`: filtered printable campaign reports with embedded vector feasibility and scenario charts. Save as PDF in the browser.
- Offline cache: after a successful initial HTTPS visit, the public archive and demo assets are cached together within the Pages scope. No remote API, external research file, or fresh solver execution is cached. A new service-worker version replaces the old snapshot.

## Local control panel

The public site includes a download of the Pages source and instructions for the local-only reviewer bridge. From the extracted Pages directory in an interactive terminal:

```sh
python3 local-runner/runner.py --repo /absolute/path/to/HLRD-SAFE-Research
```

Open http://127.0.0.1:8765/. Choose a supported reviewer operation, confirm the exact command in the terminal, and follow CLI prompts. No API keys, licence paths or process output travel to the browser. Setup and fresh execution require the qualified research release environment; this bridge does not qualify a new platform or bypass human approval. See `local-runner/README.md`.

## Expanded checks

```sh
node --test tests/*.test.mjs
python -m unittest discover -s tests -p 'test_*.py'
```

Automated checks cover archived campaign and study counts, demand conservation, CSV handling, paired-set integrity, CLI argument validation, directory containment and loopback HTTP authorization.

## Integrated research console and verification

The shared responsive navigation includes keyboard search (Ctrl/Cmd+K), global case deep links, persistent light/dark preferences and a saved case notebook stored only on the user's device. The campaign profile matrix opens exact archived case records for any of the three systems. The new landing page provides direct tool entry points without duplicating the underlying scientific evidence.

The `Browser and PDF checks` GitHub workflow installs pinned Playwright/Chromium, checks desktop/mobile overflow and interactions, case search and notebook persistence, CSV/JSON exports, actual service-worker offline navigation, and creates a real PDF with vector charts. It uploads screenshots, export files, rendered PDF and a rasterized report preview as a workflow artifact. The data-check workflow also exercises the local bridge from HTTP queue through terminal confirmation and a fixture reviewer subprocess; it does not call a real provider or Gurobi.

To run the browser checks locally (Node 22+, compatible Chromium dependencies, and Poppler utilities):
```sh
npm install --no-save --package-lock=false playwright@1.51.1
npx playwright install --with-deps chromium
node tests/browser-check.mjs
```

### Versioned read-only research API
The research service is separate from the static site and local execution runner. Install and launch locally:
```sh
pip install -r api/requirements.txt
uvicorn api.main:app --host 127.0.0.1 --port 8000
```
See the OpenAPI interface at `/docs`, startup validation at `/healthz`, and archive counts and SHA-256 digests at `/v1/manifest`.
Endpoints include `/v1/campaign`, `/v1/cases?system=M2&scenario=hub_failure&limit=5`, exact cases by profile.scenario.system, `/v1/summary`, `/v1/profiles`, `/v1/network`, and `/v1/studies` (including named subsets). All records are read-only archived v0.1.1 evidence, not fresh optimization output. The API does not need a database, provider keys, or Gurobi.
The hosted API explorer is linked on Reproducibility. The bundled archive remains the default to preserve instant and offline access. Users can opt in to API-first reads with automatic fallback; the free hosting instance may have a cold start. Explicit API requests wait up to 65 seconds. CORS allows the two public site origins; local development can configure `HLRD_ALLOWED_ORIGINS` with a comma-separated list of exact origins.

### Private experiment notebook
Open `notebook.html` from Live Workspace. Device drafts are stored in localStorage (max 200); the private cloud workspace is optional and uses a MongoDB database `hlrd_safe_workspace`, collection `experiments`. It requires `HLRD_MONGODB_URI` and a strong owner-only `HLRD_WORKSPACE_KEY` (at least 32 characters) on the API service. Never commit credentials. Enter the key only on the notebook page; it stays in page memory. Device and cloud copies are deliberately separate; explicit save or remove affects only the selected destination. The API returns no-store for private responses and rejects unauthenticated requests. The collection stores bounded configuration documents keyed by UUID, schema version, timestamps and draft status; it does not store execution results or grant public writing access. Monitor Atlas storage and connections; the current lookup/list workload is small and owner-only. Export drafts periodically. The service remains functional for public archived evidence even if MongoDB is unavailable.

### Advanced optimization planner
Open `planner.html` from Live Workspace. Compare two independently editable plans with W (1–1000 t), p (1–10), Ta/Th (1–24 h in half-hour increments), profile presets, system, and scenario. These are UI bounds, not verified execution ranges. A hub-failure case cannot open more than nine hubs. OD demand is deterministically scaled from the archived matrix and visualized as straight-line demand links, not a solved routing network. Exact archived results are shown only if all four controls match a frozen profile and system/scenario match a retained run. Custom inputs never receive interpolated objectives or invented feasibility decisions. Export comparison JSON or transfer a plan to the private notebook; schema v2 adds optional controls without rewriting old drafts. Fresh optimization remains the responsibility of the qualified runner.
