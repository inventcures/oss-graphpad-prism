import test from "node:test";
import assert from "node:assert/strict";
import {
  lnGamma,
  regIncBeta,
  regIncGammaP,
  regIncGammaQ,
  normalCdf,
  normalInv,
  tTwoSided,
  tCritical,
  fUpperTail,
  chi2UpperTail,
  studentizedRangePValue,
  dunnettPValue,
  shapiroWilk,
  brownForsytheVariance,
  grubbsOutlier,
  routOutliers,
} from "../src/stats/distributions.js";

function approx(actual, expected, tol = 1e-6, msg = "") {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${msg} expected ${expected}, got ${actual} (diff ${Math.abs(actual - expected)})`,
  );
}

test("lnGamma matches exact factorials and half-integers", () => {
  approx(lnGamma(1), 0, 1e-12);
  approx(lnGamma(5), Math.log(24), 1e-12);
  approx(lnGamma(10), Math.log(362880), 1e-11);
  approx(lnGamma(0.5), 0.5 * Math.log(Math.PI), 1e-12);
  approx(lnGamma(1.5), Math.log(0.5 * Math.sqrt(Math.PI)), 1e-12);
});

test("regIncBeta and regIncGamma match analytical identities", () => {
  // I_x(1, 1) = x, I_x(2, 1) = x^2, I_x(1, 2) = 1 - (1-x)^2
  approx(regIncBeta(0.3, 1, 1), 0.3, 1e-12);
  approx(regIncBeta(0.4, 2, 1), 0.16, 1e-12);
  approx(regIncBeta(0.4, 1, 2), 0.64, 1e-12);
  approx(regIncBeta(0.5, 5, 5), 0.5, 1e-12);
  // Chi2 df=2: Q(1, x/2) = exp(-x/2)
  approx(regIncGammaQ(1, 2.5), Math.exp(-2.5), 1e-12);
  approx(regIncGammaP(1, 2.5), 1 - Math.exp(-2.5), 1e-12);
  approx(regIncGammaP(3, 1) + regIncGammaQ(3, 1), 1, 1e-12);
});

test("normalCdf and normalInv match exact reference quantiles", () => {
  approx(normalCdf(0), 0.5, 1e-12);
  approx(normalCdf(1.959963984540054), 0.975, 1e-9);
  approx(normalCdf(-1.6448536269514722), 0.05, 1e-9);
  approx(normalInv(0.5), 0, 1e-9);
  approx(normalInv(0.975), 1.959963984540054, 1e-7);
  approx(normalInv(0.025), -1.959963984540054, 1e-7);
  approx(normalInv(0.995), 2.5758293035489004, 1e-7);
  approx(normalCdf(normalInv(0.9999)), 0.9999, 1e-9);
});

test("t, F, and Chi-square match exact textbook values", () => {
  // Cauchy df=1: P(|T| >= 1) = 0.5; df=2: t=sqrt(2) -> 1 - 1/sqrt(2)
  approx(tTwoSided(1, 1), 0.5, 1e-12);
  approx(tTwoSided(Math.SQRT2, 2), 1 - 1 / Math.SQRT2, 1e-12);
  approx(tCritical(1, 0.05), 12.706204736432095, 1e-8);
  approx(tCritical(10, 0.05), 2.2281388519649385, 1e-8);
  approx(tCritical(10, 0.01), 3.169272671574074, 1e-8);
  // F(1, df) = t^2 equivalence
  approx(fUpperTail(2, 1, 2), tTwoSided(Math.SQRT2, 2), 1e-11);
  // F(3, 12) at 3.4902948 = 0.05
  approx(fUpperTail(3.490294819497605, 3, 12), 0.05, 1e-6);
  // Chi2 df=1: 3.8414588 -> 0.05; df=2: 5.9914645 -> 0.05
  approx(chi2UpperTail(3.841458820694124, 1), 0.05, 1e-7);
  approx(chi2UpperTail(5.991464547107979, 2), 0.05, 1e-7);
  approx(chi2UpperTail(7.814727903251179, 3), 0.05, 1e-7);
});

test("studentizedRangePValue matches standard Tukey q 0.05 critical tables", () => {
  // Textbook q_0.05(k, df) values
  const table = [
    [3, 6, 4.339],
    [3, 10, 3.877],
    [3, 20, 3.578],
    [4, 12, 4.199],
    [4, 30, 3.845],
    [5, 20, 4.232],
    [6, 60, 4.163],
  ];
  for (const [k, df, qCrit] of table) {
    approx(
      studentizedRangePValue(qCrit, k, df),
      0.05,
      2e-3,
      `Tukey k=${k} df=${df}`,
    );
  }
});

test("dunnettPValue matches two-sided Dunnett 0.05 critical tables (balanced)", () => {
  // Textbook two-sided Dunnett d_0.05(k-1 comparisons, df) for balanced groups
  const table = [
    [3, 10, 2.567], // 2 treatment vs 1 control
    [3, 20, 2.382],
    [4, 15, 2.613], // 3 treatment vs 1 control
    [4, 30, 2.473],
    [5, 24, 2.607], // 4 treatment vs 1 control
  ];
  for (const [k, df, dCrit] of table) {
    const ns = Array(k).fill(Math.round(df / k) + 1);
    approx(
      dunnettPValue(dCrit, k, df, ns),
      0.05,
      5e-3,
      `Dunnett k=${k} df=${df}`,
    );
  }
});

test("shapiroWilk matches R shapiro.test reference values", () => {
  // Reference from R: shapiro.test(c(1, 2, 3, 4, 5, 6, 7, 8, 9, 10))
  // W = 0.97016, p = 0.8924
  const uniform10 = shapiroWilk([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  approx(uniform10.W, 0.97016, 1e-3, "uniform10 W");
  approx(uniform10.p, 0.8924, 0.05, "uniform10 p");

  // Strongly skewed dataset should reject normality
  const skewed = shapiroWilk([1, 1, 1, 2, 2, 2, 3, 3, 15, 40]);
  assert.ok(skewed.W < 0.72, `expected low W, got ${skewed.W}`);
  assert.ok(skewed.p < 0.005, `expected low p, got ${skewed.p}`);

  // Constant data returns W=1, p=1, constant=true cleanly
  const constant = shapiroWilk([5, 5, 5, 5, 5]);
  assert.equal(constant.W, 1);
  assert.equal(constant.p, 1);
  assert.equal(constant.constant, true);
});

test("brownForsytheVariance detects equal vs unequal variances", () => {
  const equal = brownForsytheVariance([
    [1, 2, 3, 4, 5],
    [10, 11, 12, 13, 14],
    [20, 21, 22, 23, 24],
  ]);
  approx(equal.p, 1.0, 1e-6);
  assert.equal(equal.equalVariance, true);

  const unequal = brownForsytheVariance([
    [1, 1.1, 0.9, 1.0, 1.05, 0.95],
    [10, 50, -30, 80, -40, 100],
  ]);
  assert.ok(unequal.p < 0.01, `expected unequal variance p<0.01, got ${unequal.p}`);
  assert.equal(unequal.equalVariance, false);
});

test("grubbsOutlier and routOutliers flag true outliers without false alarms", () => {
  const clean = [10.1, 10.3, 9.9, 10.0, 10.2, 9.8, 10.1, 10.0];
  assert.ok(grubbsOutlier(clean).p > 0.2);
  assert.deepEqual(routOutliers(clean).outlierIndices, []);

  const withOutlier = [10.1, 10.3, 9.9, 10.0, 10.2, 9.8, 10.1, 45.0];
  const g = grubbsOutlier(withOutlier);
  assert.equal(g.outlierIndex, 7);
  assert.ok(g.p < 0.001);
  assert.deepEqual(routOutliers(withOutlier, 0.01).outlierIndices, [7]);

  // ROUT resists masking with two outliers
  const masked = [10.0, 10.1, 9.9, 10.2, 9.8, 10.0, 10.1, 9.9, 50.0, 52.0];
  const r = routOutliers(masked, 0.01);
  assert.deepEqual(r.outlierIndices.sort(), [8, 9]);
});
