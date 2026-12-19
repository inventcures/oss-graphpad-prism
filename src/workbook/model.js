// Multi-sheet Workbook v2 model + lossless v1 upgrade + 7 authentic biomedical examples.
import { analyzeTwoGroup, analyzeOneWay, analyzeTwoWay, extractPlotGroups } from "../stats/comparisons.js";
import { analyzeXY } from "../stats/nlreg.js";
import { analyzeSurvival, analyzeContingency, analyzeROC } from "../stats/survival.js";
import { auditSheet, methodRecommendation } from "../stats/diagnostics.js";

export function makeId(prefix = "sheet") {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

export function defaultStyle(paradigm, extra = {}) {
  const plotDefaults = {
    column: "estimation",
    xy: "curve",
    grouped: "trajectory",
    survival: "km",
    contingency: "stacked",
    roc: "roc",
  };
  return {
    plotType: plotDefaults[paradigm] || "dots",
    palette: "fieldglass",
    errorBar: "ci95", // ci95 | sd | sem | iqr
    showPoints: true,
    showBrackets: "exact", // exact | stars | off
    showCI: true,
    showRiskTable: true,
    showHowToRead: true,
    journalPreset: "nature-2col",
    ...extra,
  };
}

export function defaultSciComm(extra = {}) {
  return {
    headline: "",
    subtitle: "",
    aliases: {},
    showReadingGuide: true,
    readingGuide: "",
    sourceFooter: "",
    ...extra,
  };
}

export function createSheet(opts = {}) {
  const paradigm = opts.paradigm || "column";
  return {
    id: opts.id || makeId("sheet"),
    name: opts.name || "Untitled Sheet",
    paradigm,
    title: opts.title || "Untitled analysis",
    unit: opts.unit ?? "",
    xLabel: opts.xLabel || (paradigm === "xy" ? "Log10 [Concentration]" : paradigm === "survival" ? "Time" : ""),
    xUnit: opts.xUnit || (paradigm === "survival" ? "days" : ""),
    xLog: Boolean(opts.xLog),
    synthetic: Boolean(opts.synthetic),
    sourceKind: opts.sourceKind || (opts.synthetic ? "example" : "user"),
    config: {
      paired: false,
      repeats: false,
      reverse: false,
      superPlot: false,
      method: "auto",
      postHoc: "auto",
      model: paradigm === "xy" ? "4pl-inhibitor" : undefined,
      alpha: 0.05,
      higherIsCase: true,
      blandAltman: false,
      ...(opts.config || {}),
    },
    style: defaultStyle(paradigm, opts.style),
    excludedKeys: Array.isArray(opts.excludedKeys) ? opts.excludedKeys.slice() : [],
    excludeReasons: { ...(opts.excludeReasons || {}) },
    hygieneLog: Array.isArray(opts.hygieneLog) ? opts.hygieneLog.slice() : [],
    scicomm: defaultSciComm(opts.scicomm),
    data: opts.data || (paradigm === "contingency"
      ? { rowLabels: ["Group A", "Group B"], colLabels: ["Event", "No event"], matrix: [[10, 5], [4, 11]] }
      : paradigm === "xy"
        ? { series: [{ name: "Series 1", points: [] }], unknowns: [] }
        : { rows: [] }),
  };
}

export function createExampleSheet(kind = "paired") {
  if (kind === "paired") {
    return createSheet({
      id: "sheet_paired",
      name: "Cell viability (paired)",
      paradigm: "column",
      title: "Cell viability after 48 hours",
      unit: "%",
      synthetic: true,
      config: { paired: true, method: "paired" },
      style: { plotType: "estimation", errorBar: "ci95" },
      scicomm: {
        headline: "Treatment lowered cell viability by 24.9 percentage points across 8 matched donors",
        subtitle: "Each line connects the same donor before and after 48 hours of treatment (synthetic example).",
        sourceFooter: "Synthetic teaching example · 8 paired human donors · 95% t confidence interval",
      },
      data: {
        rows: [
          [92, 65], [86, 72], [95, 54], [82, 77],
          [91, 62], [88, 49], [96, 71], [79, 60],
        ].flatMap(([a, b], i) => [
          [`D0${i + 1}`, "Control", String(a)],
          [`D0${i + 1}`, "Treatment", String(b)],
        ]),
      },
    });
  }

  if (kind === "superplot") {
    // 3 treatments x 3 biological replicates x 12 cells/replicate (Lord et al. JCB 2020 style)
    const expOffsets = [-3.2, 0.4, 2.8];
    const groups = [
      { name: "Vehicle", base: 24.0 },
      { name: "Drug A", base: 36.5 },
      { name: "Combo", base: 52.0 },
    ];
    const rows = [];
    for (let gIdx = 0; gIdx < groups.length; gIdx++) {
      const g = groups[gIdx];
      for (let e = 0; e < 3; e++) {
        for (let c = 0; c < 12; c++) {
          // Deterministic realistic cell-to-cell jitter
          const jitter = Math.sin((gIdx * 37 + e * 13 + c * 7) * 1.3) * 5.2 + Math.cos(c * 2.1 + e) * 2.4;
          const val = (g.base + expOffsets[e] + jitter).toFixed(1);
          rows.push([`C${gIdx + 1}_${e + 1}_${c + 1}`, g.name, val, `Exp ${e + 1}`]);
        }
      }
    }
    return createSheet({
      id: "sheet_superplot",
      name: "Nuclear intensity (SuperPlot)",
      paradigm: "column",
      title: "γ-H2AX DNA damage foci per nucleus",
      unit: "foci/cell",
      synthetic: true,
      config: { superPlot: true, method: "anova", postHoc: "tukey" },
      style: { plotType: "superplot", palette: "okabe-ito", errorBar: "ci95", showBrackets: "exact" },
      scicomm: {
        headline: "Combination therapy more than doubled DNA damage foci compared with Vehicle",
        subtitle: "108 individual cells measured across 3 independent experiments (stats computed on N = 3 experiments, not pooled cells).",
        sourceFooter: "Synthetic SuperPlot example · Lord et al. (JCB 2020) convention · One-way ANOVA + Tukey HSD on biological replicates",
      },
      data: { rows },
    });
  }

  if (kind === "dose-response") {
    // WT vs Resistant Mutant kinase inhibitor 4PL dose-response (~14x IC50 shift)
    const concs = [-10, -9.5, -9, -8.5, -8, -7.5, -7, -6.5, -6, -5.5, -5];
    const makeSeries = (name, bottom, top, logIC50, hill, seed) => ({
      name,
      points: concs.flatMap((x, i) => {
        const yTrue = bottom + (top - bottom) / (1 + Math.pow(10, (logIC50 - x) * hill));
        return [0, 1, 2].map((rep) => {
          const noise = Math.sin((i + 1) * 3.1 + rep * 2.7 + seed) * 3.2;
          return { x, y: Number((yTrue + noise).toFixed(1)), id: `${name}_${i}_${rep}` };
        });
      }),
    });
    return createSheet({
      id: "sheet_doseresponse",
      name: "IC50 Dose-Response (4PL)",
      paradigm: "xy",
      title: "Kinase inhibitor potency: WT vs Resistant Mutant",
      unit: "% viability",
      xLabel: "log10 [Inhibitor] (M)",
      xUnit: "M",
      xLog: true,
      synthetic: true,
      config: { model: "4pl-inhibitor" },
      style: { plotType: "curve", palette: "okabe-ito", showCI: true },
      scicomm: {
        headline: "Resistant mutation shifts drug potency 14-fold higher (less sensitive)",
        subtitle: "Triplicate cell viability measurements across 11 drug concentrations with 4PL curve fits and 95% confidence bands.",
        aliases: { WT: "Sensitive (Wild-type)", "Mutant (T790M)": "Resistant mutant" },
        sourceFooter: "Synthetic pharmacology example · 4PL log-inhibitor fit · Extra sum-of-squares F-test compares IC50s",
      },
      data: {
        series: [
          makeSeries("WT", 6, 99, -7.85, -1.15, 0.3),
          makeSeries("Mutant (T790M)", 8, 98, -6.70, -1.05, 1.7),
        ],
        unknowns: [50, 75, 25],
      },
    });
  }

  if (kind === "grouped") {
    // Xenograft tumor growth 2-way (Arm x Day)
    const days = ["Day 0", "Day 7", "Day 14", "Day 21"];
    const means = {
      Vehicle: [110, 290, 610, 1080],
      "Drug A": [108, 225, 390, 560],
      "Drug A + Anti-PD1": [112, 165, 205, 190],
    };
    const rows = [];
    for (const [arm, vals] of Object.entries(means)) {
      vals.forEach((m, dIdx) => {
        for (let r = 0; r < 5; r++) {
          const jitter = Math.sin((dIdx + 1) * 4.2 + r * 1.9 + arm.length) * (m * 0.11);
          rows.push({ row: arm, col: days[dIdx], value: Number(Math.max(40, m + jitter).toFixed(0)) });
        }
      });
    }
    return createSheet({
      id: "sheet_grouped",
      name: "Tumor growth (2-Way)",
      paradigm: "grouped",
      title: "Xenograft tumor volume over 21 days",
      unit: "mm³",
      synthetic: true,
      config: { method: "two-way-anova" },
      style: { plotType: "trajectory", palette: "tol-vibrant", errorBar: "ci95" },
      scicomm: {
        headline: "Combination therapy halted tumor growth by day 21 while Vehicle grew 10-fold",
        subtitle: "Mean tumor volume (mm³) with 95% confidence intervals across n = 5 mice per treatment arm.",
        sourceFooter: "Synthetic oncology example · Two-way ANOVA (Type III sums of squares) + Sidak simple-effects post-hoc",
      },
      data: { rows },
    });
  }

  if (kind === "survival") {
    const control = [
      [14, 1], [18, 1], [21, 1], [24, 1], [26, 0], [28, 1], [30, 1], [33, 1], [35, 1],
      [38, 1], [41, 0], [44, 1], [47, 1], [52, 1], [56, 1], [62, 0], [68, 1], [74, 1],
    ];
    const treated = [
      [25, 0], [34, 1], [42, 0], [48, 1], [55, 0], [60, 1], [66, 0], [72, 1], [79, 0],
      [85, 1], [92, 0], [98, 1], [104, 0], [110, 0], [115, 1], [118, 0], [120, 0], [120, 0],
    ];
    const rows = [
      ...control.map(([time, event]) => ({ group: "Control", time, event })),
      ...treated.map(([time, event]) => ({ group: "Anti-PD1 + Vaccine", time, event })),
    ];
    return createSheet({
      id: "sheet_survival",
      name: "Survival (Kaplan-Meier)",
      paradigm: "survival",
      title: "Overall survival following checkpoint immunotherapy",
      unit: "Survival probability",
      xLabel: "Time since randomization",
      xUnit: "days",
      synthetic: true,
      style: { plotType: "km", palette: "okabe-ito", showCI: true, showRiskTable: true },
      scicomm: {
        headline: "Immunotherapy substantially extended survival compared with Control",
        subtitle: "Kaplan-Meier survival curves with 95% log-log confidence bands, censoring ticks, and number-at-risk table (n = 18/arm).",
        sourceFooter: "Synthetic preclinical survival example · Log-rank (Mantel-Cox) test & Mantel-Haenszel hazard ratio",
      },
      data: { rows },
    });
  }

  if (kind === "contingency") {
    return createSheet({
      id: "sheet_contingency",
      name: "Biomarker response (2×2)",
      paradigm: "contingency",
      title: "Objective response rate by biomarker status",
      unit: "patients",
      synthetic: true,
      style: { plotType: "stacked", palette: "okabe-ito" },
      scicomm: {
        headline: "Biomarker-positive patients were far more likely to respond to therapy",
        subtitle: "Stacked response proportions showing exact counts and percentages per cohort (n = 48 total).",
        sourceFooter: "Synthetic clinical example · Two-sided Fisher's exact test + Woolf Odds Ratio 95% CI",
      },
      data: {
        rowLabels: ["Biomarker+", "Biomarker−"],
        colLabels: ["Responder", "Non-responder"],
        matrix: [
          [18, 6],
          [5, 19],
        ],
      },
    });
  }

  if (kind === "roc") {
    return createSheet({
      id: "sheet_roc",
      name: "ctDNA ROC biomarker",
      paradigm: "roc",
      title: "Liquid biopsy ctDNA score separating cancer cases from controls",
      unit: "score (VAF index)",
      synthetic: true,
      config: { higherIsCase: true },
      style: { plotType: "roc", palette: "okabe-ito" },
      scicomm: {
        headline: "Blood biomarker strongly distinguishes cancer samples from healthy controls",
        subtitle: "Empirical ROC curve with DeLong 95% AUC confidence interval and optimal Youden cutoff marked.",
        sourceFooter: "Synthetic diagnostic example · n = 20 healthy controls vs n = 20 Stage II–III cases",
      },
      data: {
        controls: [0.4, 0.7, 0.9, 1.1, 1.2, 1.4, 1.6, 1.8, 2.0, 2.1, 2.3, 2.5, 2.7, 2.8, 3.0, 3.3, 3.5, 3.9, 4.4, 5.1],
        cases: [2.6, 3.4, 3.8, 4.2, 4.7, 5.0, 5.3, 5.8, 6.1, 6.4, 6.9, 7.2, 7.5, 7.8, 8.1, 8.6, 9.0, 9.4, 10.2, 11.5],
      },
    });
  }

  return createExampleSheet("paired");
}

export function createDefaultWorkbook() {
  const s1 = createExampleSheet("paired");
  const s2 = createExampleSheet("dose-response");
  const s3 = createExampleSheet("survival");
  return {
    version: 2,
    title: "Fieldglass Research Workbook",
    activeSheetId: s1.id,
    audience: "peer",
    cvdMode: "normal",
    sheets: [s1, s2, s3],
    layouts: [
      {
        id: "layout_main",
        name: "Figure 1 (3-Panel)",
        preset: "nature-2col",
        grid: "1+2",
        panelLabels: "lower",
        sheetIds: [s1.id, s2.id, s3.id],
      },
    ],
  };
}

export function upgradeV1Project(v1) {
  const sheet = createSheet({
    id: makeId("sheet"),
    name: (v1.title || "Comparison").slice(0, 28),
    paradigm: "column",
    title: v1.title || "Comparison of two conditions",
    unit: v1.unit || "",
    synthetic: Boolean(v1.synthetic),
    sourceKind: v1.synthetic ? "example" : "user",
    config: {
      paired: Boolean(v1.paired),
      repeats: Boolean(v1.repeats),
      reverse: Boolean(v1.reverse),
      method: v1.paired ? "paired" : "welch",
    },
    style: { plotType: "estimation", errorBar: "ci95" },
    data: { rows: v1.rows.map((r) => r.slice()) },
  });
  return {
    version: 2,
    title: sheet.title,
    activeSheetId: sheet.id,
    audience: "peer",
    cvdMode: "normal",
    sheets: [sheet],
    layouts: [],
  };
}

export function parseWorkbook(text) {
  const raw = JSON.parse(text);
  if (raw && raw.version === 1 && Array.isArray(raw.rows)) {
    return upgradeV1Project(raw);
  }
  if (!raw || raw.version !== 2 || !Array.isArray(raw.sheets) || raw.sheets.length === 0) {
    throw Error("Expected a Fieldglass v1 project or v2 workbook JSON.");
  }
  const sheets = raw.sheets.map((s) => createSheet(s));
  const activeSheetId = sheets.some((s) => s.id === raw.activeSheetId) ? raw.activeSheetId : sheets[0].id;
  return {
    version: 2,
    title: String(raw.title || "Fieldglass Workbook"),
    activeSheetId,
    audience: raw.audience === "scicomm" ? "scicomm" : "peer",
    cvdMode: ["normal", "deuteranopia", "protanopia", "tritanopia", "grayscale"].includes(raw.cvdMode) ? raw.cvdMode : "normal",
    sheets,
    layouts: Array.isArray(raw.layouts) ? raw.layouts : [],
  };
}

// Compute active excluded row indices from sheet.excludedKeys
export function getExcludedIndices(sheet) {
  if (!sheet.excludedKeys?.length) return [];
  const keySet = new Set(sheet.excludedKeys);
  const rows = sheet.data?.rows || [];
  const out = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const key = Array.isArray(r) ? `${r[0]}|${r[1]}|${i}` : String(i);
    const idKey = Array.isArray(r) ? `${r[0]}|${r[1]}` : String(i);
    if (keySet.has(key) || keySet.has(idKey) || keySet.has(String(i))) out.push(i);
  }
  return out;
}

// Unified single-sheet evaluation returning { analysis, rawGroups, findings, recommendation, error }.
// Never crashes or blanks raw plot points when inference fails!
export function evaluateSheet(sheet) {
  const excludedIndices = getExcludedIndices(sheet);
  let analysis = null;
  let rawGroups = null;
  let error = null;

  try {
    if (sheet.paradigm === "column") {
      const rows = sheet.data?.rows || [];
      rawGroups = extractPlotGroups({ rows, excludedIndices, superPlot: sheet.config.superPlot });
      const distinctGroups = new Set(
        rows
          .filter((_, idx) => !excludedIndices.includes(idx))
          .map((r) => String(r[1] ?? "").trim())
          .filter(Boolean),
      );
      if (distinctGroups.size === 2 && !["anova", "welch-anova", "brown-forsythe-anova", "kruskal-wallis"].includes(sheet.config.method)) {
        analysis = analyzeTwoGroup({
          rows,
          paired: sheet.config.paired,
          repeats: sheet.config.repeats,
          reverse: sheet.config.reverse,
          method: sheet.config.method || "auto",
          alpha: sheet.config.alpha || 0.05,
          superPlot: sheet.config.superPlot,
          excludedIndices,
          strict: false,
        });
      } else {
        const oneWayMethod =
          ["anova", "welch-anova", "brown-forsythe-anova", "kruskal-wallis"].includes(sheet.config.method)
            ? sheet.config.method
            : "anova";
        analysis = analyzeOneWay({
          rows,
          method: oneWayMethod,
          postHoc: sheet.config.postHoc || "auto",
          alpha: sheet.config.alpha || 0.05,
          superPlot: sheet.config.superPlot,
          repeats: sheet.config.repeats,
          excludedIndices,
        });
      }
    } else if (sheet.paradigm === "xy") {
      const series = (sheet.data?.series || []).map((s) => ({
        name: s.name,
        points: (s.points || []).map((pt, i) => ({
          ...pt,
          excluded: sheet.excludedKeys?.includes(`${s.name}|${i}`),
        })),
      }));
      analysis = analyzeXY({
        series,
        model: sheet.config.model || "4pl-inhibitor",
        alpha: sheet.config.alpha || 0.05,
        blandAltman: Boolean(sheet.config.blandAltman),
      });
    } else if (sheet.paradigm === "grouped") {
      analysis = analyzeTwoWay({ rows: sheet.data?.rows || [], alpha: sheet.config.alpha || 0.05 });
    } else if (sheet.paradigm === "survival") {
      analysis = analyzeSurvival({ rows: sheet.data?.rows || [], alpha: sheet.config.alpha || 0.05 });
    } else if (sheet.paradigm === "contingency") {
      analysis = analyzeContingency({
        rowLabels: sheet.data?.rowLabels || [],
        colLabels: sheet.data?.colLabels || [],
        matrix: sheet.data?.matrix || [],
        alpha: sheet.config.alpha || 0.05,
      });
    } else if (sheet.paradigm === "roc") {
      analysis = analyzeROC({
        controls: sheet.data?.controls || [],
        cases: sheet.data?.cases || [],
        higherIsCase: sheet.config.higherIsCase !== false,
        alpha: sheet.config.alpha || 0.05,
      });
    }
  } catch (err) {
    error = err.message;
  }

  const findings = auditSheet(sheet, analysis);
  const recommendation = methodRecommendation(sheet, analysis);
  return { analysis, rawGroups, findings, recommendation, error, excludedIndices };
}
