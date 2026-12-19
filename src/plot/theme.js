// Publication themes, CVD-safe palettes, Machado (2009) linearRGB filters,
// journal presets, safe niceScale, bracket auto-stacking, and direct-label collision relaxation.
import { h, fitText, wrapLines } from "./svg.js";

export const INK = "#111315";
export const MUTED = "#52565E";
export const GRID = "#EAECEF";
export const SPINE = "#272A30";

export const PALETTES = {
  fieldglass: ["#0F5C4D", "#C84B31", "#255C99", "#7B4B94", "#B37400", "#52565E"],
  "okabe-ito": ["#0072B2", "#D55E00", "#009E73", "#E69F00", "#CC79A7", "#56B4E9", "#000000"],
  "tol-bright": ["#4477AA", "#EE6677", "#228833", "#CCBB44", "#66CCEE", "#AA3377", "#666666"],
  "tol-vibrant": ["#0077BB", "#EE7733", "#009988", "#CC3311", "#33BBEE", "#EE3377", "#555555"],
  monochrome: ["#0f172a", "#475569", "#7c8ca1", "#94a3b8", "#1e293b"],
};

export const SHAPES = ["circle", "square", "triangle", "diamond", "inv-triangle"];
export const DASHES = ["none", "7 4", "2 3", "10 3 2 3", "5 2"];

export const JOURNAL_PRESETS = {
  "nature-1col": { label: "Nature · Single column (89 mm)", widthMm: 89, panelCase: "lower" },
  "nature-2col": { label: "Nature · Double column (183 mm)", widthMm: 183, panelCase: "lower" },
  "cell-1col": { label: "Cell · Single column (85 mm)", widthMm: 85, panelCase: "upper" },
  "cell-2col": { label: "Cell · Double column (174 mm)", widthMm: 174, panelCase: "upper" },
  "science-1col": { label: "Science · Single column (57 mm)", widthMm: 57, panelCase: "upper" },
  "science-2col": { label: "Science · Double column (184 mm)", widthMm: 184, panelCase: "upper" },
  "fieldglass-wide": { label: "Fieldglass · Wide (175 mm)", widthMm: 175, panelCase: "lower" },
  "slide-16x9": { label: "Presentation Slide · 16:9 (254 mm)", widthMm: 254, panelCase: "upper" },
};

// Machado et al. (2009) linearRGB color-vision deficiency simulation matrices (severity 1.0)
export const CVD_MATRICES = {
  deuteranopia:
    "0.367322 0.860646 -0.227968 0 0 0.280085 0.672501 0.047413 0 0 -0.011820 0.042940 0.968881 0 0 0 0 0 1 0",
  protanopia:
    "0.152286 1.052583 -0.204868 0 0 0.114503 0.786281 0.099216 0 0 -0.003882 -0.048116 1.051998 0 0 0 0 0 1 0",
  tritanopia:
    "1.255528 -0.076749 -0.178779 0 0 -0.078411 0.930809 0.147602 0 0 0.004733 0.691367 0.303900 0 0 0 0 0 1 0",
  grayscale:
    "0.2126 0.7152 0.0722 0 0 0.2126 0.7152 0.0722 0 0 0.2126 0.7152 0.0722 0 0 0 0 0 1 0",
};

export function cvdFilterDefs(mode) {
  if (!mode || mode === "normal" || !CVD_MATRICES[mode]) return null;
  return h("defs", { id: "fg-cvd-defs" }, [
    h(
      "filter",
      { id: `fg-cvd-${mode}`, "color-interpolation-filters": "linearRGB" },
      [h("feColorMatrix", { type: "matrix", values: CVD_MATRICES[mode] })],
    ),
  ]);
}

export function fmtNum(val, sig = 4) {
  if (!Number.isFinite(val)) return "—";
  if (val === 0) return "0";
  const abs = Math.abs(val);
  if (abs >= 1e5 || (abs > 0 && abs < 1e-3)) {
    return val.toExponential(2).replace("-", "−").replace("+", "");
  }
  return String(Number(val.toPrecision(sig))).replace(/^-/, "−");
}

export function fmtP(p) {
  if (!Number.isFinite(p)) return "P = —";
  if (p < 0.0001) return "P < 0.0001";
  if (p < 0.001) return `P = ${p.toExponential(1)}`;
  return `P = ${Number(p.toPrecision(3))}`;
}

export function pToStars(p) {
  if (!Number.isFinite(p)) return "—";
  if (p < 0.0001) return "****";
  if (p < 0.001) return "***";
  if (p < 0.01) return "**";
  if (p < 0.05) return "*";
  return "ns";
}

export function resolveLabel(raw, sheet, audience) {
  if (audience === "scicomm" && sheet?.scicomm?.aliases && sheet.scicomm.aliases[raw]) {
    return sheet.scicomm.aliases[raw];
  }
  return String(raw ?? "");
}

// Safe nice axis scale fixing v0.2.0 undefined-step & overflow bugs.
export function niceScale(values, { includeZero = false, targetTicks = 5, pad = 0.08 } = {}) {
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (Number.isFinite(v)) {
      if (v < min) min = v;
      if (v > max) max = v;
    }
  }
  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    return { min: 0, max: 1, ticks: [0, 0.5, 1] };
  }
  if (includeZero) {
    if (min > 0) min = 0;
    if (max < 0) max = 0;
  }
  if (min === max) {
    const bump = min === 0 ? 1 : Math.abs(min) * 0.25;
    min -= bump;
    max += bump;
  }
  const range = max - min;
  if (!Number.isFinite(range) || range === 0) {
    return { min: 0, max: 1, ticks: [0, 0.5, 1] };
  }
  const lo = min - (includeZero && min === 0 ? 0 : range * pad);
  const hi = max + (includeZero && max === 0 ? 0 : range * pad);
  const target = (hi - lo) / targetTicks;
  const pow10 = Math.floor(Math.log10(Math.max(1e-300, target)));
  const base = Math.pow(10, pow10);
  const mult = [1, 2, 2.5, 5, 10].find((m) => m * base >= target - 1e-12 * base) || 10;
  const step = mult * base;
  const niceMin = Math.floor(lo / step) * step;
  const niceMax = Math.ceil(hi / step) * step;
  const ticks = [];
  for (let t = niceMin; t <= niceMax + step * 0.01 && ticks.length < 14; t += step) {
    const clean = Math.abs(t) < step * 1e-10 ? 0 : Number(t.toPrecision(12));
    ticks.push(clean);
  }
  return { min: niceMin, max: niceMax, ticks };
}

export function drawShape(kind, cx, cy, r, attrs = {}, titleText = null) {
  const kids = titleText ? [h("title", {}, titleText)] : [];
  if (kind === "square") {
    return h("rect", { x: cx - r * 0.9, y: cy - r * 0.9, width: r * 1.8, height: r * 1.8, ...attrs }, kids);
  }
  if (kind === "triangle") {
    const d = `M ${cx} ${cy - r * 1.1} L ${cx + r * 1.05} ${cy + r * 0.85} L ${cx - r * 1.05} ${cy + r * 0.85} Z`;
    return h("path", { d, ...attrs }, kids);
  }
  if (kind === "inv-triangle") {
    const d = `M ${cx} ${cy + r * 1.1} L ${cx + r * 1.05} ${cy - r * 0.85} L ${cx - r * 1.05} ${cy - r * 0.85} Z`;
    return h("path", { d, ...attrs }, kids);
  }
  if (kind === "diamond") {
    const d = `M ${cx} ${cy - r * 1.15} L ${cx + r * 1.15} ${cy} L ${cx} ${cy + r * 1.15} L ${cx - r * 1.15} ${cy} Z`;
    return h("path", { d, ...attrs }, kids);
  }
  return h("circle", { cx, cy, r, ...attrs }, kids);
}

// Auto-stacking p-value bracket layout (greedy non-overlapping vertical tiers sorted by span).
export function layoutBrackets(comparisons, xMap, topY, stepY = 24, mode = "exact") {
  if (mode === "off" || !comparisons?.length) return [];
  const items = comparisons
    .filter((c) => xMap.has(c.groupA) && xMap.has(c.groupB))
    .map((c) => {
      const x1 = Math.min(xMap.get(c.groupA), xMap.get(c.groupB));
      const x2 = Math.max(xMap.get(c.groupA), xMap.get(c.groupB));
      return { ...c, x1, x2, span: x2 - x1 };
    })
    .sort((a, b) => a.span - b.span || a.x1 - b.x1);

  const tiers = [];
  const placed = [];
  for (const item of items) {
    let tierIdx = 0;
    while (tierIdx < tiers.length) {
      const overlap = tiers[tierIdx].some(([a, b]) => !(item.x2 < a + 4 || item.x1 > b - 4));
      if (!overlap) break;
      tierIdx++;
    }
    if (!tiers[tierIdx]) tiers[tierIdx] = [];
    tiers[tierIdx].push([item.x1, item.x2]);
    placed.push({
      ...item,
      y: topY - tierIdx * stepY,
      label: mode === "stars" ? pToStars(item.p) : fmtP(item.p),
    });
  }
  return placed;
}

// Iterative vertical collision relaxer for direct end-of-curve labels.
export function relaxLabelY(items, minGap = 14, minY = 20, maxY = 300) {
  if (!items.length) return [];
  const sorted = items.map((it) => ({ ...it, labelY: it.y })).sort((a, b) => a.labelY - b.labelY);
  for (let pass = 0; pass < 12; pass++) {
    let moved = false;
    for (let i = 1; i < sorted.length; i++) {
      const gap = sorted[i].labelY - sorted[i - 1].labelY;
      if (gap < minGap) {
        const push = (minGap - gap) / 2;
        sorted[i - 1].labelY -= push;
        sorted[i].labelY += push;
        moved = true;
      }
    }
    if (sorted[0].labelY < minY) sorted[0].labelY = minY;
    if (sorted[sorted.length - 1].labelY > maxY) sorted[sorted.length - 1].labelY = maxY;
    for (let i = sorted.length - 2; i >= 0; i--) {
      if (sorted[i].labelY > sorted[i + 1].labelY - minGap) {
        sorted[i].labelY = sorted[i + 1].labelY - minGap;
      }
    }
    if (!moved) break;
  }
  return sorted;
}

// Build dual-audience chrome (Peer journal title vs Saloni SciComm active-claim headline + subtitle + footer).
export function buildChromeHeader({ width, sheet, audience, panelLabel, defaultHeadline, defaultSubtitle }) {
  const nodes = [];
  let topOffset = 18;
  const padX = 20;

  if (audience === "scicomm") {
    const headline =
      (sheet.synthetic ? "Example · " : "") +
      (sheet.scicomm?.headline || defaultHeadline || sheet.title || "Scientific comparison");
    const hLines = wrapLines(headline, width - padX * 2, 17, 700, 2);
    hLines.forEach((line, i) => {
      nodes.push(
        h("text", { x: padX, y: topOffset + 16 + i * 21, "font-size": 17, "font-weight": 700, fill: INK }, line),
      );
    });
    topOffset += hLines.length * 21 + 4;
    const sub = sheet.scicomm?.subtitle || defaultSubtitle || "";
    if (sub) {
      const sLines = wrapLines(sub, width - padX * 2, 11.5, 400, 2);
      sLines.forEach((line, i) => {
        nodes.push(
          h("text", { x: padX, y: topOffset + 12 + i * 15, "font-size": 11.5, fill: MUTED }, line),
        );
      });
      topOffset += sLines.length * 15 + 6;
    }
  } else {
    let titleX = padX;
    if (panelLabel) {
      nodes.push(
        h("text", { x: padX, y: topOffset + 14, "font-size": 18, "font-weight": 700, fill: INK }, panelLabel),
      );
      titleX = padX + 20;
    }
    const peerTitle = (sheet.synthetic ? "Example · " : "") + (sheet.title || sheet.name || "");
    const fitted = fitText(peerTitle, width - titleX - padX, 15.5, 600, 11);
    nodes.push(
      h("text", { x: titleX, y: topOffset + 13, "font-size": fitted.fontSize, "font-weight": 600, fill: INK }, fitted.text),
    );
    topOffset += 26;
  }

  return { nodes, topOffset };
}

export function buildChromeFooter({ width, y, sheet, audience, readingGuide }) {
  if (audience !== "scicomm") return { nodes: [], extraHeight: 0 };
  const nodes = [];
  let cy = y;
  if (sheet.scicomm?.showReadingGuide !== false && readingGuide) {
    const gLines = wrapLines("How to read: " + readingGuide, width - 40, 10.5, 400, 2);
    gLines.forEach((line, i) => {
      nodes.push(h("text", { x: 20, y: cy + 12 + i * 14, "font-size": 10.5, fill: MUTED, "font-style": "italic" }, line));
    });
    cy += gLines.length * 14 + 4;
  }
  const footer =
    sheet.scicomm?.sourceFooter ||
    `${sheet.synthetic ? "Synthetic example data · " : ""}Generated locally with Fieldglass Studio`;
  const fitted = fitText(footer, width - 40, 9.8, 400, 9);
  nodes.push(h("text", { x: 20, y: cy + 12, "font-size": fitted.fontSize, fill: "#64748b" }, fitted.text));
  return { nodes, extraHeight: cy + 20 - y };
}
