"use strict";
fetch("./campaign.json").then(r => { if (!r.ok) throw Error("Unavailable"); return r.json(); }).then(({cases}) => {
  const out = document.querySelector("#overview-bars");
  if (!Array.isArray(cases)) throw Error("Invalid data");
  out.replaceChildren();
  const names = {M0:"Standalone LLM", M1:"LLM + Verification & Repair", M2:"HLRD-SAFE"};
  for (const system of ["M0","M1","M2"]) {
    const records = cases.filter(r => r.system === system);
    if (!records.length) throw Error("Incomplete data");
    const passed = records.filter(r => r.feasible === true).length;
    const row = document.createElement("article");
    row.className = "overview-system";
    const label = document.createElement("h4"); label.textContent = system + " · " + names[system];
    const score = document.createElement("strong"); score.textContent = (passed / records.length * 100).toFixed(1) + "%";
    const line = document.createElement("div"); line.className = "analytics-track";
    const fill = document.createElement("span"); fill.dataset.system = system; fill.style.width = (passed / records.length * 100) + "%"; line.append(fill);
    const count = document.createElement("p"); count.className = "chart-note"; count.textContent = passed + " / " + records.length + " validated feasible";
    row.append(label,score,line,count); out.append(row);
  }
}).catch(() => { document.querySelector("#overview-bars").textContent = "Comparison unavailable. Open the pinned research release or retry the page."; });
