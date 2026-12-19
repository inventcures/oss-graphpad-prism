import test from "node:test";
import assert from "node:assert/strict";
import { analyze } from "./stats.js";

const rows = [
  ["1", "Z", "1"],
  ["2", "Z", "3"],
  ["3", "A", "3"],
  ["4", "A", "5"],
];
function close(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-9, String(actual));
}
test("Welch contrast follows first appearance, t = sqrt(2), df = 2", () => {
  const result = analyze({ rows });
  close(result.difference, 2);
  close(result.df, 2);
  close(result.p, 1 - 1 / Math.sqrt(2));
  close(result.low, 2 - 4.302652729749464 * Math.sqrt(2));
  close(result.high, 2 + 4.302652729749464 * Math.sqrt(2));
});
const matched = [...rows.slice(0, 2), ["2", "A", "6"], ["1", "A", "2"]];
test("shuffled subjects give paired changes 1,3 and Cauchy t = 2", () => {
  const result = analyze({ rows: matched, paired: true });
  close(result.df, 1);
  close(result.p, (2 * Math.atan(0.5)) / Math.PI);
  close(result.high, 2 + 1 / Math.tan(Math.PI / 40));
  assert.deepEqual(
    result.groups[1].points.map((p) => p.id),
    ["1", "2"],
  );
});
test("reject incomplete or conflicting designs and non-decimal inputs", () => {
  for (const input of [
    { rows: [] },
    { rows: matched },
    { rows, paired: true },
    { rows: [...rows, ...rows] },
    { rows: rows.slice(1) },
    { rows: [...rows, ["5", "B", "1"]] },
    { rows: rows.map(([id, name]) => [id, name, "0"]) },
    ...["", "0x2", "NaN", "Infinity", "3 mg"].map((value) => ({
      rows: [...rows, ["5", "A", value]],
    })),
  ])
    assert.throws(() => analyze(input), Error);
  assert.deepEqual(
    analyze({ rows: [...rows, ...rows], repeats: true }),
    analyze({ rows }),
  );
});
