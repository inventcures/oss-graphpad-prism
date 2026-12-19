const ns = "http://www.w3.org/2000/svg";
const ink = "#163542";
const muted = "#506570";
const colors = ["#00766c", "#c64d2b"];

function element(tag, attrs, content) {
  const node = document.createElementNS(ns, tag);
  for (const [key, value] of Object.entries(attrs))
    node.setAttribute(key, value);
  if (content !== undefined) node.textContent = content;
  return node;
}

function number(value) {
  return String(Number(value.toPrecision(4))).replace(/^-/, "−");
}

function scale(values) {
  let min = Infinity,
    max = -Infinity;
  for (const value of values) {
    min = Math.min(min, value);
    max = Math.max(max, value);
  }
  const target = (max - min) / 5;
  const base = 10 ** Math.floor(Math.log10(target));
  const step = [1, 2, 2.5, 5, 10].find((n) => n * base >= target) * base;
  const ticks = [];
  for (let i = 0; i < 8; i++) {
    const tick = (Math.ceil(min / step) + i) * step;
    if (tick > max + step * 0.01) break;
    ticks.push(tick);
  }
  return { ticks, y: (value) => 320 - 225 * ((value - min) / (max - min)) };
}

// Spread close observations horizontally without changing their measured values.
function spread(points, x, y, radius = 56) {
  // At this density overlap is unavoidable. Bound work per point and distribute
  // marks deterministically rather than scanning thousands of coincident values.
  if (points.length > 200) {
    const counts = new Map();
    return points.map((point) => {
      const py = y(point.value);
      const bin = Math.round(py / 12);
      const index = counts.get(bin) ?? 0;
      counts.set(bin, index + 1);
      const offset = ((index * 0.61803398875 + 0.5) % 1) - 0.5;
      return { ...point, py, px: x + 2 * radius * offset };
    });
  }
  const bins = new Map();
  let widest = 1;
  const positioned = points.map((point) => {
    const py = y(point.value);
    const bin = Math.floor(py / 14);
    const neighbors = [bin - 1, bin, bin + 1].flatMap((k) => bins.get(k) ?? []);
    const occupied = new Set(
      neighbors.filter((p) => Math.abs(p.py - py) < 14).map((p) => p.offset),
    );
    let offset = 0;
    while (occupied.has(offset)) offset = offset <= 0 ? 1 - offset : -offset;
    if (!bins.has(bin)) bins.set(bin, []);
    bins.get(bin).push({ offset, py });
    widest = Math.max(widest, Math.abs(offset));
    return { ...point, offset, py };
  });
  const spacing = Math.min(14, radius / widest);
  return positioned.map((point) => {
    return { ...point, px: x + point.offset * spacing };
  });
}

export function plot(
  { groups, difference, low, high },
  { title, unit, paired },
) {
  const effectUnit = unit.trim() === "%" ? "percentage points" : unit.trim();
  const description =
    groups[1].name +
    " minus " +
    groups[0].name +
    " has a mean difference of " +
    number(difference) +
    " " +
    effectUnit +
    " (95% confidence interval " +
    number(low) +
    " to " +
    number(high) +
    "). " +
    (paired
      ? "Lines connect matched units. Each open circle shows one paired change. "
      : "Independent groups. ") +
    "The diamond marks the mean difference.";
  const svg = element("svg", {
    width: "175mm",
    viewBox: "0 0 760 412",
    role: "img",
    "aria-label": title || "Comparison of two conditions",
    fill: ink,
    "font-family": "Arial, sans-serif",
  });
  svg.append(element("desc", {}, description));
  function draw(tag, attrs, tip) {
    const node = element(tag, attrs);
    if (tip) node.append(element("title", {}, tip));
    svg.append(node);
    return node;
  }
  const context = document.createElement("canvas").getContext("2d");
  function label(
    x,
    y,
    text,
    width,
    size = 15,
    weight = 400,
    anchor = "middle",
    fill = ink,
  ) {
    context.font = weight + " " + size + "px Arial";
    const fit = Math.min(1, width / context.measureText(text).width);
    svg.append(
      element(
        "text",
        {
          x,
          y,
          "text-anchor": anchor,
          fill,
          "font-weight": weight,
          "font-size": size * fit,
        },
        text,
      ),
    );
  }
  function line(x1, y1, x2, y2, stroke, width = 1, tip) {
    return draw("line", { x1, y1, x2, y2, stroke, "stroke-width": width }, tip);
  }
  draw("rect", { width: 760, height: 412, fill: "white" });
  label(18, 32, title, 725, 24, 600, "start");
  label(18, 66, unit || "Outcome", 400, 16, 600, "start");
  label(
    492,
    57,
    (paired ? "Change" : "Mean difference") +
      (effectUnit ? " (" + effectUnit + ")" : ""),
    245,
    16,
    600,
    "start",
  );
  if (paired) {
    label(606, 79, "Each pair", 100, 14, 600);
    label(708, 79, "Mean", 62, 14, 600);
  }
  line(466, 50, 466, 395, "#dce5e6");
  const raw = scale(groups.flatMap((g) => g.points.map((p) => p.value)));

  function axis({ ticks, y }, left, right) {
    for (const tick of ticks) {
      const ref = tick === 0;
      const grid = line(left, y(tick), right, y(tick), ref ? muted : "#dce5e6");
      if (ref) grid.setAttribute("stroke-dasharray", "5 4");
      label(
        left - 10,
        y(tick) + 5,
        String(Number(tick.toPrecision(14))).replace(/^-/, "−"),
        left === 82 ? 62 : 72,
        14,
        400,
        "end",
        muted,
      );
    }
  }
  axis(raw, 82, 438);

  const centers = [166, 352];
  const sets = groups.map((g, i) => spread(g.points, centers[i], raw.y));
  const changes = [];
  if (paired) {
    const matches = new Map(sets[1].map((p) => [p.id, p]));
    for (const p of sets[0]) {
      const q = matches.get(p.id);
      changes.push({ id: p.id, value: q.value - p.value });
      line(p.px, p.py, q.px, q.py, "#a4b3b8", 1.5, p.id).setAttribute(
        "data-unit",
        p.id,
      );
    }
  }
  groups.forEach(({ mean, name }, i) => {
    const x = centers[i];
    const color = colors[i];
    for (const { px, py, id, value } of sets[i]) {
      const attrs = i
        ? { x: px - 5.5, y: py - 5.5, width: 11, height: 11 }
        : { cx: px, cy: py, r: 6 };
      draw(
        i ? "rect" : "circle",
        {
          ...attrs,
          "data-unit": id,
          "data-group": name,
          fill: color,
          stroke: "white",
          "stroke-width": 1.3,
        },
        id + " · " + name + " · " + value + " " + unit,
      );
    }
    const mx = x + (i ? 1 : -1) * 72;
    line(
      mx - 10,
      raw.y(mean),
      mx + 10,
      raw.y(mean),
      color,
      4,
      "Mean " + mean + " " + unit,
    );
    label(x, 362, name, 168, 17, 600, "middle", color);
    label(
      x,
      386,
      "Mean " + number(mean) + "   (n = " + sets[i].length + ")",
      175,
      14,
      400,
      "middle",
      muted,
    );
  });
  const effect = scale([0, low, high, ...changes.map((p) => p.value)]);
  axis(effect, 552, 740);
  for (const { px, py, id, value } of spread(changes, 606, effect.y, 46)) {
    draw(
      "circle",
      {
        "data-unit": id,
        cx: px,
        cy: py,
        r: 5,
        stroke: ink,
        "stroke-width": 1.6,
        fill: "white",
      },
      id + " · Change " + number(value) + " " + effectUnit,
    );
  }
  const x = paired ? 708 : 646;
  const y = effect.y(difference);
  line(x, effect.y(low), x, effect.y(high), ink, 3);
  for (const limit of [low, high])
    line(x - 14, effect.y(limit), x + 14, effect.y(limit), ink, 3);
  draw(
    "path",
    {
      d: "M " + x + " " + (y - 10) + " l 10 10 -10 10 -10 -10 Z",
      stroke: "white",
      "stroke-width": 1.4,
    },
    "Mean difference " + difference + " " + effectUnit,
  );
  label(618, 362, groups[1].name + " − " + groups[0].name, 255, 17, 600);
  label(
    618,
    386,
    number(difference) +
      "  (95% CI " +
      number(low) +
      " to " +
      number(high) +
      ")",
    250,
    14,
    400,
    "middle",
    muted,
  );
  return svg;
}
