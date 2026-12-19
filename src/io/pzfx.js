// Pure-JS GraphPad Prism .pzfx XML parser & exporter (works identically in Browser, Node CLI, & MCP).
import { createSheet } from "../workbook/model.js";

function unescapeXml(s) {
  return String(s ?? "")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'")
    .replaceAll("&amp;", "&");
}

function escapeXml(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function getAttr(tagAttrs, name) {
  const re = new RegExp(`${name}\\s*=\\s*"([^"]*)"`, "i");
  const m = re.exec(tagAttrs || "");
  return m ? unescapeXml(m[1]) : null;
}

function extractBlocks(xml, tagName) {
  const re = new RegExp(`<${tagName}(\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, "gi");
  const out = [];
  let m;
  while ((m = re.exec(xml)) !== null) {
    out.push({ attrs: m[1] || "", body: m[2] });
  }
  return out;
}

function extractValues(subcolumnXml) {
  const re = /<d(\s[^>]*)?>([\s\S]*?)<\/d>|<d(\s[^>]*)?\/>/gi;
  const out = [];
  let m;
  while ((m = re.exec(subcolumnXml)) !== null) {
    const attrs = m[1] || m[3] || "";
    const text = (m[2] || "").trim();
    const excluded = getAttr(attrs, "Excluded") === "1";
    out.push({ raw: unescapeXml(text), excluded });
  }
  return out;
}

function extractTitle(blockXml, fallback = "") {
  const titles = extractBlocks(blockXml, "Title");
  return titles.length ? unescapeXml(titles[0].body.replace(/<[^>]+>/g, "").trim()) : fallback;
}

export function parsePzfx(xmlText) {
  const xml = String(xmlText ?? "");
  if (!/<GraphPadPrismFile/i.test(xml) && !/<Table\b/i.test(xml)) {
    throw Error("Not a valid GraphPad Prism .pzfx XML file.");
  }
  const tables = extractBlocks(xml, "Table");
  if (!tables.length) throw Error("No <Table> entries found in .pzfx file.");

  const sheets = [];
  for (let tIdx = 0; tIdx < tables.length; tIdx++) {
    const { attrs, body } = tables[tIdx];
    const tableType = (getAttr(attrs, "TableType") || "OneWay").toLowerCase();
    const title = extractTitle(body, `Prism Table ${tIdx + 1}`);
    const xCols = extractBlocks(body, "XColumn");
    const yCols = extractBlocks(body, "YColumn");
    const rowTitleBlocks = extractBlocks(body, "RowTitlesColumn");
    const rowTitles = rowTitleBlocks.length
      ? extractBlocks(rowTitleBlocks[0].body, "Subcolumn").flatMap((sc) => extractValues(sc.body)).map((v) => v.raw)
      : [];

    if (tableType === "xy" && xCols.length && yCols.length) {
      const xVals = extractBlocks(xCols[0].body, "Subcolumn")
        .flatMap((sc) => extractValues(sc.body))
        .map((v) => Number(v.raw));
      const xLabel = extractTitle(xCols[0].body, "X");
      const series = yCols.map((yc, sIdx) => {
        const sName = extractTitle(yc.body, `Series ${sIdx + 1}`);
        const subcols = extractBlocks(yc.body, "Subcolumn");
        const pts = [];
        subcols.forEach((sc, rIdx) => {
          const vals = extractValues(sc.body);
          vals.forEach((v, i) => {
            const num = Number(v.raw);
            if (v.raw !== "" && Number.isFinite(num) && Number.isFinite(xVals[i])) {
              pts.push({ x: xVals[i], y: num, id: `${sName}_${i}_${rIdx}`, excluded: v.excluded });
            }
          });
        });
        return { name: sName, points: pts };
      });
      const excludedKeys = [];
      series.forEach((s) => {
        s.points.forEach((pt, idx) => {
          if (pt.excluded) excludedKeys.push(`${s.name}|${idx}`);
        });
      });
      sheets.push(
        createSheet({
          name: title.slice(0, 28),
          paradigm: "xy",
          title,
          xLabel,
          sourceKind: "pzfx",
          config: { model: "4pl-inhibitor" },
          excludedKeys,
          data: { series, unknowns: [] },
        }),
      );
    } else if (tableType === "survival" && xCols.length && yCols.length) {
      const times = extractBlocks(xCols[0].body, "Subcolumn")
        .flatMap((sc) => extractValues(sc.body))
        .map((v) => Number(v.raw));
      const rows = [];
      yCols.forEach((yc, sIdx) => {
        const gName = extractTitle(yc.body, `Group ${sIdx + 1}`);
        const vals = extractBlocks(yc.body, "Subcolumn").flatMap((sc) => extractValues(sc.body));
        vals.forEach((v, i) => {
          if (v.raw !== "" && Number.isFinite(times[i])) {
            rows.push({ group: gName, time: times[i], event: Number(v.raw) ? 1 : 0 });
          }
        });
      });
      sheets.push(
        createSheet({
          name: title.slice(0, 28),
          paradigm: "survival",
          title,
          xLabel: extractTitle(xCols[0].body, "Time"),
          sourceKind: "pzfx",
          data: { rows },
        }),
      );
    } else if (tableType === "contingency" && yCols.length >= 2) {
      const colLabels = yCols.map((yc, i) => extractTitle(yc.body, `Col ${i + 1}`));
      const colData = yCols.map((yc) =>
        extractBlocks(yc.body, "Subcolumn").flatMap((sc) => extractValues(sc.body)).map((v) => Number(v.raw) || 0),
      );
      const nRows = Math.max(...colData.map((c) => c.length));
      const rowLabels = Array.from({ length: nRows }, (_, i) => rowTitles[i] || `Row ${i + 1}`);
      const matrix = Array.from({ length: nRows }, (_, i) => colData.map((c) => c[i] ?? 0));
      sheets.push(
        createSheet({
          name: title.slice(0, 28),
          paradigm: "contingency",
          title,
          sourceKind: "pzfx",
          data: { rowLabels, colLabels, matrix },
        }),
      );
    } else if (tableType === "twoway" && yCols.length >= 2) {
      const colLabels = yCols.map((yc, i) => extractTitle(yc.body, `Factor B ${i + 1}`));
      const rows = [];
      yCols.forEach((yc, j) => {
        const subcols = extractBlocks(yc.body, "Subcolumn");
        subcols.forEach((sc) => {
          const vals = extractValues(sc.body);
          vals.forEach((v, i) => {
            if (v.raw !== "" && Number.isFinite(Number(v.raw))) {
              rows.push({
                row: rowTitles[i] || `Row ${i + 1}`,
                col: colLabels[j],
                value: Number(v.raw),
              });
            }
          });
        });
      });
      sheets.push(
        createSheet({
          name: title.slice(0, 28),
          paradigm: "grouped",
          title,
          sourceKind: "pzfx",
          data: { rows },
        }),
      );
    } else {
      // OneWay / Column default
      const rows = [];
      const excludedKeys = [];
      yCols.forEach((yc, j) => {
        const gName = extractTitle(yc.body, `Group ${j + 1}`);
        const subcols = extractBlocks(yc.body, "Subcolumn");
        let repCounter = 1;
        subcols.forEach((sc) => {
          extractValues(sc.body).forEach((v) => {
            if (v.raw !== "" && Number.isFinite(Number(v.raw))) {
              const id = `S${j + 1}_${repCounter++}`;
              const rowIdx = rows.length;
              rows.push([id, gName, v.raw]);
              if (v.excluded) excludedKeys.push(`${id}|${gName}|${rowIdx}`);
            }
          });
        });
      });
      sheets.push(
        createSheet({
          name: title.slice(0, 28),
          paradigm: "column",
          title,
          sourceKind: "pzfx",
          excludedKeys,
          data: { rows },
        }),
      );
    }
  }
  return sheets;
}

export function exportPzfx(sheet) {
  const title = escapeXml(sheet.title || sheet.name || "Fieldglass Export");
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<GraphPadPrismFile PrismXMLVersion="5.00">',
    '<Created><OriginalVersion CreatedByProgram="Fieldglass Studio" CreatedByVersion="1.0"/></Created>',
  ];

  if (sheet.paradigm === "xy") {
    const series = sheet.data?.series || [];
    const xs = Array.from(
      new Set(series.flatMap((s) => (s.points || []).map((p) => p.x))),
    ).sort((a, b) => a - b);
    const maxReps = Math.max(
      1,
      ...series.map((s) =>
        Math.max(
          1,
          ...xs.map((x) => (s.points || []).filter((p) => p.x === x).length),
        ),
      ),
    );
    lines.push(`<Table ID="Table0" XFormat="numbers" YFormat="replicates" Replicates="${maxReps}" TableType="XY">`);
    lines.push(`<Title>${title}</Title>`);
    lines.push(`<XColumn Width="100" Decimals="3"><Title>${escapeXml(sheet.xLabel || "X")}</Title><Subcolumn>`);
    for (const x of xs) lines.push(`<d>${escapeXml(x)}</d>`);
    lines.push("</Subcolumn></XColumn>");
    for (const s of series) {
      lines.push(`<YColumn Width="100" Decimals="3"><Title>${escapeXml(s.name)}</Title>`);
      for (let r = 0; r < maxReps; r++) {
        lines.push("<Subcolumn>");
        for (const x of xs) {
          const matches = (s.points || []).filter((p) => p.x === x);
          const pt = matches[r];
          if (pt !== undefined) {
            lines.push(`<d${pt.excluded ? ' Excluded="1"' : ""}>${escapeXml(pt.y)}</d>`);
          } else {
            lines.push("<d/>");
          }
        }
        lines.push("</Subcolumn>");
      }
      lines.push("</YColumn>");
    }
    lines.push("</Table>");
  } else if (sheet.paradigm === "survival") {
    const rows = sheet.data?.rows || [];
    const groups = Array.from(new Set(rows.map((r) => r.group)));
    lines.push('<Table ID="Table0" XFormat="numbers" YFormat="survival" TableType="Survival">');
    lines.push(`<Title>${title}</Title>`);
    lines.push(`<XColumn Width="100" Decimals="1"><Title>${escapeXml(sheet.xLabel || "Time")}</Title><Subcolumn>`);
    for (const r of rows) lines.push(`<d>${escapeXml(r.time)}</d>`);
    lines.push("</Subcolumn></XColumn>");
    for (const g of groups) {
      lines.push(`<YColumn Width="100" Decimals="0"><Title>${escapeXml(g)}</Title><Subcolumn>`);
      for (const r of rows) lines.push(r.group === g ? `<d>${r.event ? 1 : 0}</d>` : "<d/>");
      lines.push("</Subcolumn></YColumn>");
    }
    lines.push("</Table>");
  } else if (sheet.paradigm === "contingency") {
    const { rowLabels = [], colLabels = [], matrix = [] } = sheet.data || {};
    lines.push('<Table ID="Table0" XFormat="none" YFormat="replicates" Replicates="1" TableType="Contingency">');
    lines.push(`<Title>${title}</Title>`);
    lines.push('<RowTitlesColumn Width="120"><Subcolumn>');
    for (const rl of rowLabels) lines.push(`<d>${escapeXml(rl)}</d>`);
    lines.push("</Subcolumn></RowTitlesColumn>");
    colLabels.forEach((cl, j) => {
      lines.push(`<YColumn Width="100" Decimals="0"><Title>${escapeXml(cl)}</Title><Subcolumn>`);
      matrix.forEach((row) => lines.push(`<d>${escapeXml(row[j] ?? 0)}</d>`));
      lines.push("</Subcolumn></YColumn>");
    });
    lines.push("</Table>");
  } else {
    // Column (OneWay) export
    const rows = sheet.data?.rows || [];
    const groups = Array.from(new Set(rows.map((r) => String(r[1]))));
    const excl = new Set(sheet.excludedKeys || []);
    lines.push('<Table ID="Table0" XFormat="none" YFormat="replicates" Replicates="1" TableType="OneWay">');
    lines.push(`<Title>${title}</Title>`);
    for (const g of groups) {
      lines.push(`<YColumn Width="100" Decimals="3"><Title>${escapeXml(g)}</Title><Subcolumn>`);
      rows.forEach((r, idx) => {
        if (String(r[1]) === g) {
          const isEx = excl.has(`${r[0]}|${r[1]}|${idx}`) || excl.has(`${r[0]}|${r[1]}`);
          lines.push(`<d${isEx ? ' Excluded="1"' : ""}>${escapeXml(r[2])}</d>`);
        }
      });
      lines.push("</Subcolumn></YColumn>");
    }
    lines.push("</Table>");
  }

  lines.push("</GraphPadPrismFile>");
  return lines.join("\n");
}
