// Calm Pre-Flight Statistical & Visual-Communication Diagnostics + Method Recommendation.
import { analyzeTwoGroup } from "./comparisons.js";

function fmtP(p) {
  if (!Number.isFinite(p)) return "—";
  if (p < 0.0001) return "< 0.0001";
  return p.toPrecision(3);
}

export function methodRecommendation(sheet, analysis) {
  if (!analysis) {
    return {
      chosenName: "Waiting for complete data",
      rationale: "Add valid numeric observations to compute a test and confidence interval.",
      alternativeTest: null,
    };
  }
  if (analysis.paradigm === "column") {
    const k = analysis.groups?.length || 0;
    if (k === 2) {
      const m = analysis.method;
      const vt = analysis.varianceTest;
      const dn = analysis.diffNormality;
      if (m === "paired") {
        const skew = dn && !dn.skipped && dn.p < 0.05;
        return {
          chosenName: "Paired t-test",
          rationale: skew
            ? `Matched pairs share the same units; differences look skewed (Shapiro-Wilk p = ${fmtP(dn.p)}). Consider comparing with Wilcoxon signed-rank.`
            : `Matched pairs share the same donor or sample, so we test within-pair differences directly.`,
          alternativeTest: "wilcoxon",
          alternativeLabel: "Compare with Wilcoxon signed-rank",
        };
      }
      if (m === "wilcoxon") {
        return {
          chosenName: "Wilcoxon signed-rank test",
          rationale: "Rank-based test for paired differences that does not assume a bell-shaped distribution.",
          alternativeTest: "paired",
          alternativeLabel: "Compare with Paired t-test",
        };
      }
      if (m === "mann-whitney") {
        return {
          chosenName: "Mann-Whitney U test",
          rationale: "Compares ranks between independent groups without assuming normality, reporting the Hodges-Lehmann median difference.",
          alternativeTest: "welch",
          alternativeLabel: "Compare with Welch's t-test",
        };
      }
      if (m === "student") {
        const unEq = vt && Number.isFinite(vt.p) && vt.p < 0.05;
        return {
          chosenName: "Student's pooled t-test",
          rationale: unEq
            ? `Assumes equal variance, though your groups show unequal spread (Brown-Forsythe p = ${fmtP(vt.p)}). Welch's t-test is safer.`
            : "Assumes equal variance across both independent groups.",
          alternativeTest: "welch",
          alternativeLabel: "Switch to Welch's t-test",
        };
      }
      const unEq = vt && Number.isFinite(vt.p) && vt.p < 0.05;
      return {
        chosenName: "Welch's t-test (unequal variances)",
        rationale: unEq
          ? `Your groups have noticeably different spread (Brown-Forsythe p = ${fmtP(vt.p)}), so Welch's t-test avoids the equal-variance assumption.`
          : "Safe default for two independent groups: matches Student's t when variances are equal and stays valid when they differ.",
        alternativeTest: "mann-whitney",
        alternativeLabel: "Compare with Mann-Whitney U",
      };
    }
    const labels = {
      anova: "Ordinary one-way ANOVA",
      "welch-anova": "Welch's one-way ANOVA",
      "brown-forsythe-anova": "Brown-Forsythe ANOVA",
      "kruskal-wallis": "Kruskal-Wallis test",
    };
    const postLabels = {
      tukey: "Tukey HSD",
      dunnett: "Dunnett (vs control)",
      "holm-sidak": "Holm-Sidak",
      "games-howell": "Games-Howell",
      dunn: "Dunn's test",
    };
    return {
      chosenName: `${labels[analysis.method] || "One-way ANOVA"} + ${postLabels[analysis.postHoc] || analysis.postHoc}`,
      rationale:
        analysis.varianceTest && !analysis.varianceTest.equalVariance
          ? `Groups show unequal spread (Brown-Forsythe p = ${fmtP(analysis.varianceTest.p)}). Welch ANOVA with Games-Howell handles heteroscedasticity reliably.`
          : `Compares all ${k} group means simultaneously while controlling family-wise error.`,
      alternativeTest: analysis.method === "kruskal-wallis" ? "anova" : "kruskal-wallis",
      alternativeLabel:
        analysis.method === "kruskal-wallis"
          ? "Compare with One-way ANOVA"
          : "Compare with Kruskal-Wallis",
    };
  }
  if (analysis.paradigm === "xy") {
    return {
      chosenName: analysis.fits?.[0]?.modelLabel || analysis.model,
      rationale:
        analysis.model.startsWith("4pl") || analysis.model === "5pl"
          ? "Parameterized in log10(concentration) space so IC50/EC50 confidence bounds are strictly positive and properly asymmetric."
          : "Fits the selected biophysical or linear model via least squares with delta-method 95% confidence bands.",
      alternativeTest: null,
    };
  }
  if (analysis.paradigm === "grouped") {
    return {
      chosenName: "Two-way ANOVA (Type III SS)",
      rationale: analysis.balanced
        ? "Evaluates main effects of both factors and their interaction simultaneously with balanced cells."
        : "Uses unweighted cell-means Type III sums of squares so unbalanced sample sizes do not bias factor order.",
      alternativeTest: null,
    };
  }
  if (analysis.paradigm === "survival") {
    return {
      chosenName: "Kaplan-Meier + Log-rank (Mantel-Cox)",
      rationale: "Uses Greenwood variance on the complementary log-log scale so 95% survival confidence bands remain strictly inside [0, 1].",
      alternativeTest: null,
    };
  }
  if (analysis.paradigm === "contingency") {
    const is2x2 = analysis.matrix?.length === 2 && analysis.matrix?.[0]?.length === 2;
    return {
      chosenName: is2x2 ? "Fisher's exact test + Odds Ratio" : "Pearson Chi-square test",
      rationale: is2x2
        ? "Exact hypergeometric test valid even when expected cell counts are small, with Haldane-Anscombe 0.5 correction on zero cells."
        : "Tests independence across categorical rows and columns and reports Cramer's V effect size.",
      alternativeTest: null,
    };
  }
  if (analysis.paradigm === "roc") {
    return {
      chosenName: "Empirical ROC + DeLong 95% CI",
      rationale: "Uses DeLong placement-value variance for a distribution-free AUC confidence interval and Youden's J for the optimal threshold.",
      alternativeTest: null,
    };
  }
  return { chosenName: "Analysis", rationale: "", alternativeTest: null };
}

export function auditSheet(sheet, analysis) {
  const findings = [];
  const unit = (sheet?.unit || "").trim();

  if (sheet?.paradigm !== "contingency" && sheet?.paradigm !== "roc" && !unit) {
    findings.push({
      level: "warn",
      code: "MISSING_UNITS",
      title: "Add measurement units",
      detail: "Saloni Dattani's data-viz rule: every quantitative chart should state its units (for example %, nM, mm³, or fold-change).",
      fixLabel: null,
    });
  }

  if (analysis?.paradigm === "column") {
    const groups = analysis.groups || [];
    if (analysis.superPlot) {
      const bioN = groups.map((g) => g.points.length).join(", ");
      const techN = groups.map((g) => g.technicalPoints?.length || 0).join(", ");
      findings.push({
        level: "info",
        code: "SUPERPLOT_BIO_REPLICATES",
        title: "SuperPlot anti-pseudoreplication active",
        detail: `Plotted technical readings (${techN}) softly in the background while computing stats strictly on biological replicate means (N = ${bioN}).`,
      });
    }

    if (analysis.varianceTest && Number.isFinite(analysis.varianceTest.p) && analysis.varianceTest.p < 0.05) {
      const isSafe = ["welch", "welch-anova", "brown-forsythe-anova", "mann-whitney", "kruskal-wallis"].includes(analysis.method);
      findings.push({
        level: isSafe ? "info" : "warn",
        code: "UNEQUAL_VARIANCE",
        title: isSafe ? "Unequal spread handled cleanly" : "Unequal spread detected",
        detail: `Brown-Forsythe p = ${fmtP(analysis.varianceTest.p)}. ${
          isSafe
            ? `Active test (${analysis.method}) does not assume equal variances.`
            : "Switch to Welch's test / Games-Howell to avoid inflated false positives."
        }`,
        fixLabel: isSafe ? null : groups.length === 2 ? "Switch to Welch" : "Switch to Welch ANOVA",
        fixPatch: isSafe ? null : { config: { method: groups.length === 2 ? "welch" : "welch-anova" } },
      });
    }

    const nonNormal = groups.filter((g) => g.normality && !g.normality.skipped && g.normality.p < 0.05);
    if (nonNormal.length > 0 && !["mann-whitney", "wilcoxon", "kruskal-wallis"].includes(analysis.method)) {
      findings.push({
        level: "warn",
        code: "NON_NORMALITY",
        title: `Skewed distribution in ${nonNormal.map((g) => g.name).join(", ")}`,
        detail: `Shapiro-Wilk rejected normality (p = ${fmtP(nonNormal[0].normality.p)}). Consider comparing with a rank-based test.`,
        fixLabel: groups.length === 2 ? "Try Mann-Whitney U" : "Try Kruskal-Wallis",
        fixPatch: { config: { method: groups.length === 2 ? (analysis.paired ? "wilcoxon" : "mann-whitney") : "kruskal-wallis" } },
      });
    }

    const flaggedOutliers = groups.flatMap((g) =>
      (g.rout?.ids || []).map((id) => ({ group: g.name, id })),
    );
    if (flaggedOutliers.length > 0) {
      findings.push({
        level: "warn",
        code: "ROUT_OUTLIER",
        title: `${flaggedOutliers.length} potential outlier${flaggedOutliers.length > 1 ? "s" : ""} (ROUT Q = 1%)`,
        detail: `Flagged: ${flaggedOutliers.map((o) => `${o.id} in ${o.group}`).join(", ")}. Only exclude a point with a documented technical reason.`,
      });
    }

    if (groups.some((g) => g.desc?.sd === 0)) {
      findings.push({
        level: "info",
        code: "CONSTANT_ARM",
        title: "Constant readings in one group",
        detail: "One group has zero spread (SD = 0, common when readings are at a detection limit). Raw observations remain visible.",
      });
    }

    if (sheet?.style?.plotType === "bar") {
      findings.push({
        level: "warn",
        code: "WEISSGERBER_BAR",
        title: "Show individual data points",
        detail: "Bar charts hide sample distribution and outliers (Weissgerber et al., PLOS Biology 2015). Switch to Dots + CI, Estimation, or Raincloud.",
        fixLabel: "Switch to Dots + CI",
        fixPatch: { style: { plotType: "dots" } },
      });
    }
  }

  if (analysis?.paradigm === "xy") {
    for (const fit of analysis.fits || []) {
      if (fit.insufficient) continue;
      if (Number.isFinite(fit.runsTestP) && fit.runsTestP < 0.05) {
        findings.push({
          level: "warn",
          code: "SYSTEMATIC_RESIDUALS",
          title: `Systematic curve deviation in ${fit.name}`,
          detail: `Runs test p = ${fmtP(fit.runsTestP)} suggests residuals cluster above/below the fit. Check whether a 5PL asymmetric or alternative model fits better.`,
        });
      }
      if (Number.isFinite(fit.r2) && fit.r2 < 0.85) {
        findings.push({
          level: "warn",
          code: "LOW_R2",
          title: `Modest fit quality in ${fit.name} (R² = ${fit.r2.toFixed(2)})`,
          detail: "Inspect concentration range, replicates, and outlier points before interpreting IC50/EC50.",
        });
      }
    }
  }

  if (analysis?.paradigm === "contingency" && analysis.lowExpected && !analysis.fisher) {
    findings.push({
      level: "warn",
      code: "LOW_EXPECTED_CELL",
      title: "Small expected cell count (< 5)",
      detail: "Chi-square approximation can be anti-conservative when expected counts drop below 5. Interpret exact p-values carefully.",
    });
  }

  if (analysis?.paradigm === "survival" && analysis.groups?.some((g) => g.censored > 0)) {
    const totalC = analysis.groups.reduce((s, g) => s + g.censored, 0);
    findings.push({
      level: "info",
      code: "CENSORED_OBSERVATIONS",
      title: `${totalC} censored observation${totalC > 1 ? "s" : ""} tracked`,
      detail: "Tick marks along the Kaplan-Meier curve indicate right-censored subjects; number-at-risk counts update beneath the X-axis.",
    });
  }

  if (sheet?.style?.palette === "rainbow") {
    findings.push({
      level: "warn",
      code: "CVD_PALETTE",
      title: "Switch to a colorblind-safe palette",
      detail: "Rainbow/jet scales create false boundaries and collapse under deuteranopia. Use Okabe-Ito or Fieldglass.",
      fixLabel: "Use Okabe-Ito",
      fixPatch: { style: { palette: "okabe-ito" } },
    });
  }

  return findings;
}

export function sensitivityComparison(rows, opts, altMethod) {
  try {
    const alt = analyzeTwoGroup({ ...opts, rows, method: altMethod, strict: false });
    return {
      method: altMethod,
      difference: alt.difference,
      low: alt.low,
      high: alt.high,
      p: alt.p,
    };
  } catch (err) {
    return { method: altMethod, error: err.message };
  }
}
