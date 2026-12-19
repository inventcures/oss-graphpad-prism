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
function comparison(a, b, paired = false) {
  return {
    paired,
    rows: [
      ...a.map((value, index) => [String(index), "A", String(value)]),
      ...b.map((value, index) => [
        String(paired ? index : index + a.length),
        "B",
        String(value),
      ]),
    ],
  };
}
test("decimal roundoff cannot create variation in constant samples or changes", () => {
  for (const input of [
    comparison(Array(10).fill(0.1), Array(100).fill(0.1)),
    comparison([0, 0, 0], [0.1, 0.1, 0.1], true),
    comparison([0.1, 0.2, 0.3], [0.2, 0.3, 0.4], true),
    comparison([100, 200, 300], [100.1, 200.1, 300.1], true),
  ])
    assert.throws(() => analyze(input), /variation/);
  const result = analyze(comparison([0, 0, 0], [0, 2]));
  close(result.df, 1);
  close(result.p, 0.5);
});
test("a shared baseline cannot create a difference in identically distributed groups", () => {
  const alternating = (n) =>
    Array.from({ length: n }, (_, i) => 1e12 + (i % 2) * 0.01);
  const result = analyze(comparison(alternating(100), alternating(1000)));
  assert.equal(result.difference, 0);
  assert.equal(result.p, 1);
});
test("Welch differences retain fractions below the resolution of the baseline", () => {
  const shifted = (xs) => xs.map((value) => 2 ** 48 + value);
  const result = analyze(comparison(shifted([1, 2, 4]), shifted([2, 4, 8])));
  close(result.difference, 7 / 3);
  close(result.df, 50 / 17);
});
test("rescaling observations cannot overflow or underflow a valid t test", () => {
  for (const scale of [1e200, 1e-200]) {
    const input = comparison([scale, 3 * scale], [3 * scale, 5 * scale]);
    const result = analyze(input);
    close(result.p, 1 - 1 / Math.sqrt(2));
    close(result.low / scale, 2 - 4.302652729749464 * Math.sqrt(2));
    close(result.high / scale, 2 + 4.302652729749464 * Math.sqrt(2));
  }
});
test("outcomes that underflow to zero identify the offending row", () => {
  const input = comparison([1, "-1e-999"], [3, 4]);
  assert.throws(() => analyze(input), /row 2/i);
  assert.doesNotThrow(() => analyze(comparison([1, "0.00e-999"], [3, 4])));
});
test("a collapsed or overflowing interval cannot be published", () => {
  for (const input of [
    comparison([1e20, 1e20], [1, 2]),
    comparison([0, 0], [0, 1e308], true),
  ])
    assert.throws(() => analyze(input), /uncertainty/);
});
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
test("design errors identify the row, ID and condition to inspect", () => {
  assert.throws(
    () => analyze({ rows: matched.slice(0, 3), paired: true }),
    /row 1.*ID 1.*A/i,
  );
  assert.throws(() => analyze({ rows: matched }), /row 3.*ID 2/i);
  assert.throws(() => analyze({ rows: [...rows, rows[0]] }), /row 5.*ID 1.*Z/i);
  assert.throws(
    () => analyze({ rows: [...rows, ["5", "Unexpected", "1"]] }),
    /row 5.*Unexpected/i,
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
