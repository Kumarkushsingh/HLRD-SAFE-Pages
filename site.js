import {loadCampaign,loadNetwork,caseURL,scenarios as scenarioNames} from "./research-data.js";
import {key as caseKey,outcome} from "./analytics-core.js";

if(document.querySelector("#network-plot")){
const cities = [
  { name: "Mumbai", lat: 19.0760, lon: 72.8777, label: "above" },
  { name: "Pune", lat: 18.5204, lon: 73.8567, label: "below" },
  { name: "Nagpur", lat: 21.1458, lon: 79.0882, label: "below" },
  { name: "Nashik", lat: 19.9975, lon: 73.7898, label: "above" },
  { name: "Aurangabad", lat: 19.8762, lon: 75.3433, label: "below" },
  { name: "Amravati", lat: 20.9374, lon: 77.7796, label: "above" },
  { name: "Kolhapur", lat: 16.7049, lon: 74.2433, label: "right" },
  { name: "Solapur", lat: 17.6599, lon: 75.9064, label: "right" },
  { name: "Akola", lat: 20.7002, lon: 77.0082, label: "below" },
  { name: "Jalgaon", lat: 21.0077, lon: 75.5626, label: "above" },
];

const schematicLinks = [
  [0, 1], [0, 3], [1, 3], [1, 4], [1, 6], [1, 7], [3, 4], [3, 9],
  [4, 7], [4, 8], [4, 9], [5, 2], [5, 8], [6, 7], [7, 8], [8, 9],
];
const plot = document.querySelector("#network-plot");
const canvas = document.querySelector("#network-lines");
const labels = plot.querySelector(".plot-labels");
const info = document.querySelector("#network-info");
const position = ({ lat, lon }) => [
  (lon - 72.0) / (80.05 - 72.0),
  (21.85 - lat) / (21.85 - 16.0),
];

let selectedCity;
for (const city of cities) {
  const [x, y] = position(city);
  const button = document.createElement("button");
  const label = document.createElement("span");
  label.textContent = city.name;
  button.type = "button";
  button.className = `city ${city.label}`;
  button.style.left = `${x * 100}%`;
  button.style.top = `${y * 100}%`;
  button.setAttribute("aria-pressed", "false");
  button.append(label);
  button.addEventListener("click", () => {
    selectedCity?.setAttribute("aria-pressed", "false");
    if (selectedCity === button) {
      selectedCity = undefined;
      info.textContent = "Connections shown schematically";
    } else {
      selectedCity = button;
      button.setAttribute("aria-pressed", "true");
      info.textContent = `${city.name} · ${city.lat.toFixed(4)}° N, ${city.lon.toFixed(4)}° E`;
    }
  });
  labels.append(button);
}

function drawNetwork() {
  const context = canvas.getContext("2d");
  const { width, height } = canvas.getBoundingClientRect();
  if (!context || !width || !height) return;
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  context.scale(scale, scale);
  context.lineWidth = 1.1;
  for (const [start, end] of schematicLinks) {
    const [x1, y1] = position(cities[start]);
    const [x2, y2] = position(cities[end]);
    const gradient = context.createLinearGradient(x1 * width, y1 * height, x2 * width, y2 * height);
    gradient.addColorStop(0, "#81dac2b3");
    gradient.addColorStop(0.5, "#75e4b767");
    gradient.addColorStop(1, "#81dac2b3");
    context.strokeStyle = gradient;
    context.beginPath();
    context.moveTo(x1 * width, y1 * height);
    context.lineTo(x2 * width, y2 * height);
    context.stroke();
  }
}

new ResizeObserver(drawNetwork).observe(plot);
drawNetwork();

}

const copy = document.querySelector(".copy");
if (copy && navigator.clipboard?.writeText) {
  copy.hidden = false;
  let reset;
  copy.addEventListener("click", async () => {
    window.clearTimeout(reset);
    try {
      await navigator.clipboard.writeText(copy.previousElementSibling.textContent);
      copy.textContent = "Copied";
    } catch {
      copy.textContent = "Copy unavailable";
    }
    reset = window.setTimeout(() => { copy.textContent = "Copy"; }, 1800);
  });
}


const campaignNumber = new Intl.NumberFormat(undefined, { maximumFractionDigits: 4 });

function addText(parent, tag, content) {
  const node = document.createElement(tag);
  node.textContent = content;
  parent.append(node);
  return node;
}

function publishedValue(value) {
  if (value === null || value === undefined) return "Unavailable";
  if (value === "NOT_RUN") return "Not run";
  if (Number.isFinite(value)) return campaignNumber.format(value);
  return value;
}

function loadReplay(cases) {
  const records = new Map(cases.filter(({ system, profile, feasible }) =>
    system === "M2" && profile === "MH1" && feasible
  ).map(record => [record.scenario, record]));
  let record = records.get(new URLSearchParams(location.search).get("scenario")) || records.get("standard");
  if (!record) return;
  const stages = [
    ["Formulation", "Semantic and structural checks verified the candidate before human review.",
      [["Semantic check", "semantics"], ["Structural check", "structure"]]],
    ["Human review", "The reviewer approved this formulation before solver code generation.",
      [["Recorded decision", "review"]]],
    ["Implementation", "The code validation gate checked the implementation of the approved formulation.",
      [["Code validation", "code"], ["Code repairs", "codeRepairs"]]],
    ["Validated solution", "The solver produced a solution that passed numerical validation.",
      [["Solver status", "solver"], ["Solution validation", "validation"], ["Objective value", "objective"]]],
  ];
  const scenarioPicker = document.querySelector("#demo-scenarios");
  const controls = document.querySelector("#replay-steps");
  const scenario = document.querySelector("#replay-scenario");
  const title = document.querySelector("#replay-stage-title");
  const description = document.querySelector("#replay-stage-text");
  const facts = document.querySelector("#replay-facts");
  const recordLink = document.querySelector("#replay-record");
  let selectedStage = stages.length - 1;
  const buttons = stages.map(([label], index) => {
    const button = addText(controls, "button", label);
    button.type = "button";
    button.addEventListener("click", () => {
      selectedStage = index;
      draw();
    });
    return button;
  });

  function draw() {
    const [label, detail, values] = stages[selectedStage];
    buttons.forEach((button, index) => button.setAttribute("aria-pressed", String(index === selectedStage)));
    scenario.textContent = caseTitle(record);
    title.textContent = label;
    description.textContent = detail;
    facts.replaceChildren();
    for (const [term, field] of values) {
      const group = document.createElement("div");
      addText(group, "dt", term);
      addText(group, "dd", publishedValue(record[field]));
      facts.append(group);
    }
    recordLink.href = caseUrl(record);
  }

  for (const option of scenarioPicker.querySelectorAll("input")) {
    option.disabled = !records.has(option.value);
    option.checked = option.value === record.scenario;
  }
  scenarioPicker.addEventListener("change", event => {
    const selected = records.get(event.target.value);
    if (!selected) return;
    record = selected;
    draw();
  });
  for (const card of document.querySelectorAll("[data-demo-scenario]")) {
    card.addEventListener("click", (event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const selected = records.get(card.dataset.demoScenario);
      if (!selected) return;
      record = selected;
      selectedStage = card.dataset.demoStage === "review" ? 1 : stages.length - 1;
      for (const option of scenarioPicker.querySelectorAll("input")) {
        option.checked = option.value === record.scenario;
      }
      draw();
      buttons[selectedStage].focus({preventScroll: true});
    });
  }
  draw();
  scenarioPicker.hidden = false;
  document.querySelector("#replay-card").hidden = false;
  document.querySelector("#replay-fallback").hidden = true;
}

const caseUrl=caseURL;

function caseTitle(record) {
  return record.profile + " · " + scenarioNames[record.scenario] + " · " + record.system;
}

function caseOutcome(record) {
  if (record.feasible) return ["Validated feasible", "The recorded solver solution passed numerical validation."];
  if (record.failure === "invalid_formulation") {
    return ["Stopped at formulation", "The formulation did not pass admission. Code generation and solving were not reached."];
  }
  if (record.solver === "INFEASIBLE") {
    return ["Solver reported infeasible", "The solver returned an infeasible status for the recorded model."];
  }
  if (record.validation === "FAIL") {
    return ["Solution validation failed", "The numerical solution failed one or more validation checks."];
  }
  return ["No validated solution", "The archived record contains no validated feasible solution."];
}

function drawCampaign(cases) {
  const root = document.querySelector("#campaign-interactive");
  const chart = document.querySelector("#campaign-chart");
  const preview = document.querySelector("#campaign-preview");
  const picker = document.querySelector("#campaign-scenario");
  const open = document.querySelector("#campaign-open");
  const scope = document.querySelector("#campaign-scope");
  const score = document.querySelector("#campaign-score");
  let profile = cases[0].profile;
  let scenario = picker.querySelector("input:checked").value;

  function draw() {
    const records = cases.filter(record => record.scenario === scenario);
    const selected = records.find(record => record.profile === profile) || records[0];
    if (!selected) return;
    const objectives = records.filter(record => record.feasible && Number.isFinite(record.objective)).map(record => record.objective);
    const ceiling = Math.max(1, ...objectives);
    chart.replaceChildren();
    scope.textContent = scenarioNames[scenario] + " · " + records.length + " archived profiles";
    score.textContent = records.filter(record => record.feasible).length + " / " + records.length;

    const buttons = records.map(record => {
      const button = addText(chart, "button", "");
      button.type = "button";
      button.className = "campaign-bar";
      const path = addText(button, "span", "");
      path.className = "campaign-bar-track";
      path.setAttribute("aria-hidden", "true");
      const fill = addText(path, "span", "");
      fill.style.setProperty("--objective-height", (record.feasible && Number.isFinite(record.objective) ?
        Math.max(0, record.objective) / ceiling * 100 : 0) + "%");
      addText(button, "span", record.profile);
      button.setAttribute("aria-label", record.profile + " · " + (record.feasible ? publishedValue(record.objective) + " model cost units" : caseOutcome(record)[0]));
      button.addEventListener("click", () => {
        profile = record.profile;
        select(record);
      });
      return button;
    });
    function select(record) {
      buttons.forEach((button, index) => button.setAttribute("aria-pressed", String(records[index] === record)));
      preview.replaceChildren();
      addText(preview, "h4", record.profile + " · " + scenarioNames[record.scenario]);
      addText(preview, "p", caseOutcome(record)[0] + (record.feasible ? " · " + publishedValue(record.objective) + " model cost units" : ""));
      open.href = caseUrl(record);
      open.dataset.caseKey = caseKey(record);
    }
    select(selected);
  }
  picker.addEventListener("change", event => {
    scenario = event.target.value;
    draw();
  });
  draw();
  root.hidden = false;
  document.querySelector("#campaign-fallback").hidden = true;
}

export function drawCaseStages(record,container) {
  const stages = [
    ["Formulation", "Check whether the proposed model covers the required relationships and satisfies the structural invariants.",
      [["Semantic verification", record.semantics], ["Structural verification", record.structure]]],
    ["Human review", "Inspect the decision recorded before solver-code generation.",
      [["Recorded decision", record.review || "Not recorded"]]],
    ["Solver code", "Inspect the implementation checks and the number of recorded code repairs.",
      [["Code validation", record.code], ["Code repairs", record.code === "NOT_RUN" ? "NOT_RUN" : record.codeRepairs]]],
    ["Solve and validate", "Review the solver status, independent numerical validation, and recorded objective.",
      [["Solver status", record.solver], ["Solution validation", record.validation],
      ["Objective (model cost units)", record.feasible ? record.objective : "Unavailable"]]],
  ];
  container.replaceChildren();
  const controls = addText(container, "div", "");
  controls.className = "replay-steps";
  controls.setAttribute("role", "group");
  controls.setAttribute("aria-label", "Case evidence stages");
  const detail = addText(container, "section", "");
  detail.id = "case-stage-detail";
  detail.setAttribute("aria-live", "polite");
  const buttons = stages.map(([label], index) => {
    const button = addText(controls, "button", label);
    button.type = "button";
    button.setAttribute("aria-controls", detail.id);
    button.addEventListener("click", () => select(index));
    return button;
  });
  function select(index) {
    buttons.forEach((button, ordinal) => button.setAttribute("aria-pressed", String(ordinal === index)));
    const [heading, description, facts] = stages[index];
    detail.replaceChildren();
    addText(detail, "h5", heading);
    addText(detail, "p", description);
    const list = addText(detail, "dl", "");
    list.className = "campaign-stage-facts";
    for (const [label, value] of facts) {
      const pair = addText(list, "div", "");
      addText(pair, "dt", label);
      addText(pair, "dd", publishedValue(value));
    }
    const key = caseKey(record);
    if ((index === 0 && key === "MH1.standard.M2") || (index === 2 && key === "MH16.route_blockage.M2")) {
      const link = addText(detail, "a", index === 0 ? "See the archived formulation repair" : "See the archived code repair");
      link.href = index === 0 ? "./framework.html#formulation-repair" : "./framework.html#code-repair";
    }
  }
  select(3);
}

if(document.querySelector("#replay-card")||document.querySelector("#campaign-interactive")){
 loadCampaign().then(({cases})=>{
  const hlrdCases=cases.filter(record=>record.system==="M2");
  if(document.querySelector("#replay-card"))loadReplay(hlrdCases);
  if(document.querySelector("#campaign-interactive"))drawCampaign(hlrdCases);
 }).catch(error=>{
  console.warn("Could not load campaign records.",error);
  document.querySelector("#campaign-fallback")?.prepend("Interactive campaign unavailable. ");
 });
}

const cardMotion = matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
for (const surface of document.querySelectorAll("[data-responsive-card]")) {
  let frame = 0;
  const reset = () => {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    for (const property of ["--hover-x", "--hover-y", "--tilt-x", "--tilt-y"]) surface.style.removeProperty(property);
  };
  surface.addEventListener("pointermove", (event) => {
    if (!cardMotion.matches || event.pointerType !== "mouse" || frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const {left, top, width, height} = surface.getBoundingClientRect();
      if (!width || !height) return;
      const x = Math.max(0, Math.min(1, (event.clientX - left) / width));
      const y = Math.max(0, Math.min(1, (event.clientY - top) / height));
      surface.style.setProperty("--hover-x", `${x * 100}%`);
      surface.style.setProperty("--hover-y", `${y * 100}%`);
      surface.style.setProperty("--tilt-x", `${(0.5 - y) * 5}deg`);
      surface.style.setProperty("--tilt-y", `${(x - 0.5) * 5}deg`);
    });
  });
  surface.addEventListener("pointerleave", reset);
  surface.addEventListener("pointercancel", reset);
  cardMotion.addEventListener("change", reset);
}

const comparisonNumber = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });

const comparisonLabelPositions = {
  Mumbai: "below-right",
  Pune: "below",
  Nagpur: "above-left",
  Nashik: "above",
  Aurangabad: "below",
  Amravati: "below-right",
  Kolhapur: "below",
  Solapur: "below",
  Akola: "below-left",
  Jalgaon: "above",
};

function drawComparisonMap(figure, record, nodes, selectCity, otherHubs) {
  let accessPath;
  const scenarioLabel = comparisonScenarioName(record);
  const coordinates = addText(figure, "div", "");
  coordinates.className = "comparison-coordinates";
  const details = addText(coordinates, "div", "");
  details.className = "comparison-city";
  const cityName = addText(details, "strong", "");
  const fields = addText(details, "dl", "");
  const latitude = addText(fields, "div", "");
  addText(latitude, "dt", "Latitude");
  const latitudeValue = addText(latitude, "dd", "");
  const longitude = addText(fields, "div", "");
  addText(longitude, "dt", "Longitude");
  const longitudeValue = addText(longitude, "dd", "");
  const accessSummary = addText(details, "p", "");
  accessSummary.className = "comparison-access-summary";
  const plot = addText(figure, "div", "");
  plot.className = "comparison-map";
  plot.setAttribute("role", "group");
  plot.setAttribute("aria-label", scenarioLabel + " map");
  const canvas = addText(plot, "canvas", "");
  canvas.setAttribute("aria-hidden", "true");
  const markers = new Map();
  for (const node of nodes.values()) {
    const marker = addText(plot, "button", "");
    marker.type = "button";
    marker.className = "comparison-marker";
    marker.dataset.label = comparisonLabelPositions[node.name] || "above";
    marker.dataset.role = record.failedHubs.includes(node.id) ? "unavailable" :
      record.hubs.includes(node.id) ? "hub" : "city";
    const description = {unavailable: "Unavailable as a hub", hub: "Open hub", city: "Study city"};
    if (marker.dataset.role === "hub" && !otherHubs.includes(node.id)) {
      marker.dataset.change = record.baselineId ? "removed" : "added";
      description.hub = record.baselineId ? "Open before the disruption only" : "Open after reoptimization";
    }
    marker.setAttribute("aria-label", node.name);
    marker.setAttribute("aria-description", description[marker.dataset.role]);
    marker.setAttribute("aria-pressed", "false");
    addText(marker, "span", node.name);
    marker.addEventListener("click", () => selectCity(node));
    markers.set(node.id, marker);
  }

  const longitudes = [...nodes.values()].map(({lon}) => lon);
  const latitudes = [...nodes.values()].map(({lat}) => lat);
  const west = Math.min(...longitudes);
  const north = Math.max(...latitudes);
  const lonSpan = Math.max(...longitudes) - west;
  const latSpan = north - Math.min(...latitudes);
  const draw = () => {
    const {width, height} = canvas.getBoundingClientRect();
    if (!width || !height) return;
    const points = new Map();
    const horizontalPad = 28;
    const verticalPad = 38;
    for (const {id, lat, lon} of nodes.values()) {
      const x = horizontalPad + (lon - west) * (width - horizontalPad * 2) / lonSpan;
      const y = verticalPad + (north - lat) * (height - verticalPad * 2) / latSpan;
      const marker = markers.get(id);
      marker.style.left = x + "px";
      marker.style.top = y + "px";
      points.set(id, [x, y]);
    }
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const context = canvas.getContext("2d");
    if (!context) return;
    context.scale(dpr, dpr);
    const drawPath = (path, color, dash = []) => {
      context.strokeStyle = color;
      context.lineWidth = 2.5;
      context.setLineDash(dash);
      context.beginPath();
      path.forEach((id, i) => {
        const [x, y] = points.get(id);
        if (i === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      });
      context.stroke();
    };
    const segments = new Set();
    for (const {nodes: path} of record.paths) {
      for (let i = 1; i < path.length; i++) {
        const edge = [path[i - 1], path[i]].sort().join(",");
        if (segments.has(edge)) continue;
        segments.add(edge);
        drawPath([path[i - 1], path[i]], "#245b93");
      }
    }
    if (accessPath) drawPath(accessPath, "#574783", [2, 4]);
    if (record.blockedLink) drawPath(record.blockedLink, "#932d30", [7, 4]);
  };
  new ResizeObserver(draw).observe(canvas);
  const caption = record.baselineId ?
    "Reconstructed with the certified hubs fixed. The solution matches the published baseline cost." :
    record.blockedLink ?
      "Routes from the archived M2 solution. The dashed red line marks the blocked link." :
      "Routes from the archived M2 solution. A red cross marks the unavailable hub.";
  addText(figure, "figcaption", caption);
  return {
    markers,
    showCoordinates(id, name, lat, lon) {
      cityName.textContent = name;
      latitudeValue.textContent = lat;
      longitudeValue.textContent = lon;
      accessPath = record.accessPaths[id];
      accessSummary.textContent = accessPath ?
        "Selected city access via " + accessPath.map(city => nodes.get(city).name).join(" → ") :
        "Open hub in this plan";
      draw();
    },
  };
}

function comparisonScenarioName(record) {
  return record.baselineId ? "Relaxed normal" : scenarioNames[record.scenario];
}

function showDisruptionComparison(section, nodes, baseline, disrupted) {
  const field = key => section.querySelector(`[data-comparison="${key}"]`);
  const routeBlockage = Boolean(disrupted.blockedLink);
  const name = id => nodes.get(id)?.name || id;
  const list = field("cards");
  const metrics = field("metrics");
  const answer = section.querySelector(".comparison-answer");
  const cityStatus = field("city-status");
  const maps = [];
  let selectedId;
  const selectCity = ({id, name, lat, lon}, announce = true) => {
    if (id === selectedId) return;
    const latitude = Math.abs(lat).toFixed(4) + (lat < 0 ? "° S" : "° N");
    const longitude = Math.abs(lon).toFixed(4) + (lon < 0 ? "° W" : "° E");
    for (const {markers, showCoordinates} of maps) {
      markers.get(selectedId)?.setAttribute("aria-pressed", "false");
      markers.get(id).setAttribute("aria-pressed", "true");
      showCoordinates(id, name, latitude, longitude);
    }
    selectedId = id;
    if (announce) cityStatus.textContent = name + ". Latitude " + latitude + ". Longitude " + longitude + ".";
  };
  const {W, p, T_a, T_h} = baseline.controls;
  field("inputs").textContent =
    ["MH1", W + " tonnes", p + " hubs", T_a + " h access limit", T_h + " h inter-hub limit"].join(" · ");
  const costChange = comparisonNumber.format(100 * (disrupted.objective - baseline.objective) / baseline.objective);
  const affectedCity = routeBlockage ? disrupted.blockedLink[0] : disrupted.failedHubs[0];
  if (routeBlockage) {
    const [city, originalHub] = disrupted.blockedLink;
    answer.textContent =
      name(city) + "–" + name(originalHub) + " is blocked in both directions. " +
      name(city) + " goes from operating as a hub to being served by " +
      name(disrupted.assignments[city]) + ". Modeled cost rises by " + costChange + "%.";
  } else {
    const failed = disrupted.failedHubs[0];
    answer.textContent =
      name(failed) + " is an open hub in the relaxed-normal plan. After it becomes unavailable as a hub, it is served by " +
      name(disrupted.assignments[failed]) + ". Modeled cost rises by " + costChange + "%.";
  }
  field("caveat").textContent =
    "Both plans use the same demand, hub count, service limits, and relaxed multi-vehicle access policy. The reconstructed baseline uses SciPy HiGHS with the certified hubs fixed. The baseline routes, service times, and fleet come from that reconstructed solution, which matches the published baseline cost.";
  for (const record of [baseline, disrupted]) {
    const card = addText(list, "article", "");
    addText(card, "h3", comparisonScenarioName(record));
    const map = addText(card, "figure", "");
    const otherHubs = record.baselineId ? disrupted.hubs : baseline.hubs;
    maps.push(drawComparisonMap(map, record, nodes, selectCity, otherHubs));
    const routes = addText(card, "div", "");
    routes.className = "comparison-route-list";
    addText(routes, "h4", "Inter-hub freight routes");
    const routeList = addText(routes, "ul", "");
    for (const path of record.paths) {
      const item = addText(routeList, "li", "");
      addText(item, "span", path.nodes.map(name).join(" → "));
      addText(item, "span", comparisonNumber.format(path.tonnes) + " t");
    }
    const source = addText(card, "a", record.baselineId ? "Open the certified baseline reference" : "Open full case record");
    source.href = record.baselineId ?
      "https://github.com/Kumarkushsingh/HLRD-SAFE-Research/blob/v0.1.1/reproducibility/paired_identity/reference_registry.json#L3565" :
      caseUrl({profile: "MH1", scenario: record.scenario, system: "M2"});
  }
  selectCity(nodes.get(affectedCity), false);

  const table = addText(metrics, "table", "");
  addText(table, "caption", "Compare the two plans");
  const heading = addText(addText(table, "thead", ""), "tr", "");
  for (const label of ["Metric", "Relaxed normal (reconstructed)", comparisonScenarioName(disrupted)]) {
    addText(heading, "th", label).scope = "col";
  }
  const rows = addText(table, "tbody", "");
  const cost = record => comparisonNumber.format(record.objective) + " model units";
  const service = item => comparisonNumber.format(item.maximum) + " / " +
    comparisonNumber.format(item.limit) + " h · " + item.status;
  const fleet = record => Object.entries(record.fleet).map(([vehicle, count]) => {
    const label = vehicle === "freight_train" ? "freight train" : vehicle;
    return count + " " + label + (count === 1 ? "" : "s");
  }).join(", ");
  for (const [metric, before, after] of [
    ["Modeled cost", cost(baseline), cost(disrupted)],
    ["Solution validation", baseline.validation, disrupted.validation],
    ["Open hubs", baseline.hubs.map(name).join(", "), disrupted.hubs.map(name).join(", ")],
    ["Longest access route used", service(baseline.service.access), service(disrupted.service.access)],
    ["Longest inter-hub route used", service(baseline.service.inter_hub), service(disrupted.service.inter_hub)],
    ["Inter-hub fleet", fleet(baseline), fleet(disrupted)],
  ]) {
    const row = addText(rows, "tr", "");
    addText(row, "th", metric).scope = "row";
    addText(row, "td", before);
    addText(row, "td", after);
  }
  const changes = field("assignments");
  for (const hub of baseline.hubs) {
    const after = disrupted.assignments[hub];
    const row = addText(changes, "tr", "");
    addText(row, "th", name(hub)).scope = "row";
    addText(row, "td", name(hub) + " (open hub)");
    addText(row, "td", name(after) + (after === hub ? " (open hub)" : ""));
  }
  field("fallback").hidden = true;
  field("body").hidden = false;
}

const comparisonSelect=document.querySelector("#comparison-select");
if(comparisonSelect){
 const aliases=["disruption","route-blockage"];
 function showSelected(scroll=false){
  for(const id of aliases)document.getElementById(id).hidden=id!==comparisonSelect.value;
  if(scroll)document.getElementById(comparisonSelect.value).scrollIntoView({block:"start"});
 }
 function fromHash(scroll=false){
  const id=location.hash.slice(1);
  if(aliases.includes(id)){comparisonSelect.value=id;showSelected(scroll);}
  else if(id==="maharashtra")document.getElementById(id).open=true;
 }
 comparisonSelect.addEventListener("change",()=>{history.replaceState(null,"","#"+comparisonSelect.value);showSelected(true);});
 window.addEventListener("hashchange",()=>fromHash(true));
 fromHash();showSelected();
 loadNetwork().then(({nodes:cities,cases})=>{
  const nodes=new Map(cities.map(city=>[city.id,city]));
  const records=new Map(cases.map(record=>[record.scenario,record]));
  const baseline=records.get("relaxed_normal");
  for(const [sectionId,scenario] of [["disruption","hub_failure"],["route-blockage","route_blockage"]]){
   const disrupted=records.get(scenario);
   if(baseline&&disrupted)showDisruptionComparison(document.getElementById(sectionId),nodes,baseline,disrupted);
  }
  if(aliases.includes(location.hash.slice(1)))showSelected(true);
 }).catch(error=>console.warn("Could not load the disruption comparisons.",error));
}
