import test from "node:test";
import assert from "node:assert/strict";
import {
  parse,
  parseProject,
  example,
  importRows,
  pairedRows,
} from "./data.js";
test("visible headers, literal tabs inside quoted CSV and malformed records", () => {
  assert.deepEqual(parse('Unit ID,Condition,Value\r\n01,"A,B",4'), [
    ["01", "A,B", "4"],
  ]);
  for (const data of ['"1"xB,1', '1,A,"4', "1, A ,4", '1,"A\nB",4'])
    assert.throws(() => parse(data));
});
test("wide pairing aligns by ID, rejects incomplete matches, and never invents a header", () => {
  const rows = importRows("ID,Before,After\nx,0,23\ny,1,42", { paired: true });
  assert.deepEqual(rows, [
    ["x", "Before", "0"],
    ["x", "After", "23"],
    ["y", "Before", "1"],
    ["y", "After", "42"],
  ]);
  assert.deepEqual(pairedRows([rows[0], rows[2], rows[3], rows[1]]), [
    [0, 3],
    [1, 2],
  ]);
  assert.throws(
    () => importRows("x,0,23\ny,1,42", { paired: true }),
    /format/i,
  );
  assert.throws(() => importRows("A,B\n1,\n2,4", { paired: true }), /missing/i);
  assert.equal(importRows("A,B\n1,\n2,4", { paired: false }).length, 3);
  assert.equal(
    importRows("x,0,23\ny,1,42", { paired: false, format: "long" }).length,
    2,
  );
});
test("project lineage persists", () =>
  assert.equal(parseProject(JSON.stringify(example())).synthetic, true));
import { analyze } from "./stats.js";
test("invalid IDs do not merge across typed and imported data", () => {
  const demo = example();
  demo.rows[0][0] += " ";
  assert.throws(() => analyze(demo), /spaces/);
});
