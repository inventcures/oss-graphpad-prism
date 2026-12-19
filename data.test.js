import test from "node:test";
import assert from "node:assert/strict";
import { parse, example, parseProject } from "./data.js";
test("spreadsheet and quoted CSV import preserve IDs", () => {
  assert.deepEqual(parse('id,condition,value\r\n001,"A,B",3'), [
    ["001", "A,B", "3"],
  ]);
  assert.deepEqual(parse("001\tA\t3"), [["001", "A", "3"]]);
  assert.throws(() => parse("a,b,1,2"));
});
import { report } from "./report.js";
test("captions share the interval and identify percentage points", () => {
  const demo = example();
  assert.deepEqual(parseProject(JSON.stringify(demo)), demo);
  assert.throws(() => parseProject("{}"));
  const { technical, publicText, script } = report(demo);
  for (const text of [technical, publicText]) {
    assert.match(text, /percentage points/);
    assert.match(text, /95%/);
    assert.match(text, /8 pairs/);
  }
  assert.match(script, /t.test\(b, a, paired = TRUE/);
});
test("synthetic example matches independent t density integration", () => {
  const { result } = report(example());
  assert.equal(result.difference, -24.875);
  assert.ok(Math.abs(result.p - 0.00066130122128) < 1e-9);
});
test("reversing the contrast preserves rows, P and the saved direction", () => {
  const original = example();
  const reversed = parseProject(JSON.stringify({ ...original, reverse: true }));
  const a = report(original).result,
    b = report(reversed).result;
  assert.equal(b.difference, -a.difference);
  assert.equal(b.low, -a.high);
  assert.equal(b.p, a.p);
  assert.deepEqual(original.rows, reversed.rows);
});
import { readingCopy } from "./reading.js";
test("reading copy escapes labels and includes paired values and change", () => {
  const project = { ...example(), title: "<script>bad</script>" };
  const html = readingCopy(project, {
    ...report(project),
    svg: { outerHTML: "<svg></svg>" },
  });
  assert.ok(!html.includes("<script>"));
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /D01.*92.*65.*-27/);
});
test("only real technical repeats are counted, and synthetic captions are marked", () => {
  const demo = { ...example(), repeats: true };
  assert.doesNotMatch(report(demo).technical, /averaged/);
  demo.rows.push(demo.rows[0]);
  assert.match(report(demo).technical, /averaged/i);
  assert.match(report(demo).publicText, /synthetic/i);
  assert.doesNotMatch(report(demo).script, /D01/);
});
