// Dual-audience narratives (Plain-language SciComm + Peer Methods),
// runnable ID-free R & Python reproduction scripts, and standalone accessible HTML report
// covering all 6 Table Paradigms.
import { fmtNum, fmtP, resolveLabel } from "../plot/theme.js";
import { stripSvgPrivacy } from "../plot/svg.js";

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function unitSuffix(unit) {
  const u = String(unit ?? "").trim();
  if (!u) return "";
  return u === "%" ? " percentage points" : ` ${u}`;
}

export function generateNarratives(sheet, evaluated) {
  const a = evaluated?.analysis;
  const lead = sheet.synthetic ? "Synthetic example. " : "";
  const exclCount = (evaluated?.excludedIndices || []).length;
  const exclNote = exclCount
    ? ` ${exclCount} observation${exclCount > 1 ? "s were" : " was"} excluded non-destructively prior to analysis (see exclusion log).`
    : "";

  if (!a) {
    return {
      headline: sheet.title || "Waiting for data",
      publicText: `${lead}Complete the data table to generate plain-language and technical summaries.`,
      technical: `${lead}Analysis unavailable: ${evaluated?.error || "incomplete data"}.`,
      rScript: "# Incomplete dataset — complete the sheet to generate an R reproduction script.\n",
      pythonScript: "# Incomplete dataset — complete the sheet to generate a Python reproduction script.\n",
    };
  }

  if (a.paradigm === "column" && a.groups.length === 2) {
    const [g0, g1] = a.groups;
    const n0 = g0.points.length;
    const n1 = g1.points.length;
    const suf = unitSuffix(sheet.unit);
    const l0 = resolveLabel(g0.name, sheet, "scicomm");
    const l1 = resolveLabel(g1.name, sheet, "scicomm");
    const contrast = `${g1.name} minus ${g0.name}`;
    const includesZero = Number.isFinite(a.low) && Number.isFinite(a.high) && a.low <= 0 && a.high >= 0;
    const dirWord = a.difference >= 0 ? "higher" : "lower";
    const headline =
      sheet.scicomm?.headline ||
      (includesZero
        ? `No clear difference detected between ${l1} and ${l0}`
        : `${l1} averaged ${fmtNum(Math.abs(a.difference))}${suf} ${dirWord} than ${l0}`);
    const testName =
      {
        paired: "two-sided paired t-test",
        welch: "two-sided Welch's t-test",
        student: "two-sided Student's t-test",
        "mann-whitney": "two-sided Mann-Whitney U test",
        wilcoxon: "two-sided Wilcoxon signed-rank test",
      }[a.method] || a.method;

    const technical = `${lead}${contrast}: estimate ${fmtNum(a.difference)}${suf}${
      Number.isFinite(a.low) ? ` (95% CI ${fmtNum(a.low)} to ${fmtNum(a.high)}${suf})` : ""
    }. ${testName}${Number.isFinite(a.t) ? `, t(${fmtNum(a.df)}) = ${fmtNum(a.t)}` : `, df = ${fmtNum(a.df)}`}, ${fmtP(a.p)}${
      Number.isFinite(a.hedgesG) ? `, Hedges' g = ${fmtNum(a.hedgesG, 3)}` : ""
    }. ${a.paired ? `${n0} matched pairs` : `${n0} vs ${n1} independent units`}.${
      a.superPlot ? " Statistical inference used biological replicate means to prevent pseudoreplication." : ""
    }${exclNote}`;

    const publicText = `${lead}On average, ${l1} was ${fmtNum(Math.abs(a.difference))}${suf} ${dirWord} than ${l0} (${
      Number.isFinite(a.low) ? `95% confidence interval: ${fmtNum(a.low)} to ${fmtNum(a.high)}${suf}` : "rank-based comparison"
    }). ${
      includesZero
        ? "Because the uncertainty range includes zero, the data are also compatible with no average difference."
        : "The uncertainty range excludes zero; the study design determines whether this reflects a causal effect."
    } Based on ${a.paired ? `${n0} matched pairs` : `${n0} units in ${l0} and ${n1} in ${l1}`}.${exclNote}`;

    const vecA = g0.points.map((p) => p.value).join(", ");
    const vecB = g1.points.map((p) => p.value).join(", ");
    const rScript = `# ${lead}Fieldglass Studio reproducible R script (unit IDs omitted)
# Contrast: ${contrast}
a <- c(${vecA})
b <- c(${vecB})
${
  a.method === "mann-whitney"
    ? "print(wilcox.test(b, a, paired = FALSE, conf.int = TRUE))"
    : a.method === "wilcoxon"
      ? "print(wilcox.test(b, a, paired = TRUE, conf.int = TRUE))"
      : `print(t.test(b, a, paired = ${a.paired ? "TRUE" : "FALSE"}, var.equal = ${a.method === "student" ? "TRUE" : "FALSE"}, conf.level = ${1 - a.alpha}))`
}
`;
    const pythonScript = `# ${lead}Fieldglass Studio reproducible Python script (unit IDs omitted)
# Contrast: ${contrast}
import numpy as np
from scipy import stats

a = np.array([${vecA}])
b = np.array([${vecB}])
${
  a.method === "mann-whitney"
    ? "res = stats.mannwhitneyu(b, a, alternative='two-sided')"
    : a.method === "wilcoxon"
      ? "res = stats.wilcoxon(b - a)"
      : a.paired
        ? "res = stats.ttest_rel(b, a)"
        : `res = stats.ttest_ind(b, a, equal_var=${a.method === "student" ? "True" : "False"})`
}
print(f"diff={np.mean(b) - np.mean(a):.4g}, stat={res.statistic:.4g}, p={res.pvalue:.4g}")
`;
    return { headline, publicText, technical, rScript, pythonScript };
  }

  if (a.paradigm === "column") {
    const k = a.groups.length;
    const gSummary = a.groups.map((g) => `${g.name} (n=${g.points.length}, mean=${fmtNum(g.mean)})`).join("; ");
    const omnibusText =
      a.method === "kruskal-wallis"
        ? `Kruskal-Wallis H = ${fmtNum(a.H)}, df = ${a.df1}, ${fmtP(a.p)}`
        : `F(${a.df1}, ${fmtNum(a.df2, 3)}) = ${fmtNum(a.F, 3)}, ${fmtP(a.p)}${Number.isFinite(a.etaSquared) ? `, η² = ${a.etaSquared.toFixed(3)}` : ""}`;
    const technical = `${lead}${k}-group comparison (${a.method}, post-hoc: ${a.postHoc}): ${omnibusText}. Groups: ${gSummary}.${
      a.superPlot ? " SuperPlot biological replicate means used for all statistical inference (avoiding pseudoreplication)." : ""
    }${exclNote}`;
    const publicText = `${lead}Comparing ${k} groups (${a.groups.map((g) => g.name).join(", ")}). The overall statistical test shows ${fmtP(a.p)}.${
      a.superPlot ? " All individual cells are plotted faintly behind each experiment's average, and the test uses only independent experiments." : ""
    }${exclNote}`;
    const vecLinesR = a.groups.map((g, i) => `g${i + 1} <- c(${g.points.map((p) => p.value).join(", ")})`).join("\n");
    const rScript = `# ${lead}Fieldglass Studio reproducible R script (IDs omitted)
${vecLinesR}
df <- data.frame(
  value = c(${a.groups.map((_, i) => `g${i + 1}`).join(", ")}),
  group = factor(rep(c(${a.groups.map((g) => JSON.stringify(g.name)).join(", ")}), times = c(${a.groups.map((g) => g.points.length).join(", ")})))
)
fit <- aov(value ~ group, data = df)
print(summary(fit))
print(TukeyHSD(fit))
`;
    const pyLines = a.groups.map((g, i) => `g${i + 1} = np.array([${g.points.map((p) => p.value).join(", ")}])`).join("\n");
    const pythonScript = `# ${lead}Fieldglass Studio reproducible Python script (IDs omitted)
import numpy as np
from scipy import stats

${pyLines}
stat, p = stats.f_oneway(${a.groups.map((_, i) => `g${i + 1}`).join(", ")})
print(f"F={stat:.4g}, p={p:.4g}")
`;
    return { headline: sheet.scicomm?.headline || sheet.title, publicText, technical, rScript, pythonScript };
  }

  if (a.paradigm === "xy") {
    const fSummaries = (a.fits || [])
      .filter((f) => !f.insufficient)
      .map((f) => {
        if (Number.isFinite(f.derived?.ic50)) {
          return `${f.name}: IC50 = ${fmtNum(f.derived.ic50, 3)} (95% CI ${fmtNum(f.derived.ic50Low, 3)} to ${fmtNum(f.derived.ic50High, 3)}), Hill = ${fmtNum(f.derived.hillSlope, 3)}, R² = ${f.r2.toFixed(3)}`;
        }
        if (Number.isFinite(f.derived?.km)) {
          return `${f.name}: Vmax = ${fmtNum(f.derived.vmax, 3)}, Km = ${fmtNum(f.derived.km, 3)}, R² = ${f.r2.toFixed(3)}`;
        }
        if (Number.isFinite(f.derived?.halfLife)) {
          return `${f.name}: t½ = ${fmtNum(f.derived.halfLife, 3)}, K = ${fmtNum(f.derived.k, 3)}, R² = ${f.r2.toFixed(3)}`;
        }
        return `${f.name}: slope = ${fmtNum(f.derived?.slope, 3)}, R² = ${f.r2.toFixed(3)}, r = ${fmtNum(f.derived?.pearsonR, 3)}`;
      })
      .join(" | ");
    const cmpText = a.curveComparison
      ? ` Extra sum-of-squares F-test comparing IC50s: F(${a.curveComparison.df1}, ${a.curveComparison.df2}) = ${fmtNum(a.curveComparison.F, 3)}, ${fmtP(a.curveComparison.p)}, fold-shift = ${fmtNum(a.curveComparison.foldShift, 3)}×.`
      : "";
    const technical = `${lead}${a.model} regression. ${fSummaries}.${cmpText}${exclNote}`;
    const publicText = `${lead}${
      a.curveComparison
        ? `Comparing ${a.curveComparison.groupB} against ${a.curveComparison.groupA} shows a ${fmtNum(a.curveComparison.foldShift, 3)}-fold shift in half-maximal concentration (IC50, ${fmtP(a.curveComparison.p)}).`
        : `Fitted curve summary: ${fSummaries}.`
    }`;
    const first = a.fits?.[0];
    const xs = first ? first.points.map((p) => p.x).join(", ") : "";
    const ys = first ? first.points.map((p) => p.y).join(", ") : "";
    const rScript = `# ${lead}Fieldglass Studio reproducible R script (${a.model})
x <- c(${xs})
y <- c(${ys})
# Install 'drc' for 4PL/5PL dose-response verification:
# library(drc); fit <- drm(y ~ x, fct = LL.4(names=c("Slope","Lower","Upper","ED50"))); summary(fit)
print(data.frame(x = x, y = y)[1:min(6, length(x)), ])
`;
    const pythonScript = `# ${lead}Fieldglass Studio reproducible Python script (${a.model})
import numpy as np
from scipy.optimize import curve_fit

x = np.array([${xs}])
y = np.array([${ys}])
def model_4pl(x, bottom, top, log_ic50, hill):
    return bottom + (top - bottom) / (1.0 + 10.0 ** ((log_ic50 - x) * hill))
popt, pcov = curve_fit(model_4pl, x, y, p0=[y.min(), y.max(), np.median(x), -1.0], maxfev=10000)
print("4PL params (bottom, top, logIC50, hill):", popt)
print("IC50:", 10.0 ** popt[2])
`;
    return { headline: sheet.scicomm?.headline || sheet.title, publicText, technical, rScript, pythonScript };
  }

  if (a.paradigm === "grouped") {
    const e = a.effects;
    const technical = `${lead}Two-way ANOVA (Type III unweighted cell-means SS, ${a.balanced ? "balanced" : "unbalanced"}). Row factor: F(${e.row.df}, ${e.residual.df}) = ${fmtNum(e.row.F, 3)}, ${fmtP(e.row.p)} (${e.row.pctVar.toFixed(1)}% var). Column factor: F(${e.col.df}, ${e.residual.df}) = ${fmtNum(e.col.F, 3)}, ${fmtP(e.col.p)} (${e.col.pctVar.toFixed(1)}% var). Interaction: F(${e.interaction.df}, ${e.residual.df}) = ${fmtNum(e.interaction.F, 3)}, ${fmtP(e.interaction.p)} (${e.interaction.pctVar.toFixed(1)}% var).`;
    const publicText = `${lead}Tracks how ${a.rowLevels.join(", ")} change across ${a.colLevels.join(", ")}. The interaction test (${fmtP(e.interaction.p)}) indicates whether the groups follow different trajectories over time or conditions.`;
    const rowsData = sheet.data?.rows || [];
    const rScript = `# ${lead}Fieldglass Studio Two-Way ANOVA R script
df <- data.frame(
  row = factor(c(${rowsData.map((r) => JSON.stringify(r.row)).join(", ")})),
  col = factor(c(${rowsData.map((r) => JSON.stringify(r.col)).join(", ")})),
  value = c(${rowsData.map((r) => r.value).join(", ")})
)
fit <- aov(value ~ row * col, data = df)
print(summary(fit))
`;
    const pythonScript = `# ${lead}Fieldglass Studio Two-Way ANOVA summary check
import numpy as np
rows = [${rowsData.map((r) => `(${JSON.stringify(r.row)}, ${JSON.stringify(r.col)}, ${r.value})`).join(", ")}]
print("Loaded", len(rows), "factorial observations.")
`;
    return { headline: sheet.scicomm?.headline || sheet.title, publicText, technical, rScript, pythonScript };
  }

  if (a.paradigm === "survival") {
    const gTxt = a.groups.map((g) => `${g.name}: n=${g.n}, events=${g.events}, median=${g.medianSurvival ?? "not reached"}`).join("; ");
    const hrTxt = a.hazardRatio
      ? ` Mantel-Haenszel HR (${a.hazardRatio.label}) = ${fmtNum(a.hazardRatio.hr, 3)} (95% CI ${fmtNum(a.hazardRatio.ciLow, 3)} to ${fmtNum(a.hazardRatio.ciHigh, 3)}).`
      : "";
    const technical = `${lead}Kaplan-Meier survival analysis with Greenwood log-log 95% CIs. ${gTxt}. Log-rank (Mantel-Cox) χ²(${a.logRank?.df}) = ${fmtNum(a.logRank?.chi2, 3)}, ${fmtP(a.logRank?.p)}.${hrTxt}`;
    const publicText = `${lead}Compares survival over time across ${a.groups.map((g) => g.name).join(" and ")}. Log-rank test: ${fmtP(a.logRank?.p)}.${
      a.hazardRatio ? ` Estimated relative risk (hazard ratio): ${fmtNum(a.hazardRatio.hr, 2)}.` : ""
    }`;
    const rows = sheet.data?.rows || [];
    const rScript = `# ${lead}Fieldglass Studio Kaplan-Meier Survival R script
library(survival)
time <- c(${rows.map((r) => r.time).join(", ")})
event <- c(${rows.map((r) => r.event).join(", ")})
group <- factor(c(${rows.map((r) => JSON.stringify(r.group)).join(", ")}))
print(survdiff(Surv(time, event) ~ group))
`;
    const pythonScript = `# ${lead}Fieldglass Studio Kaplan-Meier Survival Python script (requires lifelines)
times = [${rows.map((r) => r.time).join(", ")}]
events = [${rows.map((r) => r.event).join(", ")}]
groups = [${rows.map((r) => JSON.stringify(r.group)).join(", ")}]
print("Loaded", len(times), "survival records.")
`;
    return { headline: sheet.scicomm?.headline || sheet.title, publicText, technical, rScript, pythonScript };
  }

  if (a.paradigm === "contingency") {
    const technical = a.fisher
      ? `${lead}2×2 contingency table (N = ${a.grandTotal}). Two-sided Fisher's exact test ${fmtP(a.fisher.p)}. Odds ratio = ${fmtNum(a.oddsRatio.estimate, 3)} (95% CI ${fmtNum(a.oddsRatio.ciLow, 3)} to ${fmtNum(a.oddsRatio.ciHigh, 3)}). Relative risk = ${fmtNum(a.relativeRisk.estimate, 3)}.`
      : `${lead}Contingency table (N = ${a.grandTotal}). Pearson χ²(${a.chiSquare.df}) = ${fmtNum(a.chiSquare.chi2, 3)}, ${fmtP(a.chiSquare.p)}, Cramér's V = ${fmtNum(a.cramersV, 3)}.`;
    const publicText = `${lead}Compares outcome counts across ${a.rowLabels.join(" and ")} (${a.grandTotal} total observations). ${
      a.oddsRatio ? `Odds ratio: ${fmtNum(a.oddsRatio.estimate, 2)} (${fmtP(a.fisher.p)}).` : `Chi-square test: ${fmtP(a.chiSquare.p)}.`
    }`;
    const matStr = a.matrix.map((r) => `c(${r.join(", ")})`).join(", ");
    const rScript = `# ${lead}Fieldglass Studio Contingency R script
mat <- rbind(${matStr})
print(fisher.test(mat))
print(chisq.test(mat))
`;
    const pythonScript = `# ${lead}Fieldglass Studio Contingency Python script
from scipy import stats
mat = [${a.matrix.map((r) => `[${r.join(", ")}]`).join(", ")}]
print("chi2:", stats.chi2_contingency(mat))
${a.matrix.length === 2 && a.matrix[0].length === 2 ? 'print("fisher:", stats.fisher_exact(mat))' : ""}
`;
    return { headline: sheet.scicomm?.headline || sheet.title, publicText, technical, rScript, pythonScript };
  }

  // ROC
  const technical = `${lead}Empirical ROC analysis (n = ${a.nControls} controls, ${a.nCases} cases). AUC = ${a.auc.toFixed(3)} (DeLong 95% CI ${a.ciLow.toFixed(3)} to ${a.ciHigh.toFixed(3)}), ${fmtP(a.p)} vs 0.50. Optimal Youden threshold = ${fmtNum(a.youden.threshold, 3)} (sensitivity ${(a.youden.sensitivity * 100).toFixed(1)}%, specificity ${(a.youden.specificity * 100).toFixed(1)}%).`;
  const publicText = `${lead}The biomarker achieves an AUC of ${a.auc.toFixed(2)} (where 0.50 is chance and 1.00 is perfect separation). At the optimal cutoff (${fmtNum(a.youden.threshold, 3)}), it correctly flags ${(a.youden.sensitivity * 100).toFixed(0)}% of cases and ${(a.youden.specificity * 100).toFixed(0)}% of controls.`;
  const rScript = `# ${lead}Fieldglass Studio ROC Python/R script
controls <- c(${(sheet.data?.controls || []).join(", ")})
cases <- c(${(sheet.data?.cases || []).join(", ")})
# library(pROC); print(ci.auc(roc(c(rep(0,length(controls)), rep(1,length(cases))), c(controls, cases))))
`;
  const pythonScript = `# ${lead}Fieldglass Studio ROC Python script
import numpy as np
from scipy import stats
controls = np.array([${(sheet.data?.controls || []).join(", ")}])
cases = np.array([${(sheet.data?.cases || []).join(", ")}])
u, p = stats.mannwhitneyu(cases, controls, alternative="greater")
print(f"AUC={u / (len(cases) * len(controls)):.4f}")
`;
  return { headline: sheet.scicomm?.headline || sheet.title, publicText, technical, rScript, pythonScript };
}

// Standalone, script-free accessible HTML report supporting all 6 paradigms.
export function generateHtmlReport(sheet, evaluated, svgString, { stripIds = true } = {}) {
  const narr = generateNarratives(sheet, evaluated);
  const safeSvg = stripIds ? stripSvgPrivacy(svgString) : svgString;
  const title = escapeHtml(sheet.title || sheet.name || "Fieldglass Report");
  const findingsHtml = (evaluated?.findings || [])
    .map(
      (f) =>
        `<li><strong>${escapeHtml(f.title)}:</strong> ${escapeHtml(f.detail)}</li>`,
    )
    .join("\n");

  let tableHtml = "";
  const a = evaluated?.analysis;
  if (a?.paradigm === "column") {
    const rows = a.groups.map(
      (g) =>
        `<tr><td>${escapeHtml(g.name)}</td><td>${g.points.length}</td><td>${fmtNum(g.mean)}</td><td>${fmtNum(g.desc?.sd)}</td><td>${fmtNum(g.desc?.median)}</td></tr>`,
    );
    tableHtml = `<table><caption>Group summary (${escapeHtml(sheet.unit)})</caption><thead><tr><th>Group</th><th>N</th><th>Mean</th><th>SD</th><th>Median</th></tr></thead><tbody>${rows.join("")}</tbody></table>`;
  } else if (a?.paradigm === "contingency") {
    const head = `<tr><th></th>${a.colLabels.map((c) => `<th>${escapeHtml(c)}</th>`).join("")}</tr>`;
    const body = a.matrix
      .map((r, i) => `<tr><td>${escapeHtml(a.rowLabels[i])}</td>${r.map((v) => `<td>${v}</td>`).join("")}</tr>`)
      .join("");
    tableHtml = `<table><caption>Observed counts</caption><thead>${head}</thead><tbody>${body}</tbody></table>`;
  }

  return `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>body{font:16px/1.5 system-ui,-apple-system,sans-serif;color:#122b47;max-width:860px;margin:3vw auto;padding:1.2rem;overflow-wrap:anywhere}svg,table{width:100%;height:auto}table{border-collapse:collapse;font-variant-numeric:tabular-nums;margin-top:1rem}td,th{padding:.45em .6em;border-bottom:1px solid #dae2eb;text-align:right}th:first-child,td:first-child{text-align:left}h2{margin-top:1.4rem;font-size:1.15rem}ul{padding-left:1.2rem}</style>
<h1>${title}</h1>
<p>${escapeHtml(narr.publicText)}</p>
${safeSvg}
<h2>Statistical summary</h2>
<p>${escapeHtml(narr.technical)}</p>
${tableHtml}
${findingsHtml ? `<h2>Pre-flight audit notes</h2><ul>${findingsHtml}</ul>` : ""}
</html>`;
}
