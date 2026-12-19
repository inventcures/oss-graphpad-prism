// Auto-detecting Lab Instrument Importers:
// - 96-well plate reader matrix (A-H x 1-12)
// - qPCR ddCt (Target_Ct, Ref_Ct -> 2^-ddCt fold change with raw audit)
// - NanoDrop / Qubit nucleic acid concentration exports
import { csvParseRows, tsvParseRows } from "d3-dsv";
import { createSheet } from "../workbook/model.js";
import { neumaierMean } from "../stats/comparisons.js";

function parseRowsAuto(text) {
  const clean = String(text ?? "").replace(/^\uFEFF/, "").replace(/\r\n|\r/g, "\n").trim();
  const first = clean.split("\n", 1)[0] || "";
  return first.includes("\t") ? tsvParseRows(clean) : csvParseRows(clean);
}

export function detectInstrument(rawText) {
  const text = String(rawText ?? "");
  const rows = parseRowsAuto(text);
  if (rows.length < 2) return null;
  const headerLow = rows[0].map((h) => String(h ?? "").trim().toLowerCase()).join(" ");

  // 96-well plate grid: header has 1..12, rows start with A..H
  const hasPlateCols =
    rows[0].length >= 13 &&
    String(rows[0][1]).trim() === "1" &&
    String(rows[0][12]).trim() === "12";
  const hasPlateRows =
    rows.length >= 9 &&
    rows.slice(1, 9).every((r, i) => String(r[0] ?? "").trim().toUpperCase() === String.fromCharCode(65 + i));
  if (hasPlateCols && hasPlateRows) return "plate-96";

  // qPCR ddCt table
  if (/target_?ct|target_?cq/.test(headerLow) && /ref_?ct|ref_?cq|housekeep/.test(headerLow)) {
    return "qpcr-ddct";
  }

  // NanoDrop / Qubit
  if (/nanodrop|nucleic acid\s*\(ng\/u?l\)|a260\/a280|260\/280/.test(headerLow)) {
    return "nanodrop";
  }
  if (/qubit|assay conc/.test(headerLow)) {
    return "qubit";
  }

  return null;
}

export function parseInstrument(rawText, kind = detectInstrument(rawText)) {
  const rows = parseRowsAuto(rawText);
  if (kind === "plate-96") {
    // Convert 8x12 plate into XY dilution series across columns 1..12 (rows A..H as replicates)
    const series = [
      {
        name: "Plate Mean (Rows A–H)",
        points: [],
      },
    ];
    for (let c = 1; c <= 12; c++) {
      for (let r = 1; r <= 8; r++) {
        const val = Number(String(rows[r][c] ?? "").trim());
        if (Number.isFinite(val)) {
          series[0].points.push({ x: c, y: val, id: `${String.fromCharCode(64 + r)}${c}` });
        }
      }
    }
    return createSheet({
      name: "96-Well Plate Import",
      paradigm: "xy",
      title: "96-well plate readout across columns 1–12",
      unit: "OD / RFU",
      xLabel: "Plate column",
      sourceKind: "instrument",
      config: { model: "4pl-inhibitor" },
      data: { series, unknowns: [] },
    });
  }

  if (kind === "qpcr-ddct") {
    const head = rows[0].map((h) => h.trim().toLowerCase());
    const iSample = Math.max(0, head.findIndex((h) => /sample|id|well/.test(h)));
    const iCond = Math.max(1, head.findIndex((h) => /cond|group|treat/.test(h)));
    const iTarget = head.findIndex((h) => /target/.test(h));
    const iRef = head.findIndex((h) => /ref|housekeep/.test(h));

    const entries = [];
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      const id = String(r[iSample] ?? `S${i}`).trim();
      const cond = String(r[iCond] ?? "").trim();
      const tCt = Number(String(r[iTarget] ?? "").trim());
      const rCt = Number(String(r[iRef] ?? "").trim());
      if (!cond || !Number.isFinite(tCt) || !Number.isFinite(rCt)) continue;
      entries.push({ id, cond, dCt: tCt - rCt });
    }
    if (!entries.length) throw Error("No valid qPCR Target/Ref Ct rows found.");
    const refCond = entries[0].cond;
    const calMean = neumaierMean(entries.filter((e) => e.cond === refCond).map((e) => e.dCt));
    const outRows = entries.map((e) => [e.id, e.cond, String(Number(Math.pow(2, -(e.dCt - calMean)).toFixed(4)))]);
    return createSheet({
      name: "qPCR 2^-ΔΔCt",
      paradigm: "column",
      title: `Relative expression vs ${refCond} (2^−ΔΔCt)`,
      unit: "fold change",
      sourceKind: "instrument",
      config: { method: "auto" },
      style: { plotType: "dots" },
      hygieneLog: [
        { kind: "qpcr_ddct", count: entries.length, message: `Computed ΔΔCt normalized to ${refCond} (mean ΔCt = ${calMean.toFixed(2)}).` },
      ],
      data: { rows: outRows },
    });
  }

  if (kind === "nanodrop" || kind === "qubit") {
    const head = rows[0].map((h) => h.trim().toLowerCase());
    const iSample = Math.max(0, head.findIndex((h) => /sample|name|id/.test(h)));
    const iConc = head.findIndex((h) => /conc|ng\/u?l|nucleic/.test(h));
    const iCond = head.findIndex((h) => /group|cond|type/.test(h));
    const outRows = [];
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      const id = String(r[iSample] ?? `S${i}`).trim();
      const cond = iCond >= 0 && r[iCond] ? String(r[iCond]).trim() : "Samples";
      const val = Number(String(r[iConc] ?? "").trim());
      if (Number.isFinite(val)) outRows.push([id, cond, String(val)]);
    }
    return createSheet({
      name: kind === "nanodrop" ? "NanoDrop QC" : "Qubit Conc",
      paradigm: "column",
      title: kind === "nanodrop" ? "Nucleic acid concentration (NanoDrop)" : "Fluorescence concentration (Qubit)",
      unit: "ng/µL",
      sourceKind: "instrument",
      style: { plotType: "dots" },
      data: { rows: outRows },
    });
  }

  throw Error("Unrecognized lab instrument format.");
}
