// Shared JSON Schemas & MCP 2025-03-26 ToolAnnotations for the 10 deep Fieldglass tools.

const SOURCE_SCHEMA = {
  type: "object",
  description: "Data source: provide `path` (.json/.pzfx/.csv/.tsv), `example` preset name, or inline `rows`/`series`/`matrix`.",
  properties: {
    path: { type: "string", description: "Local file path (.json v1/v2, .pzfx, .csv, .tsv)." },
    sheetId: { type: "string", description: "Optional sheet ID when loading a multi-sheet v2 workbook." },
    example: {
      type: "string",
      enum: ["paired", "superplot", "dose-response", "grouped", "survival", "contingency", "roc"],
      description: "Bundled synthetic biomedical example.",
    },
    paradigm: {
      type: "string",
      enum: ["column", "xy", "grouped", "survival", "contingency", "roc"],
    },
    title: { type: "string" },
    unit: { type: "string" },
    rows: { type: "array", description: "Inline rows for column, grouped, or survival sheets." },
    series: { type: "array", description: "Inline XY series [{ name, points: [{ x, y }] }]." },
    matrix: { type: "array", description: "Inline 2D counts matrix for contingency tables." },
    rowLabels: { type: "array", items: { type: "string" } },
    colLabels: { type: "array", items: { type: "string" } },
    controls: { type: "array", items: { type: "number" } },
    cases: { type: "array", items: { type: "number" } },
    paired: { type: "boolean" },
    superPlot: { type: "boolean" },
    repeats: { type: "boolean" },
    method: { type: "string" },
    model: { type: "string" },
  },
};

export const TOOL_DEFINITIONS = [
  {
    name: "fieldglass_inspect",
    description: "Inspect a workbook, Prism .pzfx, CSV/TSV, or inline table. Returns sheet list, inferred paradigm, unit counts, hygiene warnings (BLQ flags, Excel gene-date mangling, trimming collisions), and preview rows.",
    inputSchema: {
      type: "object",
      properties: { source: SOURCE_SCHEMA },
      required: ["source"],
    },
    annotations: { title: "Inspect Data", readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "fieldglass_analyze",
    description: "Run the verified pure-ESM biostatistics engine across all 6 paradigms (Column/SuperPlot, XY 4PL/5PL/MM/Exp/Linear, Grouped Type III Two-Way ANOVA, Kaplan-Meier Survival, Contingency Fisher/Chi2, DeLong ROC). Returns exact stats, CIs, post-hoc comparisons, and method recommendation.",
    inputSchema: {
      type: "object",
      properties: {
        source: SOURCE_SCHEMA,
        method: { type: "string", description: "Optional test override (welch, paired, student, mann-whitney, wilcoxon, anova, welch-anova, kruskal-wallis)." },
        postHoc: { type: "string", description: "Optional post-hoc override (tukey, dunnett, holm-sidak, games-howell, dunn)." },
        model: { type: "string", description: "Optional XY model override (4pl-inhibitor, 4pl-agonist, 5pl, michaelis-menten, exp-decay, exp-assoc, linear)." },
        reverse: { type: "boolean", description: "Reverse contrast subtraction direction (second minus first)." },
        alpha: { type: "number", description: "Significance level (default 0.05)." },
      },
      required: ["source"],
    },
    annotations: { title: "Analyze Experiment", readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "fieldglass_lint",
    description: "Run the Pre-Flight Statistical & Visual-Communication Linter (Shapiro-Wilk normality, Brown-Forsythe variance, ROUT outliers, SuperPlot pseudoreplication, missing units, bar-chart check, CVD palette check). Returns prioritized Diagnostic Findings with optional fix patches.",
    inputSchema: {
      type: "object",
      properties: { source: SOURCE_SCHEMA },
      required: ["source"],
    },
    annotations: { title: "Pre-Flight Lint", readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "fieldglass_render_svg",
    description: "Render a DOM-free, publication-grade SVG figure (byte-identical to Browser). Strips <title> tooltips and data-unit IDs by default. Pass outPath to save directly to disk and keep context tokens small.",
    inputSchema: {
      type: "object",
      properties: {
        source: SOURCE_SCHEMA,
        audience: { type: "string", enum: ["peer", "scicomm"], default: "peer" },
        plotType: { type: "string", enum: ["estimation", "dots", "raincloud", "superplot", "bar", "curve", "trajectory", "km", "stacked", "roc"] },
        palette: { type: "string", enum: ["fieldglass", "okabe-ito", "tol-bright", "tol-vibrant", "monochrome"] },
        journalPreset: { type: "string", enum: ["nature-1col", "nature-2col", "cell-1col", "cell-2col", "science-1col", "science-2col", "fieldglass-wide", "slide-16x9"] },
        cvdMode: { type: "string", enum: ["normal", "deuteranopia", "protanopia", "tritanopia", "grayscale"], default: "normal" },
        stripUnitIds: { type: "boolean", default: true },
        outPath: { type: "string", description: "Optional output path to write the SVG file." },
      },
      required: ["source"],
    },
    annotations: { title: "Render Publication SVG", readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "fieldglass_compose_layout",
    description: "Compose 2-4 sheets from a v2 Workbook into a synchronized multi-panel journal figure SVG (1x2, 2x1, 2x2, 1+2) with panel labels (a,b,c or A,B,C).",
    inputSchema: {
      type: "object",
      properties: {
        path: { type: "string", description: "Path to a Fieldglass v2 workbook JSON." },
        grid: { type: "string", enum: ["1x2", "2x1", "2x2", "1+2"], default: "1+2" },
        preset: { type: "string", enum: ["nature-2col", "cell-2col", "science-2col", "fieldglass-wide"], default: "nature-2col" },
        panelLabels: { type: "string", enum: ["lower", "upper"], default: "lower" },
        audience: { type: "string", enum: ["peer", "scicomm"], default: "peer" },
        outPath: { type: "string" },
      },
      required: ["path"],
    },
    annotations: { title: "Compose Figure Layout", readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "fieldglass_eject_code",
    description: "Generate ID-free runnable R and/or Python reproduction scripts plus Peer technical & SciComm plain-language captions.",
    inputSchema: {
      type: "object",
      properties: {
        source: SOURCE_SCHEMA,
        language: { type: "string", enum: ["r", "python", "both"], default: "both" },
        outPath: { type: "string" },
      },
      required: ["source"],
    },
    annotations: { title: "Eject Repro Code & Captions", readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "fieldglass_workbook_edit",
    description: "Apply atomic, schema-validated mutations to a Fieldglass v2 Workbook JSON file (reverseContrast, updateOptions, toggleExclusion, applyLintFix). Supports dryRun.",
    inputSchema: {
      type: "object",
      properties: {
        path: { type: "string" },
        sheetId: { type: "string" },
        ops: { type: "array", items: { type: "object" } },
        dryRun: { type: "boolean", default: false },
      },
      required: ["path", "ops"],
    },
    annotations: { title: "Edit Workbook", readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  {
    name: "fieldglass_convert",
    description: "Convert losslessly between GraphPad Prism .pzfx XML, CSV, Fieldglass v1 JSON, and Fieldglass v2 Workbook JSON.",
    inputSchema: {
      type: "object",
      properties: {
        source: SOURCE_SCHEMA,
        targetFormat: { type: "string", enum: ["pzfx", "v2-json", "csv"] },
        outPath: { type: "string" },
      },
      required: ["source", "targetFormat"],
    },
    annotations: { title: "Convert Scientific Format", readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "fieldglass_socratic_audit",
    description: "Headless Jane Street Socratic Reviewer: generate data-grounded probing questions tied to active Diagnostics, or evaluate a submitted answer against statistical ground truth.",
    inputSchema: {
      type: "object",
      properties: {
        source: SOURCE_SCHEMA,
        mode: { type: "string", enum: ["generate", "evaluate"], default: "generate" },
        subskill: { type: "string", enum: ["design", "assumptions", "uncertainty", "modeling", "visual"], default: "design" },
        selectedKey: { type: "string", description: "Required when mode='evaluate' (e.g., 'a', 'b', 'c')." },
      },
      required: ["source"],
    },
    annotations: { title: "Socratic Statistical Audit", readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "fieldglass_verify_math",
    description: "Run built-in double-precision numerical self-verification checks across t/F/chi2, Tukey, Shapiro-Wilk, 4PL dose-response, KM survival, Fisher's exact, and DeLong ROC.",
    inputSchema: {
      type: "object",
      properties: {},
    },
    annotations: { title: "Verify Math Engine", readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
];
