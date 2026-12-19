// Pure-ESM unified domain action dispatcher feeding BOTH CLI (bin/fieldglass.js) and MCP (src/mcp/server.js).
import { readFile, writeFile, rename } from "node:fs/promises";
import { extname } from "node:path";
import { csvFormatRows } from "d3-dsv";
import {
  createSheet,
  createExampleSheet,
  parseWorkbook,
  evaluateSheet,
} from "../workbook/model.js";
import { parsePzfx, exportPzfx } from "../io/pzfx.js";
import { sanitizeLabText } from "../io/hygiene.js";
import { detectInstrument, parseInstrument } from "../io/instruments.js";
import { renderSheetSvg, renderLayoutSvg } from "../plot/renderers.js";
import { generateNarratives } from "../report/narratives.js";
import { createTutorState, generateQuestion, evaluateAnswer, renderSkillMapAscii } from "../socratic/tutor.js";
import { tTwoSided, fUpperTail, chi2UpperTail, shapiroWilk } from "../stats/distributions.js";
import { analyzeXY } from "../stats/nlreg.js";
import { analyzeContingency, analyzeROC } from "../stats/survival.js";

export class ActionError extends Error {
  constructor(code, message, { field = null, rowIndex = null, suggestion = null } = {}) {
    super(message);
    this.code = code;
    this.field = field;
    this.rowIndex = rowIndex;
    this.suggestion = suggestion;
  }
  toPayload() {
    return {
      code: this.code,
      message: this.message,
      ...(this.field ? { field: this.field } : {}),
      ...(this.rowIndex !== null ? { rowIndex: this.rowIndex } : {}),
      ...(this.suggestion ? { suggestion: this.suggestion } : {}),
    };
  }
}

function sheetFromCsvText(text, opts = {}) {
  const inst = detectInstrument(text);
  if (inst) {
    return { sheet: parseInstrument(text, inst), hygieneLog: [] };
  }
  const hyg = sanitizeLabText(text);
  const head = hyg.matrix[0] || [];
  const body = hyg.matrix.slice(1);
  // Wide 2-col or 3-col with ID -> long rows for Column paradigm
  const rows = [];
  if (head.length === 3 && /id|donor|subject|sample/i.test(head[0]) && /group|cond/i.test(head[1])) {
    for (const r of body) {
      if (r.length >= 3 && r[0] && r[1] && r[2]) rows.push([r[0], r[1], r[2]]);
    }
  } else if (head.length === 3 && /id|donor|subject|sample/i.test(head[0])) {
    for (const r of body) {
      if (r.length >= 3) {
        if (r[1] !== "") rows.push([r[0], head[1], r[1]]);
        if (r[2] !== "") rows.push([r[0], head[2], r[2]]);
      }
    }
  } else if (head.length >= 2) {
    body.forEach((r, i) => {
      head.forEach((g, j) => {
        if (g && r[j] !== undefined && r[j] !== "") {
          rows.push([`${opts.paired ? "P" : `G${j + 1}_`}${i + 1}`, g, r[j]]);
        }
      });
    });
  }
  const sheet = createSheet({
    name: opts.title || "Imported Data",
    paradigm: opts.paradigm || "column",
    title: opts.title || "Imported comparison",
    unit: opts.unit || hyg.suggestedUnit || "",
    sourceKind: "user",
    hygieneLog: hyg.hygieneLog,
    config: {
      paired: Boolean(opts.paired),
      repeats: Boolean(opts.repeats),
      superPlot: Boolean(opts.superPlot),
      method: opts.method || (opts.paired ? "paired" : "auto"),
    },
    data: { rows },
  });
  return { sheet, hygieneLog: hyg.hygieneLog };
}

export async function loadSource(source) {
  if (!source || typeof source !== "object") {
    throw new ActionError("MISSING_SOURCE", "Provide source with path, example, or inline data.", {
      field: "source",
      suggestion: "Pass { example: 'paired' } or { path: 'data.csv' }.",
    });
  }
  if (source.example) {
    const sheet = createExampleSheet(source.example);
    return { workbook: null, sheet, hygieneLog: sheet.hygieneLog || [] };
  }
  if (source.path) {
    const text = await readFile(source.path, "utf8");
    const ext = extname(source.path).toLowerCase();
    if (ext === ".json") {
      const wb = parseWorkbook(text);
      const sheet = source.sheetId
        ? wb.sheets.find((s) => s.id === source.sheetId)
        : wb.sheets.find((s) => s.id === wb.activeSheetId) || wb.sheets[0];
      if (!sheet) {
        throw new ActionError("SHEET_NOT_FOUND", `Sheet ${source.sheetId} not found in workbook.`, {
          field: "source.sheetId",
          suggestion: `Available sheets: ${wb.sheets.map((s) => s.id).join(", ")}`,
        });
      }
      return { workbook: wb, sheet, hygieneLog: sheet.hygieneLog || [] };
    }
    if (ext === ".pzfx" || ext === ".xml") {
      const sheets = parsePzfx(text);
      const sheet = source.sheetId
        ? sheets.find((s) => s.id === source.sheetId) || sheets[0]
        : sheets[0];
      return { workbook: null, sheet, hygieneLog: [] };
    }
    return { workbook: null, ...sheetFromCsvText(text, source) };
  }
  // Inline sheet
  const paradigm = source.paradigm || (source.series ? "xy" : source.matrix ? "contingency" : source.controls ? "roc" : "column");
  const data =
    paradigm === "xy"
      ? { series: source.series || [], unknowns: source.unknowns || [] }
      : paradigm === "contingency"
        ? { rowLabels: source.rowLabels || ["Row 1", "Row 2"], colLabels: source.colLabels || ["Col 1", "Col 2"], matrix: source.matrix || [] }
        : paradigm === "roc"
          ? { controls: source.controls || [], cases: source.cases || [] }
          : { rows: source.rows || [] };
  const sheet = createSheet({
    paradigm,
    title: source.title || "Inline Sheet",
    unit: source.unit || "",
    config: {
      paired: Boolean(source.paired),
      superPlot: Boolean(source.superPlot),
      repeats: Boolean(source.repeats),
      method: source.method || "auto",
      model: source.model || (paradigm === "xy" ? "4pl-inhibitor" : undefined),
    },
    data,
  });
  return { workbook: null, sheet, hygieneLog: [] };
}

function applyOverrides(sheet, args = {}) {
  const s = structuredClone(sheet);
  if (args.method) s.config.method = args.method;
  if (args.postHoc) s.config.postHoc = args.postHoc;
  if (args.model) s.config.model = args.model;
  if (typeof args.reverse === "boolean") s.config.reverse = args.reverse;
  if (typeof args.alpha === "number") s.config.alpha = args.alpha;
  if (args.plotType) s.style.plotType = args.plotType;
  if (args.palette) s.style.palette = args.palette;
  if (args.journalPreset) s.style.journalPreset = args.journalPreset;
  return s;
}

export async function runAction(toolName, args = {}) {
  if (toolName === "fieldglass_inspect") {
    const { workbook, sheet, hygieneLog } = await loadSource(args.source);
    const ev = evaluateSheet(sheet);
    const previewRows = (sheet.data?.rows || []).slice(0, 5);
    return {
      paradigm: sheet.paradigm,
      title: sheet.title,
      unit: sheet.unit,
      synthetic: sheet.synthetic,
      sourceKind: sheet.sourceKind,
      sheets: workbook
        ? workbook.sheets.map((s) => ({ id: s.id, name: s.name, paradigm: s.paradigm }))
        : [{ id: sheet.id, name: sheet.name, paradigm: sheet.paradigm }],
      counts: {
        rows: (sheet.data?.rows || []).length,
        series: (sheet.data?.series || []).length,
        excluded: (ev.excludedIndices || []).length,
      },
      hygieneLog,
      recommendation: ev.recommendation?.chosenName || null,
      previewRows,
    };
  }

  if (toolName === "fieldglass_analyze") {
    const { sheet: base } = await loadSource(args.source);
    const sheet = applyOverrides(base, args);
    const ev = evaluateSheet(sheet);
    if (ev.error) {
      throw new ActionError("ANALYSIS_ERROR", ev.error, {
        suggestion: "Check sample sizes, numeric formatting, and study design flags (paired/superPlot/repeats).",
      });
    }
    // Strip large curve point arrays for compact token-budgeted JSON output
    const compact = structuredClone(ev.analysis);
    if (compact.fits) {
      compact.fits = compact.fits.map((f) => ({
        name: f.name,
        modelId: f.modelId,
        params: f.params,
        ses: f.ses,
        r2: f.r2,
        aicc: f.aicc,
        runsTestP: f.runsTestP,
        derived: f.derived,
      }));
    }
    if (compact.groups && compact.paradigm === "survival") {
      compact.groups = compact.groups.map((g) => ({
        name: g.name,
        n: g.n,
        events: g.events,
        censored: g.censored,
        medianSurvival: g.medianSurvival,
      }));
    }
    if (compact.points && compact.paradigm === "roc") {
      compact.points = `${compact.points.length} threshold points`;
    }
    return {
      paradigm: sheet.paradigm,
      recommendation: ev.recommendation,
      analysis: compact,
      findings: ev.findings,
    };
  }

  if (toolName === "fieldglass_lint") {
    const { sheet } = await loadSource(args.source);
    const ev = evaluateSheet(sheet);
    return {
      paradigm: sheet.paradigm,
      recommendation: ev.recommendation,
      findings: ev.findings,
      error: ev.error,
    };
  }

  if (toolName === "fieldglass_render_svg") {
    const { sheet: base } = await loadSource(args.source);
    const sheet = applyOverrides(base, args);
    const ev = evaluateSheet(sheet);
    const stripIds = args.stripUnitIds !== false;
    const out = renderSheetSvg(sheet, ev, {
      audience: args.audience || "peer",
      cvdMode: args.cvdMode || "normal",
      journalPreset: args.journalPreset || sheet.style?.journalPreset,
      stripIds,
    });
    if (args.outPath) {
      await writeFile(args.outPath, out.svg, "utf8");
      return {
        outPath: args.outPath,
        bytes: Buffer.byteLength(out.svg, "utf8"),
        widthMm: out.widthMm,
        heightMm: out.heightMm,
        containsUnitIds: !stripIds,
        warnings: ev.findings.map((f) => f.title),
      };
    }
    return {
      svg: out.svg,
      widthMm: out.widthMm,
      heightMm: out.heightMm,
      containsUnitIds: !stripIds,
      warnings: ev.findings.map((f) => f.title),
    };
  }

  if (toolName === "fieldglass_compose_layout") {
    const text = await readFile(args.path, "utf8");
    const wb = parseWorkbook(text);
    const layout = {
      id: "cli_layout",
      grid: args.grid || "1+2",
      preset: args.preset || "nature-2col",
      panelLabels: args.panelLabels || "lower",
      sheetIds: wb.sheets.slice(0, 4).map((s) => s.id),
    };
    const evMap = new Map(wb.sheets.map((s) => [s.id, evaluateSheet(s)]));
    const out = renderLayoutSvg(wb, layout, evMap, {
      audience: args.audience || wb.audience || "peer",
      stripIds: true,
    });
    if (args.outPath) {
      await writeFile(args.outPath, out.svg, "utf8");
      return { outPath: args.outPath, bytes: Buffer.byteLength(out.svg, "utf8"), widthMm: out.widthMm, heightMm: out.heightMm, panelCount: out.panelCount };
    }
    return { svg: out.svg, widthMm: out.widthMm, heightMm: out.heightMm, panelCount: out.panelCount };
  }

  if (toolName === "fieldglass_eject_code") {
    const { sheet } = await loadSource(args.source);
    const ev = evaluateSheet(sheet);
    const narr = generateNarratives(sheet, ev);
    const lang = args.language || "both";
    const result = {
      headline: narr.headline,
      publicText: narr.publicText,
      technical: narr.technical,
      containsUnitIds: false,
      ...(lang === "r" || lang === "both" ? { rScript: narr.rScript } : {}),
      ...(lang === "python" || lang === "both" ? { pythonScript: narr.pythonScript } : {}),
    };
    if (args.outPath) {
      const content = lang === "python" ? narr.pythonScript : narr.rScript;
      await writeFile(args.outPath, content, "utf8");
      return { outPath: args.outPath, bytes: Buffer.byteLength(content, "utf8"), headline: narr.headline, containsUnitIds: false };
    }
    return result;
  }

  if (toolName === "fieldglass_workbook_edit") {
    const text = await readFile(args.path, "utf8");
    const wb = parseWorkbook(text);
    const sheet = args.sheetId
      ? wb.sheets.find((s) => s.id === args.sheetId)
      : wb.sheets.find((s) => s.id === wb.activeSheetId) || wb.sheets[0];
    if (!sheet) throw new ActionError("SHEET_NOT_FOUND", "Target sheet not found.");
    const applied = [];
    for (const op of args.ops || []) {
      if (op.type === "reverseContrast") {
        sheet.config.reverse = !sheet.config.reverse;
        applied.push("reverseContrast");
      } else if (op.type === "updateOptions") {
        Object.assign(sheet.config, op.config || {});
        Object.assign(sheet.style, op.style || {});
        applied.push("updateOptions");
      } else if (op.type === "toggleExclusion" && op.key) {
        const idx = sheet.excludedKeys.indexOf(op.key);
        if (idx >= 0) sheet.excludedKeys.splice(idx, 1);
        else sheet.excludedKeys.push(op.key);
        applied.push(`toggleExclusion:${op.key}`);
      } else if (op.type === "applyLintFix" && op.fixPatch) {
        if (op.fixPatch.config) Object.assign(sheet.config, op.fixPatch.config);
        if (op.fixPatch.style) Object.assign(sheet.style, op.fixPatch.style);
        applied.push("applyLintFix");
      }
    }
    const ev = evaluateSheet(sheet);
    if (!args.dryRun) {
      const tmp = `${args.path}.tmp`;
      await writeFile(tmp, JSON.stringify(wb, null, 2), "utf8");
      await rename(tmp, args.path);
    }
    return { dryRun: Boolean(args.dryRun), applied, findings: ev.findings, error: ev.error };
  }

  if (toolName === "fieldglass_convert") {
    const { sheet } = await loadSource(args.source);
    let content;
    if (args.targetFormat === "pzfx") content = exportPzfx(sheet);
    else if (args.targetFormat === "csv") content = csvFormatRows([["id", "condition", "value"], ...(sheet.data?.rows || [])]);
    else {
      content = JSON.stringify(
        {
          version: 2,
          title: sheet.title,
          activeSheetId: sheet.id,
          audience: "peer",
          cvdMode: "normal",
          sheets: [sheet],
          layouts: [],
        },
        null,
        2,
      );
    }
    if (args.outPath) {
      await writeFile(args.outPath, content, "utf8");
      return { outPath: args.outPath, bytes: Buffer.byteLength(content, "utf8"), format: args.targetFormat };
    }
    return { format: args.targetFormat, content };
  }

  if (toolName === "fieldglass_socratic_audit") {
    const { sheet } = await loadSource(args.source);
    const ev = evaluateSheet(sheet);
    const q = generateQuestion(sheet, ev, args.subskill || "design");
    if (args.mode === "evaluate") {
      const state = createTutorState();
      const res = evaluateAnswer(state, q, args.selectedKey);
      return {
        question: q.prompt,
        correct: res.correct,
        feedback: res.feedback,
        skillMap: renderSkillMapAscii(res.state),
      };
    }
    return {
      subskill: q.subskill,
      question: q.prompt,
      options: q.options,
      skillMap: renderSkillMapAscii(createTutorState()),
    };
  }

  if (toolName === "fieldglass_verify_math") {
    const checks = [];
    const check = (name, actual, expected, tol) => {
      const err = Math.abs(actual - expected);
      checks.push({ name, actual, expected, err, passed: err <= tol });
    };
    check("tTwoSided(sqrt(2), 2)", tTwoSided(Math.SQRT2, 2), 1 - 1 / Math.SQRT2, 1e-11);
    check("fUpperTail(3.4903, 3, 12)", fUpperTail(3.4902948, 3, 12), 0.05, 1e-5);
    check("chi2UpperTail(3.8415, 1)", chi2UpperTail(3.8414588, 1), 0.05, 1e-6);
    check("shapiroWilk(1..10) W", shapiroWilk([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]).W, 0.97016, 1e-3);
    const tea = analyzeContingency({ rowLabels: ["A", "B"], colLabels: ["X", "Y"], matrix: [[3, 1], [1, 3]] });
    check("Fisher Lady Tasting Tea", tea.fisher.p, 34 / 70, 1e-6);
    const roc = analyzeROC({ controls: [1, 3, 5], cases: [2, 4, 6] });
    check("DeLong ROC AUC", roc.auc, 2 / 3, 1e-6);
    const mm = analyzeXY({
      series: [{ name: "E", points: [1, 2, 5, 10, 20, 50, 100].map((x) => ({ x, y: (100 * x) / (10 + x) })) }],
      model: "michaelis-menten",
    });
    check("Michaelis-Menten Km", mm.fits[0].derived.km, 10, 1e-4);

    const passed = checks.filter((c) => c.passed).length;
    const maxError = Math.max(...checks.map((c) => c.err));
    return { passed, failed: checks.length - passed, maxError, checks };
  }

  throw new ActionError("UNKNOWN_TOOL", `Unknown Fieldglass action: ${toolName}`);
}
