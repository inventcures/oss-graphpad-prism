import test from "node:test";
import assert from "node:assert/strict";
import { createExampleSheet, evaluateSheet } from "../src/workbook/model.js";
import { renderSheetSvg } from "../src/plot/renderers.js";
import { generateNarratives, generateHtmlReport } from "../src/report/narratives.js";
import {
  createTutorState,
  renderSkillMapAscii,
  generateQuestion,
  evaluateAnswer,
} from "../src/socratic/tutor.js";

test("generateNarratives produces honest captions, R scripts, and Python scripts for all 6 paradigms", () => {
  for (const kind of ["paired", "superplot", "dose-response", "grouped", "survival", "contingency", "roc"]) {
    const sheet = createExampleSheet(kind);
    const ev = evaluateSheet(sheet);
    const n = generateNarratives(sheet, ev);
    assert.ok(n.headline.length > 5);
    assert.ok(n.publicText.includes("Synthetic"));
    assert.ok(n.technical.length > 20);
    assert.ok(n.rScript.length > 20);
    assert.ok(n.pythonScript.length > 20);
    const svg = renderSheetSvg(sheet, ev, { stripIds: false }).svg;
    const html = generateHtmlReport(sheet, ev, svg, { stripIds: true });
    assert.ok(html.includes("<!doctype html>"));
    assert.ok(!html.includes("data-unit="));
    assert.ok(!html.includes("<title>D01"));
  }
});

test("Socratic Reviewer generates data-grounded questions, evaluates strictly, and updates ASCII map", () => {
  const sheet = createExampleSheet("superplot");
  const ev = evaluateSheet(sheet);
  let state = createTutorState();
  const map0 = renderSkillMapAscii(state);
  assert.ok(map0.includes("█") && map0.includes("░"));

  const q = generateQuestion(sheet, ev, "design");
  assert.ok(q.prompt.includes("SuperPlot"));
  const wrong = evaluateAnswer(state, q, "b");
  assert.equal(wrong.correct, false);
  assert.ok(wrong.feedback.startsWith("Not quite."));

  const right = evaluateAnswer(wrong.state, q, "a");
  assert.equal(right.correct, true);
  assert.ok(right.state.levels.design >= 2);
  const map1 = renderSkillMapAscii(right.state);
  assert.ok(map1.includes("2/5"));
});
