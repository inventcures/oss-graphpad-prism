// DOM-free publication-grade SVG renderers for all 6 Table Paradigms + Multi-Panel Figure Composer.
import { h, renderVNode, fitText, stripSvgPrivacy } from "./svg.js";
import {
  INK,
  MUTED,
  GRID,
  SPINE,
  PALETTES,
  SHAPES,
  DASHES,
  JOURNAL_PRESETS,
  cvdFilterDefs,
  fmtNum,
  fmtP,
  resolveLabel,
  niceScale,
  drawShape,
  layoutBrackets,
  relaxLabelY,
  buildChromeHeader,
  buildChromeFooter,
} from "./theme.js";

const FONT = "Arial, Helvetica, sans-serif";

function beeswarmOffsets(points, yFn, maxRadius = 38) {
  if (!points.length) return [];
  const gap = points.length > 40 ? 9 : 12;
  const bins = new Map();
  let widest = 1;
  const positioned = points.map((pt) => {
    const py = yFn(pt.value);
    const bin = Math.floor(py / gap);
    const neighbors = [bin - 1, bin, bin + 1].flatMap((k) => bins.get(k) || []);
    const occupied = new Set(neighbors.filter((o) => Math.abs(o.py - py) < gap).map((o) => o.off));
    let off = 0;
    while (occupied.has(off)) off = off <= 0 ? 1 - off : -off;
    if (!bins.has(bin)) bins.set(bin, []);
    bins.get(bin).push({ py, off });
    if (Math.abs(off) > widest) widest = Math.abs(off);
    return { ...pt, py, off };
  });
  const step = Math.min(gap * 0.95, maxRadius / Math.max(1, widest));
  return positioned.map((p) => ({ ...p, dx: p.off * step }));
}

function gaussianKde(values, grid) {
  const n = values.length;
  if (n < 2) return grid.map(() => 0);
  const mean = values.reduce((a, b) => a + b, 0) / n;
  const variance = values.reduce((a, v) => a + Math.pow(v - mean, 2), 0) / (n - 1);
  const sd = Math.sqrt(variance) || 1;
  const hBw = Math.max(1e-6, 1.06 * sd * Math.pow(n, -0.2));
  const c = 1 / (n * hBw * Math.sqrt(2 * Math.PI));
  return grid.map((x) => {
    let s = 0;
    for (let i = 0; i < n; i++) {
      const u = (x - values[i]) / hBw;
      s += Math.exp(-0.5 * u * u);
    }
    return c * s;
  });
}

function renderYAxis(scale, xLeft, xRight, yTop, yBot, { label = "", zeroDash = false } = {}) {
  const yFn = (v) => yBot - ((v - scale.min) / (scale.max - scale.min || 1)) * (yBot - yTop);
  const nodes = [];
  for (const t of scale.ticks) {
    const py = yFn(t);
    const isZero = t === 0 && zeroDash;
    nodes.push(
      h("line", {
        x1: xLeft,
        y1: py,
        x2: xRight,
        y2: py,
        stroke: isZero ? MUTED : GRID,
        "stroke-width": isZero ? 1.2 : 0.8,
        ...(isZero ? { "stroke-dasharray": "4 3" } : {}),
      }),
    );
    nodes.push(
      h("line", { x1: xLeft - 5, y1: py, x2: xLeft, y2: py, stroke: SPINE, "stroke-width": 1 }),
    );
    nodes.push(
      h(
        "text",
        { x: xLeft - 9, y: py + 3.5, "text-anchor": "end", "font-size": 10.5, fill: MUTED },
        fmtNum(t, 6),
      ),
    );
  }
  nodes.push(h("line", { x1: xLeft, y1: yTop, x2: xLeft, y2: yBot, stroke: SPINE, "stroke-width": 1.1 }));
  if (label) {
    nodes.push(
      h("text", { x: xLeft - 5, y: yTop - 11, "text-anchor": "start", "font-size": 11.5, "font-weight": 600, fill: INK }, label),
    );
  }
  return { nodes, yFn };
}

function drawErrorWhisker(x, centerVal, loVal, hiVal, yFn, color, capW = 8) {
  const yc = yFn(centerVal);
  const yLo = yFn(loVal);
  const yHi = yFn(hiVal);
  return h("g", {}, [
    h("line", { x1: x, y1: yLo, x2: x, y2: yHi, stroke: color, "stroke-width": 2.2 }),
    h("line", { x1: x - capW, y1: yLo, x2: x + capW, y2: yLo, stroke: color, "stroke-width": 2 }),
    h("line", { x1: x - capW, y1: yHi, x2: x + capW, y2: yHi, stroke: color, "stroke-width": 2 }),
    h("line", { x1: x - 12, y1: yc, x2: x + 12, y2: yc, stroke: color, "stroke-width": 3.2 }),
  ]);
}

function getBounds(desc, errType) {
  if (!desc) return [0, 0, 0];
  if (errType === "sd") return [desc.mean, desc.mean - desc.sd, desc.mean + desc.sd];
  if (errType === "sem") return [desc.mean, desc.mean - desc.sem, desc.mean + desc.sem];
  if (errType === "iqr") return [desc.median, desc.q1, desc.q3];
  const lo = Number.isFinite(desc.ci95Low) ? desc.ci95Low : desc.mean;
  const hi = Number.isFinite(desc.ci95High) ? desc.ci95High : desc.mean;
  return [desc.mean, lo, hi];
}

function drawBrackets(placed) {
  const nodes = [];
  for (const b of placed) {
    const leg = 6;
    nodes.push(
      h("path", {
        d: `M ${b.x1} ${b.y + leg} L ${b.x1} ${b.y} L ${b.x2} ${b.y} L ${b.x2} ${b.y + leg}`,
        fill: "none",
        stroke: SPINE,
        "stroke-width": 1.1,
      }),
    );
    nodes.push(
      h(
        "text",
        {
          x: 0.5 * (b.x1 + b.x2),
          y: b.y - 4,
          "text-anchor": "middle",
          "font-size": 10,
          "font-weight": b.significant ? 700 : 400,
          fill: b.significant ? INK : MUTED,
        },
        b.label,
      ),
    );
  }
  return nodes;
}

// --- COLUMN RENDERER (Estimation Gardner-Altman & Cumming, Dots+CI, Raincloud, SuperPlot) ---
function renderColumnSvg(sheet, analysis, rawGroups, opts) {
  const { audience, cvdMode, panelLabel, widthMm } = opts;
  const palette = PALETTES[sheet.style?.palette] || PALETTES.fieldglass;
  const plotType = sheet.style?.plotType || "estimation";
  const errType = sheet.style?.errorBar || "ci95";
  const groups = analysis?.groups || rawGroups || [];
  const k = groups.length;
  const isEst = plotType === "estimation" && analysis && k === 2;
  const W = 760;

  const effectUnit = (sheet.unit || "").trim() === "%" ? "percentage points" : (sheet.unit || "").trim();
  const unitLabel = sheet.unit || "Outcome";
  const gNames = groups.map((g) => resolveLabel(g.name, sheet, audience));
  const defaultHeadline =
    analysis && k === 2 && Number.isFinite(analysis.difference)
      ? `${gNames[1]} averaged ${fmtNum(Math.abs(analysis.difference))} ${effectUnit} ${analysis.difference >= 0 ? "higher" : "lower"} than ${gNames[0]}`
      : `${sheet.title || "Group comparison"}`;
  const defaultSubtitle = analysis
    ? `${unitLabel}${effectUnit ? "" : ""} · ${groups.map((g, i) => `${gNames[i]} n=${g.points.length}`).join(", ")} · ${errType === "ci95" ? "95% CI" : errType.toUpperCase()}`
    : `${groups.length} groups (raw observations shown)`;

  const header = buildChromeHeader({
    width: W,
    sheet,
    audience,
    panelLabel,
    defaultHeadline,
    defaultSubtitle,
  });

  const yTop = header.topOffset + (plotType !== "estimation" && analysis?.comparisons?.length ? 76 : 38);
  const yBot = yTop + 230;
  const body = [];
  let svgH = yBot + 62;

  if (!k) {
    body.push(h("text", { x: W / 2, y: yTop + 100, "text-anchor": "middle", "font-size": 14, fill: MUTED }, "Add measurements to preview your figure."));
  } else if (isEst) {
    // Classic 2-group Gardner-Altman Estimation Plot
    const paired = Boolean(analysis.paired);
    const rawVals = groups.flatMap((g) => [
      ...g.points.map((p) => p.value),
      ...(g.excludedPoints || []).map((p) => p.value),
    ]);
    const rawScale = niceScale(rawVals, { pad: 0.1 });
    const yAx = renderYAxis(rawScale, 72, 428, yTop, yBot, { label: unitLabel });
    body.push(...yAx.nodes);
    body.push(h("line", { x1: 454, y1: yTop - 12, x2: 454, y2: yBot + 40, stroke: GRID, "stroke-width": 1.2 }));
    body.push(
      h(
        "text",
        { x: 476, y: yTop - 18, "font-size": 11.5, "font-weight": 600, fill: INK },
        `${paired ? "Change" : "Mean difference"}${effectUnit ? ` (${effectUnit})` : ""}`,
      ),
    );
    const centers = [168, 336];
    const sets = groups.map((g, i) => beeswarmOffsets(g.points, yAx.yFn, 40).map((p) => ({ ...p, px: centers[i] + p.dx })));
    const changes = [];
    if (paired) {
      const m1 = new Map(sets[1].map((p) => [p.id, p]));
      for (const p of sets[0]) {
        const q = m1.get(p.id);
        if (q) {
          changes.push({ id: p.id, value: q.value - p.value });
          body.push(
            h("line", { x1: p.px, y1: p.py, x2: q.px, y2: q.py, stroke: "#94a3b8", "stroke-width": 1.3, "data-unit": p.id }),
          );
        }
      }
    }
    groups.forEach((g, i) => {
      const col = palette[i % palette.length];
      const shape = SHAPES[i % SHAPES.length];
      const x = centers[i];
      for (const p of sets[i]) {
        body.push(
          drawShape(
            shape,
            p.px,
            p.py,
            5.2,
            { fill: col, stroke: "white", "stroke-width": 1.2, "data-unit": p.id, "data-group": g.name },
            `${p.id} · ${g.name} · ${fmtNum(p.value)} ${sheet.unit || ""}`,
          ),
        );
      }
      // Excluded points rendered as faint ghosted hollow X
      for (const ep of g.excludedPoints || []) {
        const py = yAx.yFn(ep.value);
        body.push(
          h("g", { opacity: 0.45, "data-unit": ep.id }, [
            h("line", { x1: x - 4, y1: py - 4, x2: x + 4, y2: py + 4, stroke: MUTED, "stroke-width": 1.6 }),
            h("line", { x1: x + 4, y1: py - 4, x2: x - 4, y2: py + 4, stroke: MUTED, "stroke-width": 1.6 }),
            h("title", {}, `${ep.id} (Excluded) · ${fmtNum(ep.value)}`),
          ]),
        );
      }
      const mx = x + (i ? 58 : -58);
      body.push(h("line", { x1: mx - 10, y1: yAx.yFn(g.mean), x2: mx + 10, y2: yAx.yFn(g.mean), stroke: col, "stroke-width": 3.5 }));
      const labelFitted = fitText(gNames[i], 150, 12.5, 700, 9.5);
      body.push(h("text", { x, y: yBot + 24, "text-anchor": "middle", "font-size": labelFitted.fontSize, "font-weight": 700, fill: col }, labelFitted.text));
      body.push(h("text", { x, y: yBot + 40, "text-anchor": "middle", "font-size": 10.5, fill: MUTED }, `Mean ${fmtNum(g.mean)} (n = ${g.points.length})`));
    });

    // Effect axis
    const effVals = [0, analysis.low, analysis.high, ...changes.map((c) => c.value)].filter(Number.isFinite);
    const effScale = niceScale(effVals, { includeZero: true, pad: 0.12 });
    const eAx = renderYAxis(effScale, 536, 736, yTop, yBot, { zeroDash: true });
    body.push(...eAx.nodes);
    if (paired) {
      body.push(h("text", { x: 598, y: yTop - 5, "text-anchor": "middle", "font-size": 9.8, fill: MUTED }, "Each pair"));
      body.push(h("text", { x: 696, y: yTop - 5, "text-anchor": "middle", "font-size": 9.8, fill: MUTED }, "Mean diff"));
      for (const c of beeswarmOffsets(changes, eAx.yFn, 36)) {
        body.push(
          h("circle", { cx: 598 + c.dx, cy: c.py, r: 4.5, fill: "white", stroke: INK, "stroke-width": 1.5, "data-unit": c.id }, [
            h("title", {}, `${c.id} · Change ${fmtNum(c.value)} ${effectUnit}`),
          ]),
        );
      }
    }
    const ex = paired ? 696 : 636;
    if (Number.isFinite(analysis.low) && Number.isFinite(analysis.high)) {
      body.push(h("line", { x1: ex, y1: eAx.yFn(analysis.low), x2: ex, y2: eAx.yFn(analysis.high), stroke: INK, "stroke-width": 2.6 }));
      body.push(h("line", { x1: ex - 10, y1: eAx.yFn(analysis.low), x2: ex + 10, y2: eAx.yFn(analysis.low), stroke: INK, "stroke-width": 2.2 }));
      body.push(h("line", { x1: ex - 10, y1: eAx.yFn(analysis.high), x2: ex + 10, y2: eAx.yFn(analysis.high), stroke: INK, "stroke-width": 2.2 }));
    }
    body.push(drawShape("diamond", ex, eAx.yFn(analysis.difference), 7.5, { fill: INK, stroke: "white", "stroke-width": 1.3 }));
    const contrastLabel = fitText(`${gNames[1]} − ${gNames[0]}`, 220, 12.5, 700, 9.5);
    body.push(h("text", { x: 636, y: yBot + 24, "text-anchor": "middle", "font-size": contrastLabel.fontSize, "font-weight": 700, fill: INK }, contrastLabel.text));
    body.push(
      h(
        "text",
        { x: 636, y: yBot + 40, "text-anchor": "middle", "font-size": 10.5, fill: MUTED },
        `${fmtNum(analysis.difference)} (95% CI ${fmtNum(analysis.low)} to ${fmtNum(analysis.high)})`,
      ),
    );
  } else {
    // Multi-group / Dots+CI / Raincloud / SuperPlot
    const allVals = groups.flatMap((g) => [
      ...g.points.map((p) => p.value),
      ...(g.technicalPoints || []).map((p) => p.value),
      ...(g.excludedPoints || []).map((p) => p.value),
      ...(g.desc ? getBounds(g.desc, errType) : []),
    ]).filter(Number.isFinite);
    const yScale = niceScale(allVals, { includeZero: plotType === "bar", pad: 0.1 });
    const xLeft = 78;
    const xRight = W - 26;
    const yAx = renderYAxis(yScale, xLeft, xRight, yTop, yBot, { label: unitLabel });
    body.push(...yAx.nodes);
    body.push(h("line", { x1: xLeft, y1: yBot, x2: xRight, y2: yBot, stroke: SPINE, "stroke-width": 1.1 }));

    const slotW = (xRight - xLeft) / k;
    const xMap = new Map();

    // Color map for biological replicates in SuperPlot mode
    const repNames = Array.from(new Set(groups.flatMap((g) => (g.technicalPoints || []).map((p) => p.replicate))));
    const repColors = new Map(repNames.map((r, idx) => [r, palette[idx % palette.length]]));

    groups.forEach((g, i) => {
      const cx = xLeft + (i + 0.5) * slotW;
      xMap.set(g.name, cx);
      const col = palette[i % palette.length];
      const shape = SHAPES[i % SHAPES.length];

      if (plotType === "bar" && g.desc) {
        const y0 = yAx.yFn(0);
        const yVal = yAx.yFn(g.desc.mean);
        const bw = Math.min(58, slotW * 0.45);
        body.push(h("rect", { x: cx - bw / 2, y: Math.min(y0, yVal), width: bw, height: Math.abs(y0 - yVal), fill: col, opacity: 0.28, stroke: col, "stroke-width": 1.4 }));
      }

      if (plotType === "raincloud" && g.points.length >= 2) {
        const vals = g.points.map((p) => p.value);
        const grid = Array.from({ length: 36 }, (_, idx) => yScale.min + (idx / 35) * (yScale.max - yScale.min));
        const dens = gaussianKde(vals, grid);
        const maxD = Math.max(...dens, 1e-9);
        const maxW = Math.min(44, slotW * 0.34);
        const pts = grid.map((val, idx) => `${(cx - 8 - (dens[idx] / maxD) * maxW).toFixed(1)},${yAx.yFn(val).toFixed(1)}`);
        body.push(
          h("path", {
            d: `M ${cx - 8} ${yAx.yFn(grid[0]).toFixed(1)} L ${pts.join(" L ")} L ${cx - 8} ${yAx.yFn(grid[grid.length - 1]).toFixed(1)} Z`,
            fill: col,
            opacity: 0.28,
            stroke: col,
            "stroke-width": 1.2,
          }),
        );
      }

      if (plotType === "superplot" && g.technicalPoints?.length) {
        // Layer 1: translucent technical cells color-coded by biological replicate
        const techPts = beeswarmOffsets(g.technicalPoints, yAx.yFn, Math.min(46, slotW * 0.34));
        for (const tp of techPts) {
          const rCol = repColors.get(tp.replicate) || col;
          body.push(
            h("circle", { cx: cx + tp.dx, cy: tp.py, r: 3.4, fill: rCol, opacity: 0.42, "data-unit": tp.id, "data-group": g.name }, [
              h("title", {}, `${tp.id} (${tp.replicate}) · ${fmtNum(tp.value)} ${sheet.unit || ""}`),
            ]),
          );
        }
        // Layer 2: large bold dark-outlined biological replicate means
        const bioOffsets = g.points.map((bp, bi) => ({ ...bp, dx: (bi - (g.points.length - 1) / 2) * 14 }));
        for (const bp of bioOffsets) {
          const rCol = repColors.get(bp.replicate) || col;
          body.push(
            drawShape(
              SHAPES[repNames.indexOf(bp.replicate) % SHAPES.length] || "circle",
              cx + bp.dx,
              yAx.yFn(bp.value),
              6.5,
              { fill: rCol, stroke: INK, "stroke-width": 1.6, "data-unit": bp.replicate },
              `${bp.replicate} mean (n=${bp.count} cells) · ${fmtNum(bp.value)} ${sheet.unit || ""}`,
            ),
          );
        }
      } else {
        const dotCenter = plotType === "raincloud" ? cx + 16 : cx;
        for (const p of beeswarmOffsets(g.points, yAx.yFn, Math.min(42, slotW * 0.32))) {
          body.push(
            drawShape(
              shape,
              dotCenter + p.dx,
              p.py,
              4.8,
              { fill: col, stroke: "white", "stroke-width": 1.1, "data-unit": p.id, "data-group": g.name },
              `${p.id} · ${g.name} · ${fmtNum(p.value)} ${sheet.unit || ""}`,
            ),
          );
        }
      }

      if (g.desc && g.points.length >= 2) {
        const [ctr, lo, hi] = getBounds(g.desc, errType);
        const wx = plotType === "raincloud" ? cx - 2 : cx;
        body.push(drawErrorWhisker(wx, ctr, lo, hi, yAx.yFn, INK, 9));
      } else if (g.desc && g.points.length === 1) {
        body.push(h("line", { x1: cx - 12, y1: yAx.yFn(g.desc.mean), x2: cx + 12, y2: yAx.yFn(g.desc.mean), stroke: INK, "stroke-width": 2.5 }));
      }

      const fitted = fitText(gNames[i], slotW - 14, 12, 700, 9.5);
      body.push(h("text", { x: cx, y: yBot + 22, "text-anchor": "middle", "font-size": fitted.fontSize, "font-weight": 700, fill: plotType === "superplot" ? INK : col }, fitted.text));
      const subLabel =
        plotType === "superplot" && g.technicalPoints?.length
          ? `N=${g.points.length} exp (${g.technicalPoints.length} cells)`
          : `n = ${g.points.length}`;
      body.push(h("text", { x: cx, y: yBot + 37, "text-anchor": "middle", "font-size": 10, fill: MUTED }, subLabel));
    });

    // Auto-stacked p-value brackets
    let comps = analysis?.comparisons || [];
    if (!comps.length && analysis && k === 2 && Number.isFinite(analysis.p)) {
      comps = [{ groupA: groups[0].name, groupB: groups[1].name, p: analysis.p, significant: analysis.p < (analysis.alpha || 0.05) }];
    }
    const bracketMode = sheet.style?.showBrackets || "exact";
    const placed = layoutBrackets(comps, xMap, yTop - 16, 22, bracketMode);
    body.push(...drawBrackets(placed));

    // SuperPlot legend strip
    if (plotType === "superplot" && repNames.length) {
      let lx = xLeft;
      const ly = yBot + 54;
      repNames.forEach((rn, ri) => {
        const rCol = repColors.get(rn);
        body.push(drawShape(SHAPES[ri % SHAPES.length], lx + 6, ly - 3, 4.8, { fill: rCol, stroke: INK, "stroke-width": 1.1 }));
        body.push(h("text", { x: lx + 16, y: ly, "font-size": 10, fill: MUTED }, rn));
        lx += 70;
      });
      svgH = yBot + 68;
    }
  }

  const guide =
    plotType === "superplot"
      ? "Faint small dots show individual technical readings; large outlined shapes show independent biological replicate averages, colored by experiment. Bars and P-values use biological replicates only."
      : plotType === "raincloud"
        ? "Shaded curves show the distribution shape; dots show individual observations; bars mark the summary and uncertainty interval."
        : isEst
          ? "Each dot is one unit; lines link paired units. The right axis shows the difference between groups with its 95% confidence interval."
          : "Dots show individual observations; horizontal bars mark group averages with error bars.";
  const footer = buildChromeFooter({ width: W, y: svgH - 8, sheet, audience, readingGuide: guide });
  svgH += footer.extraHeight;

  return { width: W, height: svgH, header: header.nodes, body, footer: footer.nodes };
}

// --- XY RENDERER (4PL/5PL/MM/Exp/Linear Dose-Response + Bland-Altman) ---
function renderXYSvg(sheet, analysis, opts) {
  const { audience, panelLabel } = opts;
  const palette = PALETTES[sheet.style?.palette] || PALETTES.fieldglass;
  const W = 760;
  const isBA = Boolean(sheet.config?.blandAltman && analysis?.blandAltman);

  const defaultHeadline =
    analysis?.curveComparison
      ? `${analysis.curveComparison.groupB} shifts potency ${fmtNum(analysis.curveComparison.foldShift, 3)}-fold vs ${analysis.curveComparison.groupA}`
      : sheet.title || "Dose-response / XY fit";
  const defaultSubtitle = isBA
    ? "Bland-Altman difference vs average plot with bias and 95% limits of agreement"
    : `${sheet.unit || "Response"} vs ${sheet.xLabel || "X"} · ${(analysis?.fits || []).length} series · ${analysis?.model || ""}`;

  const header = buildChromeHeader({ width: W, sheet, audience, panelLabel, defaultHeadline, defaultSubtitle });
  const yTop = header.topOffset + 24;
  const yBot = yTop + 248;
  const xLeft = 74;
  const xRight = W - 150;
  const body = [];

  if (isBA) {
    const ba = analysis.blandAltman;
    const xVals = ba.points.map((p) => p.x);
    const yVals = [...ba.points.map((p) => p.y), ba.bias, ba.loaLow, ba.loaHigh];
    const xS = niceScale(xVals, { pad: 0.08 });
    const yS = niceScale(yVals, { pad: 0.14 });
    const yAx = renderYAxis(yS, xLeft, xRight, yTop, yBot, { label: "Difference (Y − X)", zeroDash: true });
    const xFn = (x) => xLeft + ((x - xS.min) / (xS.max - xS.min || 1)) * (xRight - xLeft);
    body.push(...yAx.nodes);
    body.push(h("line", { x1: xLeft, y1: yBot, x2: xRight, y2: yBot, stroke: SPINE, "stroke-width": 1.1 }));
    for (const t of xS.ticks) {
      const px = xFn(t);
      body.push(h("line", { x1: px, y1: yBot, x2: px, y2: yBot + 5, stroke: SPINE, "stroke-width": 1 }));
      body.push(h("text", { x: px, y: yBot + 18, "text-anchor": "middle", "font-size": 10.5, fill: MUTED }, fmtNum(t)));
    }
    body.push(h("text", { x: 0.5 * (xLeft + xRight), y: yBot + 36, "text-anchor": "middle", "font-size": 11.5, "font-weight": 600, fill: INK }, "Average of methods"));
    for (const [val, label, dash] of [
      [ba.bias, `Bias ${fmtNum(ba.bias)}`, "none"],
      [ba.loaHigh, `+1.96 SD (${fmtNum(ba.loaHigh)})`, "5 4"],
      [ba.loaLow, `−1.96 SD (${fmtNum(ba.loaLow)})`, "5 4"],
    ]) {
      const py = yAx.yFn(val);
      body.push(h("line", { x1: xLeft, y1: py, x2: xRight, y2: py, stroke: INK, "stroke-width": 1.4, ...(dash !== "none" ? { "stroke-dasharray": dash } : {}) }));
      body.push(h("text", { x: xRight + 8, y: py + 3.5, "font-size": 10.2, fill: INK }, label));
    }
    for (const pt of ba.points) {
      body.push(h("circle", { cx: xFn(pt.x), cy: yAx.yFn(pt.y), r: 5, fill: palette[0], stroke: "white", "stroke-width": 1.1 }));
    }
  } else {
    const fits = analysis?.fits || [];
    const allX = fits.flatMap((f) => f.points.map((p) => p.x));
    const allY = fits.flatMap((f) => [
      ...f.points.map((p) => p.y),
      ...(f.curve || []).map((c) => c.y),
    ]);
    const xS = niceScale(allX, { pad: 0.05 });
    const yS = niceScale(allY, { pad: 0.1 });
    const yAx = renderYAxis(yS, xLeft, xRight, yTop, yBot, { label: sheet.unit || "Response" });
    const xFn = (x) => xLeft + ((x - xS.min) / (xS.max - xS.min || 1)) * (xRight - xLeft);
    body.push(...yAx.nodes);
    body.push(h("line", { x1: xLeft, y1: yBot, x2: xRight, y2: yBot, stroke: SPINE, "stroke-width": 1.1 }));

    for (const t of xS.ticks) {
      const px = xFn(t);
      body.push(h("line", { x1: px, y1: yBot, x2: px, y2: yBot + 5, stroke: SPINE, "stroke-width": 1 }));
      const tickLabel = sheet.xLog && Number.isInteger(t) ? `10^${t}` : fmtNum(t, 5);
      body.push(h("text", { x: px, y: yBot + 18, "text-anchor": "middle", "font-size": 10.5, fill: MUTED }, tickLabel));
    }
    body.push(h("text", { x: 0.5 * (xLeft + xRight), y: yBot + 37, "text-anchor": "middle", "font-size": 11.5, "font-weight": 600, fill: INK }, sheet.xLabel || "X"));

    const endLabels = [];
    fits.forEach((fit, i) => {
      const col = palette[i % palette.length];
      const shape = SHAPES[i % SHAPES.length];
      const dash = DASHES[i % DASHES.length];
      // 95% CI ribbon
      if (sheet.style?.showCI !== false && fit.curve?.length) {
        const top = fit.curve.map((c) => `${xFn(c.x).toFixed(1)},${Math.max(yTop, Math.min(yBot, yAx.yFn(c.ciHigh))).toFixed(1)}`);
        const bot = fit.curve.slice().reverse().map((c) => `${xFn(c.x).toFixed(1)},${Math.max(yTop, Math.min(yBot, yAx.yFn(c.ciLow))).toFixed(1)}`);
        body.push(h("path", { d: `M ${top.join(" L ")} L ${bot.join(" L ")} Z`, fill: col, opacity: 0.14 }));
      }
      // Smooth fitted curve
      if (fit.curve?.length) {
        const d = fit.curve.map((c, idx) => `${idx === 0 ? "M" : "L"} ${xFn(c.x).toFixed(1)} ${yAx.yFn(c.y).toFixed(1)}`).join(" ");
        body.push(h("path", { d, fill: "none", stroke: col, "stroke-width": 2.4, ...(dash !== "none" ? { "stroke-dasharray": dash } : {}) }));
        const last = fit.curve[fit.curve.length - 1];
        endLabels.push({
          y: yAx.yFn(last.y),
          name: resolveLabel(fit.name, sheet, audience),
          col,
          sub:
            Number.isFinite(fit.derived?.ic50)
              ? `IC50 ${fmtNum(fit.derived.ic50, 3)}`
              : Number.isFinite(fit.derived?.km)
                ? `Km ${fmtNum(fit.derived.km, 3)}`
                : `R² = ${fit.r2?.toFixed(3)}`,
        });
      }
      // IC50 vertical drop-line
      if (Number.isFinite(fit.derived?.logIC50) && fit.derived.logIC50 >= xS.min && fit.derived.logIC50 <= xS.max) {
        const pxMid = xFn(fit.derived.logIC50);
        const yMid = yAx.yFn(0.5 * ((fit.derived.top || 100) + (fit.derived.bottom || 0)));
        body.push(h("line", { x1: pxMid, y1: yMid, x2: pxMid, y2: yBot, stroke: col, "stroke-width": 1.1, "stroke-dasharray": "3 3", opacity: 0.75 }));
      }
      // Mean ± SD summary dots per X
      for (const s of fit.summary || []) {
        const px = xFn(s.x);
        const py = yAx.yFn(s.y);
        if (s.n >= 2 && s.sd > 0) {
          body.push(h("line", { x1: px, y1: yAx.yFn(s.y - s.sd), x2: px, y2: yAx.yFn(s.y + s.sd), stroke: col, "stroke-width": 1.3 }));
        }
        body.push(drawShape(shape, px, py, 4.4, { fill: col, stroke: "white", "stroke-width": 1 }, `${fit.name} · X=${s.x} · Mean=${fmtNum(s.y)} (n=${s.n})`));
      }
    });

    // Direct end-of-curve collision-relaxed labels
    for (const lbl of relaxLabelY(endLabels, 28, yTop + 10, yBot - 10)) {
      const f = fitText(lbl.name, 128, 11.5, 700, 9.5);
      body.push(h("text", { x: xRight + 10, y: lbl.labelY, "font-size": f.fontSize, "font-weight": 700, fill: lbl.col }, f.text));
      body.push(h("text", { x: xRight + 10, y: lbl.labelY + 13, "font-size": 9.8, fill: MUTED }, lbl.sub));
    }

    if (analysis?.curveComparison) {
      const cmp = analysis.curveComparison;
      body.push(
        h(
          "text",
          { x: xLeft + 6, y: yBot - 10, "font-size": 10.2, fill: INK, "font-weight": 600 },
          `Extra SS F-test (IC50 shift ${fmtNum(cmp.foldShift, 3)}×): F(${cmp.df1},${cmp.df2}) = ${fmtNum(cmp.F, 3)}, ${fmtP(cmp.p)}`,
        ),
      );
    }
  }

  let svgH = yBot + 56;
  const footer = buildChromeFooter({
    width: W,
    y: svgH - 8,
    sheet,
    audience,
    readingGuide: "Points show replicate means (± SD); smooth curves and shaded ribbons show the fitted model and 95% confidence band. Dashed drops mark IC50/EC50.",
  });
  svgH += footer.extraHeight;
  return { width: W, height: svgH, header: header.nodes, body, footer: footer.nodes };
}

// --- GROUPED RENDERER (Two-Way Time-Course Trajectory / Grouped Dots) ---
function renderGroupedSvg(sheet, analysis, opts) {
  const { audience, panelLabel } = opts;
  const palette = PALETTES[sheet.style?.palette] || PALETTES.fieldglass;
  const W = 760;
  const rowLevels = analysis?.rowLevels || [];
  const colLevels = analysis?.colLevels || [];
  const errType = sheet.style?.errorBar || "ci95";
  const defaultSubtitle = `${sheet.unit || "Outcome"} · Two-way ANOVA (Type III SS) · Interaction ${fmtP(analysis?.effects?.interaction?.p)}`;
  const header = buildChromeHeader({ width: W, sheet, audience, panelLabel, defaultHeadline: sheet.title, defaultSubtitle });
  const yTop = header.topOffset + 24;
  const yBot = yTop + 244;
  const xLeft = 76;
  const xRight = W - 150;
  const body = [];

  const allVals = (analysis?.cells || []).flatMap((r) =>
    r.flatMap((c) => [...c.values, ...getBounds(c.desc, errType)]),
  ).filter(Number.isFinite);
  const yS = niceScale(allVals, { includeZero: true, pad: 0.1 });
  const yAx = renderYAxis(yS, xLeft, xRight, yTop, yBot, { label: sheet.unit || "Outcome" });
  body.push(...yAx.nodes);
  body.push(h("line", { x1: xLeft, y1: yBot, x2: xRight, y2: yBot, stroke: SPINE, "stroke-width": 1.1 }));

  const slotW = (xRight - xLeft) / Math.max(1, colLevels.length);
  colLevels.forEach((cl, j) => {
    const cx = xLeft + (j + 0.5) * slotW;
    body.push(h("text", { x: cx, y: yBot + 20, "text-anchor": "middle", "font-size": 11, "font-weight": 600, fill: INK }, cl));
  });

  const endLabels = [];
  rowLevels.forEach((rl, i) => {
    const col = palette[i % palette.length];
    const shape = SHAPES[i % SHAPES.length];
    const dash = DASHES[i % DASHES.length];
    const stagger = (i - (rowLevels.length - 1) / 2) * 5;
    const pts = colLevels.map((_, j) => {
      const cell = analysis.cells[i][j];
      return { cx: xLeft + (j + 0.5) * slotW + stagger, cell };
    });
    const d = pts.map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.cx.toFixed(1)} ${yAx.yFn(p.cell.desc.mean).toFixed(1)}`).join(" ");
    body.push(h("path", { d, fill: "none", stroke: col, "stroke-width": 2.2, ...(dash !== "none" ? { "stroke-dasharray": dash } : {}) }));
    for (const p of pts) {
      const [ctr, lo, hi] = getBounds(p.cell.desc, errType);
      body.push(h("line", { x1: p.cx, y1: yAx.yFn(lo), x2: p.cx, y2: yAx.yFn(hi), stroke: col, "stroke-width": 1.5 }));
      body.push(h("line", { x1: p.cx - 4, y1: yAx.yFn(lo), x2: p.cx + 4, y2: yAx.yFn(lo), stroke: col, "stroke-width": 1.4 }));
      body.push(h("line", { x1: p.cx - 4, y1: yAx.yFn(hi), x2: p.cx + 4, y2: yAx.yFn(hi), stroke: col, "stroke-width": 1.4 }));
      body.push(drawShape(shape, p.cx, yAx.yFn(ctr), 5, { fill: col, stroke: "white", "stroke-width": 1.1 }, `${rl} · ${p.cell.col} · Mean ${fmtNum(ctr)} (n=${p.cell.desc.n})`));
    }
    const last = pts[pts.length - 1];
    endLabels.push({ y: yAx.yFn(last.cell.desc.mean), name: resolveLabel(rl, sheet, audience), col });
  });
  for (const lbl of relaxLabelY(endLabels, 18, yTop + 8, yBot - 8)) {
    const f = fitText(lbl.name, 130, 11.5, 700, 9.5);
    body.push(h("text", { x: xRight + 10, y: lbl.labelY + 4, "font-size": f.fontSize, "font-weight": 700, fill: lbl.col }, f.text));
  }
  if (analysis?.effects) {
    body.push(
      h(
        "text",
        { x: xLeft + 6, y: yTop + 14, "font-size": 10.2, fill: INK, "font-weight": 600 },
        `Interaction: F(${analysis.effects.interaction.df},${analysis.effects.residual.df}) = ${fmtNum(analysis.effects.interaction.F, 3)}, ${fmtP(analysis.effects.interaction.p)}`,
      ),
    );
  }
  let svgH = yBot + 48;
  const footer = buildChromeFooter({
    width: W,
    y: svgH - 8,
    sheet,
    audience,
    readingGuide: "Lines connect group averages across timepoints or factor levels; vertical bars show the 95% confidence interval for each cell.",
  });
  svgH += footer.extraHeight;
  return { width: W, height: svgH, header: header.nodes, body, footer: footer.nodes };
}

// --- SURVIVAL RENDERER (Kaplan-Meier + Censoring Ticks + 95% log-log CI + Risk Table) ---
function renderSurvivalSvg(sheet, analysis, opts) {
  const { audience, panelLabel } = opts;
  const palette = PALETTES[sheet.style?.palette] || PALETTES.fieldglass;
  const W = 760;
  const groups = analysis?.groups || [];
  const defaultHeadline =
    analysis?.hazardRatio
      ? `Survival differed substantially (${fmtP(analysis.logRank?.p)}; HR = ${fmtNum(analysis.hazardRatio.hr, 2)})`
      : sheet.title || "Kaplan-Meier survival";
  const defaultSubtitle = `Kaplan-Meier curves with 95% log-log CI bands and censoring ticks · ${groups.map((g) => `${g.name} n=${g.n}`).join(", ")}`;
  const header = buildChromeHeader({ width: W, sheet, audience, panelLabel, defaultHeadline, defaultSubtitle });
  const yTop = header.topOffset + 24;
  const yBot = yTop + 216;
  const xLeft = 112;
  const xRight = W - 146;
  const body = [];

  const yS = { min: 0, max: 1, ticks: [0, 0.25, 0.5, 0.75, 1] };
  const yAx = renderYAxis(yS, xLeft, xRight, yTop, yBot, { label: "Survival probability" });
  body.push(...yAx.nodes);
  const xMax = Math.max(1, analysis?.maxTime || 100);
  const xS = niceScale([0, xMax], { includeZero: true, pad: 0 });
  const xFn = (t) => xLeft + (t / (xS.max || 1)) * (xRight - xLeft);
  body.push(h("line", { x1: xLeft, y1: yBot, x2: xRight, y2: yBot, stroke: SPINE, "stroke-width": 1.1 }));
  body.push(h("line", { x1: xLeft, y1: yAx.yFn(0.5), x2: xRight, y2: yAx.yFn(0.5), stroke: "#cbd5e1", "stroke-width": 1, "stroke-dasharray": "4 4" }));

  for (const t of xS.ticks) {
    const px = xFn(t);
    body.push(h("line", { x1: px, y1: yBot, x2: px, y2: yBot + 5, stroke: SPINE, "stroke-width": 1 }));
    body.push(h("text", { x: px, y: yBot + 18, "text-anchor": "middle", "font-size": 10.5, fill: MUTED }, fmtNum(t, 5)));
  }
  body.push(h("text", { x: 0.5 * (xLeft + xRight), y: yBot + 36, "text-anchor": "middle", "font-size": 11.5, "font-weight": 600, fill: INK }, `${sheet.xLabel || "Time"}${sheet.xUnit ? ` (${sheet.xUnit})` : ""}`));

  const endLabels = [];
  groups.forEach((g, i) => {
    const col = palette[i % palette.length];
    const dash = DASHES[i % DASHES.length];
    const c = g.curve;
    // Step path coordinates
    let stepD = `M ${xFn(0).toFixed(1)} ${yAx.yFn(1).toFixed(1)}`;
    const topBand = [`${xFn(0).toFixed(1)},${yAx.yFn(1).toFixed(1)}`];
    const botBand = [`${xFn(0).toFixed(1)},${yAx.yFn(1).toFixed(1)}`];
    for (let idx = 1; idx < c.length; idx++) {
      const prev = c[idx - 1];
      const cur = c[idx];
      const px = xFn(cur.time);
      stepD += ` L ${px.toFixed(1)} ${yAx.yFn(prev.survival).toFixed(1)} L ${px.toFixed(1)} ${yAx.yFn(cur.survival).toFixed(1)}`;
      topBand.push(`${px.toFixed(1)},${yAx.yFn(prev.ciHigh).toFixed(1)}`, `${px.toFixed(1)},${yAx.yFn(cur.ciHigh).toFixed(1)}`);
      botBand.push(`${px.toFixed(1)},${yAx.yFn(prev.ciLow).toFixed(1)}`, `${px.toFixed(1)},${yAx.yFn(cur.ciLow).toFixed(1)}`);
    }
    if (sheet.style?.showCI !== false) {
      body.push(
        h("path", { d: `M ${topBand.join(" L ")} L ${botBand.reverse().join(" L ")} Z`, fill: col, opacity: 0.13 }),
      );
    }
    body.push(h("path", { d: stepD, fill: "none", stroke: col, "stroke-width": 2.4, ...(dash !== "none" ? { "stroke-dasharray": dash } : {}) }));
    // Censoring ticks
    for (const pt of c) {
      if (pt.censored > 0) {
        const px = xFn(pt.time);
        const py = yAx.yFn(pt.survival);
        body.push(h("line", { x1: px, y1: py - 5, x2: px, y2: py + 5, stroke: col, "stroke-width": 1.6 }));
      }
    }
    const last = c[c.length - 1];
    endLabels.push({
      y: yAx.yFn(last.survival),
      name: resolveLabel(g.name, sheet, audience),
      col,
      sub: g.medianSurvival !== null ? `Med ${g.medianSurvival}` : "Med NR",
    });
  });

  for (const lbl of relaxLabelY(endLabels, 26, yTop + 12, yBot - 8)) {
    const f = fitText(lbl.name, 130, 11.5, 700, 9.5);
    body.push(h("text", { x: xRight + 10, y: lbl.labelY, "font-size": f.fontSize, "font-weight": 700, fill: lbl.col }, f.text));
    body.push(h("text", { x: xRight + 10, y: lbl.labelY + 13, "font-size": 9.8, fill: MUTED }, lbl.sub));
  }

  if (analysis?.logRank) {
    const lrText = `Log-rank ${fmtP(analysis.logRank.p)}${
      analysis.hazardRatio
        ? ` · HR ${fmtNum(analysis.hazardRatio.hr, 2)} (95% CI ${fmtNum(analysis.hazardRatio.ciLow, 2)}–${fmtNum(analysis.hazardRatio.ciHigh, 2)})`
        : ""
    }`;
    body.push(h("text", { x: xLeft + 6, y: yBot - 10, "font-size": 10.2, "font-weight": 600, fill: INK }, lrText));
  }

  let svgH = yBot + 50;
  // Number-at-Risk table aligned beneath the X-axis!
  if (sheet.style?.showRiskTable !== false && analysis?.riskTable) {
    const rt = analysis.riskTable;
    body.push(h("text", { x: 16, y: svgH + 4, "font-size": 10.2, "font-weight": 700, fill: INK }, "No. at risk"));
    rt.rows.forEach((row, ri) => {
      const ry = svgH + 20 + ri * 16;
      const col = palette[ri % palette.length];
      const lbl = fitText(resolveLabel(row.name, sheet, audience), 86, 9.8, 600, 8.8);
      body.push(h("text", { x: 16, y: ry, "font-size": lbl.fontSize, "font-weight": 600, fill: col }, lbl.text));
      rt.times.forEach((t, ti) => {
        const px = xFn(t);
        if (px <= xRight + 12) {
          body.push(h("text", { x: px, y: ry, "text-anchor": "middle", "font-size": 10, fill: INK }, String(row.counts[ti])));
        }
      });
    });
    svgH += 22 + rt.rows.length * 16;
  }

  const footer = buildChromeFooter({
    width: W,
    y: svgH,
    sheet,
    audience,
    readingGuide: "Each step down marks an event; short vertical ticks mark censored subjects. Shaded bands show 95% confidence intervals.",
  });
  svgH += footer.extraHeight;
  return { width: W, height: svgH, header: header.nodes, body, footer: footer.nodes };
}

// --- CONTINGENCY RENDERER (100% Stacked Proportional Bars with Direct Labels) ---
function renderContingencySvg(sheet, analysis, opts) {
  const { audience, panelLabel } = opts;
  const palette = PALETTES[sheet.style?.palette] || PALETTES.fieldglass;
  const W = 760;
  const { rowLabels = [], colLabels = [], matrix = [], rowTotals = [] } = analysis || {};
  const defaultHeadline =
    analysis?.oddsRatio
      ? `${rowLabels[0]} vs ${rowLabels[1]}: OR = ${fmtNum(analysis.oddsRatio.estimate, 3)} (${fmtP(analysis.fisher?.p)})`
      : sheet.title || "Contingency proportions";
  const defaultSubtitle = `Stacked proportions showing exact counts and percentages (N = ${analysis?.grandTotal || 0})`;
  const header = buildChromeHeader({ width: W, sheet, audience, panelLabel, defaultHeadline, defaultSubtitle });
  const yTop = header.topOffset + 32;
  const barH = 44;
  const gap = 22;
  const xLeft = 140;
  const barW = W - xLeft - 48;
  const body = [];

  // Inline legend at top
  let lx = xLeft;
  colLabels.forEach((cl, j) => {
    const col = palette[j % palette.length];
    body.push(h("rect", { x: lx, y: yTop - 22, width: 12, height: 12, rx: 2, fill: col }));
    body.push(h("text", { x: lx + 17, y: yTop - 12, "font-size": 11, "font-weight": 600, fill: INK }, resolveLabel(cl, sheet, audience)));
    lx += 130;
  });

  rowLabels.forEach((rl, i) => {
    const y = yTop + i * (barH + gap);
    const total = rowTotals[i] || 1;
    body.push(h("text", { x: xLeft - 12, y: y + barH / 2 + 4, "text-anchor": "end", "font-size": 12.5, "font-weight": 700, fill: INK }, resolveLabel(rl, sheet, audience)));
    body.push(h("text", { x: xLeft - 12, y: y + barH / 2 + 19, "text-anchor": "end", "font-size": 9.8, fill: MUTED }, `n = ${total}`));
    let curX = xLeft;
    matrix[i].forEach((val, j) => {
      const pct = val / total;
      const w = pct * barW;
      const col = palette[j % palette.length];
      body.push(h("rect", { x: curX, y, width: Math.max(0, w), height: barH, fill: col, stroke: "white", "stroke-width": 1.5 }));
      if (w >= 62) {
        body.push(
          h(
            "text",
            { x: curX + w / 2, y: y + barH / 2 + 4, "text-anchor": "middle", "font-size": 11.5, "font-weight": 700, fill: "white" },
            `${val}/${total} (${Math.round(pct * 100)}%)`,
          ),
        );
      }
      curX += w;
    });
  });

  const statY = yTop + rowLabels.length * (barH + gap) + 12;
  const statText = analysis?.fisher
    ? `Fisher's exact ${fmtP(analysis.fisher.p)} · OR = ${fmtNum(analysis.oddsRatio.estimate, 3)} (95% CI ${fmtNum(analysis.oddsRatio.ciLow, 3)}–${fmtNum(analysis.oddsRatio.ciHigh, 3)})`
    : `Pearson χ²(${analysis?.chiSquare?.df}) = ${fmtNum(analysis?.chiSquare?.chi2, 3)}, ${fmtP(analysis?.chiSquare?.p)} · Cramér's V = ${fmtNum(analysis?.cramersV, 3)}`;
  body.push(h("text", { x: xLeft, y: statY, "font-size": 11, "font-weight": 600, fill: INK }, statText));

  let svgH = statY + 26;
  const footer = buildChromeFooter({
    width: W,
    y: svgH - 8,
    sheet,
    audience,
    readingGuide: "Each horizontal bar totals 100% of its group. Labels show raw counts alongside percentages.",
  });
  svgH += footer.extraHeight;
  return { width: W, height: svgH, header: header.nodes, body, footer: footer.nodes };
}

// --- ROC RENDERER (Empirical ROC + AUC Ribbon + Chance Diagonal + Youden Cutoff) ---
function renderROCSvg(sheet, analysis, opts) {
  const { audience, panelLabel } = opts;
  const palette = PALETTES[sheet.style?.palette] || PALETTES.fieldglass;
  const W = 760;
  const defaultHeadline = `Diagnostic AUC = ${analysis.auc.toFixed(3)} (95% CI ${analysis.ciLow.toFixed(3)}–${analysis.ciHigh.toFixed(3)})`;
  const defaultSubtitle = `Sensitivity vs false-positive rate · n = ${analysis.nControls} controls vs ${analysis.nCases} cases (DeLong CI)`;
  const header = buildChromeHeader({ width: W, sheet, audience, panelLabel, defaultHeadline, defaultSubtitle });
  const yTop = header.topOffset + 20;
  const size = 256;
  const xLeft = 100;
  const xRight = xLeft + size;
  const yBot = yTop + size;
  const xFn = (fpr) => xLeft + fpr * size;
  const yFn = (tpr) => yBot - tpr * size;
  const body = [];

  const yAx = renderYAxis({ min: 0, max: 1, ticks: [0, 0.25, 0.5, 0.75, 1] }, xLeft, xRight, yTop, yBot, { label: "Sensitivity (TPR)" });
  body.push(...yAx.nodes);
  body.push(h("line", { x1: xLeft, y1: yBot, x2: xRight, y2: yBot, stroke: SPINE, "stroke-width": 1.1 }));
  for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    const px = xFn(t);
    body.push(h("line", { x1: px, y1: yBot, x2: px, y2: yBot + 5, stroke: SPINE, "stroke-width": 1 }));
    body.push(h("text", { x: px, y: yBot + 18, "text-anchor": "middle", "font-size": 10.5, fill: MUTED }, String(t)));
  }
  body.push(h("text", { x: xLeft + size / 2, y: yBot + 36, "text-anchor": "middle", "font-size": 11.5, "font-weight": 600, fill: INK }, "1 − Specificity (FPR)"));

  // Chance diagonal
  body.push(h("line", { x1: xLeft, y1: yBot, x2: xRight, y2: yTop, stroke: "#94a3b8", "stroke-width": 1.3, "stroke-dasharray": "5 4" }));

  const col = palette[0];
  const pts = analysis.points || [];
  const lineD = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${xFn(p.fpr).toFixed(1)} ${yFn(p.tpr).toFixed(1)}`).join(" ");
  const areaD = `${lineD} L ${xRight} ${yBot} L ${xLeft} ${yBot} Z`;
  body.push(h("path", { d: areaD, fill: col, opacity: 0.14 }));
  body.push(h("path", { d: lineD, fill: "none", stroke: col, "stroke-width": 2.6 }));

  // Youden optimal threshold dot
  if (analysis.youden) {
    const yx = xFn(analysis.youden.fpr);
    const yy = yFn(analysis.youden.tpr);
    body.push(h("circle", { cx: yx, cy: yy, r: 6.2, fill: palette[1] || "#D55E00", stroke: "white", "stroke-width": 1.6 }));
    body.push(h("text", { x: xRight + 34, y: yTop + 44, "font-size": 14, "font-weight": 700, fill: INK }, `AUC = ${analysis.auc.toFixed(3)}`));
    body.push(h("text", { x: xRight + 34, y: yTop + 64, "font-size": 11.5, fill: MUTED }, `95% CI: ${analysis.ciLow.toFixed(3)} to ${analysis.ciHigh.toFixed(3)}`));
    body.push(h("text", { x: xRight + 34, y: yTop + 82, "font-size": 11.5, fill: MUTED }, `${fmtP(analysis.p)} vs 0.50 (chance)`));
    body.push(h("text", { x: xRight + 34, y: yTop + 120, "font-size": 12.5, "font-weight": 700, fill: palette[1] || "#D55E00" }, `Optimal cutoff (Youden J = ${analysis.youden.j.toFixed(2)})`));
    body.push(h("text", { x: xRight + 34, y: yTop + 139, "font-size": 11.5, fill: INK }, `Threshold: ${fmtNum(analysis.youden.threshold, 3)}`));
    body.push(h("text", { x: xRight + 34, y: yTop + 157, "font-size": 11.5, fill: MUTED }, `Sensitivity: ${(analysis.youden.sensitivity * 100).toFixed(1)}%`));
    body.push(h("text", { x: xRight + 34, y: yTop + 175, "font-size": 11.5, fill: MUTED }, `Specificity: ${(analysis.youden.specificity * 100).toFixed(1)}%`));
  }

  let svgH = yBot + 52;
  const footer = buildChromeFooter({
    width: W,
    y: svgH - 8,
    sheet,
    audience,
    readingGuide: "The closer the curve hugs the top-left corner, the better the biomarker separates cases from controls. Dashed line equals random guessing (AUC = 0.5).",
  });
  svgH += footer.extraHeight;
  return { width: W, height: svgH, header: header.nodes, body, footer: footer.nodes };
}

// Public single-sheet SVG renderer (pure string output, zero DOM required).
export function renderSheetSvg(sheet, evaluated, options = {}) {
  const audience = options.audience || "peer";
  const cvdMode = options.cvdMode || "normal";
  const preset = JOURNAL_PRESETS[options.journalPreset || sheet.style?.journalPreset || "nature-2col"] || JOURNAL_PRESETS["nature-2col"];
  const widthMm = options.widthMm || preset.widthMm;
  const panelLabel = options.panelLabel || "";
  const stripIds = options.stripIds === true;
  const analysis = evaluated?.analysis || null;
  const rawGroups = evaluated?.rawGroups || null;

  let parts;
  if (sheet.paradigm === "xy" && analysis) {
    parts = renderXYSvg(sheet, analysis, { audience, cvdMode, panelLabel, widthMm });
  } else if (sheet.paradigm === "grouped" && analysis) {
    parts = renderGroupedSvg(sheet, analysis, { audience, cvdMode, panelLabel, widthMm });
  } else if (sheet.paradigm === "survival" && analysis) {
    parts = renderSurvivalSvg(sheet, analysis, { audience, cvdMode, panelLabel, widthMm });
  } else if (sheet.paradigm === "contingency" && analysis) {
    parts = renderContingencySvg(sheet, analysis, { audience, cvdMode, panelLabel, widthMm });
  } else if (sheet.paradigm === "roc" && analysis) {
    parts = renderROCSvg(sheet, analysis, { audience, cvdMode, panelLabel, widthMm });
  } else {
    parts = renderColumnSvg(sheet, analysis, rawGroups, { audience, cvdMode, panelLabel, widthMm });
  }

  const heightMm = Number(((widthMm * parts.height) / parts.width).toFixed(2));
  const filterDef = cvdMode !== "normal" ? cvdFilterDefs(cvdMode) : null;
  const contentGroup = h(
    "g",
    filterDef ? { filter: `url(#fg-cvd-${cvdMode})` } : {},
    [...parts.header, ...parts.body, ...parts.footer],
  );
  const svgNode = h(
    "svg",
    {
      xmlns: "http://www.w3.org/2000/svg",
      width: `${widthMm}mm`,
      height: `${heightMm}mm`,
      viewBox: `0 0 ${parts.width} ${parts.height}`,
      role: "img",
      "aria-label": sheet.title || sheet.name || "Scientific figure",
      "font-family": FONT,
      fill: INK,
    },
    [
      filterDef,
      h("desc", {}, `${sheet.title || sheet.name}. ${audience === "scicomm" ? "Science communication view." : "Publication view."}`),
      h("rect", { width: parts.width, height: parts.height, fill: "#ffffff" }),
      contentGroup,
    ],
  );
  const xml = renderVNode(svgNode);
  return {
    svg: stripIds ? stripSvgPrivacy(xml) : xml,
    width: parts.width,
    height: parts.height,
    widthMm,
    heightMm,
  };
}

// Multi-Panel Figure Layout Composer (Nature/Cell/Science 1x2, 2x1, 2x2, 1+2).
export function renderLayoutSvg(workbook, layout, evaluatedMap, options = {}) {
  const audience = options.audience || workbook.audience || "peer";
  const preset = JOURNAL_PRESETS[layout.preset || "nature-2col"] || JOURNAL_PRESETS["nature-2col"];
  const totalW = 1540;
  const pad = 20;
  const sheetIds = (layout.sheetIds || []).filter((id) => workbook.sheets.some((s) => s.id === id)).slice(0, 4);
  if (!sheetIds.length) {
    const empty = h("svg", { xmlns: "http://www.w3.org/2000/svg", width: `${preset.widthMm}mm`, height: "60mm", viewBox: "0 0 760 220", "font-family": FONT }, [
      h("rect", { width: 760, height: 220, fill: "#fff" }),
      h("text", { x: 380, y: 110, "text-anchor": "middle", fill: MUTED, "font-size": 16 }, "Select sheets to compose a multi-panel figure."),
    ]);
    return { svg: renderVNode(empty), widthMm: preset.widthMm, heightMm: 60 };
  }

  const labelChar = (i) => (layout.panelLabels === "upper" ? String.fromCharCode(65 + i) : String.fromCharCode(97 + i));
  const panels = sheetIds.map((id, i) => {
    const sheet = workbook.sheets.find((s) => s.id === id);
    const ev = evaluatedMap.get(id);
    const rendered = renderSheetSvg(sheet, ev, { audience, panelLabel: labelChar(i), stripIds: Boolean(options.stripIds) });
    return { ...rendered, sheet };
  });

  let placements = [];
  let totalH = 440;
  if (layout.grid === "1x2" || (panels.length === 2 && !layout.grid)) {
    const h0 = Math.max(panels[0].height, panels[1]?.height || 400);
    totalH = h0 + pad * 2;
    placements = [
      { p: panels[0], x: 0, y: pad, w: 760, h: panels[0].height },
      panels[1] ? { p: panels[1], x: 780, y: pad, w: 760, h: panels[1].height } : null,
    ].filter(Boolean);
  } else if (layout.grid === "2x1") {
    let cy = pad;
    placements = panels.slice(0, 2).map((p) => {
      const item = { p, x: 390, y: cy, w: 760, h: p.height };
      cy += p.height + pad;
      return item;
    });
    totalH = cy;
  } else if (layout.grid === "1+2" && panels.length >= 3) {
    const hTop = Math.max(panels[0].height, panels[1].height);
    placements = [
      { p: panels[0], x: 0, y: pad, w: 760, h: panels[0].height },
      { p: panels[1], x: 780, y: pad, w: 760, h: panels[1].height },
      { p: panels[2], x: 0, y: hTop + pad * 2, w: 1540, h: panels[2].height * 1.15 },
    ];
    totalH = hTop + panels[2].height * 1.15 + pad * 3;
  } else {
    // 2x2 grid
    const row1H = Math.max(panels[0]?.height || 380, panels[1]?.height || 380);
    const row2H = Math.max(panels[2]?.height || 0, panels[3]?.height || 0);
    placements = [
      panels[0] ? { p: panels[0], x: 0, y: pad, w: 760, h: panels[0].height } : null,
      panels[1] ? { p: panels[1], x: 780, y: pad, w: 760, h: panels[1].height } : null,
      panels[2] ? { p: panels[2], x: 0, y: row1H + pad * 2, w: 760, h: panels[2].height } : null,
      panels[3] ? { p: panels[3], x: 780, y: row1H + pad * 2, w: 760, h: panels[3].height } : null,
    ].filter(Boolean);
    totalH = row1H + (row2H ? row2H + pad : 0) + pad * 2;
  }

  const embedded = placements.map(({ p, x, y, w, h: ph }) => {
    const inner = p.svg
      .replace(/^<svg[^>]*>/, "")
      .replace(/<\/svg>$/, "");
    return `<svg x="${x}" y="${y}" width="${w}" height="${ph}" viewBox="0 0 ${p.width} ${p.height}">${inner}</svg>`;
  });
  const heightMm = Number(((preset.widthMm * totalH) / totalW).toFixed(2));
  const xml = `<svg xmlns="http://www.w3.org/2000/svg" width="${preset.widthMm}mm" height="${heightMm}mm" viewBox="0 0 ${totalW} ${totalH}" font-family="${FONT}"><rect width="${totalW}" height="${totalH}" fill="#ffffff"/>${embedded.join("")}</svg>`;
  return {
    svg: options.stripIds ? stripSvgPrivacy(xml) : xml,
    widthMm: preset.widthMm,
    heightMm,
    panelCount: placements.length,
  };
}
