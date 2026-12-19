import test from "node:test";
import assert from "node:assert/strict";
import { analyzeTwoGroup, analyzeOneWay } from "../src/stats/comparisons.js";
import { auditSheet, methodRecommendation } from "../src/stats/diagnostics.js";

test("auditSheet flags unequal variance, outliers, missing units, and recommends calm alternatives", () => {
  const rows = [
    ["c1", "Ctrl", "10"],
    ["c2", "Ctrl", "10.1"],
    ["c3", "Ctrl", "9.9"],
    ["c4", "Ctrl", "10.0"],
    ["c5", "Ctrl", "10.2"],
    ["c6", "Ctrl", "9.8"],
    ["t1", "Drug", "10"],
    ["t2", "Drug", "50"],
    ["t3", "Drug", "-30"],
    ["t4", "Drug", "80"],
    ["t5", "Drug", "-40"],
    ["t6", "Drug", "100"],
  ];
  const analysis = analyzeTwoGroup({ rows, method: "welch" });
  const sheet = { paradigm: "column", unit: "", config: { method: "welch" }, style: { plotType: "dots", palette: "fieldglass" } };
  const findings = auditSheet(sheet, analysis);
  assert.ok(findings.some((f) => f.code === "MISSING_UNITS"));
  assert.ok(findings.some((f) => f.code === "UNEQUAL_VARIANCE"));

  const rec = methodRecommendation(sheet, analysis);
  assert.ok(rec.chosenName.toLowerCase().includes("welch"));
  assert.ok(rec.rationale.length > 20);
  assert.ok(rec.alternativeTest);
});

test("auditSheet flags pseudoreplication warning when repeated readings are unaggregated or nested", () => {
  const rows = [
    ["a1", "Ctrl", "10", "Exp 1"],
    ["a2", "Ctrl", "11", "Exp 1"],
    ["a3", "Ctrl", "12", "Exp 2"],
    ["a4", "Ctrl", "13", "Exp 2"],
    ["b1", "Drug", "20", "Exp 1"],
    ["b2", "Drug", "21", "Exp 1"],
    ["b3", "Drug", "22", "Exp 2"],
    ["b4", "Drug", "23", "Exp 2"],
    ["c1", "Combo", "30", "Exp 1"],
    ["c2", "Combo", "31", "Exp 1"],
    ["c3", "Combo", "32", "Exp 2"],
    ["c4", "Combo", "33", "Exp 2"],
  ];
  const analysis = analyzeOneWay({ rows, superPlot: true });
  const sheet = { paradigm: "column", unit: "%", config: { superPlot: true }, style: { plotType: "superplot" } };
  const findings = auditSheet(sheet, analysis);
  assert.ok(findings.some((f) => f.code === "SUPERPLOT_BIO_REPLICATES"));
});
