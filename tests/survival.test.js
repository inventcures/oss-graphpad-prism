import test from "node:test";
import assert from "node:assert/strict";
import {
  analyzeSurvival,
  analyzeContingency,
  analyzeROC,
} from "../src/stats/survival.js";

function approx(actual, expected, tol = 1e-4, msg = "") {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${msg} expected ${expected}, got ${actual} (diff ${Math.abs(actual - expected)})`,
  );
}

test("analyzeSurvival computes Kaplan-Meier, Greenwood log-log CI in [0,1], median, Log-rank & HR", () => {
  const rows = [
    // Control arm
    { group: "Control", time: 5, event: 1 },
    { group: "Control", time: 8, event: 1 },
    { group: "Control", time: 10, event: 1 },
    { group: "Control", time: 12, event: 1 },
    { group: "Control", time: 14, event: 0 },
    { group: "Control", time: 16, event: 1 },
    // Treated arm
    { group: "Treated", time: 12, event: 0 },
    { group: "Treated", time: 18, event: 1 },
    { group: "Treated", time: 22, event: 0 },
    { group: "Treated", time: 26, event: 1 },
    { group: "Treated", time: 30, event: 0 },
    { group: "Treated", time: 34, event: 0 },
  ];
  const res = analyzeSurvival({ rows });
  assert.equal(res.groups.length, 2);
  // All CI bounds strictly within [0, 1]
  for (const g of res.groups) {
    for (const pt of g.curve) {
      assert.ok(pt.survival >= 0 && pt.survival <= 1);
      assert.ok(pt.ciLow >= 0 && pt.ciLow <= 1, `ciLow out of bounds: ${pt.ciLow}`);
      assert.ok(pt.ciHigh >= 0 && pt.ciHigh <= 1, `ciHigh out of bounds: ${pt.ciHigh}`);
    }
  }
  assert.equal(res.groups[0].medianSurvival, 10);
  assert.ok(res.logRank.p < 0.02);
  assert.ok(res.gehanBreslow.p < 0.02);
  assert.ok(res.hazardRatio.hr > 1.5); // Control vs Treated hazard > 1
  assert.ok(res.riskTable.times.length >= 4);
});

test("analyzeContingency matches exact 2x2 Fisher's exact test and Odds Ratio", () => {
  // Classic Lady Tasting Tea: [[3,1],[1,3]] -> two-sided exact p = 0.4857142857
  const tea = analyzeContingency({
    rowLabels: ["Milk first", "Tea first"],
    colLabels: ["Said milk", "Said tea"],
    matrix: [
      [3, 1],
      [1, 3],
    ],
  });
  approx(tea.fisher.p, 34 / 70, 1e-6, "Fisher exact Lady Tasting Tea");
  approx(tea.oddsRatio.estimate, 9, 1e-6);

  // Biomarker 2x2 with strong association
  const strong = analyzeContingency({
    rowLabels: ["Biomarker+", "Biomarker-"],
    colLabels: ["Responder", "Non-responder"],
    matrix: [
      [16, 4],
      [5, 15],
    ],
  });
  assert.ok(strong.fisher.p < 0.002);
  approx(strong.oddsRatio.estimate, 12, 1e-6);
  assert.ok(strong.sensitivity > 0.7 && strong.specificity > 0.7);

  // 3x2 RxC Chi-square
  const rxc = analyzeContingency({
    rowLabels: ["Low", "Mid", "High"],
    colLabels: ["CR/PR", "PD"],
    matrix: [
      [2, 18],
      [8, 12],
      [15, 5],
    ],
  });
  assert.equal(rxc.chiSquare.df, 2);
  assert.ok(rxc.chiSquare.p < 0.0005);
  assert.ok(rxc.cramersV > 0.5);
});

test("analyzeROC computes exact trapezoidal AUC, DeLong 95% CI, and Youden J cutoff", () => {
  // Perfect separation: AUC = 1.0
  const perf = analyzeROC({
    controls: [1, 2, 3, 4],
    cases: [10, 11, 12, 13],
  });
  approx(perf.auc, 1.0, 1e-12);
  approx(perf.youden.j, 1.0, 1e-12);

  // Partial overlap: known AUC
  // controls=[1,3,5], cases=[2,4,6] -> pairs (c<case): 1<{2,4,6}(3), 3<{4,6}(2), 5<{6}(1) => 6/9 = 2/3
  const partial = analyzeROC({
    controls: [1, 3, 5],
    cases: [2, 4, 6],
  });
  approx(partial.auc, 2 / 3, 1e-6, "exact AUC 2/3");
  assert.ok(partial.ciLow >= 0 && partial.ciLow <= partial.auc);
  assert.ok(partial.ciHigh >= partial.auc && partial.ciHigh <= 1);
  assert.ok(Number.isFinite(partial.se));
});
