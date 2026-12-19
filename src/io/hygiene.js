// Wet-Lab Poka-Yoke Hygiene Engine:
// - Non-destructive stripping of BOM, NBSP, trailing whitespace & Excel overshoot blanks
// - Trimming collision detection ("D01" vs "D01 ")
// - Instrument & assay sentinel flags (BLQ, OVRFLW, ND, NA, Undetermined) kept visible & never turned into 0
// - European decimal comma vs US thousands separator scoring
// - Excel date-mangled gene symbol detector (Ziemann / Abeysooriya PLOS Comp Biol 2021)
// - Shared/repeated wide headers & replicate subcolumn grouping + paradigm auto-scoring
import { csvParseRows, tsvParseRows } from "d3-dsv";

const MISSING_RE = /^(na|n\/a|nan|null|blank|empty|skipped|-|—|\.)$/i;
const BLQ_RE = /^(nd|blq|bloq|<lloq|<lod|undetermined|bdl|<\s*\d+(?:[.,]\d+)?)$/i;
const OVRFLW_RE = /^(ovrflw|over|overflow|sat|>uloq|>\s*\d+(?:[.,]\d+)?)$/i;

// Common Excel-mangled gene symbols -> HGNC suggestions (non-destructive; user confirms!)
const EXCEL_DATE_GENE_MAP = {
  "1-mar": "MARCHF1 (formerly MARCH1)",
  "2-mar": "MARCHF2 (formerly MARCH2)",
  "3-mar": "MARCHF3 (formerly MARCH3)",
  "4-mar": "MARCHF4",
  "5-mar": "MARCHF5",
  "6-mar": "MARCHF6",
  "7-mar": "MARCHF7",
  "8-mar": "MARCHF8",
  "9-mar": "MARCHF9",
  "10-mar": "MARCHF10",
  "11-mar": "MARCHF11",
  "mar-01": "MARCHF1",
  "mar-02": "MARCHF2",
  "mar-03": "MARCHF3",
  "1-sep": "SEPTIN1",
  "2-sep": "SEPTIN2 (formerly SEPT2)",
  "3-sep": "SEPTIN3",
  "4-sep": "SEPTIN4",
  "5-sep": "SEPTIN5",
  "6-sep": "SEPTIN6",
  "7-sep": "SEPTIN7",
  "8-sep": "SEPTIN8",
  "9-sep": "SEPTIN9",
  "10-sep": "SEPTIN10",
  "11-sep": "SEPTIN11",
  "12-sep": "SEPTIN12",
  "14-sep": "SEPTIN14",
  "15-sep": "SELENOF (formerly SEP15)",
  "sep-01": "SEPTIN1",
  "sep-02": "SEPTIN2",
  "sep-07": "SEPTIN7",
  "1-dec": "DELEC1 (DEC1)",
  "4-oct": "POU5F1 (OCT4)",
};

const GENE_DATE_RE = /^(?:([1-9]|[12]\d|3[01])-(mar|sep|oct|dec|feb|aug)|(mar|sep|oct|dec|feb|aug)-0?([1-9]|[12]\d|3[01]))$/i;
const RIKEN_SCI_RE = /^\d+\.\d+E\+\d{2}$/i;

export function classifyCellValue(raw, decimalMode = "dot") {
  const s = String(raw ?? "").replace(/[\u00A0\u200B]/g, " ").trim();
  if (s === "") return { kind: "empty", value: null, flag: null, rawText: raw };
  if (BLQ_RE.test(s)) return { kind: "flag", value: null, flag: "BLQ", rawText: s };
  if (OVRFLW_RE.test(s)) return { kind: "flag", value: null, flag: "OVRFLW", rawText: s };
  if (MISSING_RE.test(s)) return { kind: "flag", value: null, flag: "NA", rawText: s };

  let hadPercent = false;
  let numStr = s;
  if (numStr.endsWith("%")) {
    hadPercent = true;
    numStr = numStr.slice(0, -1).trim();
  }
  if (decimalMode === "comma") {
    // European: strip dot thousands separators, replace decimal comma with dot
    if (/^[+-]?\d{1,3}(\.\d{3})*,\d+$/.test(numStr)) {
      numStr = numStr.replace(/\./g, "").replace(",", ".");
    } else if (/^[+-]?\d+,\d+$/.test(numStr)) {
      numStr = numStr.replace(",", ".");
    }
  } else {
    // US dot decimal: strip thousands commas
    if (/^[+-]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(numStr)) {
      numStr = numStr.replace(/,/g, "");
    }
  }
  if (/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(numStr)) {
    const val = Number(numStr);
    if (Number.isFinite(val)) {
      return { kind: "number", value: val, flag: null, hadPercent, rawText: s };
    }
  }
  return { kind: "text", value: null, flag: null, rawText: s };
}

export function detectDecimalMode(rows) {
  let commaScore = 0;
  let dotScore = 0;
  for (const row of rows) {
    for (const cell of row) {
      const s = String(cell ?? "").trim().replace(/%$/, "").trim();
      if (/^[+-]?\d+,\d{1,2}$/.test(s) || /^[+-]?\d{1,3}(\.\d{3})+,\d+$/.test(s)) {
        commaScore += 2;
      } else if (/^[+-]?\d+\.\d+$/.test(s) || /^[+-]?\d{1,3}(,\d{3})+\.\d+$/.test(s)) {
        dotScore += 2;
      }
    }
  }
  return commaScore > dotScore ? "comma" : "dot";
}

function splitMatrix(rawText) {
  const cleaned = String(rawText ?? "").replace(/^\uFEFF/, "").replace(/\r\n|\r/g, "\n");
  const firstLine = cleaned.split("\n", 1)[0] || "";
  const isTsv = firstLine.includes("\t");
  const isSemi = !isTsv && firstLine.includes(";") && !firstLine.includes(",");
  let matrix;
  if (isTsv) matrix = tsvParseRows(cleaned);
  else if (isSemi) matrix = cleaned.split("\n").map((l) => l.split(";").map((c) => c.replace(/^"|"$/g, "")));
  else matrix = csvParseRows(cleaned);
  return { matrix, delimiter: isTsv ? "\t" : isSemi ? ";" : "," };
}

export function detectGeneDateMangling(matrix) {
  const warnings = [];
  if (!matrix.length) return warnings;
  const maxCols = Math.max(...matrix.map((r) => r.length));
  for (let c = 0; c < maxCols; c++) {
    const tokens = [];
    for (let r = 0; r < matrix.length; r++) {
      const v = String(matrix[r][c] ?? "").trim();
      if (v) tokens.push({ row: r + 1, value: v });
    }
    if (!tokens.length) continue;
    // Flag only in text/ID/label columns (not pure numeric/time columns)
    const numericCount = tokens.filter((t) => /^-?\d+(?:[.,]\d+)?$/.test(t.value)).length;
    if (numericCount > tokens.length * 0.5) continue;
    for (const t of tokens) {
      const low = t.value.toLowerCase();
      if (GENE_DATE_RE.test(t.value) || EXCEL_DATE_GENE_MAP[low]) {
        warnings.push({
          row: t.row,
          col: c + 1,
          value: t.value,
          suggestion: EXCEL_DATE_GENE_MAP[low] || "Possible gene symbol converted to a date by Excel",
        });
      } else if (RIKEN_SCI_RE.test(t.value) && c === 0) {
        warnings.push({
          row: t.row,
          col: c + 1,
          value: t.value,
          suggestion: "Possible Excel scientific-notation conversion of a clone/gene ID",
        });
      }
    }
  }
  return warnings;
}

export function suggestParadigm(matrix) {
  if (matrix.length < 2) return "column";
  const head = matrix[0].map((h) => String(h ?? "").trim().toLowerCase());
  const joined = head.join(" ");
  if (/survival|event|status|censor/.test(joined) && /time|day|week|month/.test(joined)) return "survival";
  if (/conc|dose|log\[|substrate|inhibitor/.test(joined) || head[0] === "x") return "xy";
  if (/roc|biomarker|score|marker/.test(joined) && /case|control|outcome|label/.test(joined)) return "roc";
  if (head.length === 3 && matrix.length >= 3) {
    // 2x2 contingency if rows 1..2 are small non-negative integers in cols 1..2
    const counts = matrix.slice(1).every((r) => r.length >= 3 && /^[0-9]+$/.test(String(r[1]).trim()) && /^[0-9]+$/.test(String(r[2]).trim()));
    if (counts && matrix.length <= 6 && !/id|donor|sample|subject/.test(head[0])) return "contingency";
  }
  return "column";
}

export function sanitizeLabText(rawText, { decimalMode = "auto" } = {}) {
  const { matrix: rawMatrix, delimiter } = splitMatrix(rawText);
  const hygieneLog = [];

  // Trim BOM/NBSP/whitespace & detect trimming collisions within column 0
  let trimmedCount = 0;
  const trimmed = rawMatrix.map((row) =>
    row.map((cell) => {
      const orig = String(cell ?? "");
      const clean = orig.replace(/[\u00A0\u200B]/g, " ").trim();
      if (clean !== orig) trimmedCount++;
      return { raw: orig, clean };
    }),
  );

  // Strip trailing completely empty Excel overshoot rows
  let removedTrailingRows = 0;
  while (trimmed.length > 0 && trimmed[trimmed.length - 1].every((c) => c.clean === "")) {
    trimmed.pop();
    removedTrailingRows++;
  }
  // Strip trailing completely empty columns
  let maxCols = trimmed.reduce((m, r) => Math.max(m, r.length), 0);
  while (maxCols > 0 && trimmed.every((r) => !r[maxCols - 1] || r[maxCols - 1].clean === "")) {
    for (const r of trimmed) r.pop();
    maxCols--;
  }

  const matrix = trimmed.map((r) => r.map((c) => c.clean));
  if (trimmedCount > 0) {
    hygieneLog.push({ kind: "trimmed", count: trimmedCount, message: `Trimmed extra spaces in ${trimmedCount} cell${trimmedCount > 1 ? "s" : ""}.` });
  }
  if (removedTrailingRows > 0) {
    hygieneLog.push({ kind: "trailing_blank", count: removedTrailingRows, message: `Ignored ${removedTrailingRows} blank trailing row${removedTrailingRows > 1 ? "s" : ""} from Excel.` });
  }

  // Detect ID collisions caused by trimming
  const seenByRaw = new Set();
  const seenByClean = new Map();
  const trimCollisions = [];
  for (let i = 1; i < trimmed.length; i++) {
    const cell = trimmed[i][0];
    if (!cell || !cell.clean) continue;
    if (seenByClean.has(cell.clean) && !seenByRaw.has(cell.raw)) {
      trimCollisions.push({ row: i + 1, value: cell.clean });
    }
    seenByRaw.add(cell.raw);
    seenByClean.set(cell.clean, true);
  }
  if (trimCollisions.length > 0) {
    hygieneLog.push({
      kind: "trim_collision",
      count: trimCollisions.length,
      details: trimCollisions,
      message: `Trimming spaces merged "${trimCollisions[0].value}" with a duplicate ID — verify they are the same unit.`,
    });
  }

  const chosenDecimal = decimalMode === "auto" ? detectDecimalMode(matrix.slice(1)) : decimalMode;
  if (chosenDecimal === "comma") {
    hygieneLog.push({
      kind: "comma_decimal",
      count: 1,
      message: "Detected European decimal commas (e.g., 42,8 → 42.8).",
    });
  }

  // Classify assay flags & trailing % symbols across body rows
  const flags = [];
  let percentCount = 0;
  const parsedBody = matrix.slice(1).map((row, rIdx) =>
    row.map((cell, cIdx) => {
      const cls = classifyCellValue(cell, chosenDecimal);
      if (cls.kind === "flag") {
        flags.push({ row: rIdx + 2, col: cIdx + 1, rawText: cls.rawText, flag: cls.flag });
      }
      if (cls.hadPercent) percentCount++;
      return cls;
    }),
  );
  if (flags.length > 0) {
    const summary = flags.slice(0, 3).map((f) => `${f.flag} (row ${f.row})`).join(", ");
    hygieneLog.push({
      kind: "assay_flag",
      count: flags.length,
      details: flags,
      message: `Found ${flags.length} assay/missing flag${flags.length > 1 ? "s" : ""}: ${summary}. Kept visible & excluded from math — never silently turned into 0.`,
    });
  }
  if (percentCount > 0) {
    hygieneLog.push({
      kind: "percent_stripped",
      count: percentCount,
      message: `Stripped % from ${percentCount} numeric cell${percentCount > 1 ? "s" : ""} (suggested unit: %).`,
    });
  }

  // Excel date-mangled gene detection
  const geneWarnings = detectGeneDateMangling(matrix);
  if (geneWarnings.length > 0) {
    hygieneLog.push({
      kind: "gene_date_warning",
      count: geneWarnings.length,
      details: geneWarnings,
      message: `Possible Excel date conversion: ${geneWarnings.slice(0, 3).map((w) => `"${w.value}" → ${w.suggestion}`).join("; ")}.`,
    });
  }

  // Detect shared/repeated wide group headers (Prism / Excel subcolumns)
  const headers = matrix[0] || [];
  const headerCounts = new Map();
  let lastNonEmpty = "";
  let sparseCount = 0;
  const expandedHeaders = headers.map((h) => {
    if (h) {
      lastNonEmpty = h;
      headerCounts.set(h, (headerCounts.get(h) || 0) + 1);
      return h;
    }
    if (lastNonEmpty) {
      sparseCount++;
      return lastNonEmpty;
    }
    return "";
  });
  const hasRepeatedSubcolumns =
    Array.from(headerCounts.values()).some((c) => c > 1) || (sparseCount > 0 && headerCounts.size >= 1);
  if (hasRepeatedSubcolumns) {
    hygieneLog.push({
      kind: "subcolumns_grouped",
      count: expandedHeaders.length,
      details: expandedHeaders,
      message: `Detected replicate subcolumns across ${headerCounts.size} group${headerCounts.size > 1 ? "s" : ""} (${Array.from(headerCounts.keys()).join(", ")}).`,
    });
  }

  return {
    delimiter,
    decimalMode: chosenDecimal,
    suggestedUnit: percentCount > 0 ? "%" : "",
    suggestedParadigm: suggestParadigm(matrix),
    headers,
    expandedHeaders,
    hasRepeatedSubcolumns,
    matrix,
    parsedBody,
    flags,
    geneWarnings,
    trimCollisions,
    hygieneLog,
  };
}
