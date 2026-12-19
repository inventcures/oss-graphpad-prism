(() => {
  // reading.js
  function escapeText(value2) {
    return String(value2).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  }
  function readingCopy(project2, { result: result2, technical, publicText, svg }) {
    const [a, b] = result2.groups;
    const title = escapeText(project2.title || "Comparison of two conditions");
    const headings = project2.paired ? ["Unit ID", a.name, b.name, b.name + " minus " + a.name] : ["Unit ID", "Condition", "Value"];
    const rows = project2.paired ? a.points.map(({ id, value: value2 }, i) => {
      const other = b.points[i].value;
      return [id, value2, other, Number((other - value2).toPrecision(12))];
    }) : result2.groups.flatMap(
      (group) => group.points.map(({ id, value: value2 }) => [id, group.name, value2])
    );
    return `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>body{font:17px/1.5 system-ui;color:#163542;max-width:850px;margin:3vw auto;padding:1rem;overflow-wrap:anywhere}svg,table{width:100%;height:auto}table{border-collapse:collapse;font-variant-numeric:tabular-nums}td,th{padding:.4em;border-bottom:1px solid #ccd9da;text-align:right}th:first-child,td:first-child{text-align:left}tr,svg{break-inside:avoid}</style>
<h1>${title}</h1><p>${escapeText(publicText)}</p>
${svg.outerHTML}
<h2>Statistical summary</h2><p>${escapeText(technical)}</p>
<table><caption>Analyzed values ${escapeText(project2.unit)}${project2.paired && project2.unit.trim() === "%" ? " (differences in percentage points)" : ""}</caption>
<thead><tr>${headings.map((h) => '<th scope="col">' + escapeText(h) + "</th>").join("")}</tr></thead>
<tbody>${rows.map((row) => "<tr>" + row.map((x) => "<td>" + escapeText(x) + "</td>").join("") + "</tr>").join("\n")}</tbody></table></html>`;
  }

  // stats.js
  function halfRatio(a) {
    let correction = 0;
    while (a < 16) {
      correction -= Math.log1p(0.5 / a);
      a++;
    }
    const z = 1 / (a * a);
    return correction + Math.log(a) / 2 + (-1 / 8 + z * (1 / 192 + z * (-1 / 640 + z * (17 / 14336 - z * 31 / 18432)))) / a;
  }
  function fraction(x, a, b) {
    const safe = (n) => Math.abs(n) < 1e-280 ? 1e-280 : n;
    let c = 1;
    let d = 1 / safe(1 - (a + b) * x / (a + 1));
    let product = d;
    for (let i = 1; i <= 1e3; i++) {
      const s = a + 2 * i;
      const even = i * (b - i) * x / ((s - 1) * s);
      const odd = -(a + i) * (a + b + i) * x / (s * (s + 1));
      for (const coefficient of [even, odd]) {
        d = 1 / safe(1 + coefficient * d);
        c = safe(1 + coefficient / c);
        product *= c * d;
      }
      if (Math.abs(c * d - 1) < 1e-14) return product;
    }
    throw Error("Unable to calculate a reliable t probability.");
  }
  function twoSided(t, df) {
    const a = df / 2;
    const r = t * t / df;
    const x = 1 / (1 + r);
    const y = r * x;
    if (!x) return 0;
    const factor = Math.exp(
      halfRatio(a) - Math.log(Math.PI) / 2 - a * Math.log1p(r) + Math.log(y) / 2
    );
    return y > 1.5 / (a + 2.5) ? factor * fraction(x, a, 0.5) / a : 1 - 2 * factor * fraction(y, 0.5, a);
  }
  function critical(df) {
    let lower = 0, upper = 13;
    for (let i = 0; i < 50; i++) {
      const mid = (lower + upper) / 2;
      if (twoSided(mid, df) > 0.05) lower = mid;
      else upper = mid;
    }
    return upper;
  }
  function origin(values) {
    const min = Math.min(...values);
    const max = Math.max(...values);
    if (min * 2 >= max) return min;
    if (max * 2 <= min) return max;
    return 0;
  }
  function mean(values, offset = origin(values)) {
    if (values.length === 1) return values[0];
    let sum = 0, correction = 0;
    for (const x of values) {
      const value2 = x - offset;
      const next = sum + value2;
      correction += Math.abs(sum) >= Math.abs(value2) ? sum - next + value2 : value2 - next + sum;
      sum = next;
    }
    return offset + (sum + correction) / values.length;
  }
  function standardError(values, measurements = values) {
    const min = Math.min(...values);
    const max = Math.max(...values);
    if (max === min) return 0;
    const scale2 = Math.max(...measurements.map(Math.abs));
    if (max - min <= 10 * Number.EPSILON * scale2)
      throw Error(
        "The variation is too small to distinguish from rounding. Check the original readings."
      );
    const offset = origin(values);
    const centered = values.map((x) => x - offset);
    const m = mean(centered, 0);
    return Math.hypot(...centered.map((x) => x - m)) / Math.sqrt(values.length * (values.length - 1));
  }
  function analyze({
    rows,
    paired = false,
    repeats = false,
    reverse = false
  }) {
    const data = /* @__PURE__ */ new Map();
    for (const [index, row] of rows.entries()) {
      if (row.length !== 3)
        throw Error(`Row ${index + 1} needs exactly three fields.`);
      const [id, name, raw] = row.map((x) => x.trim());
      if (row.some((value3) => value3 !== value3.trim()))
        throw Error(
          `Row ${index + 1} contains extra spaces. Remove spaces at the start or end of each cell.`
        );
      if (!id || !name)
        throw Error(`Row ${index + 1} needs a unit ID and condition.`);
      if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(raw))
        throw Error(`Enter a numeric outcome in row ${index + 1}.`);
      const value2 = Number(raw);
      if (!Number.isFinite(value2) || value2 === 0 && /[1-9]/.test(raw.split(/e/i)[0]))
        throw Error(
          `The outcome in row ${index + 1} is outside the numeric range. Rescale the measurements.`
        );
      if (!data.has(name)) {
        if (data.size === 2)
          throw Error(
            `Row ${index + 1} introduces a third condition, ${name}. Check its spelling or compare just two conditions.`
          );
        data.set(name, /* @__PURE__ */ new Map());
      }
      const units = data.get(name);
      if (units.has(id) && !repeats)
        throw Error(
          `Row ${index + 1} repeats ID ${id} in ${name}. Confirm averaging or correct the ID.`
        );
      if (!units.has(id)) units.set(id, { row: index + 1, values: [] });
      units.get(id).values.push(value2);
    }
    if (data.size !== 2) throw Error("Enter exactly two conditions.");
    const [first, second] = data.keys();
    for (const [name, units] of data) {
      if (!paired && name === first) continue;
      const other = name === first ? second : first;
      for (const [id, { row }] of units) {
        const match = data.get(other).get(id);
        if (paired && !match)
          throw Error(
            `Row ${row} has ID ${id} in ${name} but no match in ${other}. Check the ID or add the missing measurement.`
          );
        if (!paired && match)
          throw Error(
            `Row ${Math.max(row, match.row)} shares ID ${id} across conditions. Use distinct IDs for independent groups or pair measurements from the same unit.`
          );
      }
    }
    for (const [name, units] of data)
      if (units.size < 2)
        throw Error(`${name} needs at least two independent units.`);
    const groups = Array.from(data, ([name, units]) => {
      const points = Array.from(units, ([id, { values }]) => ({
        id,
        value: mean(values)
      }));
      if (paired) points.sort((a2, b2) => a2.id < b2.id ? -1 : a2.id > b2.id ? 1 : 0);
      return { name, points, mean: mean(points.map((p) => p.value)) };
    });
    if (reverse) groups.reverse();
    const [a, b] = groups.map((g) => g.points.map((p) => p.value));
    let difference, se, df;
    if (paired) {
      const changes = b.map((value2, i) => value2 - a[i]);
      difference = mean(changes);
      se = standardError(changes, [...a, ...b]);
      df = changes.length - 1;
    } else {
      const offset = origin([...a, ...b]);
      difference = offset ? mean(
        b.map((x) => x - offset),
        0
      ) - mean(
        a.map((x) => x - offset),
        0
      ) : groups[1].mean - groups[0].mean;
      const sa = standardError(a), sb = standardError(b);
      se = Math.hypot(sa, sb);
      df = 1 / ((sa / se) ** 4 / (a.length - 1) + (sb / se) ** 4 / (b.length - 1));
    }
    if (!(se > 10 * Number.EPSILON * Math.abs(difference)) || se < 2 ** -1022 || !Number.isFinite(se) || !Number.isFinite(df) || groups.some((group) => !Number.isFinite(group.mean)))
      throw Error(
        "Cannot estimate uncertainty. Check for zero variation or extreme values."
      );
    const width = critical(df) * se;
    if (!Number.isFinite(Math.abs(difference) + width))
      throw Error(
        "Cannot estimate uncertainty at this scale. Rescale the measurements."
      );
    return {
      groups,
      difference,
      low: difference - width,
      high: difference + width,
      p: twoSided(difference / se, df),
      df
    };
  }

  // report.js
  var fmt = (x) => String(Number(x.toPrecision(4)));
  function report(project2) {
    const result2 = analyze(project2);
    const {
      groups: [a, b],
      difference,
      low,
      high,
      p,
      df
    } = result2;
    const { paired, unit, rows, synthetic } = project2;
    const n = a.points.length, m = b.points.length;
    const count = paired ? n + " pairs" : n + " units in " + a.name + " and " + m + " in " + b.name;
    const units = unit.trim() === "%" ? "percentage points" : unit.trim();
    const suffix = units ? " " + units : "";
    const contrast = b.name + " minus " + a.name;
    const repeatCount = rows.length - n - m;
    const method = repeatCount ? " Technical readings were averaged within each unit and condition before analysis." : "";
    const sample = count + " across " + rows.length + " measurements.";
    const pValue = p === 0 ? "< 1e-300" : "= " + fmt(p);
    const lead = synthetic ? "Synthetic example. " : "";
    const interval = fmt(low) + " to " + fmt(high) + suffix;
    const technical = lead + contrast + ", mean difference " + fmt(difference) + suffix + " (95% confidence interval " + interval + "). Two-sided " + (paired ? "paired" : "Welch") + " t test, df = " + fmt(df) + ", P " + pValue + ". Analysis included " + sample + method;
    const observation = "The average for " + b.name + " was " + (difference === 0 ? "the same as" : fmt(Math.abs(difference)) + suffix + (difference > 0 ? " higher than" : " lower than")) + " the average for " + a.name + ".";
    const interpretation = low <= 0 && high >= 0 ? "The interval includes zero, so the data are also compatible with no mean difference." : paired ? b.points.filter(
      (point, i) => difference > 0 ? point.value > a.points[i].value : point.value < a.points[i].value
    ).length + " of " + n + " pairs had a " + (difference > 0 ? "higher" : "lower") + " value in " + b.name + "." : "The interval excludes zero. The design determines whether a causal interpretation is justified.";
    const publicText = lead + observation + " The comparison uses " + sample + " The 95% confidence interval for the difference (" + contrast + ") is " + interval + ". " + interpretation + method;
    function vector(g) {
      const values = new Map(g.points.map((point) => [point.id, []]));
      for (const [id, name, raw] of rows)
        if (name.trim() === g.name) values.get(id.trim()).push(Number(raw));
      return "vapply(list(" + [...values.values()].map((v) => "c(" + v.join(", ") + ")").join(",\n  ") + "), mean, numeric(1))";
    }
    const script = "# " + lead + "Each list element holds readings for one unit. IDs omitted.\n# " + (paired ? "List positions are matched by ID." : "Independent groups.") + "\n# b minus a: " + contrast.replace(/[\r\n\u2028\u2029]/g, " ") + "\na <- " + vector(a) + "\nb <- " + vector(b) + "\nprint(t.test(b, a, paired = " + (paired ? "TRUE" : "FALSE") + ", conf.level = 0.95))\n";
    return {
      result: result2,
      technical,
      publicText,
      script,
      units,
      contrast,
      count,
      interval,
      observation,
      interpretation,
      pValue,
      repeatCount
    };
  }

  // plot.js
  var ns = "http://www.w3.org/2000/svg";
  var ink = "#163542";
  var muted = "#506570";
  var colors = ["#00766c", "#c64d2b"];
  function element(tag, attrs, content) {
    const node = document.createElementNS(ns, tag);
    for (const [key, value2] of Object.entries(attrs))
      node.setAttribute(key, value2);
    if (content !== void 0) node.textContent = content;
    return node;
  }
  function number(value2) {
    return String(Number(value2.toPrecision(4))).replace(/^-/, "\u2212");
  }
  function scale(values) {
    let min = Infinity, max = -Infinity;
    for (const value2 of values) {
      min = Math.min(min, value2);
      max = Math.max(max, value2);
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
    return { ticks, y: (value2) => 320 - 225 * ((value2 - min) / (max - min)) };
  }
  function spread(points, x, y, radius = 56) {
    if (points.length > 200) {
      const counts = /* @__PURE__ */ new Map();
      return points.map((point) => {
        const py = y(point.value);
        const bin = Math.round(py / 12);
        const index = counts.get(bin) ?? 0;
        counts.set(bin, index + 1);
        const offset = (index * 0.61803398875 + 0.5) % 1 - 0.5;
        return { ...point, py, px: x + 2 * radius * offset };
      });
    }
    const bins = /* @__PURE__ */ new Map();
    let widest = 1;
    const positioned = points.map((point) => {
      const py = y(point.value);
      const bin = Math.floor(py / 14);
      const neighbors = [bin - 1, bin, bin + 1].flatMap((k) => bins.get(k) ?? []);
      const occupied = new Set(
        neighbors.filter((p) => Math.abs(p.py - py) < 14).map((p) => p.offset)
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
  function plot({ groups, difference, low, high }, { title, unit, paired }) {
    const effectUnit = unit.trim() === "%" ? "percentage points" : unit.trim();
    const description = groups[1].name + " minus " + groups[0].name + " has a mean difference of " + number(difference) + " " + effectUnit + " (95% confidence interval " + number(low) + " to " + number(high) + "). " + (paired ? "Lines connect matched units. Each open circle shows one paired change. " : "Independent groups. ") + "The diamond marks the mean difference.";
    const svg = element("svg", {
      width: "175mm",
      viewBox: "0 0 760 412",
      role: "img",
      "aria-label": title || "Comparison of two conditions",
      fill: ink,
      "font-family": "Arial, sans-serif"
    });
    svg.append(element("desc", {}, description));
    function draw(tag, attrs, tip) {
      const node = element(tag, attrs);
      if (tip) node.append(element("title", {}, tip));
      svg.append(node);
      return node;
    }
    const context = document.createElement("canvas").getContext("2d");
    function label(x2, y2, text2, width, size = 15, weight = 400, anchor = "middle", fill = ink) {
      context.font = weight + " " + size + "px Arial";
      const fit = Math.min(1, width / context.measureText(text2).width);
      svg.append(
        element(
          "text",
          {
            x: x2,
            y: y2,
            "text-anchor": anchor,
            fill,
            "font-weight": weight,
            "font-size": size * fit
          },
          text2
        )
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
      (paired ? "Change" : "Mean difference") + (effectUnit ? " (" + effectUnit + ")" : ""),
      245,
      16,
      600,
      "start"
    );
    if (paired) {
      label(606, 79, "Each pair", 100, 14, 600);
      label(708, 79, "Mean", 62, 14, 600);
    }
    line(466, 50, 466, 395, "#dce5e6");
    const raw = scale(groups.flatMap((g) => g.points.map((p) => p.value)));
    function axis({ ticks, y: y2 }, left, right) {
      for (const tick of ticks) {
        const ref = tick === 0;
        const grid = line(left, y2(tick), right, y2(tick), ref ? muted : "#dce5e6");
        if (ref) grid.setAttribute("stroke-dasharray", "5 4");
        label(
          left - 10,
          y2(tick) + 5,
          String(Number(tick.toPrecision(14))).replace(/^-/, "\u2212"),
          left === 82 ? 62 : 72,
          14,
          400,
          "end",
          muted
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
          p.id
        );
      }
    }
    groups.forEach(({ mean: mean2, name }, i) => {
      const x2 = centers[i];
      const color = colors[i];
      for (const { px, py, id, value: value2 } of sets[i]) {
        const attrs = i ? { x: px - 5.5, y: py - 5.5, width: 11, height: 11 } : { cx: px, cy: py, r: 6 };
        draw(
          i ? "rect" : "circle",
          {
            ...attrs,
            "data-unit": id,
            "data-group": name,
            fill: color,
            stroke: "white",
            "stroke-width": 1.3
          },
          id + " \xB7 " + name + " \xB7 " + value2 + " " + unit
        );
      }
      const mx = x2 + (i ? 1 : -1) * 72;
      line(
        mx - 10,
        raw.y(mean2),
        mx + 10,
        raw.y(mean2),
        color,
        4,
        "Mean " + mean2 + " " + unit
      );
      label(x2, 362, name, 168, 17, 600, "middle", color);
      label(
        x2,
        386,
        "Mean " + number(mean2) + "   (n = " + sets[i].length + ")",
        175,
        14,
        400,
        "middle",
        muted
      );
    });
    const effect = scale([0, low, high, ...changes.map((p) => p.value)]);
    axis(effect, 552, 740);
    for (const { px, py, id, value: value2 } of spread(changes, 606, effect.y, 46)) {
      draw(
        "circle",
        {
          "data-unit": id,
          cx: px,
          cy: py,
          r: 5,
          stroke: ink,
          "stroke-width": 1.6,
          fill: "white"
        },
        id + " \xB7 Change " + number(value2) + " " + effectUnit
      );
    }
    const x = paired ? 708 : 646;
    const y = effect.y(difference);
    line(x, effect.y(low), x, effect.y(high), ink, 3);
    for (const limit2 of [low, high])
      line(x - 14, effect.y(limit2), x + 14, effect.y(limit2), ink, 3);
    draw(
      "path",
      {
        d: "M " + x + " " + (y - 10) + " l 10 10 -10 10 -10 -10 Z",
        stroke: "white",
        "stroke-width": 1.4
      },
      "Mean difference " + difference + " " + effectUnit
    );
    label(618, 362, groups[1].name + " \u2212 " + groups[0].name, 255, 17, 600);
    label(
      618,
      386,
      number(difference) + "  (95% CI " + number(low) + " to " + number(high) + ")",
      250,
      14,
      400,
      "middle",
      muted
    );
    return svg;
  }

  // node_modules/d3-dsv/src/dsv.js
  var EOL = {};
  var EOF = {};
  var QUOTE = 34;
  var NEWLINE = 10;
  var RETURN = 13;
  function objectConverter(columns) {
    return new Function("d", "return {" + columns.map(function(name, i) {
      return JSON.stringify(name) + ": d[" + i + '] || ""';
    }).join(",") + "}");
  }
  function customConverter(columns, f) {
    var object = objectConverter(columns);
    return function(row, i) {
      return f(object(row), i, columns);
    };
  }
  function inferColumns(rows) {
    var columnSet = /* @__PURE__ */ Object.create(null), columns = [];
    rows.forEach(function(row) {
      for (var column in row) {
        if (!(column in columnSet)) {
          columns.push(columnSet[column] = column);
        }
      }
    });
    return columns;
  }
  function pad(value2, width) {
    var s = value2 + "", length = s.length;
    return length < width ? new Array(width - length + 1).join(0) + s : s;
  }
  function formatYear(year) {
    return year < 0 ? "-" + pad(-year, 6) : year > 9999 ? "+" + pad(year, 6) : pad(year, 4);
  }
  function formatDate(date) {
    var hours = date.getUTCHours(), minutes = date.getUTCMinutes(), seconds = date.getUTCSeconds(), milliseconds = date.getUTCMilliseconds();
    return isNaN(date) ? "Invalid Date" : formatYear(date.getUTCFullYear(), 4) + "-" + pad(date.getUTCMonth() + 1, 2) + "-" + pad(date.getUTCDate(), 2) + (milliseconds ? "T" + pad(hours, 2) + ":" + pad(minutes, 2) + ":" + pad(seconds, 2) + "." + pad(milliseconds, 3) + "Z" : seconds ? "T" + pad(hours, 2) + ":" + pad(minutes, 2) + ":" + pad(seconds, 2) + "Z" : minutes || hours ? "T" + pad(hours, 2) + ":" + pad(minutes, 2) + "Z" : "");
  }
  function dsv_default(delimiter) {
    var reFormat = new RegExp('["' + delimiter + "\n\r]"), DELIMITER = delimiter.charCodeAt(0);
    function parse(text2, f) {
      var convert, columns, rows = parseRows(text2, function(row, i) {
        if (convert) return convert(row, i - 1);
        columns = row, convert = f ? customConverter(row, f) : objectConverter(row);
      });
      rows.columns = columns || [];
      return rows;
    }
    function parseRows(text2, f) {
      var rows = [], N = text2.length, I = 0, n = 0, t, eof = N <= 0, eol = false;
      if (text2.charCodeAt(N - 1) === NEWLINE) --N;
      if (text2.charCodeAt(N - 1) === RETURN) --N;
      function token() {
        if (eof) return EOF;
        if (eol) return eol = false, EOL;
        var i, j = I, c;
        if (text2.charCodeAt(j) === QUOTE) {
          while (I++ < N && text2.charCodeAt(I) !== QUOTE || text2.charCodeAt(++I) === QUOTE) ;
          if ((i = I) >= N) eof = true;
          else if ((c = text2.charCodeAt(I++)) === NEWLINE) eol = true;
          else if (c === RETURN) {
            eol = true;
            if (text2.charCodeAt(I) === NEWLINE) ++I;
          }
          return text2.slice(j + 1, i - 1).replace(/""/g, '"');
        }
        while (I < N) {
          if ((c = text2.charCodeAt(i = I++)) === NEWLINE) eol = true;
          else if (c === RETURN) {
            eol = true;
            if (text2.charCodeAt(I) === NEWLINE) ++I;
          } else if (c !== DELIMITER) continue;
          return text2.slice(j, i);
        }
        return eof = true, text2.slice(j, N);
      }
      while ((t = token()) !== EOF) {
        var row = [];
        while (t !== EOL && t !== EOF) row.push(t), t = token();
        if (f && (row = f(row, n++)) == null) continue;
        rows.push(row);
      }
      return rows;
    }
    function preformatBody(rows, columns) {
      return rows.map(function(row) {
        return columns.map(function(column) {
          return formatValue(row[column]);
        }).join(delimiter);
      });
    }
    function format(rows, columns) {
      if (columns == null) columns = inferColumns(rows);
      return [columns.map(formatValue).join(delimiter)].concat(preformatBody(rows, columns)).join("\n");
    }
    function formatBody(rows, columns) {
      if (columns == null) columns = inferColumns(rows);
      return preformatBody(rows, columns).join("\n");
    }
    function formatRows(rows) {
      return rows.map(formatRow).join("\n");
    }
    function formatRow(row) {
      return row.map(formatValue).join(delimiter);
    }
    function formatValue(value2) {
      return value2 == null ? "" : value2 instanceof Date ? formatDate(value2) : reFormat.test(value2 += "") ? '"' + value2.replace(/"/g, '""') + '"' : value2;
    }
    return {
      parse,
      parseRows,
      format,
      formatBody,
      formatRows,
      formatRow,
      formatValue
    };
  }

  // node_modules/d3-dsv/src/csv.js
  var csv = dsv_default(",");
  var csvParse = csv.parse;
  var csvParseRows = csv.parseRows;
  var csvFormat = csv.format;
  var csvFormatBody = csv.formatBody;
  var csvFormatRows = csv.formatRows;
  var csvFormatRow = csv.formatRow;
  var csvFormatValue = csv.formatValue;

  // node_modules/d3-dsv/src/tsv.js
  var tsv = dsv_default("	");
  var tsvParse = tsv.parse;
  var tsvParseRows = tsv.parseRows;
  var tsvFormat = tsv.format;
  var tsvFormatBody = tsv.formatBody;
  var tsvFormatRows = tsv.formatRows;
  var tsvFormatRow = tsv.formatRow;
  var tsvFormatValue = tsv.formatValue;

  // data.js
  var header = ["id", "condition", "value"];
  var limit = 1e4;
  var idLabel = /^(unit[ _-]?)?id$|^donor$|^subject$|^sample$/i;
  var unsafe = /[\u0000-\u001f\u007f]/;
  function fields(text2) {
    const source = text2.replace(/^\uFEFF/, "").replace(/(?:\r?\n)+$/, "");
    if (!source) throw Error("Paste measurements or choose a file.");
    if (source.length > 4e6)
      throw Error("Choose a file smaller than 4 million characters.");
    const delimiter = source.split(/[\r\n]/, 1)[0].includes("	") ? "	" : ",";
    const token = new RegExp(
      '(?:"(?:[^"\\r\\n]|"")*"|[^"' + delimiter + "\\r\\n]*)(?:" + delimiter + "|$)",
      "y"
    );
    const lines = source.split(/\r\n|\r|\n/);
    if (lines.length > limit + 1) throw Error("Use at most 10,000 readings.");
    lines.forEach((line, i) => {
      let pos = 0;
      while (pos < line.length) {
        token.lastIndex = pos;
        if (!token.test(line))
          throw Error(
            "Line " + (i + 1) + ": check quotes. Each reading must fit on one line."
          );
        pos = token.lastIndex;
      }
    });
    const rows = (delimiter === "	" ? tsvParseRows : csvParseRows)(source);
    rows.forEach((row, i) => {
      if (row.some((v) => unsafe.test(v) || v !== v.trim()))
        throw Error(
          "Line " + (i + 1) + ": remove extra spaces or control characters."
        );
    });
    return rows;
  }
  function check(rows) {
    if (!Array.isArray(rows) || !rows.length || rows.length > limit)
      throw Error("Use 1 to 10,000 readings.");
    rows.forEach((row, i) => {
      if (!Array.isArray(row) || row.length !== 3 || row.some((v) => typeof v !== "string" || unsafe.test(v)))
        throw Error("Row " + (i + 1) + ": expected ID, condition and value.");
    });
  }
  function longHeader(row) {
    return row.length === 3 && idLabel.test(row[0]) && /^(condition|group)$/i.test(row[1]) && /^(value|measurement|outcome)$/i.test(row[2]);
  }
  function importRows(text2, { paired, format = "auto" }) {
    const rows = fields(text2);
    const headings = rows[0];
    if (format === "long" || format === "auto" && longHeader(headings)) {
      if (longHeader(headings)) rows.shift();
      check(rows);
      return rows;
    }
    const hasID = headings.length === 3;
    const names2 = headings.slice(hasID ? 1 : 0);
    if (format === "auto" && (hasID && !idLabel.test(headings[0]) || names2.some((n) => Number.isFinite(Number(n)))))
      throw Error(
        "Choose a format. Long rows use ID, condition, value. Wide columns need names above the numbers."
      );
    if (names2.length !== 2 || names2[0] === names2[1] || names2.some((n) => !n || Number.isFinite(Number(n))))
      throw Error(
        "Add two distinct condition names as column headers, for example Before,After."
      );
    if (hasID && !paired)
      throw Error(
        "A shared ID column implies a pair. For independent groups, use two value columns or long format with distinct IDs."
      );
    const output = [];
    rows.slice(1).forEach((row, i) => {
      if (row.length !== headings.length)
        throw Error("Line " + (i + 2) + ": match the number of headers.");
      const values = row.slice(hasID ? 1 : 0);
      if (values.some((v) => v !== "" && !Number.isFinite(Number(v))))
        throw Error(
          "Line " + (i + 2) + ": enter a number in " + names2[values.findIndex((v) => !Number.isFinite(Number(v)))] + "."
        );
      if (paired && values.includes("") || values.every((v) => !v))
        throw Error(
          "Line " + (i + 2) + ": missing measurement. Check both columns."
        );
      values.forEach((v, j) => {
        if (v !== "")
          output.push([
            hasID ? row[0] : (paired ? "P" : j ? "B" : "A") + (i + 1),
            names2[j],
            v
          ]);
      });
    });
    check(output);
    return paired ? output : output.filter((r) => r[1] === names2[0]).concat(output.filter((r) => r[1] === names2[1]));
  }
  function pairedRows(rows) {
    const groups = [...new Set(rows.map((r) => r[1]))];
    if (groups.length !== 2) return null;
    const pairs = /* @__PURE__ */ new Map();
    for (const [i, [id, name]] of rows.entries()) {
      const pair = pairs.get(id) ?? [null, null];
      const side = groups.indexOf(name);
      if (pair[side] !== null) return null;
      pair[side] = i;
      pairs.set(id, pair);
    }
    return [...pairs.values()].some((p) => p.includes(null)) ? null : [...pairs.values()];
  }
  function parseProject(text2) {
    const {
      version,
      title,
      unit,
      paired,
      repeats,
      reverse = false,
      synthetic = false,
      rows
    } = JSON.parse(text2);
    if (version !== 1 || typeof synthetic !== "boolean" || typeof reverse !== "boolean" || typeof title !== "string" || typeof unit !== "string" || typeof paired !== "boolean" || typeof repeats !== "boolean")
      throw Error("Expected a Fieldglass version 1 project.");
    check(rows);
    return { version, title, unit, paired, repeats, reverse, rows, synthetic };
  }
  function csv2(project2) {
    return csvFormatRows([header, ...project2.rows]);
  }

  // main.js
  function evaluate(project2) {
    const summary = report(project2);
    const title = (project2.synthetic ? "Example \xB7 " : "") + (project2.title || "Comparison of two conditions");
    return { ...summary, svg: plot(summary.result, { ...project2, title }) };
  }
  function figureFile(project2, width) {
    const { svg } = evaluate(project2);
    svg.querySelectorAll("title").forEach((node) => node.remove());
    svg.querySelectorAll("[data-unit]").forEach((node) => {
      node.removeAttribute("data-unit");
      node.removeAttribute("data-group");
    });
    const mm = String(width) === "89" ? 89 : 175;
    svg.setAttribute("width", mm + "mm");
    svg.setAttribute("height", mm * 412 / 760 + "mm");
    return new Blob([new XMLSerializer().serializeToString(svg)], {
      type: "image/svg+xml"
    });
  }
  async function raster(blob) {
    const url = URL.createObjectURL(blob);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = 3040;
      canvas.height = 1648;
      canvas.getContext("2d").drawImage(img, 0, 0, 3040, 1648);
      return await new Promise(
        (resolve, reject) => canvas.toBlob(
          (b) => b ? resolve(b) : reject(Error("Unable to create PNG. Try SVG."))
        )
      );
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  async function download(kind, project2, width) {
    let blob;
    if (kind === "png" || kind === "svg") {
      blob = figureFile(project2, width);
      if (kind === "png") blob = await raster(blob);
    } else if (kind === "html")
      blob = new Blob([readingCopy(project2, evaluate(project2))], {
        type: "text/html"
      });
    else if (kind === "r")
      blob = new Blob([report(project2).script], { type: "text/plain" });
    else if (kind === "csv") {
      if (project2.rows.some(
        (row) => row.slice(0, 2).some((v) => /^\s*[=+@-]/.test(v)) || !Number.isFinite(Number(row[2]))
      ))
        throw Error(
          "Check numbers and remove formula prefixes from labels before spreadsheet export."
        );
      blob = new Blob([csv2(project2)], { type: "text/csv" });
    } else {
      const text2 = JSON.stringify(project2, null, 2);
      parseProject(text2);
      blob = new Blob([text2], { type: "application/json" });
    }
    const link = document.createElement("a");
    link.download = (project2.synthetic ? "example-" : "") + (project2.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 64).replace(/^-|-$/g, "") || "fieldglass") + "." + kind;
    link.href = URL.createObjectURL(blob);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 3e4);
  }

  // workspace.js
  var $ = (id) => document.getElementById(id);
  var text = (id, value2) => {
    $(id).textContent = value2;
  };
  var names = (rows) => [...new Set(rows.map((r) => r[1]))];
  function table(headings, rows) {
    const el = document.createElement("table");
    const head = el.createTHead().insertRow();
    for (const name of headings) {
      const th = document.createElement("th");
      th.textContent = name;
      head.append(th);
    }
    const body = el.createTBody();
    for (const row of rows) {
      const tr = body.insertRow();
      for (const value2 of row) tr.insertCell().textContent = value2;
    }
    return el;
  }
  function renderGrid(project2, wide2, { edit, remove, paste }) {
    const { rows } = project2;
    const pairs = project2.paired ? pairedRows(rows) : null;
    const groups = names(rows);
    wide2 = wide2 && !!pairs;
    const grid = $("grid");
    const head = grid.tHead;
    const body = grid.tBodies[0];
    head.replaceChildren();
    body.replaceChildren();
    const header2 = head.insertRow();
    const columns = wide2 ? ["ID", ...groups] : ["Unit ID", "Condition", "Value"];
    for (const [i, name] of ["#", ...columns, ""].entries()) {
      const th = document.createElement("th");
      if (wide2 && (i === 2 || i === 3)) th.className = "group" + (i - 2);
      th.textContent = name;
      th.title = name;
      header2.append(th);
    }
    const records = wide2 ? pairs : rows.map((_, i) => [i]);
    $("layout").hidden = !pairs;
    text("layout", wide2 ? "Long format" : "Paired columns");
    text("count", records.length + (wide2 ? " pairs" : " readings"));
    records.forEach((indices, index) => {
      const tr = body.insertRow();
      tr.dataset.indices = indices.join(",");
      tr.insertCell().textContent = index + 1;
      const mapping = wide2 ? [
        [indices, 0],
        [[indices[0]], 2],
        [[indices[1]], 2]
      ] : [0, 1, 2].map((j) => [indices, j]);
      mapping.forEach(([targets, col], j) => {
        const input = document.createElement("input");
        input.setAttribute("aria-label", columns[j] + " row " + (index + 1));
        input.value = rows[targets[0]][col];
        input.spellcheck = false;
        if (col === 2) input.inputMode = "decimal";
        let first = true;
        input.onfocus = () => {
          first = true;
          tr.classList.add("active");
          input.select();
        };
        input.onblur = () => tr.classList.remove("active");
        input.oninput = () => {
          edit(targets, col, input.value, first);
          first = false;
        };
        input.onkeydown = (e) => {
          if (["Enter", "ArrowDown", "ArrowUp"].includes(e.key)) {
            e.preventDefault();
            body.rows[index + (e.key === "ArrowUp" ? -1 : 1)]?.cells[j + 1].firstChild.focus();
          }
        };
        input.onpaste = (e) => {
          const raw = e.clipboardData.getData("text/plain");
          if (/[\t\n\r]/.test(raw)) {
            e.preventDefault();
            paste(raw);
          }
        };
        tr.insertCell().append(input);
      });
      const button = document.createElement("button");
      button.type = "button";
      button.className = "remove";
      button.textContent = "\xD7";
      button.disabled = indices.length === rows.length;
      button.setAttribute(
        "aria-label",
        "Delete " + (wide2 ? "pair " : "row ") + (index + 1)
      );
      button.onclick = () => remove(indices, index);
      tr.insertCell().append(button);
    });
    return wide2;
  }
  function addRow(project2, wide2) {
    const { rows } = project2;
    if (rows.length + (wide2 ? 2 : 1) > limit)
      throw Error("This project already has the maximum number of readings.");
    const groups = names(rows);
    const ids = new Set(rows.map((row) => row[0]));
    let i = 1;
    while (ids.has("U" + i)) i++;
    if (wide2) for (const group of groups) rows.push(["U" + i, group, ""]);
    else rows.push(["", groups.length === 2 ? groups[0] : "", ""]);
  }

  // examples/paired.csv
  var paired_default = "ID,Control,Treatment\nD01,92,65\nD02,86,72\nD03,95,54\nD04,82,77\nD05,91,62\nD06,88,49\nD07,96,71\nD08,79,60\n";

  // examples/independent.csv
  var independent_default = "Control,Treatment\n10,13\n12,15\n14,17\n,19\n";

  // examples/repeats.csv
  var repeats_default = "id,condition,value\nD01,Before,8\nD01,Before,10\nD01,After,5\nD01,After,7\nD02,Before,7\nD02,Before,9\nD02,After,6\nD02,After,8\nD03,Before,6\nD03,Before,8\nD03,After,7\nD03,After,9\n";

  // intake.js
  var fixtures = { paired: paired_default, independent: independent_default, repeats: repeats_default };
  function demo(kind) {
    const paired = kind !== "independent";
    return {
      version: 1,
      synthetic: true,
      paired,
      repeats: kind === "repeats",
      reverse: false,
      rows: importRows(fixtures[kind], { paired }),
      title: {
        paired: "Cell viability after 48 hours",
        independent: "Response in two independent groups",
        repeats: "Repeated readings per donor"
      }[kind],
      unit: kind === "paired" ? "%" : ""
    };
  }
  function intake(replace2) {
    const dialog = $("importDialog");
    const file = $("file"), paste = $("paste");
    let candidate, source = "", saved2 = false, synthetic = false;
    const settings = [
      "format",
      "importDesign",
      "importRepeats",
      "importTitle",
      "importUnit"
    ];
    function preview() {
      candidate = null;
      $("apply").disabled = true;
      $("preview").replaceChildren();
      text("problem", "");
      for (const id of settings) $(id).disabled = saved2;
      if (!source) return;
      try {
        if (!saved2 && !$("importDesign").value)
          throw Error("Choose a study design to preview the comparison.");
        const paired = $("importDesign").value === "paired";
        const project2 = saved2 ? parseProject(source) : {
          version: 1,
          reverse: false,
          synthetic,
          paired,
          repeats: $("importRepeats").checked,
          title: $("importTitle").value.trim() || "Measurement",
          unit: $("importUnit").value.trim(),
          rows: importRows(source, { paired, format: $("format").value })
        };
        if (saved2) {
          $("importTitle").value = project2.title;
          $("importUnit").value = project2.unit;
          $("importDesign").value = project2.paired ? "paired" : "independent";
          $("importRepeats").checked = project2.repeats;
        }
        const preview2 = $("preview");
        preview2.append(
          table(["Unit ID", "Condition", "Value"], project2.rows.slice(0, 4))
        );
        try {
          const summary = report(project2);
          preview2.prepend(
            (project2.synthetic ? "Synthetic example. " : "") + summary.contrast + " \xB7 " + summary.count + " \xB7 " + project2.rows.length + " readings"
          );
        } catch (error) {
          if (!saved2) throw error;
          preview2.prepend("Saved draft. " + error.message);
        }
        candidate = project2;
        $("apply").disabled = false;
      } catch (error) {
        text("problem", error.message);
      }
    }
    for (const id of settings) $(id).oninput = preview;
    function clear(keepFile = false) {
      saved2 = false;
      synthetic = false;
      if (!keepFile) file.value = "";
      text("template", "Try sample data");
      $("format").value = "auto";
      $("importDesign").value = "";
      $("importRepeats").checked = false;
      $("importTitle").value = "";
      $("importUnit").value = "";
    }
    $("template").onclick = () => {
      if (synthetic) {
        clear();
        source = paste.value = "";
        preview();
        return;
      }
      clear();
      text("template", "Clear sample");
      source = paste.value = paired_default;
      synthetic = true;
      $("importDesign").value = "paired";
      $("importTitle").value = "Cell viability after 48 hours";
      $("importUnit").value = "%";
      preview();
    };
    file.onchange = async () => {
      const selected = file.files[0];
      if (!selected) return;
      clear(true);
      source = paste.value = "";
      preview();
      try {
        if (!/\.json$/i.test(selected.name) && selected.size > 8e6)
          throw Error("Choose a file smaller than 8 MB.");
        const data = await selected.text();
        if (selected !== file.files[0] || !dialog.open) return;
        saved2 = /\.json$/i.test(selected.name);
        source = data;
        if (!saved2) paste.value = data;
        preview();
      } catch (error) {
        text("problem", error.message);
      }
    };
    paste.oninput = () => {
      if (saved2 || synthetic && !paste.value) clear();
      file.value = "";
      source = paste.value;
      preview();
    };
    $("apply").onclick = () => {
      if (candidate) {
        dialog.close();
        replace2(candidate, saved2);
      }
    };
    return (raw = "") => {
      clear();
      source = paste.value = raw;
      preview();
      dialog.showModal();
      paste.focus();
    };
  }

  // ui.js
  var project = demo("paired");
  var wide = true;
  var result;
  var tab = "figure";
  var audience = "publicText";
  var saved = JSON.stringify(project);
  var past = [];
  var future = [];
  function checkpoint() {
    past.push({ project: structuredClone(project), wide });
    if (past.length > 30) past.shift();
    future.length = 0;
    text("notice", "");
  }
  function travel(from, to) {
    if (!from.length) return;
    to.push({ project, wide });
    ({ project, wide } = from.pop());
    render();
  }
  $("undo").onclick = () => travel(past, future);
  $("redo").onclick = () => travel(future, past);
  var openImport = intake((next, restored) => replace(next, restored));
  function replace(next, restored = false) {
    checkpoint();
    project = next;
    wide = true;
    tab = "figure";
    if (restored || project.synthetic) saved = JSON.stringify(project);
    render();
    text("notice", "Sheet replaced. Undo restores the previous data.");
    $("sheet").scrollTop = 0;
  }
  function views() {
    for (const name of ["figure", "analysis", "caption"]) {
      $(name + "Tab").setAttribute("aria-pressed", tab === name);
      $(name + "Tab").disabled = !result;
      $(name + "Panel").hidden = !result || tab !== name;
    }
    $("summary").hidden = !result;
    $("empty").hidden = !!result;
    $("reverse").disabled = !result;
    for (const style of ["publicText", "technical"])
      $(style).setAttribute("aria-pressed", audience === style);
    text("caption", result?.[audience] || "");
  }
  function analysis() {
    const {
      result: { groups },
      repeatCount,
      technical
    } = result;
    text("method", project.paired ? "Paired t test" : "Welch\u2019s t test");
    const lines = groups.map((g) => [
      g.name,
      project.rows.filter((r) => r[1] === g.name).length,
      g.points.length,
      fmt(g.mean)
    ]);
    const body = $("analysisBody");
    body.replaceChildren(
      table(["Condition", "Readings", "Units", "Mean " + project.unit], lines)
    );
    const details = document.createElement("p");
    details.textContent = technical;
    body.append(details);
    if (repeatCount) {
      const rows = [];
      const readings = /* @__PURE__ */ new Map();
      for (const [id, name, value2] of project.rows) {
        const key = JSON.stringify([name.trim(), id.trim()]);
        if (!readings.has(key)) readings.set(key, []);
        readings.get(key).push(value2);
      }
      for (const g of groups)
        for (const p of g.points) {
          const values = readings.get(JSON.stringify([g.name, p.id]));
          if (values.length > 1)
            rows.push([p.id, g.name, values.join(", "), fmt(p.value)]);
        }
      body.append(
        "Each unit has equal weight, even if reading counts differ.",
        table(["ID", "Condition", "Readings", "Mean"], rows)
      );
    }
  }
  function drawFigure(svg) {
    const stack = document.createElement("div");
    stack.className = "mobilePlot";
    for (const viewBox of ["0 40 461 366", "472 40 288 366"]) {
      const panel = svg.cloneNode(true);
      panel.setAttribute("viewBox", viewBox);
      panel.setAttribute("aria-hidden", "true");
      stack.append(panel);
    }
    stack.setAttribute("role", "img");
    stack.setAttribute("aria-label", svg.querySelector("desc").textContent);
    svg.classList.add("fullPlot");
    $("chart").replaceChildren(svg, stack);
  }
  function trace(id) {
    for (const node of document.querySelectorAll("#chart .linked,#grid .linked"))
      node.classList.remove("linked");
    if (!id) return;
    for (const mark of $("chart").querySelectorAll("[data-unit]")) {
      if (mark.dataset.unit === id) mark.classList.add("linked");
    }
    for (const row of $("grid").tBodies[0].rows) {
      if (row.cells[1].firstChild.value === id) row.classList.add("linked");
    }
  }
  $("chart").onclick = (e) => {
    const mark = e.target.closest("[data-unit]");
    if (!mark) return;
    const { unit, group } = mark.dataset;
    const row = [...$("grid").tBodies[0].rows].find(
      (tr) => tr.cells[1].firstChild.value === unit && (wide || !group || tr.cells[2].firstChild.value === group)
    );
    if (!row) return;
    const col = wide ? group ? names(project.rows).indexOf(group) + 2 : 2 : 3;
    row.cells[col].firstChild.focus();
  };
  $("chart").onpointerover = (e) => trace(e.target.closest("[data-unit]")?.dataset.unit);
  $("chart").onpointerleave = () => trace();
  $("grid").onfocusin = (e) => trace(e.target.closest("tr")?.cells[1].firstChild?.value);
  $("grid").onfocusout = () => trace();
  function update() {
    if (wide) {
      const cells = $("grid").tHead.rows[0].cells;
      cells[2].className = project.reverse ? "group1" : "group0";
      cells[3].className = project.reverse ? "group0" : "group1";
    }
    const { rows, paired, synthetic } = project;
    $("undo").disabled = !past.length;
    $("redo").disabled = !future.length;
    text(
      "dirty",
      saved === JSON.stringify(project) ? synthetic ? "Local example" : "Saved project" : "Unsaved changes"
    );
    text("source", synthetic ? "Example data" : "Your data");
    text("projectName", project.title || "Untitled comparison");
    text(
      "hint",
      synthetic ? "Try editing a value, or choose Use my data to replace this example." : "Work stays in this tab. Save a project to resume later."
    );
    text(
      "designHelp",
      paired ? "Match the same donor or sample across both conditions." : "Use unique IDs for separate donors or samples in each group."
    );
    const oldInvalid = $("grid").querySelector(".invalid");
    oldInvalid?.classList.remove("invalid");
    $("grid").querySelectorAll("[aria-invalid]").forEach((input) => {
      input.removeAttribute("aria-invalid");
      input.removeAttribute("aria-describedby");
    });
    text("error", "");
    try {
      result = evaluate(project);
      drawFigure(result.svg);
      if ($("grid").contains(document.activeElement))
        trace(document.activeElement.closest("tr")?.cells[1].firstChild?.value);
      text(
        "key",
        "Select a point to find its row. " + (paired ? "Lines join pairs. Open circles show changes. " : "") + "Short bars mark means. The diamond and whiskers show the mean difference and 95% confidence interval."
      );
      text(
        "estimate",
        [fmt(result.result.difference), result.units].filter(Boolean).join(" ")
      );
      text("interval", "95% confidence interval: " + result.interval);
      text("contrast", result.contrast);
      text("interpretation", result.interpretation);
      analysis();
    } catch (error) {
      result = null;
      $("chart").replaceChildren();
      let message = error.message;
      let invalidInput;
      const row = message.match(/row (\d+)/i);
      if (row) {
        const index = Number(row[1]) - 1;
        const tr = [...$("grid").tBodies[0].rows].find(
          (el) => el.dataset.indices.split(",").includes(String(index))
        );
        if (tr) {
          tr.classList.add("invalid");
          const column = /numeric|outcome/.test(message) ? wide ? tr.dataset.indices.split(",").indexOf(String(index)) + 2 : 3 : !wide && /condition/.test(message) ? 2 : 1;
          invalidInput = tr.cells[column].firstChild;
          invalidInput.setAttribute("aria-invalid", "true");
          invalidInput.setAttribute("aria-describedby", "error");
          if (wide)
            message = message.replace(
              /row \d+/i,
              "row " + tr.rowIndex + " (" + rows[index][1] + ")"
            );
        }
      }
      const blank = rows.every((r) => !r[2]);
      text("error", blank ? "" : message);
      if (invalidInput && !blank) {
        const go = document.createElement("button");
        go.type = "button";
        go.textContent = "Go to row";
        go.onclick = () => invalidInput.focus();
        $("error").append(" ", go);
      }
      text(
        "emptyText",
        blank ? "Enter a number in every value cell. Use at least two units in each condition." : message
      );
    }
    views();
  }
  function render() {
    $("design").value = project.paired ? "paired" : "independent";
    $("repeats").checked = project.repeats;
    wide = renderGrid(project, wide, {
      paste: openImport,
      edit(indices, col, value2, first) {
        if (first) checkpoint();
        for (const index of indices) project.rows[index][col] = value2;
        update();
      },
      remove(indices, index) {
        checkpoint();
        const old = names(project.rows);
        project.rows = project.rows.filter((_, i) => !indices.includes(i));
        const current = names(project.rows);
        if (old.length === 2 && current.length === 2 && old[0] !== current[0])
          project.reverse = !project.reverse;
        render();
        const body = $("grid").tBodies[0];
        body.rows[Math.min(index, body.rows.length - 1)]?.querySelector("button").focus();
      }
    });
    update();
  }
  $("layout").onclick = () => {
    wide = !wide;
    render();
  };
  $("design").onchange = () => {
    checkpoint();
    project.paired = $("design").value === "paired";
    wide = true;
    render();
  };
  $("repeats").onchange = () => {
    checkpoint();
    project.repeats = $("repeats").checked;
    render();
  };
  $("reverse").onclick = () => {
    checkpoint();
    project.reverse = !project.reverse;
    update();
  };
  $("add").onclick = () => {
    try {
      checkpoint();
      addRow(project, wide);
      render();
      const inputs = $("grid").tBodies[0].lastChild.querySelectorAll("input");
      inputs[wide ? 1 : 0].focus();
    } catch (error) {
      text("notice", error.message);
    }
  };
  for (const name of ["figure", "analysis", "caption"])
    $(name + "Tab").onclick = () => {
      tab = name;
      views();
    };
  for (const style of ["publicText", "technical"])
    $(style).onclick = () => {
      audience = style;
      views();
    };
  $("copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText($("caption").textContent);
      text("notice", "Caption copied.");
    } catch {
      const range = document.createRange();
      range.selectNodeContents($("caption"));
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      text("notice", "Caption selected. Use your device\u2019s Copy command.");
    }
  };
  document.querySelectorAll(".close").forEach((b) => b.onclick = () => b.closest("dialog").close());
  $("help").onclick = () => $("guideDialog").showModal();
  $("open").onclick = $("pasteButton").onclick = () => openImport();
  $("examples").onchange = (e) => {
    if (e.target.value) replace(demo(e.target.value));
    e.target.value = "";
  };
  $("new").onclick = () => {
    text("blankError", "");
    $("blankDialog").showModal();
  };
  var value = (id) => $(id).value.trim();
  function checkLabels(a, b) {
    if (!a || !b || a === b) throw Error("Enter two different condition names.");
  }
  $("create").onclick = () => {
    const a = value("first"), b = value("second"), paired = value("blankDesign") === "paired";
    try {
      checkLabels(a, b);
    } catch (error) {
      text("blankError", error.message);
      return;
    }
    $("blankDialog").close();
    replace({
      version: 1,
      title: value("blankTitle") || "Measurement",
      unit: value("blankUnit"),
      paired,
      repeats: false,
      reverse: false,
      synthetic: false,
      rows: [1, 2].flatMap((i) => [
        ["A" + i, a, ""],
        [(paired ? "A" : "B") + i, b, ""]
      ])
    });
    $("grid").tBodies[0].rows[0].cells[paired ? 2 : 3].firstChild.focus();
  };
  $("editLabels").onclick = () => {
    const labels = names(project.rows);
    $("title").value = project.title;
    $("unit").value = project.unit;
    for (const [i, id] of ["labelA", "labelB"].entries()) {
      $(id).value = labels[i] || "";
      $(id).disabled = labels.length !== 2;
    }
    text("labelError", "");
    $("labelsDialog").showModal();
  };
  $("update").onclick = () => {
    const old = names(project.rows), labels = [value("labelA"), value("labelB")];
    if (old.length === 2)
      try {
        checkLabels(...labels);
      } catch (error) {
        text("labelError", error.message);
        return;
      }
    checkpoint();
    if (old.length === 2)
      for (const row of project.rows) row[1] = labels[old.indexOf(row[1])];
    project.title = value("title") || "Measurement";
    project.unit = value("unit");
    $("labelsDialog").close();
    render();
  };
  var exportsList = document.querySelectorAll("[data-kind]");
  $("export").onclick = () => {
    for (const button of exportsList)
      button.disabled = !result && !["json", "csv"].includes(button.dataset.kind);
    text(
      "exportError",
      result ? "" : "Complete the table to export a figure, report or R script."
    );
    $("exportDialog").showModal();
  };
  async function save(kind) {
    try {
      await download(kind, project, $("width").value);
      if (kind === "json") {
        saved = JSON.stringify(project);
        text("dirty", "Saved project");
      }
      $("exportDialog").close();
      text(
        "notice",
        kind.toUpperCase() + " download requested. Check your browser downloads."
      );
    } catch (error) {
      text($("exportDialog").open ? "exportError" : "notice", error.message);
    }
  }
  $("save").onclick = () => save("json");
  for (const button of exportsList)
    button.onclick = () => save(button.dataset.kind);
  window.addEventListener("beforeunload", (e) => {
    if (saved !== JSON.stringify(project)) {
      e.preventDefault();
      e.returnValue = true;
    }
  });
  render();
})();
