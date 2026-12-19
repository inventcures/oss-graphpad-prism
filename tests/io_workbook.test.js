import test from "node:test";
import assert from "node:assert/strict";
import { sanitizeLabText, classifyCellValue } from "../src/io/hygiene.js";
import {
  createExampleSheet,
  createDefaultWorkbook,
  evaluateSheet,
  parseWorkbook,
  upgradeV1Project,
} from "../src/workbook/model.js";
import { example } from "../data.js";
import { parsePzfx, exportPzfx } from "../src/io/pzfx.js";
import { detectInstrument, parseInstrument } from "../src/io/instruments.js";

test("hygiene engine catches BLQ/OVRFLW flags, trimming collisions, comma decimals, and Excel gene dates", () => {
  const messy = "\uFEFFGene,Control,Treatment\n1-Mar,12,4,15,6\n2-Sep,BLQ,OVRFLW\nD01,10,0,12,0\nD01 ,11,0,13,0\n,,\n,,";
  // Tab-separated version so decimal commas are unambiguous
  const tsv = "\uFEFFGene\tControl\tTreatment\n1-Mar\t12,4\t15,6\n2-Sep\tBLQ\tOVRFLW\nD01\t10,0\t12,0\nD01 \t11,0\t13,0\n\t\t\n\t\t";
  const res = sanitizeLabText(tsv);
  assert.equal(res.decimalMode, "comma");
  assert.equal(res.flags.length, 2);
  assert.equal(res.flags[0].flag, "BLQ");
  assert.equal(res.flags[1].flag, "OVRFLW");
  assert.equal(res.geneWarnings.length, 2);
  assert.ok(res.geneWarnings[0].suggestion.includes("MARCHF1"));
  assert.ok(res.geneWarnings[1].suggestion.includes("SEPTIN2"));
  assert.equal(res.trimCollisions.length, 1);
  assert.ok(res.hygieneLog.some((h) => h.kind === "trailing_blank"));

  assert.equal(classifyCellValue("BLQ").value, null);
  assert.equal(classifyCellValue("42,5%", "comma").value, 42.5);
  assert.equal(classifyCellValue("42,5%", "comma").hadPercent, true);
  assert.equal(classifyCellValue("1,234.5", "dot").value, 1234.5);
});

test("all 7 realistic biomedical examples evaluate cleanly without errors", () => {
  const kinds = ["paired", "superplot", "dose-response", "grouped", "survival", "contingency", "roc"];
  for (const kind of kinds) {
    const sheet = createExampleSheet(kind);
    const ev = evaluateSheet(sheet);
    assert.equal(ev.error, null, `Example ${kind} failed: ${ev.error}`);
    assert.ok(ev.analysis, `Example ${kind} missing analysis`);
    assert.ok(ev.recommendation?.chosenName);
  }
});

test("v1 project upgrades losslessly to v2 workbook and round-trips JSON", () => {
  const v1 = example();
  const wb = upgradeV1Project(v1);
  assert.equal(wb.version, 2);
  assert.equal(wb.sheets.length, 1);
  assert.equal(wb.sheets[0].synthetic, true);
  assert.equal(wb.sheets[0].config.paired, true);
  const parsed = parseWorkbook(JSON.stringify(v1));
  assert.equal(parsed.version, 2);
  const def = createDefaultWorkbook();
  const reparsed = parseWorkbook(JSON.stringify(def));
  assert.equal(reparsed.sheets.length, 3);
  assert.equal(reparsed.layouts.length, 1);
});

test("Prism .pzfx parser and exporter round-trip OneWay, XY, Survival, and Contingency", () => {
  for (const kind of ["paired", "dose-response", "survival", "contingency"]) {
    const sheet = createExampleSheet(kind);
    const xml = exportPzfx(sheet);
    assert.ok(xml.includes("<GraphPadPrismFile"));
    const imported = parsePzfx(xml);
    assert.equal(imported.length, 1);
    assert.equal(imported[0].paradigm, sheet.paradigm);
    const ev = evaluateSheet(imported[0]);
    assert.equal(ev.error, null, `.pzfx round-trip ${kind} failed: ${ev.error}`);
  }
});

test("lab instrument importers auto-detect and parse 96-well plate, qPCR ddCt, and NanoDrop", () => {
  const plate = [
    "Well,1,2,3,4,5,6,7,8,9,10,11,12",
    ..."ABCDEFGH".split("").map((r, ri) =>
      [r, ...Array.from({ length: 12 }, (_, ci) => (100 / (1 + Math.exp((ci - 5) * 0.9)) + ri * 0.2).toFixed(2))].join(","),
    ),
  ].join("\n");
  assert.equal(detectInstrument(plate), "plate-96");
  const ps = parseInstrument(plate);
  assert.equal(ps.paradigm, "xy");
  assert.equal(ps.data.series[0].points.length, 96);

  const qpcr = "Sample,Condition,Target_Ct,Ref_Ct\nS1,Control,24.1,18.1\nS2,Control,24.3,18.1\nS3,Treated,22.1,18.1\nS4,Treated,22.3,18.1";
  assert.equal(detectInstrument(qpcr), "qpcr-ddct");
  const qs = parseInstrument(qpcr);
  assert.equal(qs.paradigm, "column");
  const ev = evaluateSheet(qs);
  assert.ok(ev.analysis.difference > 2.5); // ~4-fold upregulation

  const nd = "Sample Name,Nucleic Acid(ng/uL),A260/A280,Group\nRNA1,142.5,2.04,WT\nRNA2,138.2,2.01,WT\nRNA3,95.4,1.98,KO\nRNA4,102.1,1.95,KO";
  assert.equal(detectInstrument(nd), "nanodrop");
  const ns = parseInstrument(nd);
  assert.equal(ns.data.rows.length, 4);
});
