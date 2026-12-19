import { csvParseRows, tsvParseRows, csvFormatRows } from "d3-dsv";
const header = ["id", "condition", "value"];
export function parse(text) {
  const read = text.includes("\t") ? tsvParseRows : csvParseRows;
  const rows = read(text.replace(/^\uFEFF/, ""));
  if (
    rows[0]?.length === 3 &&
    rows[0].every((v, i) => v.trim().toLowerCase() === header[i])
  )
    rows.shift();
  check(rows);
  return rows;
}
function check(rows) {
  if (
    !Array.isArray(rows) ||
    !rows.length ||
    rows.length > 10000 ||
    rows.some(
      (row) =>
        !Array.isArray(row) ||
        row.length !== 3 ||
        row.some((v) => typeof v !== "string"),
    )
  )
    throw Error(
      "Use 1 to 10,000 rows with three columns each (id, condition, value).",
    );
}
export function example() {
  return {
    version: 1,
    reverse: false,
    title: "Cell viability after 48 hours",
    unit: "%",
    paired: true,
    repeats: false,
    rows: [
      [92, 65],
      [86, 72],
      [95, 54],
      [82, 77],
      [91, 62],
      [88, 49],
      [96, 71],
      [79, 60],
    ].flatMap(([a, b], i) => [
      ["D0" + (i + 1), "Control", String(a)],
      ["D0" + (i + 1), "Treatment", String(b)],
    ]),
  };
}
export function parseProject(text) {
  const {
    version,
    title,
    unit,
    paired,
    repeats,
    reverse = false,
    rows,
  } = JSON.parse(text);
  if (
    version !== 1 ||
    typeof reverse !== "boolean" ||
    typeof title !== "string" ||
    typeof unit !== "string" ||
    typeof paired !== "boolean" ||
    typeof repeats !== "boolean"
  )
    throw Error("Expected a Fieldglass version 1 project.");
  check(rows);
  return { version, title, unit, paired, repeats, reverse, rows };
}
export function csv(project) {
  return csvFormatRows([header, ...project.rows]);
}
