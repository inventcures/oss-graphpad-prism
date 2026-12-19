import test from "node:test";
import assert from "node:assert/strict";
import {
  levenbergMarquardt,
  analyzeXY,
  compareCurvesFTest,
  interpolateUnknowns,
} from "../src/stats/nlreg.js";

function approx(actual, expected, tol = 1e-4, msg = "") {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${msg} expected ${expected}, got ${actual} (diff ${Math.abs(actual - expected)})`,
  );
}

test("levenbergMarquardt recovers exact nonlinear Michaelis-Menten parameters", () => {
  const vmaxTrue = 120;
  const kmTrue = 15;
  const xs = [1, 2, 5, 10, 15, 25, 50, 100, 200];
  const ys = xs.map((x) => (vmaxTrue * x) / (kmTrue + x));
  const fit = levenbergMarquardt(
    (x, p) => (p[0] * x) / (p[1] + x),
    xs,
    ys,
    [100, 20],
  );
  approx(fit.params[0], vmaxTrue, 1e-5, "Vmax");
  approx(fit.params[1], kmTrue, 1e-5, "Km");
  assert.ok(fit.r2 > 0.999999);
});

test("analyzeXY fits 4PL dose-response with strictly positive asymmetric IC50 CI", () => {
  // True: Bottom=5, Top=100, LogIC50=-7.0 (IC50=100 nM = 1e-7 M), HillSlope=-1.2
  const xs = [-10, -9.5, -9, -8.5, -8, -7.5, -7, -6.5, -6, -5.5, -5];
  const series = [
    {
      name: "WT",
      points: xs.flatMap((x) => {
        const y = 5 + 95 / (1 + Math.pow(10, (-7.0 - x) * -1.2));
        return [
          { x, y: y + 0.8 },
          { x, y: y - 0.8 },
        ];
      }),
    },
  ];
  const res = analyzeXY({ series, model: "4pl-inhibitor" });
  const fit = res.fits[0];
  approx(fit.derived.logIC50, -7.0, 1e-3, "logIC50");
  approx(fit.derived.ic50, 1e-7, 1e-9, "IC50");
  assert.ok(fit.derived.ic50Low > 0 && fit.derived.ic50Low < fit.derived.ic50);
  assert.ok(fit.derived.ic50High > fit.derived.ic50);
  // Asymmetric CI in linear space: upper gap > lower gap
  assert.ok(fit.derived.ic50High - fit.derived.ic50 > fit.derived.ic50 - fit.derived.ic50Low);
  assert.ok(fit.r2 > 0.999);
  assert.ok(fit.curve.length >= 60);
});

test("compareCurvesFTest detects a true 10x IC50 shift between WT and Mutant", () => {
  const xs = [-10, -9.5, -9, -8.5, -8, -7.5, -7, -6.5, -6, -5.5, -5];
  const make = (logIC50, noise) =>
    xs.flatMap((x, i) => {
      const y = 4 + 96 / (1 + Math.pow(10, (logIC50 - x) * -1.0));
      const d = (i % 2 === 0 ? 1 : -1) * noise;
      return [
        { x, y: y + d },
        { x, y: y - d },
      ];
    });
  const sA = { name: "WT", points: make(-8.0, 1.5) };
  const sB = { name: "Mutant", points: make(-7.0, 1.5) };
  const cmp = compareCurvesFTest(sA, sB, "4pl-inhibitor");
  approx(cmp.foldShift, 10, 0.2, "IC50 fold shift");
  assert.ok(cmp.F > 100);
  assert.ok(cmp.p < 1e-10);
});

test("analyzeXY fits exponential decay, linear regression, Bland-Altman, and interpolates unknowns", () => {
  const t = [0, 1, 2, 4, 8, 12, 24];
  const decay = {
    name: "Decay",
    points: t.map((x) => ({ x, y: 10 + 90 * Math.exp(-0.2 * x) })),
  };
  const dRes = analyzeXY({ series: [decay], model: "exp-decay" });
  approx(dRes.fits[0].derived.halfLife, Math.LN2 / 0.2, 1e-3, "half-life");

  const lin = {
    name: "Standard",
    points: [
      { x: 0, y: 2 },
      { x: 1, y: 5 },
      { x: 2, y: 8 },
      { x: 3, y: 11 },
      { x: 4, y: 14 },
    ],
  };
  const lRes = analyzeXY({ series: [lin], model: "linear" });
  approx(lRes.fits[0].derived.slope, 3, 1e-6);
  approx(lRes.fits[0].derived.intercept, 2, 1e-6);
  approx(lRes.fits[0].derived.pearsonR, 1, 1e-6);
  approx(lRes.fits[0].derived.spearmanRho, 1, 1e-6);
  const unk = interpolateUnknowns(lRes.fits[0], [5, 11]);
  approx(unk[0].x, 1, 1e-5);
  approx(unk[1].x, 3, 1e-5);

  const ba = analyzeXY({
    series: [{ name: "Methods", points: [{ x: 10, y: 11 }, { x: 20, y: 21 }, { x: 30, y: 31 }, { x: 40, y: 41 }] }],
    model: "linear",
    blandAltman: true,
  });
  approx(ba.blandAltman.bias, 1, 1e-6);
  approx(ba.blandAltman.sdDiff, 0, 1e-6);
});
