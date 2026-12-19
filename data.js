import { csvParseRows, tsvParseRows, csvFormatRows } from "d3-dsv";
const header = ["id", "condition", "value"];
export const limit = 10000;
const idLabel = /^(unit[ _-]?)?id$|^donor$|^subject$|^sample$/i;
const unsafe = /[\u0000-\u001f\u007f]/;
function fields(text) {
  const source = text.replace(/^\uFEFF/, "").replace(/(?:\r?\n)+$/, "");
  if (!source) throw Error("Paste measurements or choose a file.");
  if (source.length > 4000000)
    throw Error("Choose a file smaller than 4 million characters.");
  const delimiter = source.split(/[\r\n]/, 1)[0].includes("\t") ? "\t" : ",";
  // D3 accepts malformed closing quotes. Check field boundaries before decoding.
  const token = new RegExp(
    '(?:"(?:[^"\\r\\n]|"")*"|[^"' +
      delimiter +
      "\\r\\n]*)(?:" +
      delimiter +
      "|$)",
    "y",
  );
  const lines = source.split(/\r\n|\r|\n/);
  if (lines.length > limit + 1) throw Error("Use at most 10,000 readings.");
  lines.forEach((line, i) => {
    let pos = 0;
    while (pos < line.length) {
      token.lastIndex = pos;
      if (!token.test(line))
        throw Error(
          "Line " +
            (i + 1) +
            ": check quotes. Each reading must fit on one line.",
        );
      pos = token.lastIndex;
    }
  });
  const rows = (delimiter === "\t" ? tsvParseRows : csvParseRows)(source);
  rows.forEach((row, i) => {
    if (row.some((v) => unsafe.test(v) || v !== v.trim()))
      throw Error(
        "Line " + (i + 1) + ": remove extra spaces or control characters.",
      );
  });
  return rows;
}
function check(rows) {
  if (!Array.isArray(rows) || !rows.length || rows.length > limit)
    throw Error("Use 1 to 10,000 readings.");
  rows.forEach((row, i) => {
    if (
      !Array.isArray(row) ||
      row.length !== 3 ||
      row.some((v) => typeof v !== "string" || unsafe.test(v))
    )
      throw Error("Row " + (i + 1) + ": expected ID, condition and value.");
  });
}
function longHeader(row) {
  return (
    row.length === 3 &&
    idLabel.test(row[0]) &&
    /^(condition|group)$/i.test(row[1]) &&
    /^(value|measurement|outcome)$/i.test(row[2])
  );
}
export function parse(text) {
  const rows = fields(text);
  if (longHeader(rows[0])) rows.shift();
  check(rows);
  return rows;
}
export function importRows(text, { paired, format = "auto" }) {
  const rows = fields(text);
  const headings = rows[0];
  if (format === "long" || (format === "auto" && longHeader(headings))) {
    if (longHeader(headings)) rows.shift();
    check(rows);
    return rows;
  }
  const hasID = headings.length === 3;
  const names = headings.slice(hasID ? 1 : 0);
  if (
    format === "auto" &&
    ((hasID && !idLabel.test(headings[0])) ||
      names.some((n) => Number.isFinite(Number(n))))
  )
    throw Error(
      "Choose a format. Long rows use ID, condition, value. Wide columns need names above the numbers.",
    );
  if (
    names.length !== 2 ||
    names[0] === names[1] ||
    names.some((n) => !n || Number.isFinite(Number(n)))
  )
    throw Error(
      "Add two distinct condition names as column headers, for example Before,After.",
    );
  if (hasID && !paired)
    throw Error(
      "A shared ID column implies a pair. For independent groups, use two value columns or long format with distinct IDs.",
    );
  const output = [];
  rows.slice(1).forEach((row, i) => {
    if (row.length !== headings.length)
      throw Error("Line " + (i + 2) + ": match the number of headers.");
    const values = row.slice(hasID ? 1 : 0);
    if (values.some((v) => v !== "" && !Number.isFinite(Number(v))))
      throw Error(
        "Line " +
          (i + 2) +
          ": enter a number in " +
          names[values.findIndex((v) => !Number.isFinite(Number(v)))] +
          ".",
      );
    if ((paired && values.includes("")) || values.every((v) => !v))
      throw Error(
        "Line " + (i + 2) + ": missing measurement. Check both columns.",
      );
    values.forEach((v, j) => {
      if (v !== "")
        output.push([
          hasID ? row[0] : (paired ? "P" : j ? "B" : "A") + (i + 1),
          names[j],
          v,
        ]);
    });
  });
  check(output);
  // Keep header order even when an independent column starts with an empty cell.
  return paired
    ? output
    : output
        .filter((r) => r[1] === names[0])
        .concat(output.filter((r) => r[1] === names[1]));
}
export function pairedRows(rows) {
  const groups = [...new Set(rows.map((r) => r[1]))];
  if (groups.length !== 2) return null;
  const pairs = new Map();
  for (const [i, [id, name]] of rows.entries()) {
    const pair = pairs.get(id) ?? [null, null];
    const side = groups.indexOf(name);
    if (pair[side] !== null) return null;
    pair[side] = i;
    pairs.set(id, pair);
  }
  return [...pairs.values()].some((p) => p.includes(null))
    ? null
    : [...pairs.values()];
}
export function example() {
  return {
    version: 1,
    synthetic: true,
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
    synthetic = false,
    rows,
  } = JSON.parse(text);
  if (
    version !== 1 ||
    typeof synthetic !== "boolean" ||
    typeof reverse !== "boolean" ||
    typeof title !== "string" ||
    typeof unit !== "string" ||
    typeof paired !== "boolean" ||
    typeof repeats !== "boolean"
  )
    throw Error("Expected a Fieldglass version 1 project.");
  check(rows);
  return { version, title, unit, paired, repeats, reverse, rows, synthetic };
}
export function csv(project) {
  return csvFormatRows([header, ...project.rows]);
}
