import test from "node:test";
import assert from "node:assert/strict";
import { createExampleSheet, createDefaultWorkbook, evaluateSheet } from "../src/workbook/model.js";
import { renderSheetSvg, renderLayoutSvg } from "../src/plot/renderers.js";
import { niceScale, layoutBrackets, relaxLabelY } from "../src/plot/theme.js";
import { stripSvgPrivacy } from "../src/plot/svg.js";

test("niceScale handles constant, tiny, huge, and extreme values safely", () => {
  assert.ok(niceScale([5, 5, 5]).ticks.length >= 2);
  assert.ok(niceScale([-1e308, 1e308]).ticks.length >= 2);
  assert.ok(niceScale([]).ticks.length >= 2);
  const s = niceScale([0.001, 0.009], { includeZero: true });
  assert.equal(s.min, 0);
  assert.ok(s.max >= 0.009);
});

test("layoutBrackets stacks overlapping comparisons onto distinct vertical tiers", () => {
  const xMap = new Map([["A", 100], ["B", 200], ["C", 300]]);
  const placed = layoutBrackets(
    [
      { groupA: "A", groupB: "B", p: 0.02, significant: true },
      { groupA: "B", groupB: "C", p: 0.001, significant: true },
      { groupA: "A", groupB: "C", p: 0.00001, significant: true },
    ],
    xMap,
    100,
    24,
    "stars",
  );
  assert.equal(placed.length, 3);
  const ys = new Set(placed.map((p) => p.y));
  assert.ok(ys.size >= 2);
  assert.ok(placed.some((p) => p.label === "****"));
});

test("relaxLabelY separates colliding end-of-curve labels", () => {
  const out = relaxLabelY([{ y: 100 }, { y: 102 }, { y: 104 }], 20, 10, 300);
  assert.ok(out[1].labelY - out[0].labelY >= 19.9);
  assert.ok(out[2].labelY - out[1].labelY >= 19.9);
});

test("renderSheetSvg produces clean DOM-free SVGs for all 7 examples in Peer and SciComm modes", () => {
  const kinds = ["paired", "superplot", "dose-response", "grouped", "survival", "contingency", "roc"];
  for (const kind of kinds) {
    const sheet = createExampleSheet(kind);
    const ev = evaluateSheet(sheet);
    for (const audience of ["peer", "scicomm"]) {
      const out = renderSheetSvg(sheet, ev, { audience, stripIds: true });
      assert.ok(out.svg.startsWith("<svg"), `${kind}/${audience} missing <svg`);
      assert.ok(out.svg.endsWith("</svg>"), `${kind}/${audience} missing </svg>`);
      assert.ok(!out.svg.includes("data-unit="), `${kind}/${audience} leaked data-unit`);
      assert.ok(!out.svg.includes("<title>"), `${kind}/${audience} leaked <title>`);
      assert.ok(out.heightMm > 0);
      if (audience === "scicomm") {
        assert.ok(out.svg.includes("How to read:"), `${kind} scicomm missing reading guide`);
      }
    }
  }
});

test("CVD filter injects linearRGB matrix for live preview and strips on export", () => {
  const sheet = createExampleSheet("paired");
  const ev = evaluateSheet(sheet);
  const live = renderSheetSvg(sheet, ev, { cvdMode: "deuteranopia", stripIds: false });
  assert.ok(live.svg.includes('color-interpolation-filters="linearRGB"'));
  assert.ok(live.svg.includes('filter="url(#fg-cvd-deuteranopia)"'));
  const clean = stripSvgPrivacy(live.svg);
  assert.ok(!clean.includes("fg-cvd-deuteranopia"));
});

test("renderLayoutSvg composes 3-panel journal figure with synchronized panel labels", () => {
  const wb = createDefaultWorkbook();
  const evMap = new Map(wb.sheets.map((s) => [s.id, evaluateSheet(s)]));
  const out = renderLayoutSvg(wb, wb.layouts[0], evMap, { stripIds: true });
  assert.ok(out.svg.includes('width="183mm"'));
  assert.equal(out.panelCount, 3);
  assert.ok(out.svg.includes(">a<"));
  assert.ok(out.svg.includes(">b<"));
  assert.ok(out.svg.includes(">c<"));
});
