// Fieldglass Studio v1.0 — 3-Tier Editorial HCI Workbench Controller.
import { csvFormatRows } from "d3-dsv";
import {
  createDefaultWorkbook,
  createExampleSheet,
  createSheet,
  parseWorkbook,
  evaluateSheet,
  makeId,
} from "./src/workbook/model.js";
import { sanitizeLabText } from "./src/io/hygiene.js";
import { parsePzfx, exportPzfx } from "./src/io/pzfx.js";
import { detectInstrument, parseInstrument } from "./src/io/instruments.js";
import { renderSheetSvg, renderLayoutSvg } from "./src/plot/renderers.js";
import { fmtNum, fmtP, JOURNAL_PRESETS } from "./src/plot/theme.js";
import { generateNarratives, generateHtmlReport } from "./src/report/narratives.js";
import { sensitivityComparison } from "./src/stats/diagnostics.js";
import {
  createTutorState,
  renderSkillMapAscii,
  generateQuestion,
  evaluateAnswer,
} from "./src/socratic/tutor.js";
import { EXPERIMENT_CARDS } from "./src/ui/picker.js";
import { createTourController, TOUR_STORAGE_KEY } from "./src/ui/tour.js";

const DRAFT_KEY = "fieldglass_studio_v2_draft";
const $ = (id) => document.getElementById(id);
const setText = (id, v) => { const el = $(id); if (el) el.textContent = v; };

let workbook = createDefaultWorkbook();
let past = [];
let future = [];
let activeTab = "figure"; // figure | analysis | code | socratic
let codeKind = "publicText";
let lastEval = null;
let lastRenderedSvg = null;
let lastSavedJson = JSON.stringify(workbook);
let tutorState = createTutorState();
let lastSensitivity = null;
let lastSocraticFeedback = null;
let pendingImport = null;
let draftTimer = null;

function activeSheet() {
  return workbook.sheets.find((s) => s.id === workbook.activeSheetId) || workbook.sheets[0];
}

function notify(msg) {
  const bar = $("statusBar");
  bar.textContent = msg;
  bar.hidden = !msg;
  if (msg) {
    clearTimeout(notify._t);
    notify._t = setTimeout(() => { bar.hidden = true; }, 4500);
  }
}

function checkpoint() {
  past.push(structuredClone(workbook));
  if (past.length > 35) past.shift();
  future.length = 0;
  scheduleDraft();
}

function scheduleDraft() {
  clearTimeout(draftTimer);
  draftTimer = setTimeout(() => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(workbook));
      setText("saveState", "Draft saved locally");
    } catch { /* ignore private browsing quota */ }
  }, 450);
}

function undo() {
  if (!past.length) return;
  future.push(structuredClone(workbook));
  workbook = past.pop();
  lastSensitivity = null;
  renderAll();
  notify("Undid last change.");
}
function redo() {
  if (!future.length) return;
  past.push(structuredClone(workbook));
  workbook = future.pop();
  lastSensitivity = null;
  renderAll();
  notify("Redid change.");
}

// Check for previous unsaved localStorage draft on startup
try {
  const savedDraft = localStorage.getItem(DRAFT_KEY);
  if (savedDraft && savedDraft !== lastSavedJson) {
    const parsed = parseWorkbook(savedDraft);
    if (parsed?.sheets?.length) {
      $("draftBanner").hidden = false;
      $("restoreDraftBtn").onclick = () => {
        checkpoint();
        workbook = parsed;
        $("draftBanner").hidden = true;
        renderAll();
        notify("Restored local workbook draft.");
      };
      $("dismissDraftBtn").onclick = () => {
        localStorage.removeItem(DRAFT_KEY);
        $("draftBanner").hidden = true;
      };
    }
  }
} catch { /* ignore */ }

function renderSheetTabs() {
  const nav = $("sheetTabs");
  nav.replaceChildren();
  for (const s of workbook.sheets) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "sheet-tab";
    btn.textContent = s.name || s.title || "Sheet";
    btn.setAttribute("aria-current", s.id === workbook.activeSheetId ? "true" : "false");
    btn.onclick = () => {
      workbook.activeSheetId = s.id;
      lastSensitivity = null;
      lastSocraticFeedback = null;
      tutorState.activeQuestion = null;
      renderAll();
    };
    nav.append(btn);
  }
}

function toggleExclude(key) {
  checkpoint();
  const s = activeSheet();
  const idx = s.excludedKeys.indexOf(key);
  if (idx >= 0) s.excludedKeys.splice(idx, 1);
  else s.excludedKeys.push(key);
  renderResults();
  renderGrid();
}

function renderExclusionBar(s, ev) {
  const bar = $("exclusionBar");
  const count = (ev.excludedIndices || []).length;
  if (!count) {
    bar.hidden = true;
    return;
  }
  bar.hidden = false;
  bar.replaceChildren();
  const span = document.createElement("span");
  // Compute live delta vs unexcluded dataset
  let deltaText = "";
  if (s.paradigm === "column" && ev.analysis?.difference !== undefined) {
    const allEv = evaluateSheet({ ...s, excludedKeys: [] });
    if (allEv.analysis?.difference !== undefined) {
      const crossed = (allEv.analysis.p >= 0.05) !== (ev.analysis.p >= 0.05);
      deltaText = ` · Effect ${fmtNum(allEv.analysis.difference, 3)} → ${fmtNum(ev.analysis.difference, 3)} · ${fmtP(allEv.analysis.p)}${crossed ? " (crossed 0.05)" : ""}`;
    }
  }
  span.textContent = `${count} reading${count > 1 ? "s" : ""} excluded (non-destructive)${deltaText}`;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "small-btn";
  btn.textContent = "Restore all";
  btn.onclick = () => {
    checkpoint();
    s.excludedKeys = [];
    renderGrid();
    renderResults();
  };
  bar.append(span, btn);
}

function makeCellInput(val, isNum, onCommit, ariaLabel) {
  const inp = document.createElement("input");
  inp.type = "text";
  inp.value = val ?? "";
  inp.spellcheck = false;
  if (isNum) {
    inp.className = "num";
    inp.inputMode = "decimal";
  }
  inp.setAttribute("aria-label", ariaLabel);
  let first = true;
  inp.onfocus = () => { first = true; };
  inp.oninput = () => {
    if (first) { checkpoint(); first = false; }
    onCommit(inp.value);
    renderResults();
  };
  inp.onkeydown = (e) => {
    const td = inp.closest("td");
    const tr = inp.closest("tr");
    const tbody = tr?.parentElement;
    if (!td || !tr || !tbody) return;
    const ci = td.cellIndex;
    const ri = tr.sectionRowIndex;
    if (e.key === "ArrowDown" || e.key === "Enter") {
      e.preventDefault();
      tbody.rows[ri + 1]?.cells[ci]?.querySelector("input")?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      tbody.rows[ri - 1]?.cells[ci]?.querySelector("input")?.focus();
    }
  };
  return inp;
}

function renderGrid() {
  const s = activeSheet();
  const tbl = $("dataGrid");
  tbl.replaceChildren();
  const thead = tbl.createTHead();
  const hRow = thead.insertRow();
  const tbody = tbl.createTBody();

  const meta = $("metaStrip");
  meta.replaceChildren();
  const badge = document.createElement("span");
  badge.className = "pill";
  badge.textContent = s.paradigm.toUpperCase();
  meta.append(badge);
  if (s.unit) {
    const u = document.createElement("span");
    u.textContent = `Units: ${s.unit}`;
    meta.append(u);
  }

  const addHeader = (cols) => {
    hRow.insertCell().textContent = "#";
    hRow.cells[0].tagName;
    hRow.replaceChildren();
    ["#", ...cols, ""].forEach((c) => {
      const th = document.createElement("th");
      if (typeof c === "string") th.textContent = c;
      else {
        th.textContent = c.label;
        if (c.role) {
          const rc = document.createElement("span");
          rc.className = "role-chip";
          rc.textContent = c.role;
          th.append(rc);
        }
      }
      hRow.append(th);
    });
  };

  if (s.paradigm === "column") {
    const rows = s.data.rows || [];
    const hasBio = Boolean(s.config.superPlot || rows.some((r) => r.length >= 4 && r[3]));
    const cols = hasBio
      ? [{ label: "Unit ID", role: "ID" }, { label: "Group", role: "Factor" }, { label: `Value`, role: s.unit || "#" }, { label: "Bio Rep", role: "N" }]
      : [{ label: "Unit ID", role: "ID" }, { label: "Group", role: "Factor" }, { label: `Value`, role: s.unit || "#" }];
    addHeader(cols);
    const exclSet = new Set(s.excludedKeys || []);
    const rowCount = document.createElement("span");
    rowCount.textContent = `${rows.length} rows`;
    meta.append(rowCount);

    // Paired toggle right in metaStrip for quick ergonomics
    const pLbl = document.createElement("label");
    pLbl.className = "check-row";
    pLbl.style.marginLeft = "auto";
    const pChk = document.createElement("input");
    pChk.type = "checkbox";
    pChk.checked = Boolean(s.config.paired);
    pChk.onchange = () => {
      checkpoint();
      s.config.paired = pChk.checked;
      s.config.method = pChk.checked ? "paired" : "welch";
      renderAll();
    };
    pLbl.append(pChk, "Paired");
    meta.append(pLbl);

    rows.forEach((r, i) => {
      const tr = tbody.insertRow();
      const key = `${r[0]}|${r[1]}|${i}`;
      const isEx = exclSet.has(key) || exclSet.has(`${r[0]}|${r[1]}`);
      tr.dataset.unit = r[0];
      if (isEx) tr.classList.add("excluded");
      const numCell = tr.insertCell();
      numCell.className = "row-num";
      numCell.textContent = String(i + 1);
      const nCols = hasBio ? 4 : 3;
      for (let c = 0; c < nCols; c++) {
        const td = tr.insertCell();
        td.append(
          makeCellInput(
            r[c] ?? "",
            c === 2,
            (val) => { rows[i][c] = val; },
            `Row ${i + 1} col ${c + 1}`,
          ),
        );
      }
      const act = tr.insertCell();
      act.className = "row-act";
      const exBtn = document.createElement("button");
      exBtn.type = "button";
      exBtn.title = isEx ? "Include reading" : "Exclude reading (non-destructive)";
      exBtn.textContent = isEx ? "↺" : "⊘";
      exBtn.onclick = () => toggleExclude(key);
      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.title = "Delete row";
      delBtn.textContent = "×";
      delBtn.onclick = () => {
        checkpoint();
        rows.splice(i, 1);
        renderAll();
      };
      act.append(exBtn, delBtn);
    });
  } else if (s.paradigm === "xy") {
    addHeader([{ label: "Series", role: "Curve" }, { label: s.xLabel || "X", role: "X" }, { label: s.unit || "Y", role: "Y" }]);
    const flat = [];
    (s.data.series || []).forEach((ser) => {
      (ser.points || []).forEach((pt, idx) => flat.push({ ser, pt, idx }));
    });
    meta.append(`${s.data.series.length} series · ${flat.length} points`);
    flat.forEach(({ ser, pt, idx }, rowI) => {
      const tr = tbody.insertRow();
      const key = `${ser.name}|${idx}`;
      if (s.excludedKeys.includes(key)) tr.classList.add("excluded");
      const nc = tr.insertCell(); nc.className = "row-num"; nc.textContent = String(rowI + 1);
      tr.insertCell().append(makeCellInput(ser.name, false, (v) => { ser.name = v; }, "Series"));
      tr.insertCell().append(makeCellInput(String(pt.x), true, (v) => { pt.x = Number(v); }, "X"));
      tr.insertCell().append(makeCellInput(String(pt.y), true, (v) => { pt.y = Number(v); }, "Y"));
      const act = tr.insertCell(); act.className = "row-act";
      const exBtn = document.createElement("button");
      exBtn.type = "button"; exBtn.textContent = s.excludedKeys.includes(key) ? "↺" : "⊘";
      exBtn.title = "Exclude/include point";
      exBtn.onclick = () => toggleExclude(key);
      act.append(exBtn);
    });
  } else if (s.paradigm === "grouped") {
    addHeader([{ label: "Factor A", role: "Arm" }, { label: "Factor B", role: "Time" }, { label: s.unit || "Value", role: "#" }]);
    const rows = s.data.rows || [];
    meta.append(`${rows.length} observations`);
    rows.forEach((r, i) => {
      const tr = tbody.insertRow();
      const nc = tr.insertCell(); nc.className = "row-num"; nc.textContent = String(i + 1);
      tr.insertCell().append(makeCellInput(r.row, false, (v) => { r.row = v; }, "Factor A"));
      tr.insertCell().append(makeCellInput(r.col, false, (v) => { r.col = v; }, "Factor B"));
      tr.insertCell().append(makeCellInput(String(r.value), true, (v) => { r.value = Number(v); }, "Value"));
      const act = tr.insertCell(); act.className = "row-act";
      const del = document.createElement("button"); del.type = "button"; del.textContent = "×";
      del.onclick = () => { checkpoint(); rows.splice(i, 1); renderAll(); };
      act.append(del);
    });
  } else if (s.paradigm === "survival") {
    addHeader([{ label: "Group", role: "Arm" }, { label: `Time (${s.xUnit || "d"})`, role: "T" }, { label: "Event (1/0)", role: "Status" }]);
    const rows = s.data.rows || [];
    meta.append(`${rows.length} subjects (1=event, 0=censored)`);
    rows.forEach((r, i) => {
      const tr = tbody.insertRow();
      const nc = tr.insertCell(); nc.className = "row-num"; nc.textContent = String(i + 1);
      tr.insertCell().append(makeCellInput(r.group, false, (v) => { r.group = v; }, "Group"));
      tr.insertCell().append(makeCellInput(String(r.time), true, (v) => { r.time = Number(v); }, "Time"));
      tr.insertCell().append(makeCellInput(String(r.event), true, (v) => { r.event = Number(v) ? 1 : 0; }, "Event"));
      const act = tr.insertCell(); act.className = "row-act";
      const del = document.createElement("button"); del.type = "button"; del.textContent = "×";
      del.onclick = () => { checkpoint(); rows.splice(i, 1); renderAll(); };
      act.append(del);
    });
  } else if (s.paradigm === "contingency") {
    const { rowLabels, colLabels, matrix } = s.data;
    addHeader([{ label: "Row Group", role: "Factor" }, ...colLabels.map((c) => ({ label: c, role: "Count" }))]);
    meta.append(`${rowLabels.length}×${colLabels.length} counts table`);
    matrix.forEach((row, i) => {
      const tr = tbody.insertRow();
      const nc = tr.insertCell(); nc.className = "row-num"; nc.textContent = String(i + 1);
      tr.insertCell().append(makeCellInput(rowLabels[i], false, (v) => { rowLabels[i] = v; }, "Row label"));
      row.forEach((val, j) => {
        tr.insertCell().append(makeCellInput(String(val), true, (v) => { matrix[i][j] = Math.max(0, Math.round(Number(v) || 0)); }, "Count"));
      });
      tr.insertCell().className = "row-act";
    });
  } else if (s.paradigm === "roc") {
    addHeader([{ label: "Cohort", role: "Class" }, { label: s.unit || "Score", role: "#" }]);
    const combined = [
      ...(s.data.controls || []).map((v, i) => ({ group: "Control", arr: s.data.controls, i, v })),
      ...(s.data.cases || []).map((v, i) => ({ group: "Case", arr: s.data.cases, i, v })),
    ];
    meta.append(`${s.data.controls.length} controls · ${s.data.cases.length} cases`);
    combined.forEach((item, idx) => {
      const tr = tbody.insertRow();
      const nc = tr.insertCell(); nc.className = "row-num"; nc.textContent = String(idx + 1);
      tr.insertCell().textContent = item.group;
      tr.cells[1].style.padding = "5px 8px";
      tr.insertCell().append(makeCellInput(String(item.v), true, (v) => { item.arr[item.i] = Number(v); }, "Score"));
      tr.insertCell().className = "row-act";
    });
  }
}

function populateQuickControls(s) {
  const pt = $("plotTypeSelect");
  const ms = $("methodSelect");
  const qa = $("quickActionBtn");
  pt.replaceChildren();
  ms.replaceChildren();
  qa.hidden = true;

  const addOpts = (sel, items, val) => {
    for (const [k, label] of items) {
      const o = document.createElement("option");
      o.value = k; o.textContent = label; o.selected = k === val;
      sel.append(o);
    }
  };

  if (s.paradigm === "column") {
    addOpts(pt, [["estimation", "Estimation"], ["dots", "Dots + CI"], ["raincloud", "Raincloud"], ["superplot", "SuperPlot"], ["bar", "Bar + Dots"]], s.style.plotType);
    addOpts(ms, [
      ["auto", "Auto (Welch/Paired)"],
      ["welch", "Welch's t"],
      ["paired", "Paired t"],
      ["student", "Student's t"],
      ["mann-whitney", "Mann-Whitney U"],
      ["wilcoxon", "Wilcoxon signed-rank"],
      ["anova", "1-Way ANOVA (Tukey)"],
      ["welch-anova", "Welch ANOVA (G-H)"],
      ["kruskal-wallis", "Kruskal-Wallis (Dunn)"],
    ], s.config.method || "auto");
    qa.hidden = false;
    qa.textContent = "Swap direction";
    qa.onclick = () => {
      checkpoint();
      s.config.reverse = !s.config.reverse;
      renderResults();
    };
  } else if (s.paradigm === "xy") {
    addOpts(pt, [["curve", "Curve + CI"], ["ba", "Bland-Altman"]], s.config.blandAltman ? "ba" : "curve");
    addOpts(ms, [
      ["4pl-inhibitor", "4PL Inhibitor (IC50)"],
      ["4pl-agonist", "4PL Agonist (EC50)"],
      ["5pl", "5PL Asymmetric"],
      ["michaelis-menten", "Michaelis-Menten"],
      ["exp-decay", "Exp. Decay (t½)"],
      ["exp-assoc", "One-Phase Assoc."],
      ["linear", "Linear Regression"],
    ], s.config.model || "4pl-inhibitor");
    qa.hidden = false;
    qa.textContent = s.xLog ? "Linear X" : "Log10 X";
    qa.onclick = () => { checkpoint(); s.xLog = !s.xLog; renderResults(); populateQuickControls(s); };
  } else if (s.paradigm === "grouped") {
    addOpts(pt, [["trajectory", "Trajectory"]], "trajectory");
    addOpts(ms, [["two-way-anova", "Two-Way ANOVA (III)"]], "two-way-anova");
  } else if (s.paradigm === "survival") {
    addOpts(pt, [["km", "Kaplan-Meier"]], "km");
    addOpts(ms, [["log-rank", "Log-rank (Mantel-Cox)"]], "log-rank");
    qa.hidden = false;
    qa.textContent = s.style.showRiskTable === false ? "Show risk table" : "Hide risk table";
    qa.onclick = () => { checkpoint(); s.style.showRiskTable = s.style.showRiskTable === false; renderResults(); populateQuickControls(s); };
  } else if (s.paradigm === "contingency") {
    addOpts(pt, [["stacked", "100% Stacked Bars"]], "stacked");
    addOpts(ms, [["fisher", "Fisher's Exact / χ²"]], "fisher");
  } else {
    addOpts(pt, [["roc", "ROC Curve"]], "roc");
    addOpts(ms, [["delong", "DeLong AUC CI"]], "delong");
    qa.hidden = false;
    qa.textContent = s.config.higherIsCase === false ? "Higher = Case" : "Lower = Case";
    qa.onclick = () => { checkpoint(); s.config.higherIsCase = s.config.higherIsCase === false; renderResults(); populateQuickControls(s); };
  }

  pt.onchange = () => {
    checkpoint();
    if (s.paradigm === "xy") {
      s.config.blandAltman = pt.value === "ba";
    } else {
      s.style.plotType = pt.value;
    }
    renderResults();
  };
  ms.onchange = () => {
    checkpoint();
    if (s.paradigm === "xy") s.config.model = ms.value;
    else s.config.method = ms.value;
    lastSensitivity = null;
    renderResults();
  };
}

function renderVerdict(s, ev) {
  const vs = $("verdictStrip");
  vs.replaceChildren();
  const main = document.createElement("div");
  main.className = "verdict-main";
  const strong = document.createElement("strong");
  const sub = document.createElement("span");
  sub.className = "verdict-sub";
  const a = ev.analysis;

  if (!a) {
    strong.textContent = "Showing raw data — awaiting complete input";
    sub.textContent = ev.error || "Add at least two observations per group.";
  } else if (a.paradigm === "column" && a.groups.length === 2) {
    const unit = (s.unit || "").trim() === "%" ? "percentage points" : (s.unit || "").trim();
    strong.textContent = `${fmtNum(a.difference)} ${unit}`.trim();
    sub.textContent = `${a.groups[1].name} − ${a.groups[0].name} · 95% CI ${fmtNum(a.low)} to ${fmtNum(a.high)} · ${fmtP(a.p)}`;
  } else if (a.paradigm === "column") {
    strong.textContent = `${a.method === "kruskal-wallis" ? `H = ${fmtNum(a.H)}` : `F(${a.df1}, ${fmtNum(a.df2, 3)}) = ${fmtNum(a.F, 3)}`} · ${fmtP(a.p)}`;
    sub.textContent = `${ev.recommendation.chosenName} · ${a.groups.length} groups`;
  } else if (a.paradigm === "xy") {
    if (a.curveComparison) {
      strong.textContent = `IC50 shift: ${fmtNum(a.curveComparison.foldShift, 3)}× (${fmtP(a.curveComparison.p)})`;
      sub.textContent = `${a.fits[0]?.name} IC50 = ${fmtNum(a.fits[0]?.derived?.ic50, 3)} vs ${a.fits[1]?.name} = ${fmtNum(a.fits[1]?.derived?.ic50, 3)}`;
    } else {
      const f0 = a.fits[0];
      strong.textContent = f0?.derived?.ic50 ? `IC50 = ${fmtNum(f0.derived.ic50, 3)}` : `R² = ${f0?.r2?.toFixed(3) ?? "—"}`;
      sub.textContent = ev.recommendation.chosenName;
    }
  } else if (a.paradigm === "grouped") {
    strong.textContent = `Interaction F(${a.effects.interaction.df},${a.effects.residual.df}) = ${fmtNum(a.effects.interaction.F, 3)} · ${fmtP(a.effects.interaction.p)}`;
    sub.textContent = "Two-way ANOVA (Type III unweighted cell-means SS)";
  } else if (a.paradigm === "survival") {
    strong.textContent = `Log-rank ${fmtP(a.logRank?.p)}${a.hazardRatio ? ` · HR = ${fmtNum(a.hazardRatio.hr, 2)}` : ""}`;
    sub.textContent = a.groups.map((g) => `${g.name}: median ${g.medianSurvival ?? "NR"}`).join(" · ");
  } else if (a.paradigm === "contingency") {
    strong.textContent = a.oddsRatio ? `Odds Ratio = ${fmtNum(a.oddsRatio.estimate, 2)} · ${fmtP(a.fisher.p)}` : `χ²(${a.chiSquare.df}) = ${fmtNum(a.chiSquare.chi2, 2)} · ${fmtP(a.chiSquare.p)}`;
    sub.textContent = `N = ${a.grandTotal} total counts`;
  } else {
    strong.textContent = `AUC = ${a.auc.toFixed(3)} (95% CI ${a.ciLow.toFixed(3)}–${a.ciHigh.toFixed(3)})`;
    sub.textContent = `${fmtP(a.p)} vs 0.50 · Optimal cutoff ${fmtNum(a.youden.threshold, 3)}`;
  }
  main.append(strong, sub);

  const pills = document.createElement("div");
  pills.className = "verdict-pills";
  const mPill = document.createElement("span");
  mPill.className = "pill pill-ok";
  mPill.textContent = ev.recommendation.chosenName;
  pills.append(mPill);
  const warns = ev.findings.filter((f) => f.level === "warn");
  if (warns.length) {
    const wBtn = document.createElement("button");
    wBtn.type = "button";
    wBtn.className = "pill pill-warn";
    wBtn.textContent = `${warns.length} check${warns.length > 1 ? "s" : ""} →`;
    wBtn.onclick = () => switchTab("analysis");
    pills.append(wBtn);
  }
  vs.append(main, pills);
}

function renderAnalysisTab(s, ev) {
  const mc = $("methodCard");
  mc.replaceChildren();
  const kicker = document.createElement("div"); kicker.className = "kicker"; kicker.textContent = "METHOD RECOMMENDATION";
  const h3 = document.createElement("h3"); h3.textContent = ev.recommendation.chosenName;
  const p = document.createElement("p"); p.textContent = ev.recommendation.rationale;
  mc.append(kicker, h3, p);

  if (ev.recommendation.alternativeTest && s.paradigm === "column" && ev.analysis?.groups?.length === 2) {
    const row = document.createElement("div");
    row.style.marginTop = "6px";
    const cmpBtn = document.createElement("button");
    cmpBtn.type = "button";
    cmpBtn.className = "small-btn";
    cmpBtn.textContent = ev.recommendation.alternativeLabel || "Compare alternative test";
    cmpBtn.onclick = () => {
      lastSensitivity = sensitivityComparison(
        s.data.rows,
        { paired: s.config.paired, repeats: s.config.repeats, reverse: s.config.reverse, superPlot: s.config.superPlot, excludedIndices: ev.excludedIndices },
        ev.recommendation.alternativeTest,
      );
      renderAnalysisTab(s, ev);
    };
    row.append(cmpBtn);
    mc.append(row);
  }
  if (lastSensitivity) {
    const sb = document.createElement("div");
    sb.className = "sensitivity-box";
    if (lastSensitivity.error) {
      sb.textContent = `Sensitivity check (${lastSensitivity.method}): ${lastSensitivity.error}`;
    } else {
      const agree = (lastSensitivity.p < 0.05) === (ev.analysis.p < 0.05);
      sb.innerHTML = `<strong>Side-by-side (${lastSensitivity.method}):</strong> est = ${fmtNum(lastSensitivity.difference)}, ${fmtP(lastSensitivity.p)}. ${agree ? "✓ Agrees with primary test conclusion." : "⚠ Differs across 0.05 — report both transparently."}`;
    }
    mc.append(sb);
  }

  const fl = $("findingsList");
  fl.replaceChildren();
  for (const f of ev.findings) {
    const card = document.createElement("div");
    card.className = `finding ${f.level}`;
    const body = document.createElement("div");
    body.innerHTML = `<strong>${f.title}</strong><br/><span>${f.detail}</span>`;
    card.append(body);
    if (f.fixLabel && f.fixPatch) {
      const fixBtn = document.createElement("button");
      fixBtn.type = "button";
      fixBtn.className = "small-btn";
      fixBtn.textContent = f.fixLabel;
      fixBtn.onclick = () => {
        checkpoint();
        if (f.fixPatch.config) Object.assign(s.config, f.fixPatch.config);
        if (f.fixPatch.style) Object.assign(s.style, f.fixPatch.style);
        renderAll();
        notify(`Applied: ${f.fixLabel}`);
      };
      card.append(fixBtn);
    }
    fl.append(card);
  }

  const st = $("statsTables");
  st.replaceChildren();
  const a = ev.analysis;
  if (!a) return;
  const tbl = document.createElement("table");
  const head = tbl.createTHead().insertRow();
  const tb = tbl.createTBody();
  if (a.paradigm === "column") {
    ["Group", "N", "Mean", "SD", "Median", "95% CI"].forEach((h) => { const th = document.createElement("th"); th.textContent = h; head.append(th); });
    for (const g of a.groups) {
      const tr = tb.insertRow();
      [g.name, g.points.length, fmtNum(g.mean), fmtNum(g.desc?.sd), fmtNum(g.desc?.median), `${fmtNum(g.desc?.ci95Low)}–${fmtNum(g.desc?.ci95High)}`].forEach((v) => { tr.insertCell().textContent = String(v); });
    }
    st.append(tbl);
    if (a.comparisons?.length) {
      const ct = document.createElement("table");
      const ch = ct.createTHead().insertRow();
      ["Comparison", "Diff", "Adj. P", "Sig?"].forEach((h) => { const th = document.createElement("th"); th.textContent = h; ch.append(th); });
      const cb = ct.createTBody();
      for (const c of a.comparisons) {
        const tr = cb.insertRow();
        [`${c.groupB} vs ${c.groupA}`, fmtNum(c.difference), fmtP(c.p), c.significant ? "Yes" : "No"].forEach((v) => { tr.insertCell().textContent = String(v); });
      }
      st.append(ct);
    }
  } else if (a.paradigm === "xy") {
    ["Series", "Model", "Potency / Key Param", "95% CI", "R²"].forEach((h) => { const th = document.createElement("th"); th.textContent = h; head.append(th); });
    for (const f of a.fits || []) {
      const tr = tb.insertRow();
      const key = f.derived?.ic50 ? `IC50 = ${fmtNum(f.derived.ic50, 3)}` : f.derived?.km ? `Km = ${fmtNum(f.derived.km, 3)}` : f.derived?.halfLife ? `t½ = ${fmtNum(f.derived.halfLife, 3)}` : `slope = ${fmtNum(f.derived?.slope, 3)}`;
      const ci = f.derived?.ic50Low ? `${fmtNum(f.derived.ic50Low, 3)}–${fmtNum(f.derived.ic50High, 3)}` : "—";
      [f.name, f.modelId, key, ci, f.r2?.toFixed(3) ?? "—"].forEach((v) => { tr.insertCell().textContent = String(v); });
    }
    st.append(tbl);
  } else if (a.paradigm === "grouped") {
    ["Effect", "F", "df", "P", "% Variation"].forEach((h) => { const th = document.createElement("th"); th.textContent = h; head.append(th); });
    for (const [label, e] of [["Row factor", a.effects.row], ["Column factor", a.effects.col], ["Interaction", a.effects.interaction]]) {
      const tr = tb.insertRow();
      [label, fmtNum(e.F, 3), `${e.df}, ${a.effects.residual.df}`, fmtP(e.p), `${e.pctVar.toFixed(1)}%`].forEach((v) => { tr.insertCell().textContent = String(v); });
    }
    st.append(tbl);
  } else if (a.paradigm === "survival") {
    ["Arm", "N", "Events", "Censored", "Median"].forEach((h) => { const th = document.createElement("th"); th.textContent = h; head.append(th); });
    for (const g of a.groups) {
      const tr = tb.insertRow();
      [g.name, g.n, g.events, g.censored, g.medianSurvival ?? "NR"].forEach((v) => { tr.insertCell().textContent = String(v); });
    }
    st.append(tbl);
  } else if (a.paradigm === "contingency") {
    ["", ...a.colLabels, "Total"].forEach((h) => { const th = document.createElement("th"); th.textContent = h; head.append(th); });
    a.matrix.forEach((r, i) => {
      const tr = tb.insertRow();
      [a.rowLabels[i], ...r, a.rowTotals[i]].forEach((v) => { tr.insertCell().textContent = String(v); });
    });
    st.append(tbl);
  } else {
    ["Metric", "Value"].forEach((h) => { const th = document.createElement("th"); th.textContent = h; head.append(th); });
    [["AUC (DeLong)", a.auc.toFixed(4)], ["95% CI", `${a.ciLow.toFixed(3)} to ${a.ciHigh.toFixed(3)}`], ["Optimal cutoff (Youden J)", `${fmtNum(a.youden.threshold, 3)} (J=${a.youden.j.toFixed(2)})`], ["Sensitivity", `${(a.youden.sensitivity * 100).toFixed(1)}%`], ["Specificity", `${(a.youden.specificity * 100).toFixed(1)}%`]].forEach((pair) => {
      const tr = tb.insertRow();
      pair.forEach((v) => { tr.insertCell().textContent = v; });
    });
    st.append(tbl);
  }
}

function renderSocraticTab(s, ev) {
  setText("skillMap", renderSkillMapAscii(tutorState));
  const card = $("socraticCard");
  card.replaceChildren();
  const q = tutorState.activeQuestion || generateQuestion(s, ev, tutorState.currentSubskill);
  tutorState.activeQuestion = q;
  const prompt = document.createElement("p");
  prompt.style.fontWeight = "650";
  prompt.textContent = q.prompt;
  card.append(prompt);
  for (const opt of q.options) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "socratic-opt";
    btn.textContent = `${opt.key.toUpperCase()})  ${opt.text}`;
    btn.onclick = () => {
      const res = evaluateAnswer(tutorState, q, opt.key);
      tutorState = res.state;
      lastSocraticFeedback = { correct: res.correct, text: res.feedback };
      if (res.correct) tutorState.activeQuestion = null;
      renderSocraticTab(s, ev);
    };
    card.append(btn);
  }
  if (lastSocraticFeedback) {
    const fb = document.createElement("div");
    fb.className = `socratic-feedback ${lastSocraticFeedback.correct ? "" : "wrong"}`;
    fb.textContent = lastSocraticFeedback.text;
    card.append(fb);
  }
}

function renderResults() {
  const s = activeSheet();
  const ev = evaluateSheet(s);
  lastEval = ev;

  const rendered = renderSheetSvg(s, ev, {
    audience: workbook.audience,
    cvdMode: workbook.cvdMode,
    stripIds: false,
  });
  lastRenderedSvg = rendered;

  const parser = new DOMParser();
  const doc = parser.parseFromString(rendered.svg, "image/svg+xml");
  const svgEl = doc.documentElement;
  $("figureCanvas").replaceChildren(svgEl);

  // Bidirectional plot -> table brushing
  svgEl.onclick = (e) => {
    const mark = e.target.closest("[data-unit]");
    if (!mark) return;
    const uid = mark.dataset.unit;
    const tr = [...$("dataGrid").tBodies[0].rows].find((r) => r.dataset.unit === uid);
    if (tr) {
      tr.scrollIntoView({ block: "center", behavior: "smooth" });
      tr.classList.add("linked");
      setTimeout(() => tr.classList.remove("linked"), 1800);
    }
  };

  renderExclusionBar(s, ev);
  renderVerdict(s, ev);
  renderAnalysisTab(s, ev);

  const narr = generateNarratives(s, ev);
  setText("codeOutput", narr[codeKind] || narr.publicText);

  const warnCount = ev.findings.filter((f) => f.level === "warn").length;
  const pill = $("findingCount");
  pill.hidden = !warnCount;
  pill.textContent = String(warnCount);

  if (activeTab === "socratic") renderSocraticTab(s, ev);

  const cvdBanner = $("cvdBanner");
  cvdBanner.hidden = workbook.cvdMode === "normal";
  setText("cvdBannerText", `Viewing ${workbook.cvdMode} simulation (Machado 2009 linearRGB). Publication exports are unaffected.`);
}

function syncDrawerFields() {
  const s = activeSheet();
  $("paletteSelect").value = s.style.palette || "fieldglass";
  $("errorBarSelect").value = s.style.errorBar || "ci95";
  $("bracketSelect").value = s.style.showBrackets || "exact";
  $("presetSelect").value = s.style.journalPreset || "nature-2col";
  $("showCICheck").checked = s.style.showCI !== false;
  $("showRiskCheck").checked = s.style.showRiskTable !== false;
  $("logXCheck").checked = Boolean(s.xLog);
  $("scicommHeadline").value = s.scicomm?.headline || "";
  $("scicommSubtitle").value = s.scicomm?.subtitle || "";
  $("showGuideCheck").checked = s.scicomm?.showReadingGuide !== false;
  $("scicommFooter").value = s.scicomm?.sourceFooter || "";

  const aliasWrap = $("aliasInputs");
  aliasWrap.replaceChildren();
  const groupNames =
    s.paradigm === "column"
      ? Array.from(new Set((s.data.rows || []).map((r) => String(r[1] || "").trim()).filter(Boolean)))
      : s.paradigm === "xy"
        ? (s.data.series || []).map((ser) => ser.name)
        : [];
  for (const gn of groupNames.slice(0, 6)) {
    const row = document.createElement("div");
    row.className = "alias-row";
    const lbl = document.createElement("span");
    lbl.textContent = gn;
    const inp = document.createElement("input");
    inp.type = "text";
    inp.placeholder = `Plain alias for ${gn}`;
    inp.value = s.scicomm?.aliases?.[gn] || "";
    inp.oninput = () => {
      if (!s.scicomm.aliases) s.scicomm.aliases = {};
      s.scicomm.aliases[gn] = inp.value;
      renderResults();
    };
    row.append(lbl, inp);
    aliasWrap.append(row);
  }
}

function renderAll() {
  const s = activeSheet();
  renderSheetTabs();
  setText("sourceBadge", s.synthetic ? "Example" : s.sourceKind === "pzfx" ? "Prism .pzfx" : s.sourceKind === "instrument" ? "Instrument" : "Your data");
  $("sheetTitleInput").value = s.title || "";
  $("audPeer").setAttribute("aria-pressed", workbook.audience === "peer");
  $("audSciComm").setAttribute("aria-pressed", workbook.audience === "scicomm");
  $("undoBtn").disabled = !past.length;
  $("redoBtn").disabled = !future.length;
  setText("saveState", JSON.stringify(workbook) === lastSavedJson ? "Saved" : "Unsaved changes");
  populateQuickControls(s);
  renderGrid();
  renderResults();
  if (!$("customizeDrawer").hidden) syncDrawerFields();
}

function switchTab(name) {
  activeTab = name;
  for (const [t, btnId, panelId] of [
    ["figure", "tabFigure", "viewFigure"],
    ["analysis", "tabAnalysis", "viewAnalysis"],
    ["code", "tabCode", "viewCode"],
    ["socratic", "tabSocratic", "viewSocratic"],
  ]) {
    $(btnId).setAttribute("aria-selected", t === name);
    $(panelId).hidden = t !== name;
  }
  if (name === "socratic") renderSocraticTab(activeSheet(), lastEval);
}

// --- Event Wiring ---
$("tabFigure").onclick = () => switchTab("figure");
$("tabAnalysis").onclick = () => switchTab("analysis");
$("tabCode").onclick = () => switchTab("code");
$("tabSocratic").onclick = () => switchTab("socratic");

$("audPeer").onclick = () => { workbook.audience = "peer"; renderAll(); };
$("audSciComm").onclick = () => { workbook.audience = "scicomm"; renderAll(); };
$("undoBtn").onclick = undo;
$("redoBtn").onclick = redo;
document.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
    if (document.activeElement?.tagName === "INPUT" || document.activeElement?.tagName === "TEXTAREA") return;
    e.preventDefault();
    if (e.shiftKey) redo();
    else undo();
  }
});

$("sheetTitleInput").oninput = (e) => {
  activeSheet().title = e.target.value;
  renderResults();
};
$("examplesSelect").onchange = (e) => {
  if (!e.target.value) return;
  checkpoint();
  const s = createExampleSheet(e.target.value);
  s.id = makeId("sheet");
  workbook.sheets.push(s);
  workbook.activeSheetId = s.id;
  e.target.value = "";
  renderAll();
  notify(`Loaded example: ${s.name}`);
};
$("addRowBtn").onclick = () => {
  const s = activeSheet();
  checkpoint();
  if (s.paradigm === "column") {
    const g = s.data.rows[0]?.[1] || "Control";
    s.data.rows.push([`U${s.data.rows.length + 1}`, g, ""]);
  } else if (s.paradigm === "xy") {
    s.data.series[0]?.points.push({ x: 0, y: 0 });
  } else if (s.paradigm === "grouped") {
    s.data.rows.push({ row: s.data.rows[0]?.row || "Arm", col: "Day 0", value: 0 });
  } else if (s.paradigm === "survival") {
    s.data.rows.push({ group: s.data.rows[0]?.group || "Control", time: 0, event: 1 });
  } else if (s.paradigm === "roc") {
    s.data.controls.push(0);
  }
  renderGrid();
  renderResults();
};
$("unitQuickBtn").onclick = () => {
  const s = activeSheet();
  const next = prompt("Measurement unit (e.g. %, nM, mm³, fold change):", s.unit || "");
  if (next !== null) {
    checkpoint();
    s.unit = next.trim();
    renderAll();
  }
};

// Caption & Code buttons
document.querySelectorAll("[data-code]").forEach((btn) => {
  btn.onclick = () => {
    codeKind = btn.dataset.code;
    document.querySelectorAll("[data-code]").forEach((b) => b.setAttribute("aria-pressed", b === btn));
    const narr = generateNarratives(activeSheet(), lastEval);
    setText("codeOutput", narr[codeKind] || "");
  };
});
$("copyCodeBtn").onclick = async () => {
  try {
    await navigator.clipboard.writeText($("codeOutput").textContent);
    notify("Copied to clipboard.");
  } catch {
    notify("Select text to copy manually.");
  }
};

// Customize Drawer
$("customizeBtn").onclick = () => {
  const d = $("customizeDrawer");
  d.hidden = !d.hidden;
  if (!d.hidden) syncDrawerFields();
};
$("closeDrawerBtn").onclick = () => { $("customizeDrawer").hidden = true; };
for (const [id, apply] of [
  ["paletteSelect", (s, v) => { s.style.palette = v; }],
  ["errorBarSelect", (s, v) => { s.style.errorBar = v; }],
  ["bracketSelect", (s, v) => { s.style.showBrackets = v; }],
  ["presetSelect", (s, v) => { s.style.journalPreset = v; }],
  ["showCICheck", (s, _, el) => { s.style.showCI = el.checked; }],
  ["showRiskCheck", (s, _, el) => { s.style.showRiskTable = el.checked; }],
  ["logXCheck", (s, _, el) => { s.xLog = el.checked; }],
  ["scicommHeadline", (s, v) => { s.scicomm.headline = v; }],
  ["scicommSubtitle", (s, v) => { s.scicomm.subtitle = v; }],
  ["showGuideCheck", (s, _, el) => { s.scicomm.showReadingGuide = el.checked; }],
  ["scicommFooter", (s, v) => { s.scicomm.sourceFooter = v; }],
]) {
  $(id).addEventListener("input", (e) => {
    apply(activeSheet(), e.target.value, e.target);
    renderResults();
  });
}

// Close modals helper
document.querySelectorAll(".close-modal").forEach((b) => {
  b.onclick = () => b.closest("dialog")?.close();
});

// 6-Card Visual Experiment Picker
const pickerGrid = $("pickerGrid");
for (const card of EXPERIMENT_CARDS) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "picker-card";
  btn.innerHTML = `${card.svg}<strong>${card.question}</strong><span>${card.examples}</span><em class="picker-pill">${card.paradigm}</em>`;
  btn.onclick = () => {
    checkpoint();
    const s = createExampleSheet(card.example);
    s.id = makeId("sheet");
    workbook.sheets.push(s);
    workbook.activeSheetId = s.id;
    $("pickerDialog").close();
    renderAll();
    notify(`Created ${s.name}`);
  };
  pickerGrid.append(btn);
}
$("newSheetBtn").onclick = () => $("pickerDialog").showModal();
$("pickerImportBtn").onclick = () => {
  $("pickerDialog").close();
  $("importDialog").showModal();
};

// CVD 4-Up Audit & Cycle
$("cvdBtn").onclick = () => {
  const order = ["normal", "deuteranopia", "protanopia", "tritanopia", "grayscale"];
  workbook.cvdMode = order[(order.indexOf(workbook.cvdMode) + 1) % order.length];
  renderResults();
};
$("cvdResetBtn").onclick = () => { workbook.cvdMode = "normal"; renderResults(); };
$("cvdFourUpBtn").onclick = () => {
  const grid = $("cvdGrid");
  grid.replaceChildren();
  const s = activeSheet();
  for (const mode of ["normal", "deuteranopia", "protanopia", "grayscale"]) {
    const cell = document.createElement("div");
    cell.className = "cvd-cell";
    const title = document.createElement("strong");
    title.textContent = mode;
    const out = renderSheetSvg(s, lastEval, { audience: workbook.audience, cvdMode: mode, stripIds: false });
    cell.append(title);
    const holder = document.createElement("div");
    holder.innerHTML = out.svg;
    cell.append(holder.firstElementChild);
    grid.append(cell);
  }
  $("cvdDialog").showModal();
};

// Multi-Panel Figure Composer
function updateLayoutPreview() {
  const layout = {
    id: "preview",
    grid: $("layoutGridSelect").value,
    preset: $("layoutPresetSelect").value,
    panelLabels: $("layoutLabelSelect").value,
    sheetIds: workbook.sheets.slice(0, 4).map((s) => s.id),
  };
  const evMap = new Map(workbook.sheets.map((s) => [s.id, evaluateSheet(s)]));
  const out = renderLayoutSvg(workbook, layout, evMap, { audience: workbook.audience, stripIds: true });
  $("layoutPreview").innerHTML = out.svg;
  return out;
}
$("layoutBtn").onclick = () => { updateLayoutPreview(); $("layoutDialog").showModal(); };
for (const id of ["layoutGridSelect", "layoutPresetSelect", "layoutLabelSelect"]) {
  $(id).onchange = updateLayoutPreview;
}
$("exportLayoutSvgBtn").onclick = () => {
  const out = updateLayoutPreview();
  triggerDownload("fieldglass-figure-layout.svg", new Blob([out.svg], { type: "image/svg+xml" }));
  notify("Downloaded multi-panel layout SVG.");
};

// Poka-Yoke Import Preview
function updateImportPreview() {
  pendingImport = null;
  $("importApplyBtn").disabled = true;
  setText("importError", "");
  const pills = $("hygienePills");
  pills.replaceChildren();
  const prev = $("importPreview");
  prev.replaceChildren();
  const raw = $("importPaste").value;
  if (!raw.trim()) return;

  try {
    // 1. Fieldglass JSON v1 or v2
    if (raw.trim().startsWith("{")) {
      const wb = parseWorkbook(raw);
      pendingImport = { kind: "workbook", workbook: wb };
      prev.textContent = `Fieldglass workbook (${wb.sheets.length} sheet${wb.sheets.length > 1 ? "s" : ""}): ${wb.sheets.map((s) => s.name).join(", ")}`;
      $("importApplyBtn").disabled = false;
      return;
    }
    // 2. GraphPad Prism .pzfx XML
    if (/<GraphPadPrismFile|<Table\b/i.test(raw)) {
      const sheets = parsePzfx(raw);
      pendingImport = { kind: "sheets", sheets };
      const p = document.createElement("span");
      p.className = "pill pill-ok";
      p.textContent = `Detected Prism .pzfx (${sheets.length} table${sheets.length > 1 ? "s" : ""})`;
      pills.append(p);
      prev.textContent = sheets.map((s) => `${s.name} (${s.paradigm})`).join(" · ");
      $("importApplyBtn").disabled = false;
      return;
    }
    // 3. Auto-detected Lab Instruments
    const inst = detectInstrument(raw);
    if (inst) {
      const sheet = parseInstrument(raw, inst);
      pendingImport = { kind: "sheets", sheets: [sheet] };
      const p = document.createElement("span");
      p.className = "pill pill-ok";
      p.textContent = `Auto-detected instrument: ${inst}`;
      pills.append(p);
      prev.textContent = `${sheet.title} (${sheet.paradigm})`;
      $("importApplyBtn").disabled = false;
      return;
    }
    // 4. Generic CSV/TSV with Poka-Yoke hygiene
    const hyg = sanitizeLabText(raw, { decimalMode: $("decimalSelect").value });
    for (const item of hyg.hygieneLog) {
      const pill = document.createElement("span");
      pill.className = `pill ${item.kind === "gene_date_warning" || item.kind === "assay_flag" || item.kind === "trim_collision" ? "pill-warn" : ""}`;
      pill.textContent = item.message;
      pills.append(pill);
    }
    const tbl = document.createElement("table");
    const hr = tbl.createTHead().insertRow();
    hyg.headers.forEach((h) => { const th = document.createElement("th"); th.textContent = h || "Col"; hr.append(th); });
    const tb = tbl.createTBody();
    hyg.matrix.slice(1, 7).forEach((r) => {
      const tr = tb.insertRow();
      r.forEach((c) => { tr.insertCell().textContent = c; });
    });
    prev.append(tbl);

    const paired = $("importPairedCheck").checked;
    const superPlot = $("importSuperPlotCheck").checked;
    const head = hyg.headers;
    const body = hyg.matrix.slice(1);
    const outRows = [];
    if (head.length >= 4 && superPlot) {
      body.forEach((r, i) => {
        if (r[2] !== "") outRows.push([r[0] || `C${i + 1}`, r[1] || "Group", r[2], r[3] || "Exp 1"]);
      });
    } else if (head.length === 3 && /id|donor|subject|sample/i.test(head[0]) && /group|cond/i.test(head[1])) {
      body.forEach((r) => { if (r[2] !== "") outRows.push([r[0], r[1], r[2]]); });
    } else if (head.length === 3 && /id|donor|subject|sample/i.test(head[0])) {
      body.forEach((r) => {
        if (r[1] !== "") outRows.push([r[0], head[1], r[1]]);
        if (r[2] !== "") outRows.push([r[0], head[2], r[2]]);
      });
    } else {
      body.forEach((r, i) => {
        head.forEach((g, j) => {
          if (g && r[j] !== undefined && r[j] !== "") outRows.push([`${paired ? "P" : `G${j + 1}_`}${i + 1}`, g, r[j]]);
        });
      });
    }
    const sheet = createSheet({
      name: "Imported Sheet",
      paradigm: "column",
      title: "Imported data",
      unit: hyg.suggestedUnit || "",
      sourceKind: "user",
      hygieneLog: hyg.hygieneLog,
      config: { paired, superPlot, method: paired ? "paired" : "auto" },
      style: { plotType: superPlot ? "superplot" : "estimation" },
      data: { rows: outRows },
    });
    pendingImport = { kind: "sheets", sheets: [sheet] };
    $("importApplyBtn").disabled = !outRows.length;
  } catch (err) {
    setText("importError", err.message);
  }
}

$("importBtn").onclick = () => {
  $("importPaste").value = "";
  updateImportPreview();
  $("importDialog").showModal();
};
$("importFile").onchange = async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  $("importPaste").value = await f.text();
  updateImportPreview();
};
$("importPaste").oninput = updateImportPreview;
$("decimalSelect").onchange = updateImportPreview;
$("importPairedCheck").onchange = updateImportPreview;
$("importSuperPlotCheck").onchange = updateImportPreview;
$("importApplyBtn").onclick = () => {
  if (!pendingImport) return;
  checkpoint();
  if (pendingImport.kind === "workbook") {
    workbook = pendingImport.workbook;
  } else {
    for (const sh of pendingImport.sheets) {
      sh.id = makeId("sheet");
      workbook.sheets.push(sh);
      workbook.activeSheetId = sh.id;
    }
  }
  $("importDialog").close();
  renderAll();
  notify("Imported cleanly. Undo restores previous state.");
};

// Exports & Save
function triggerDownload(filename, blob) {
  const a = document.createElement("a");
  a.download = filename;
  a.href = URL.createObjectURL(blob);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 15000);
}

async function svgToPngBlob(svgStr, scale = 3) {
  const blob = new Blob([svgStr], { type: "image/svg+xml" });
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const w = (lastRenderedSvg?.width || 760) * scale;
    const h = (lastRenderedSvg?.height || 412) * scale;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(w);
    canvas.height = Math.round(h);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function handleExport(kind) {
  const s = activeSheet();
  const stem = (s.synthetic ? "example-" : "") + (s.title || "fieldglass").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 48).replace(/^-|-$/g, "");
  setText("exportError", "");
  try {
    const ev = lastEval || evaluateSheet(s);
    if (kind === "svg" || kind === "png") {
      const clean = renderSheetSvg(s, ev, { audience: workbook.audience, cvdMode: "normal", stripIds: true });
      if (kind === "svg") triggerDownload(`${stem}.svg`, new Blob([clean.svg], { type: "image/svg+xml" }));
      else triggerDownload(`${stem}.png`, await svgToPngBlob(clean.svg, 3));
    } else if (kind === "r") {
      triggerDownload(`${stem}.R`, new Blob([generateNarratives(s, ev).rScript], { type: "text/plain" }));
    } else if (kind === "python") {
      triggerDownload(`${stem}.py`, new Blob([generateNarratives(s, ev).pythonScript], { type: "text/plain" }));
    } else if (kind === "pzfx") {
      triggerDownload(`${stem}.pzfx`, new Blob([exportPzfx(s)], { type: "application/xml" }));
    } else if (kind === "html") {
      const clean = renderSheetSvg(s, ev, { audience: workbook.audience, cvdMode: "normal", stripIds: true });
      triggerDownload(`${stem}.html`, new Blob([generateHtmlReport(s, ev, clean.svg, { stripIds: true })], { type: "text/html" }));
    } else if (kind === "csv") {
      const rows = s.data?.rows || [];
      const csvText = csvFormatRows([["id", "group", "value"], ...rows.map((r) => Array.isArray(r) ? r : [r.row || r.group, r.col || r.time, r.value ?? r.event])]);
      triggerDownload(`${stem}.csv`, new Blob([csvText], { type: "text/csv" }));
    } else if (kind === "json") {
      const json = JSON.stringify(workbook, null, 2);
      lastSavedJson = JSON.stringify(workbook);
      setText("saveState", "Saved");
      triggerDownload(`${stem}-workbook.json`, new Blob([json], { type: "application/json" }));
    }
    $("exportDialog").close();
    notify(`Exported ${kind.toUpperCase()}.`);
  } catch (err) {
    setText("exportError", err.message);
  }
}

$("saveBtn").onclick = () => handleExport("json");
$("exportBtn").onclick = () => {
  setText("exportModeNote", workbook.audience === "scicomm" ? "SciComm (public / talk)" : `Peer (${JOURNAL_PRESETS[activeSheet().style?.journalPreset || "nature-2col"]?.label})`);
  $("exportDialog").showModal();
};
document.querySelectorAll("[data-exp]").forEach((btn) => {
  btn.onclick = () => handleExport(btn.dataset.exp);
});

renderAll();

// --- Interactive 7-Step Guided Tour & Deep Links (?tour=1, ?example=<kind>) ---
function openSheetByExample(kind) {
  const match = workbook.sheets.find((sh) => sh.id === `sheet_${kind.replaceAll("-", "")}` || sh.id === `sheet_${kind}`);
  if (match) {
    workbook.activeSheetId = match.id;
    lastSensitivity = null;
    lastSocraticFeedback = null;
    tutorState.activeQuestion = null;
    renderAll();
    return match;
  }
  const s = createExampleSheet(kind);
  workbook.sheets.push(s);
  workbook.activeSheetId = s.id;
  lastSensitivity = null;
  lastSocraticFeedback = null;
  tutorState.activeQuestion = null;
  renderAll();
  return s;
}

const tour = createTourController({
  openSheetByExample,
  setAudience(mode) {
    workbook.audience = mode === "scicomm" ? "scicomm" : "peer";
    renderAll();
  },
  toggleAudience() {
    workbook.audience = workbook.audience === "scicomm" ? "peer" : "scicomm";
    renderAll();
  },
  switchTab,
  demoEditPaired() {
    const s = openSheetByExample("paired");
    if (s.data?.rows?.[1]) {
      checkpoint();
      s.data.rows[1][2] = s.data.rows[1][2] === "75" ? "65" : "75";
      renderGrid();
      renderResults();
      notify(`Updated D01 Treatment to ${s.data.rows[1][2]}% — watch the plot and CI move!`);
    }
  },
  ensureDemoExclusion(on) {
    const s = activeSheet();
    if (!s.data?.rows?.length) return;
    const key = `${s.data.rows[0][0]}|${s.data.rows[0][1]}|0`;
    if (on) {
      if (!s.excludedKeys.includes(key)) s.excludedKeys.push(key);
    } else {
      s.excludedKeys = s.excludedKeys.filter((k) => k !== key);
    }
    renderGrid();
    renderResults();
  },
  toggleDemoExclusion() {
    const s = activeSheet();
    if (!s.data?.rows?.length) return;
    const key = `${s.data.rows[0][0]}|${s.data.rows[0][1]}|0`;
    toggleExclude(key);
  },
  openCvdAudit() {
    $("cvdFourUpBtn").click();
  },
  openLayoutComposer() {
    updateLayoutPreview();
    if (!$("layoutDialog").open) $("layoutDialog").showModal();
  },
  closeModals() {
    document.querySelectorAll("dialog[open]").forEach((d) => d.close());
  },
});

$("tourBtn").onclick = () => tour.start(0);
$("tourCloseBtn").onclick = () => tour.stop();
$("tourPrevBtn").onclick = () => tour.prev();
$("tourNextBtn").onclick = () => tour.next();
$("welcomeStartTourBtn").onclick = () => tour.start(0);
$("welcomeDismissBtn").onclick = () => {
  try { localStorage.setItem(TOUR_STORAGE_KEY, "1"); } catch { /* ignore */ }
  $("tourWelcome").hidden = true;
};

try {
  const params = new URLSearchParams(window.location.search);
  const ex = params.get("example");
  if (ex) openSheetByExample(ex);
  if (params.get("tour") === "1") {
    tour.start(0);
  } else if (tour.shouldShowWelcome()) {
    $("tourWelcome").hidden = false;
  }
} catch { /* file:// or restricted env */ }
