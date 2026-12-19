import test from "node:test";
import assert from "node:assert/strict";
import {
  descriptiveStats,
  extractPlotGroups,
  analyzeTwoGroup,
  analyzeOneWay,
  analyzeTwoWay,
} from "../src/stats/comparisons.js";

function approx(actual, expected, tol = 1e-5, msg = "") {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${msg} expected ${expected}, got ${actual} (diff ${Math.abs(actual - expected)})`,
  );
}

test("descriptiveStats computes accurate summary statistics", () => {
  const s = descriptiveStats([2, 4, 4, 4, 5, 5, 7, 9]);
  assert.equal(s.n, 8);
  approx(s.mean, 5, 1e-12);
  approx(s.sd, Math.sqrt(32 / 7), 1e-10);
  approx(s.sem, Math.sqrt(4 / 7), 1e-10);
  approx(s.median, 4.5, 1e-12);
  assert.equal(s.min, 2);
  assert.equal(s.max, 9);
  assert.ok(s.ci95Low < s.mean && s.ci95High > s.mean);
});

test("analyzeTwoGroup preserves Welch with 1-ULP repeat jitter in constant group", () => {
  const rows = [
    ["c1", "Ctrl", "0.1"],
    ["c1", "Ctrl", "0.1"],
    ["c1", "Ctrl", "0.1"],
    ["c2", "Ctrl", "0.1"],
    ["c3", "Ctrl", "0.1"],
    ["t1", "Drug", "1"],
    ["t2", "Drug", "3"],
    ["t3", "Drug", "5"],
  ];
  const res = analyzeTwoGroup({ rows, paired: false, repeats: true });
  approx(res.difference, 2.9, 1e-10);
  assert.ok(res.p > 0.05 && res.p < 0.2);
  assert.equal(res.groups[0].desc.sd, 0);
});

test("analyzeTwoGroup supports Student, Mann-Whitney, Wilcoxon, and Hedges g", () => {
  const rows = [
    ["1", "Ctrl", "10"],
    ["2", "Ctrl", "12"],
    ["3", "Ctrl", "11"],
    ["4", "Ctrl", "13"],
    ["5", "Drug", "20"],
    ["6", "Drug", "22"],
    ["7", "Drug", "21"],
    ["8", "Drug", "23"],
  ];
  const student = analyzeTwoGroup({ rows, method: "student" });
  approx(student.difference, 10, 1e-10);
  assert.equal(student.df, 6);
  assert.ok(student.hedgesG > 5);
  assert.ok(student.p < 0.0001);

  const mw = analyzeTwoGroup({ rows, method: "mann-whitney" });
  assert.equal(mw.U, 0);
  // Exact 2-sided p for completely separated n=4,4 is 2 / C(8,4) = 2 / 70 = 0.0285714
  approx(mw.p, 2 / 70, 1e-4, "exact MWU n=4,4");
  approx(mw.hodgesLehmann, 10, 1e-10);

  const pairedRows = [
    ["1", "Pre", "10"],
    ["1", "Post", "14"],
    ["2", "Pre", "12"],
    ["2", "Post", "17"],
    ["3", "Pre", "11"],
    ["3", "Post", "17"],
    ["4", "Pre", "14"],
    ["4", "Post", "21"],
    ["5", "Pre", "13"],
    ["5", "Post", "21"],
    ["6", "Pre", "10"],
    ["6", "Post", "19"],
  ];
  const wilcox = analyzeTwoGroup({ rows: pairedRows, paired: true, method: "wilcoxon" });
  assert.equal(wilcox.W, 21);
  // All 6 positive: exact two-sided p = 2 / 2^6 = 1/32 = 0.03125
  approx(wilcox.p, 1 / 32, 1e-5, "exact Wilcoxon n=6");
});

test("analyzeTwoGroup SuperPlot tests biological replicate means N, not pooled cells", () => {
  const rows = [];
  // 2 groups x 3 biological replicates x 10 cells each = 60 readings, N=3 per group
  const ctrlMeans = [10, 12, 11];
  const drugMeans = [18, 20, 19];
  for (let b = 0; b < 3; b++) {
    for (let c = 0; c < 10; c++) {
      rows.push([`C_E${b + 1}_${c}`, "Control", String(ctrlMeans[b] + (c - 4.5) * 0.2), `Exp ${b + 1}`]);
      rows.push([`D_E${b + 1}_${c}`, "Drug", String(drugMeans[b] + (c - 4.5) * 0.2), `Exp ${b + 1}`]);
    }
  }
  const res = analyzeTwoGroup({ rows, superPlot: true });
  assert.equal(res.groups[0].points.length, 3);
  assert.equal(res.groups[1].points.length, 3);
  assert.equal(res.groups[0].technicalPoints.length, 30);
  approx(res.difference, 8, 1e-10);
  approx(res.df, 4, 1e-10);
});

test("extractPlotGroups still returns raw observations when variance is zero", () => {
  const rows = [
    ["a1", "Ctrl", "5"],
    ["a2", "Ctrl", "5"],
    ["b1", "Drug", "5"],
    ["b2", "Drug", "5"],
  ];
  const raw = extractPlotGroups({ rows });
  assert.equal(raw.length, 2);
  assert.equal(raw[0].points.length, 2);
});

test("analyzeOneWay computes ANOVA, Welch ANOVA, Kruskal-Wallis, Tukey, Dunnett, Games-Howell, Dunn", () => {
  // Classic balanced 3-group textbook dataset
  const rows = [
    ...["6", "8", "4", "5", "3"].map((v, i) => [`A${i}`, "Ctrl", v]),
    ...["8", "12", "9", "11", "6"].map((v, i) => [`B${i}`, "Low", v]),
    ...["13", "9", "11", "8", "12"].map((v, i) => [`C${i}`, "High", v]),
  ];
  const aov = analyzeOneWay({ rows, method: "anova", postHoc: "tukey" });
  // Means: 5.2, 9.2, 10.6; Grand mean = 8.3333
  // SSB = 5*(3.1333^2 + 0.8667^2 + 2.2667^2) = 78.5333, df1 = 2, MSB = 39.2667
  // SSW = 14.8 + 22.8 + 17.2 = 54.8, df2 = 12, MSW = 4.5667
  // F = 8.59854
  approx(aov.F, 8.59854, 1e-4, "ANOVA F");
  assert.equal(aov.df1, 2);
  assert.equal(aov.df2, 12);
  approx(aov.p, 0.00483, 1e-4, "ANOVA p");
  assert.equal(aov.comparisons.length, 3);

  const dun = analyzeOneWay({ rows, method: "anova", postHoc: "dunnett" });
  assert.equal(dun.comparisons.length, 2);
  assert.ok(dun.comparisons[1].p < 0.01);

  const welch = analyzeOneWay({ rows, method: "welch-anova", postHoc: "games-howell" });
  assert.ok(welch.F > 6 && welch.p < 0.02);
  assert.equal(welch.comparisons.length, 3);

  const kw = analyzeOneWay({ rows, method: "kruskal-wallis", postHoc: "dunn" });
  assert.ok(kw.H > 7 && kw.p < 0.03);
  assert.equal(kw.comparisons.length, 3);
});

test("analyzeTwoWay computes exact balanced 2x2 factorial ANOVA + simple effects", () => {
  // 2x2 balanced, n=3 per cell
  const rows = [
    // Row=WT
    { row: "WT", col: "Vehicle", value: 10 },
    { row: "WT", col: "Vehicle", value: 12 },
    { row: "WT", col: "Vehicle", value: 11 },
    { row: "WT", col: "Drug", value: 20 },
    { row: "WT", col: "Drug", value: 22 },
    { row: "WT", col: "Drug", value: 21 },
    // Row=KO
    { row: "KO", col: "Vehicle", value: 11 },
    { row: "KO", col: "Vehicle", value: 9 },
    { row: "KO", col: "Vehicle", value: 10 },
    { row: "KO", col: "Drug", value: 12 },
    { row: "KO", col: "Drug", value: 10 },
    { row: "KO", col: "Drug", value: 11 },
  ];
  const res = analyzeTwoWay({ rows });
  // Cell means: WT/V=11, WT/D=21, KO/V=10, KO/D=11. MSW = 1.0, dfE = 8
  // Grand mean = 13.25
  // Row means: WT=16, KO=10.5 -> SS_Row = 6*(2.75^2 + 2.75^2) = 90.75, F = 90.75
  // Col means: V=10.5, D=16 -> SS_Col = 90.75, F = 90.75
  // Interaction: SS_Int = 60.75, wait total cells = 3*((11-16-10.5+13.25)^2 ...) = 3*4*(2.25^2) = 60.75
  approx(res.effects.row.F, 90.75, 1e-4, "Row F");
  approx(res.effects.col.F, 90.75, 1e-4, "Col F");
  approx(res.effects.interaction.F, 60.75, 1e-4, "Interaction F");
  assert.ok(res.effects.interaction.p < 0.0001);
  assert.equal(res.effects.residual.df, 8);
});
