"use strict";

const stages = {
  request: ["Planning request", "Inputs, execution and outputs", "Start with a freight-planning request and the selected scenario.", "Demand, hub count and service limits"],
  pir: ["Problem intent (PIR)", "LLM-assisted", "Extract the planning requirements into a structured problem intent representation and validate it before grounding.", "Validated problem intent"],
  ground: ["Ground the network", "Deterministic check", "Bind the request to the study network, demand and route pools. Apply the selected Standard, Hub failure or Route blockage policy.", "Grounded network and scenario"],
  align: ["Check instance alignment", "Deterministic check", "Check that the grounded instance matches the validated intent. If a material ambiguity remains, request clarification and revalidate the revised PIR.", "Verified instance context or clarification request"],
  context: ["Verified instance context", "Inputs, execution and outputs", "Carry the aligned network, parameters and scenario policy into formulation generation.", "Verified instance context"],
  clarify: ["Human clarification", "Human intervention", "Answer the clarification request. The revised intent returns to PIR validation, grounding and alignment.", "Revised PIR"],
  model: ["Generate formulation", "LLM-assisted", "Generate the candidate variables, objective and constraints from the verified instance context.", "Candidate mathematical formulation"],
  semantic: ["Check completeness", "Deterministic check", "Check that the candidate covers the required modeling relationships before checking their structural invariants.", "Semantic verification report"],
  structure: ["Check invariants", "Deterministic check", "Check model structure and HLRD invariants. Failed checks can trigger bounded formulation repair and renewed verification.", "Structural verification report"],
  dossier: ["Render review dossier", "Deterministic check", "Render the verified candidate into a human-readable formulation and assemble the evidence for review. A rendering failure can enter the bounded revision path.", "Formulation and review dossier"],
  review: ["Human review", "Human intervention", "The reviewer inspects the dossier and records a decision on this candidate. Approval is required before the formulation can be frozen.", "Candidate-specific review decision"],
  freeze: ["Freeze approved model", "Inputs, execution and outputs", "Bind the approved formulation to its review and verified scenario before generating solver code.", "Approved formulation"],
  auto: ["Automatic formulation repair", "Repair", "Use failed semantic or structural checks to guide a bounded correction. Return the revised candidate to both verification gates.", "Revised candidate for a fresh check"],
  guided: ["Human-guided formulation repair", "Repair", "Use scoped feedback from formulation review or rendering to guide a bounded revision. Recheck the revised candidate and send it back for review.", "Revised formulation and renewed review"],
  code: ["Generate solver code", "LLM-assisted", "Generate the Python model-building candidate from the frozen formulation and verified context.", "Python / Gurobi candidate"],
  codecheck: ["Verify solver code", "Deterministic check", "Check formulation traceability, static rules, fidelity and semantic IR before controlled execution.", "Code verification report"],
  solve: ["Build and solve", "Inputs, execution and outputs", "Build the model in isolation and solve with the licensed host Gurobi installation.", "Solver outcome and model evidence"],
  validate: ["Validate solution", "Deterministic check", "Independently check numerical feasibility, objective consistency and the scenario rules. An implementation defect can enter bounded code repair and re-verification.", "Independent validation verdict"],
  result: ["Validated result", "Inputs, execution and outputs", "Present the validated network plan and retain the evidence report for review.", "Selected hubs, routes, fleet and objective"],
  coderepair: ["Evidence-guided code repair", "Repair", "Use a failed code check or a diagnosed implementation defect to guide bounded repair. The revised code returns to code verification before execution.", "Revised code candidate"],
  evidence: ["Retained failures and evidence", "Inputs, execution and outputs", "Retain the failed gate, review outcome or validation evidence when a run stops. These outcomes contribute to framework performance analysis.", "Failure and provenance records"],
  analyse: ["Compare scenarios and performance", "Inputs, execution and outputs", "Compare modeled cost, hub configuration and inter-hub fleet. Evaluate formulation violations, validated feasibility, runtime and token use across runs.", "Scenario and campaign results"],
};

const phases = [
  ["Grounding and alignment", ["request", "pir", "ground", "align", "context"], [
    ["clarify", "If alignment needs clarification", "Back to PIR validation", ["align"], "pir"],
  ]],
  ["Formulation and verification", ["model", "semantic", "structure", "dossier", "review", "freeze"], [
    ["auto", "If semantic or structural checks fail", "Back to formulation checks", ["semantic", "structure"], "semantic"],
    ["guided", "If rendering fails or review asks for revision", "Back to formulation checks and review", ["dossier", "review"], "semantic"],
  ]],
  ["Execution and validation", ["code", "codecheck", "solve", "validate", "result"], [
    ["coderepair", "If a code check or implementation fails", "Back to code verification", ["codecheck", "validate"], "codecheck"],
  ]],
  ["Scenario and performance analysis", ["analyse", "evidence"], []],
];

const approved = "request pir ground align context model semantic structure dossier review freeze code codecheck solve validate result analyse".split(" ");
function branchAfter(gate, branch, restart) {
  return [...approved.slice(0, approved.indexOf(gate) + 1), branch, ...approved.slice(approved.indexOf(restart))];
}

const traces = {
  approved,
  clarify: branchAfter("align", "clarify", "pir"),
  automatic: branchAfter("structure", "auto", "semantic"),
  human: branchAfter("review", "guided", "semantic"),
  code: branchAfter("codecheck", "coderepair", "codecheck"),
  stopped: [...approved.slice(0, approved.indexOf("review") + 1), "evidence", "analyse"],
};

const kinds = {
  "LLM-assisted": "llm", "Deterministic check": "check", "Human intervention": "human",
  "Inputs, execution and outputs": "data", "Repair": "repair",
};
const player = document.querySelector("#architecture-player");
const graph = document.querySelector("#architecture-graph");
const mode = document.querySelector("#architecture-trace");
const caption = document.querySelector("#architecture-stage");
const kindName = document.querySelector("#architecture-kind");
const description = document.querySelector("#architecture-description");
const output = document.querySelector("#architecture-output");
const position = document.querySelector("#architecture-position");
const previous = document.querySelector("#architecture-prev");
const next = document.querySelector("#architecture-next");
const play = document.querySelector("#architecture-play");
const progress = document.querySelector("#architecture-progress");
const wires = document.querySelector("#architecture-wires");
const nodes = new Map();
const edges = [];
let index = 0;
let timer;
let inspection;
let hovered;
const currentTrace = () => traces[mode.value];

function element(parent, tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value) node.textContent = value;
  parent.append(node);
  return node;
}

function card(parent, id) {
  const [name, kind] = stages[id];
  const button = element(parent, "button", "architecture-node", name);
  button.type = "button";
  button.dataset.kind = kinds[kind];
  nodes.set(id, button);
  button.addEventListener("pointerenter", event => {
    if (event.pointerType === "mouse" && !timer) {
      hovered = id;
      explain(id);
    }
  });
  button.addEventListener("pointerleave", () => {
    if (hovered === id) {
      hovered = undefined;
      explain(inspection || currentTrace()[index]);
    }
  });
  button.addEventListener("click", () => {
    stop();
    hovered = undefined;
    const trace = currentTrace();
    const closest = trace.indexOf(id, index);
    if (closest >= 0 || trace.includes(id)) {
      inspection = undefined;
      index = closest >= 0 ? closest : trace.lastIndexOf(id);
    } else {
      inspection = id;
    }
    draw();
  });
}

for (const [label, steps, branches] of phases) {
  const lane = element(graph, "section", "architecture-lane");
  element(lane, "h3", "architecture-lane-title", label);
  const flow = element(lane, "div", "architecture-flow");
  const chain = element(flow, "ol", "architecture-chain");
  steps.forEach((step, i) => {
    card(element(chain, "li"), step);
    if (i > 0 && step !== "evidence") edges.push([steps[i - 1], step, "forward"]);
  });
  if (branches.length) {
    const branchList = element(flow, "div", "architecture-branches");
    for (const [id, trigger, destination, sources, restart] of branches) {
      const branch = element(branchList, "div", "architecture-branch");
      branch.dataset.branch = id;
      element(branch, "span", "architecture-branch-label", trigger);
      card(branch, id);
      element(branch, "span", "architecture-return", destination);
      for (const source of sources) edges.push([source, id, "branch"]);
      edges.push([id, restart, "loop"]);
    }
  }
}
edges.push(["context", "model", "handoff"], ["freeze", "code", "handoff"],
  ["result", "analyse", "handoff"], ["evidence", "analyse", "backward"],
  ["review", "evidence", "stop"]);
const legend = document.querySelector("#architecture-legend");
for (const [label, kind] of Object.entries(kinds)) element(legend, "li", "", label).dataset.kind = kind;

const gateNotes = {
  "clarify:align": "This path pauses for clarification before the instance is accepted.",
  "automatic:structure": "In this path, the structural check fails and triggers automatic formulation repair.",
  "human:review": "The reviewer requests a revision. The candidate must be rechecked and reviewed again.",
  "code:codecheck": "In this path, a code check fails and triggers bounded evidence-guided repair.",
  "stopped:review": "The reviewer rejects the candidate. The run retains this evidence without reaching the solver.",
};
const branchNodes = {clarify: "clarify", automatic: "auto", human: "guided", code: "coderepair", stopped: "evidence"};

function explain(id) {
  const [name, kind, text, artifact] = stages[id];
  const firstPass = !currentTrace().slice(0, index).includes(branchNodes[mode.value]);
  const note = id === currentTrace()[index] && firstPass ? gateNotes[mode.value + ":" + id] : "";
  caption.textContent = name;
  kindName.textContent = kind;
  kindName.dataset.kind = kinds[kind];
  description.textContent = note ? text + " " + note : text;
  output.textContent = artifact;
}

function paintWires() {
  const bounds = graph.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  const ratio = window.devicePixelRatio || 1;
  wires.width = Math.round(bounds.width * ratio);
  wires.height = Math.round(bounds.height * ratio);
  const ctx = wires.getContext("2d");
  if (!ctx) return;
  ctx.scale(ratio, ratio);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const boxes = new Map();
  for (const [id, button] of nodes) {
    const box = button.getBoundingClientRect();
    boxes.set(id, {
      left: box.left - bounds.left, right: box.right - bounds.left,
      top: box.top - bounds.top, bottom: box.bottom - bounds.top,
      centerX: box.left - bounds.left + box.width / 2,
      centerY: box.top - bounds.top + box.height / 2,
    });
  }
  const trace = currentTrace();
  const focused = trace[index];
  const passed = new Set(trace.slice(1, index).map((id, i) => trace[i] + ":" + id));
  const desktop = window.matchMedia("(width > 920px)").matches;
  const segments = [];
  for (const [from, to, type] of edges) {
    const a = boxes.get(from);
    const b = boxes.get(to);
    const active = trace[index - 1] === from && focused === to;
    const used = passed.has(from + ":" + to);
    const conditional = ["branch", "loop", "stop"].includes(type);
    let points;
    if ((type === "forward" || type === "backward") && Math.abs(a.centerY - b.centerY) < 22) {
      points = type === "forward" ? [[a.right + 2, a.centerY], [b.left - 3, b.centerY]] :
        [[a.left - 2, a.centerY], [b.right + 3, b.centerY]];
    } else if (desktop && (type === "branch" || type === "loop")) {
      const branch = type === "branch";
      const start = [a.centerX + (branch ? 7 : -7), branch ? a.bottom + 2 : a.top - 2];
      const end = [b.centerX + (branch ? 7 : -7), branch ? b.top - 3 : b.bottom + 3];
      const bend = branch ? start[1] + 11 : end[1] + 21;
      points = [start, [start[0], bend], [end[0], bend], end];
    } else if (desktop && (type === "handoff" || (type === "stop" && (active || used)))) {
      const laneTop = nodes.get(to).closest(".architecture-lane").getBoundingClientRect().top - bounds.top;
      const boundary = laneTop - 5;
      const rail = bounds.width - 9;
      points = [[a.right + 2, a.centerY], [rail, a.centerY], [rail, boundary],
        [b.left - 12, boundary], [b.left - 12, b.centerY], [b.left - 3, b.centerY]];
    }
    if (points) segments.push({points, active, used, conditional});
  }
  segments.sort((a, b) => Number(a.active) - Number(b.active));
  for (const {points, active, used, conditional} of segments) {
    ctx.strokeStyle = active ? "#1768ba" : used ? "#7ba9cc" : conditional ? "#c58b87" : "#a2b1c3";
    ctx.lineWidth = active ? 2.8 : 1.35;
    ctx.setLineDash(conditional && !active ? [4, 4] : []);
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.stroke();
    ctx.setLineDash([]);
    const [x, y] = points.at(-1);
    const [px, py] = points.at(-2);
    const direction = Math.atan2(y - py, x - px);
    const size = active ? 7 : 5;
    ctx.beginPath();
    ctx.moveTo(x - size * Math.cos(direction - .55), y - size * Math.sin(direction - .55));
    ctx.lineTo(x, y);
    ctx.lineTo(x - size * Math.cos(direction + .55), y - size * Math.sin(direction + .55));
    ctx.stroke();
  }
}

function draw() {
  const trace = currentTrace();
  const visited = new Set(trace.slice(0, index));
  for (const [id, button] of nodes) {
    button.dataset.state = id === trace[index] ? "active" : visited.has(id) ? "complete" : "";
    button.setAttribute("aria-current", id === trace[index] ? "step" : "false");
  }
  progress.max = trace.length;
  progress.value = index + 1;
  paintWires();
  position.textContent = "Step " + (index + 1) + " of " + trace.length;
  previous.disabled = index === 0;
  next.disabled = index === trace.length - 1;
  play.textContent = timer ? "Pause" : next.disabled ? "Replay" : "Play";
  explain(hovered || inspection || trace[index]);
}

function stop() {
  clearInterval(timer);
  timer = undefined;
}

function move(amount) {
  inspection = hovered = undefined;
  index = Math.max(0, Math.min(currentTrace().length - 1, index + amount));
  if (index === currentTrace().length - 1) stop();
  draw();
}

previous.addEventListener("click", () => { stop(); move(-1); });
next.addEventListener("click", () => { stop(); move(1); });
play.addEventListener("click", () => {
  if (timer) stop();
  else {
    inspection = hovered = undefined;
    if (next.disabled) index = 0;
    timer = setInterval(() => move(1), 1800);
  }
  draw();
});
mode.addEventListener("change", () => {
  stop();
  index = 0;
  inspection = hovered = undefined;
  draw();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && timer) {
    stop();
    draw();
  }
});
player.hidden = false;
draw();
new ResizeObserver(paintWires).observe(graph);
document.querySelector("#framework-summary").hidden = true;
