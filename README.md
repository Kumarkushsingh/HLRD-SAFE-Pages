# HLRD-SAFE-Pages

Public static research demonstrator for **HLRD-SAFE**, by Kumar Kush Singh and Rony Mitra.

**Website:** https://kumarkushsingh.github.io/HLRD-SAFE-Pages/

## Features

- Interactive framework architecture and formulation/code-repair walkthroughs.
- Maharashtra disruption comparisons and archived M2 evidence replay.
- Research analytics: all 162 archived records, scenario-specific feasibility comparison, search/filter/sort, case inspection and side-by-side comparison.
- Filtered CSV and JSON exports, and print-ready reports via the browser's Save as PDF option.
- System-aware, persistent light/dark mode.
- Local runner setup (the runner download is pending; the public website does not execute Gurobi or call an LLM).

Data is pinned to [HLRD-SAFE Research v0.1.1](https://github.com/Kumarkushsingh/HLRD-SAFE-Research/releases/tag/v0.1.1). Results are archived, not fresh executions. The reconstructed relaxed-normal MH1 reference is distinct from the archived standard-operation case. Do not directly compare objectives across incompatible assumptions.

## Local preview and checks

Requires Python 3 for the local server, and Node.js 22+ for tests. No package installation or build is required.

```sh
python -m http.server 8000 --bind 127.0.0.1
node --test tests/campaign.test.mjs
```

Open http://127.0.0.1:8000/ or /analytics.html. Use a local HTTP server rather than opening the HTML file directly because archived JSON is fetched by the browser.

The static files are deployed via GitHub Pages. Only the public Pages repository contains this implementation; the source research and archived evidence repositories are not modified by this site.
