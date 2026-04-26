const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const storageKey = "scm-budget-planner-v1";

const seed = {
  fiscalYear: "2026",
  closedMonth: 6,
  drivers: {
    brent: 75,
    fx: 870,
    fxBuffer: 10,
    freightChange: 8,
    volumeChange: 0,
    escalation: 5
  },
  categories: [
    { id: "A", name: "Procurement & Direct Materials" },
    { id: "B", name: "Logistics & Marine Transport" },
    { id: "C", name: "Third-Party Services & Contracts" },
    { id: "D", name: "Inventory & Warehousing" },
    { id: "E", name: "SCM Manpower" },
    { id: "F", name: "IT Systems & Corporate Overheads" },
    { id: "G", name: "Contingency & Risk Reserves" }
  ],
  lines: [
    ["A1", "Materials & Chemicals - bulk", "A", "3-yr avg contract + spot prices + 5% escalation", 8420, 8900, 15],
    ["A2", "Import Duty & Customs Clearance", "A", "Materials value x 3.5% duty rate", 320, 340, 0],
    ["A3", "Local Content Premium - Angola suppliers", "A", "Local buy value x 10% premium", 410, 450, 100],
    ["A4", "Customs Agent & Pre-clearance Fees", "A", "Shipments per year x agent fee", 68, 73, 0],
    ["A5", "Spare Parts - Critical & Safety Stock", "A", "Engineering estimate x 6-12 week lead time buffer", 1200, 1280, 5],
    ["A6", "Consumables & Miscellaneous", "A", "Historical trend + 3% escalation", 580, 620, 10],
    ["B1", "Offshore Support Vessels (OSV) - Charter", "B", "Rate x trip days + standby", 3200, 3450, 0],
    ["B2", "Helicopter Transport", "B", "Rate x flight hours x utilisation", 1100, 1150, 0],
    ["B3", "Road & Last-Mile Delivery - Luanda", "B", "Routes x frequency x rate card", 580, 620, 60],
    ["B4", "Air Freight - Emergency / AOG Shipments", "B", "Historical AOG events x air premium", 280, 300, 0],
    ["B5", "Port Fees & Handling - Luanda Hub", "B", "Vessel calls x fixed fee + variable handling", 200, 220, 80],
    ["B6", "Demurrage Provision - Luanda Port", "B", "Vessel calls x dwell days x daily rate", 420, 500, 0],
    ["B7", "Fuel Surcharge & Bunker Costs", "B", "Linked to oil price assumption", 180, 190, 0],
    ["C1", "Maintenance Contracts - Rate Card x Scope", "C", "Contract register: rate x days", 2800, 2950, 35],
    ["C2", "Technical & Inspection Services", "C", "SOW x day rates + mobilisation", 1400, 1500, 20],
    ["C3", "Well Intervention Support - SCM Component", "C", "Operations-driven, confirm with drilling schedule", 600, 650, 15],
    ["C4", "Engineering & Consultancy Services", "C", "Framework agreements + call-off", 350, 380, 10],
    ["C5", "Environmental & ESIA Compliance", "C", "ANPG requirements and spill readiness", 180, 200, 30],
    ["D1", "Inventory Carrying Cost", "D", "Average inventory value x cost of capital", 960, 980, 0],
    ["D2", "Luanda Warehouse Lease - Main Hub", "D", "Fixed lease + utilisation charges", 380, 400, 100],
    ["D3", "Bonded Warehouse Fees", "D", "Import-in-transit storage", 120, 130, 100],
    ["D4", "Obsolescence Provision", "D", "Annual write-down provision", 220, 250, 0],
    ["D5", "Strategic Stock Buffer - Critical Spares", "D", "6-12 week lead time buffer stock", 480, 520, 5],
    ["E1", "Angolan National Salaries & On-costs", "E", "Headcount x salary x on-costs x CPI", 1680, 1800, 100],
    ["E2", "Expatriate Salaries", "E", "Expat headcount x salary", 840, 880, 0],
    ["E3", "Expatriate Allowances", "E", "Housing, DASA and per diem package", 680, 700, 0],
    ["E4", "Training & Development - Angolan Staff", "E", "Headcount x training budget", 48, 56, 100],
    ["E5", "Recruitment & Onboarding", "E", "Expected attrition x recruitment cost", 80, 90, 50],
    ["F1", "SAP / Ariba Licences & Maintenance", "F", "Per-user licence + annual maintenance", 280, 295, 0],
    ["F2", "WMS & Tracking Systems", "F", "Annual SaaS fee + integration maintenance", 80, 85, 0],
    ["F3", "Corporate Overhead Allocation", "F", "Finance, legal, audit and insurance allocation", 400, 420, 0],
    ["F4", "Office & Admin - Angola Operations", "F", "Luanda office rent, utilities and comms", 120, 130, 100],
    ["G1", "Controllable OPEX Contingency", "G", "5% x controllable OPEX", 0, 1398, 0],
    ["G2", "EMV Risk Provision", "G", "Sum of expected monetary value provisions", 0, 457, 0],
    ["G3", "FX Sensitivity Reserve", "G", "AOA cost base x 10% buffer", 0, 290, 0]
  ].map(([code, name, category, boe, prior, budget, local]) => ({
    code, name, category, boe, prior, budget, local,
    monthly: spreadAnnual(budget),
    actuals: spreadAnnual(budget).map((v, i) => i < 7 ? Math.round(v * (0.94 + ((i % 5) * 0.025))) : 0)
  })),
  risks: [
    ["Luanda port congestion - extra demurrage", "Logistics", "Risk", 35, 280, "SCM Manager", "Open"],
    ["Atlantic freight rate spike +20%", "Logistics", "Risk", 25, 690, "Logistics Lead", "Open"],
    ["Critical spare parts - customs delay", "Procurement", "Risk", 40, 150, "Procurement Mgr", "Open"],
    ["AOA depreciation -15% vs budget", "FX", "Risk", 30, 420, "Finance BP", "Open"],
    ["OSV unavailability - weather / mechanical", "Logistics", "Risk", 20, 350, "Logistics Lead", "Open"],
    ["Contractor rate dispute above CPI", "Contracts", "Risk", 50, 203, "Contracts Mgr", "Open"]
  ].map(([event, category, type, probability, impact, owner, status]) => ({ event, category, type, probability, impact, owner, status }))
};

let state = loadState();
let charts = {};

function spreadAnnual(total) {
  const weights = [0.12, 0.09, 0.09, 0.08, 0.08, 0.08, 0.08, 0.08, 0.08, 0.09, 0.08, 0.07];
  return weights.map(w => round(total * w));
}

function loadState() {
  const saved = localStorage.getItem(storageKey);
  if (!saved) return structuredClone(seed);
  try {
    const parsed = JSON.parse(saved);
    return { ...structuredClone(seed), ...parsed };
  } catch {
    return structuredClone(seed);
  }
}

function saveState() {
  localStorage.setItem(storageKey, JSON.stringify(state));
}

function round(value, digits = 1) {
  const power = 10 ** digits;
  return Math.round((Number(value) || 0) * power) / power;
}

function money(value) {
  return `$${Math.round(Number(value) || 0).toLocaleString("en-US")}K`;
}

function pct(value) {
  return `${round(value, 1)}%`;
}

function totalBudget() {
  return state.lines.reduce((sum, line) => sum + Number(line.budget || 0), 0);
}

function closedMonthIndex() {
  return Number(state.closedMonth);
}

function ytdBudget(line) {
  return line.monthly.slice(0, closedMonthIndex() + 1).reduce((a, b) => a + Number(b || 0), 0);
}

function ytdActual(line) {
  return line.actuals.slice(0, closedMonthIndex() + 1).reduce((a, b) => a + Number(b || 0), 0);
}

function categoryName(id) {
  return state.categories.find(c => c.id === id)?.name || id;
}

function categoryTotals() {
  return state.categories.map(cat => {
    const lines = state.lines.filter(line => line.category === cat.id);
    const budget = lines.reduce((sum, line) => sum + Number(line.budget || 0), 0);
    const actual = lines.reduce((sum, line) => sum + ytdActual(line), 0);
    const ytd = lines.reduce((sum, line) => sum + ytdBudget(line), 0);
    const variance = actual - ytd;
    const variancePct = ytd ? (variance / ytd) * 100 : 0;
    return { ...cat, budget, actual, ytd, variance, variancePct, rag: ragStatus(variancePct) };
  });
}

function ragStatus(variancePct) {
  const abs = Math.abs(variancePct);
  if (abs <= 5) return "G";
  if (abs <= 10) return "A";
  return "R";
}

function render() {
  saveState();
  renderControls();
  renderDashboard();
  renderBudget();
  renderMonthly();
  renderScenarios();
  renderRisks();
}

function renderControls() {
  document.getElementById("fiscalYear").value = state.fiscalYear;
  const monthSelect = document.getElementById("closedMonth");
  monthSelect.innerHTML = months.map((m, i) => `<option value="${i}">${m}</option>`).join("");
  monthSelect.value = state.closedMonth;
}

function renderDashboard() {
  const budget = totalBudget();
  const ytdB = state.lines.reduce((sum, line) => sum + ytdBudget(line), 0);
  const ytdA = state.lines.reduce((sum, line) => sum + ytdActual(line), 0);
  const variance = ytdA - ytdB;
  const localWeighted = state.lines.reduce((sum, line) => sum + (line.budget * line.local / 100), 0);
  const emv = state.risks.reduce((sum, risk) => sum + risk.probability * risk.impact / 100, 0);
  const kpis = [
    ["Total SCM Budget", money(budget), `${state.fiscalYear} annual plan`],
    ["YTD Actual", money(ytdA), `${months[0]}-${months[closedMonthIndex()]}`],
    ["YTD Variance", `${variance >= 0 ? "+" : ""}${money(variance)}`, pct(ytdB ? variance / ytdB * 100 : 0)],
    ["Local Content", pct(localWeighted / budget * 100), "weighted by budget"]
  ];
  document.getElementById("kpiGrid").innerHTML = kpis.map(k => `<div class="kpi"><span>${k[0]}</span><strong>${k[1]}</strong><small>${k[2]}</small></div>`).join("");

  const totals = categoryTotals();
  drawBarChart("categoryChart", totals.map(t => t.name), totals.map(t => t.budget), ["#14765a", "#315f9e", "#8d6b2f", "#697a55", "#5b677a", "#2d7d8f", "#b27705"]);
  drawLineChart("monthlyChart", months, monthlyTotals("budget"), monthlyTotals("actual"));

  document.getElementById("ragList").innerHTML = totals.map(t => `
    <div class="rag-item">
      <div><strong>${t.name}</strong><small>${money(t.variance)} · ${pct(t.variancePct)}</small></div>
      <span class="rag ${t.rag.toLowerCase()}">${t.rag}</span>
    </div>
  `).join("");
  const red = totals.filter(t => t.rag === "R").length;
  document.getElementById("ragSummary").textContent = red ? `${red} red` : "controlado";

  const alerts = [
    ...totals.filter(t => Math.abs(t.variancePct) > 8).map(t => ({
      title: `${t.name}: ${pct(t.variancePct)} variance`,
      body: `${money(t.variance)} vs YTD budget. Rever drivers e BOE.`
    })),
    { title: `Risk reserve EMV: ${money(emv)}`, body: "Comparar EMV actual com a rubrica G2 antes do forecast." },
    { title: `FX buffer: ${state.drivers.fxBuffer}%`, body: "Custos AOA devem ser testados no cenário stress." }
  ].slice(0, 5);
  document.getElementById("alerts").innerHTML = alerts.map(a => `<div class="alert"><strong>${a.title}</strong><small>${a.body}</small></div>`).join("");
}

function monthlyTotals(type) {
  return months.map((_, i) => state.lines.reduce((sum, line) => sum + Number((type === "budget" ? line.monthly : line.actuals)[i] || 0), 0));
}

function renderBudget() {
  const grouped = [];
  state.categories.forEach(cat => {
    grouped.push({ categoryHeader: true, ...cat });
    state.lines.filter(line => line.category === cat.id).forEach(line => grouped.push(line));
  });
  document.getElementById("budgetRows").innerHTML = grouped.map(item => {
    if (item.categoryHeader) {
      const total = state.lines.filter(l => l.category === item.id).reduce((s, l) => s + Number(l.budget || 0), 0);
      return `<tr class="category-row"><td colspan="5">${item.id}. ${item.name}</td><td>${money(total)}</td><td></td></tr>`;
    }
    const idx = state.lines.indexOf(item);
    return `<tr>
      <td><input data-line="${idx}" data-field="code" value="${escapeHtml(item.code)}"></td>
      <td><input data-line="${idx}" data-field="name" value="${escapeHtml(item.name)}"></td>
      <td><select data-line="${idx}" data-field="category">${state.categories.map(c => `<option value="${c.id}" ${c.id === item.category ? "selected" : ""}>${c.id}</option>`).join("")}</select></td>
      <td><textarea data-line="${idx}" data-field="boe">${escapeHtml(item.boe)}</textarea></td>
      <td><input type="number" data-line="${idx}" data-field="prior" value="${item.prior}"></td>
      <td><input type="number" data-line="${idx}" data-field="budget" value="${item.budget}"></td>
      <td><input type="number" min="0" max="100" data-line="${idx}" data-field="local" value="${item.local}"></td>
    </tr>`;
  }).join("");
}

function renderMonthly() {
  const head = `<tr><th>Rubrica</th>${months.map(m => `<th>${m} Budget</th><th>${m} Actual</th>`).join("")}<th>YTD Var</th><th>RAG</th></tr>`;
  document.getElementById("monthlyHead").innerHTML = head;
  document.getElementById("monthlyRows").innerHTML = state.lines.map((line, lineIdx) => {
    const cells = months.map((m, monthIdx) => `
      <td>${round(line.monthly[monthIdx])}</td>
      <td><input type="number" data-actual-line="${lineIdx}" data-actual-month="${monthIdx}" value="${line.actuals[monthIdx]}"></td>
    `).join("");
    const variance = ytdActual(line) - ytdBudget(line);
    const variancePct = ytdBudget(line) ? variance / ytdBudget(line) * 100 : 0;
    const rag = ragStatus(variancePct);
    return `<tr><td><strong>${line.code}</strong> ${escapeHtml(line.name)}</td>${cells}<td>${money(variance)} · ${pct(variancePct)}</td><td><span class="rag ${rag.toLowerCase()}">${rag}</span></td></tr>`;
  }).join("");
}

function renderScenarios() {
  const controls = [
    ["brent", "Brent oil price", 45, 110, "$/bbl"],
    ["fx", "USD/AOA rate", 700, 1100, "AOA"],
    ["fxBuffer", "FX risk buffer", 0, 30, "%"],
    ["freightChange", "Freight rate change", -10, 35, "%"],
    ["volumeChange", "Activity volume change", -15, 20, "%"],
    ["escalation", "Contract escalation", 0, 15, "%"]
  ];
  document.getElementById("driverControls").innerHTML = controls.map(([key, label, min, max, suffix]) => `
    <div class="driver">
      <div class="driver-row"><strong>${label}</strong><span>${state.drivers[key]} ${suffix}</span></div>
      <input type="range" min="${min}" max="${max}" value="${state.drivers[key]}" data-driver="${key}">
    </div>
  `).join("");

  const scenarios = calculateScenarios();
  drawBarChart("scenarioChart", scenarios.map(s => s.name), scenarios.map(s => s.total), ["#14765a", "#315f9e", "#b27705"]);
  document.getElementById("scenarioCards").innerHTML = scenarios.map(s => `
    <div class="scenario-card"><small>${s.name}</small><strong>${money(s.total)}</strong><small>${s.delta >= 0 ? "+" : ""}${pct(s.deltaPct)} vs base</small></div>
  `).join("");
}

function calculateScenarios() {
  const base = totalBudget();
  const fxExposure = state.lines.reduce((sum, line) => sum + line.budget * line.local / 100, 0);
  const freightExposure = state.lines.filter(l => l.category === "B").reduce((sum, line) => sum + line.budget, 0);
  const contractExposure = state.lines.filter(l => ["C", "E"].includes(l.category)).reduce((sum, line) => sum + line.budget, 0);
  const driverImpact = (fx, freight, volume, escalation) =>
    base + fxExposure * fx + freightExposure * freight + base * volume + contractExposure * escalation;
  const optimistic = driverImpact(-0.03, -0.04, -0.02, 0.01);
  const current = driverImpact(state.drivers.fxBuffer / 100 * 0.35, state.drivers.freightChange / 100, state.drivers.volumeChange / 100, state.drivers.escalation / 100);
  const stress = driverImpact(0.12, 0.2, 0.08, 0.09);
  return [
    { name: "Optimistic", total: optimistic },
    { name: "Base", total: current },
    { name: "Stress", total: stress }
  ].map(s => ({ ...s, delta: s.total - current, deltaPct: current ? (s.total - current) / current * 100 : 0 }));
}

function renderRisks() {
  document.getElementById("riskRows").innerHTML = state.risks.map((risk, idx) => {
    const emv = risk.probability * risk.impact / 100;
    return `<tr>
      <td><input data-risk="${idx}" data-field="event" value="${escapeHtml(risk.event)}"></td>
      <td><input data-risk="${idx}" data-field="category" value="${escapeHtml(risk.category)}"></td>
      <td><select data-risk="${idx}" data-field="type"><option ${risk.type === "Risk" ? "selected" : ""}>Risk</option><option ${risk.type === "Opportunity" ? "selected" : ""}>Opportunity</option></select></td>
      <td><input type="number" min="0" max="100" data-risk="${idx}" data-field="probability" value="${risk.probability}"></td>
      <td><input type="number" data-risk="${idx}" data-field="impact" value="${risk.impact}"></td>
      <td>${money(emv)}</td>
      <td><input data-risk="${idx}" data-field="owner" value="${escapeHtml(risk.owner)}"></td>
      <td><select data-risk="${idx}" data-field="status"><option ${risk.status === "Open" ? "selected" : ""}>Open</option><option ${risk.status === "Mitigating" ? "selected" : ""}>Mitigating</option><option ${risk.status === "Closed" ? "selected" : ""}>Closed</option></select></td>
    </tr>`;
  }).join("");
}

function drawBarChart(id, labels, values, colors) {
  const canvas = document.getElementById(id);
  const ctx = setupCanvas(canvas);
  const { w, h } = canvas._logicalSize;
  const max = Math.max(...values, 1);
  const pad = 34;
  const gap = 12;
  const barW = Math.max(22, (w - pad * 2 - gap * (values.length - 1)) / values.length);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#68736f";
  ctx.font = "12px system-ui";
  values.forEach((value, i) => {
    const x = pad + i * (barW + gap);
    const bh = (h - 88) * value / max;
    const y = h - 46 - bh;
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(x, y, barW, bh);
    ctx.fillStyle = "#16201b";
    ctx.fillText(money(value), x, Math.max(14, y - 8));
    ctx.save();
    ctx.translate(x + 4, h - 34);
    ctx.rotate(-0.45);
    ctx.fillStyle = "#68736f";
    ctx.fillText(labels[i].split(" ").slice(0, 2).join(" "), 0, 0);
    ctx.restore();
  });
}

function drawLineChart(id, labels, budget, actual) {
  const canvas = document.getElementById(id);
  const ctx = setupCanvas(canvas);
  const { w, h } = canvas._logicalSize;
  const pad = 38;
  const max = Math.max(...budget, ...actual, 1);
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = "#d9dfda";
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const y = pad + i * ((h - pad * 2) / 3);
    ctx.beginPath();
    ctx.moveTo(pad, y);
    ctx.lineTo(w - pad, y);
    ctx.stroke();
  }
  drawLine(ctx, budget, max, w, h, pad, "#315f9e");
  drawLine(ctx, actual, max, w, h, pad, "#14765a");
  ctx.fillStyle = "#68736f";
  ctx.font = "12px system-ui";
  labels.forEach((label, i) => {
    const x = pad + i * ((w - pad * 2) / (labels.length - 1));
    ctx.fillText(label, x - 10, h - 12);
  });
  ctx.fillStyle = "#315f9e";
  ctx.fillText("Budget", pad, 18);
  ctx.fillStyle = "#14765a";
  ctx.fillText("Actual", pad + 74, 18);
}

function drawLine(ctx, values, max, w, h, pad, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  values.forEach((value, i) => {
    const x = pad + i * ((w - pad * 2) / (values.length - 1));
    const y = h - pad - (h - pad * 2) * value / max;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
}

function setupCanvas(canvas) {
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(320, rect.width);
  const h = Number(canvas.getAttribute("height"));
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  canvas._logicalSize = { w, h };
  return ctx;
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[ch]));
}

document.addEventListener("click", event => {
  const nav = event.target.closest(".nav-item");
  if (nav) {
    document.querySelectorAll(".nav-item").forEach(btn => btn.classList.toggle("active", btn === nav));
    document.querySelectorAll(".view").forEach(view => view.classList.toggle("active-view", view.id === nav.dataset.view));
    render();
  }
});

document.addEventListener("input", event => {
  const target = event.target;
  if (target.id === "fiscalYear") state.fiscalYear = target.value;
  if (target.id === "closedMonth") state.closedMonth = Number(target.value);
  if (target.dataset.line) {
    const line = state.lines[Number(target.dataset.line)];
    const field = target.dataset.field;
    line[field] = target.type === "number" ? Number(target.value) : target.value;
    if (field === "budget") line.monthly = spreadAnnual(line.budget);
  }
  if (target.dataset.actualLine) {
    state.lines[Number(target.dataset.actualLine)].actuals[Number(target.dataset.actualMonth)] = Number(target.value);
  }
  if (target.dataset.driver) {
    state.drivers[target.dataset.driver] = Number(target.value);
  }
  if (target.dataset.risk) {
    const risk = state.risks[Number(target.dataset.risk)];
    const field = target.dataset.field;
    risk[field] = target.type === "number" ? Number(target.value) : target.value;
  }
  render();
});

document.getElementById("addLine").addEventListener("click", () => {
  state.lines.push({
    code: "NEW",
    name: "Nova rubrica",
    category: "A",
    boe: "Basis of estimate",
    prior: 0,
    budget: 0,
    local: 0,
    monthly: spreadAnnual(0),
    actuals: spreadAnnual(0)
  });
  render();
});

document.getElementById("addRisk").addEventListener("click", () => {
  state.risks.push({ event: "Novo risco", category: "SCM", type: "Risk", probability: 20, impact: 100, owner: "Owner", status: "Open" });
  render();
});

document.getElementById("fillActuals").addEventListener("click", () => {
  state.lines.forEach((line, lineIdx) => {
    line.actuals = line.monthly.map((value, monthIdx) => {
      if (monthIdx > closedMonthIndex()) return 0;
      const swing = 0.92 + ((lineIdx + monthIdx) % 7) * 0.035;
      return round(value * swing);
    });
  });
  render();
});

document.getElementById("resetData").addEventListener("click", () => {
  if (!confirm("Repor os dados iniciais do prototipo?")) return;
  state = structuredClone(seed);
  render();
});

document.getElementById("exportData").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `scm-budget-planner-${state.fiscalYear}.json`;
  link.click();
  URL.revokeObjectURL(url);
});

window.addEventListener("resize", render);
render();
