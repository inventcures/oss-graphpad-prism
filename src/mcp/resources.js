// MCP Resources (fieldglass://) exposing single-source-of-truth domain catalogs and GLOSSARY.md.
import { readFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { XY_MODELS } from "../stats/nlreg.js";
import { JOURNAL_PRESETS, PALETTES } from "../plot/theme.js";
import { createExampleSheet } from "../workbook/model.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");

export const RESOURCES = [
  { uri: "fieldglass://glossary", name: "Domain Glossary", description: "Canonical Fieldglass domain vocabulary (GLOSSARY.md).", mimeType: "text/markdown" },
  { uri: "fieldglass://catalog/paradigms", name: "Table Paradigms", description: "All 6 supported experimental table paradigms and valid statistical tests.", mimeType: "application/json" },
  { uri: "fieldglass://catalog/equations", name: "Nonlinear Equations", description: "Curated biophysical curve-fitting models and log-space parameterizations.", mimeType: "application/json" },
  { uri: "fieldglass://catalog/presets", name: "Journal & Color Presets", description: "Nature/Cell/Science column widths (mm) and colorblind-safe palettes.", mimeType: "application/json" },
];

export const RESOURCE_TEMPLATES = [
  {
    uriTemplate: "fieldglass://examples/{name}",
    name: "Synthetic Example Sheet",
    description: "Built-in biomedical example sheet (paired, superplot, dose-response, grouped, survival, contingency, roc).",
    mimeType: "application/json",
  },
];

export async function readResource(uri) {
  if (uri === "fieldglass://glossary") {
    const text = await readFile(resolve(ROOT, "GLOSSARY.md"), "utf8");
    return { contents: [{ uri, mimeType: "text/markdown", text }] };
  }
  if (uri === "fieldglass://catalog/paradigms") {
    const catalog = [
      { id: "column", label: "Compare 2+ groups or SuperPlot", tests: ["welch", "paired", "student", "mann-whitney", "wilcoxon", "anova", "welch-anova", "brown-forsythe-anova", "kruskal-wallis"], postHoc: ["tukey", "dunnett", "holm-sidak", "games-howell", "dunn"], plots: ["estimation", "dots", "raincloud", "superplot", "bar"] },
      { id: "xy", label: "Dose-response IC50 or kinetics curve", models: Object.keys(XY_MODELS).concat(["linear"]), features: ["asymmetric log-space IC50 CI", "Extra SS F-test curve comparison", "unknown interpolation", "Bland-Altman"] },
      { id: "grouped", label: "Two factors or tumor growth over time", tests: ["two-way-anova (Type III SS)"], postHoc: ["sidak simple effects"], plots: ["trajectory"] },
      { id: "survival", label: "Survival curves with censoring", tests: ["log-rank", "gehan-breslow-wilcoxon"], features: ["Greenwood log-log 95% CI", "Mantel-Haenszel HR", "number-at-risk table"] },
      { id: "contingency", label: "Responder counts (2x2 or RxC)", tests: ["fisher-exact", "pearson-chi-square", "yates-chi-square"], features: ["Odds Ratio", "Relative Risk", "Haldane-Anscombe 0.5 correction"] },
      { id: "roc", label: "Diagnostic biomarker ROC", tests: ["DeLong AUC CI"], features: ["Youden J optimal threshold", "sensitivity & specificity"] },
    ];
    return { contents: [{ uri, mimeType: "application/json", text: JSON.stringify(catalog, null, 2) }] };
  }
  if (uri === "fieldglass://catalog/equations") {
    const eqs = Object.values(XY_MODELS).map(({ id, label, equation, paramNames }) => ({ id, label, equation, paramNames }));
    return { contents: [{ uri, mimeType: "application/json", text: JSON.stringify(eqs, null, 2) }] };
  }
  if (uri === "fieldglass://catalog/presets") {
    return { contents: [{ uri, mimeType: "application/json", text: JSON.stringify({ journals: JOURNAL_PRESETS, palettes: PALETTES }, null, 2) }] };
  }
  const exMatch = /^fieldglass:\/\/examples\/([a-z-]+)$/.exec(uri);
  if (exMatch) {
    const sheet = createExampleSheet(exMatch[1]);
    return { contents: [{ uri, mimeType: "application/json", text: JSON.stringify(sheet, null, 2) }] };
  }
  throw Error(`Unknown resource URI: ${uri}`);
}
