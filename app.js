(() => {
  // reading.js
  function escapeText(value) {
    return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  }
  function readingCopy(project2, { result: result2, technical, publicText, svg }) {
    const [a, b] = result2.groups;
    const title = escapeText(project2.title || "Comparison of two conditions");
    const headings = project2.paired ? ["Unit ID", a.name, b.name, b.name + " minus " + a.name] : ["Unit ID", "Condition", "Value"];
    const rows = project2.paired ? a.points.map(({ id, value }, i) => {
      const other = b.points[i].value;
      return [id, value, other, Number((other - value).toPrecision(12))];
    }) : result2.groups.flatMap(
      (group) => group.points.map(({ id, value }) => [id, group.name, value])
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
  function mean(values) {
    return values.reduce((sum, x) => sum + x, 0) / values.length;
  }
  function varianceOfMean(values) {
    const m = mean(values);
    return values.reduce((sum, x) => sum + (x - m) ** 2, 0) / values.length / (values.length - 1);
  }
  function analyze({ rows, paired, repeats, reverse }) {
    const data = /* @__PURE__ */ new Map();
    for (const [index, row] of rows.entries()) {
      if (row.length !== 3)
        throw Error(`Row ${index + 1} needs exactly three fields.`);
      const [id, name, raw] = row.map((x) => x.trim());
      if (!id || !name)
        throw Error(`Row ${index + 1} needs a unit ID and condition.`);
      if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(raw) || !Number.isFinite(Number(raw)))
        throw Error(`Enter a numeric outcome in row ${index + 1}.`);
      if (!data.has(name)) data.set(name, /* @__PURE__ */ new Map());
      const units = data.get(name);
      if (units.has(id) && !repeats)
        throw Error(
          `Repeated ID ${id} in ${name}. Confirm averaging or correct the ID.`
        );
      if (!units.has(id)) units.set(id, []);
      units.get(id).push(Number(raw));
    }
    if (data.size !== 2) throw Error("Enter exactly two conditions.");
    const [first, second] = data.values();
    if (Math.min(first.size, second.size) < 2)
      throw Error("Each condition needs at least two independent units.");
    const shared = Array.from(first.keys()).filter((id) => second.has(id)).length;
    if (paired && (shared !== first.size || shared !== second.size))
      throw Error("Paired data require the same unit IDs in both conditions.");
    if (!paired && shared)
      throw Error(
        "Independent groups cannot share unit IDs. Check IDs or choose paired analysis."
      );
    const groups = Array.from(data, ([name, units]) => {
      const points = Array.from(units, ([id, values]) => ({
        id,
        value: mean(values)
      }));
      if (paired) points.sort((a2, b2) => a2.id < b2.id ? -1 : a2.id > b2.id ? 1 : 0);
      return { name, points, mean: mean(points.map((p) => p.value)) };
    });
    if (reverse) groups.reverse();
    const [a, b] = groups.map((g) => g.points.map((p) => p.value));
    let difference, variance, df;
    if (paired) {
      const changes = b.map((value, i) => value - a[i]);
      difference = mean(changes);
      variance = varianceOfMean(changes);
      df = changes.length - 1;
    } else {
      difference = groups[1].mean - groups[0].mean;
      const va = varianceOfMean(a), vb = varianceOfMean(b);
      variance = va + vb;
      df = 1 / ((va / variance) ** 2 / (a.length - 1) + (vb / variance) ** 2 / (b.length - 1));
    }
    if (!(variance > 0) || !Number.isFinite(variance) || !Number.isFinite(difference))
      throw Error(
        "Cannot estimate uncertainty. Check for zero variation or extreme values."
      );
    const se = Math.sqrt(variance);
    const width = critical(df) * se;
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
    const { paired, repeats, unit, rows } = project2;
    const count = paired ? a.points.length + " pairs" : a.points.length + " units in " + a.name + " and " + b.points.length + " in " + b.name;
    const units = unit.trim() === "%" ? "percentage points" : unit.trim();
    const interval = "95% confidence interval " + fmt(low) + " to " + fmt(high) + " " + units;
    const sample = count + " across " + rows.length + " measurements.";
    const method = repeats ? " Repeated readings were averaged within each unit and condition." : "";
    const technical = `${b.name} minus ${a.name}, mean difference ${fmt(difference)} ${units} (${interval}). Two-sided ${paired ? "paired" : "Welch"} t test, df = ${fmt(df)}, P ${p === 0 ? "< 1e-300" : "= " + fmt(p)}. Analysis included ${sample}${method}`;
    const publicText = `The average for ${b.name} was ${difference === 0 ? "the same as" : fmt(Math.abs(difference)) + " " + units + (difference > 0 ? " higher than" : " lower than")} the average for ${a.name}. The estimate is based on ${sample} The ${interval} describes uncertainty in the difference (${b.name} minus ${a.name}).${method}`;
    const vector = (g) => "c(" + g.points.map((point) => point.value).join(", ") + ")";
    const script = `# Unit means in condition order. Paired vectors are aligned by ID.
a <- ${vector(a)}
b <- ${vector(b)}
print(t.test(b, a, paired = ${paired ? "TRUE" : "FALSE"}, conf.level = 0.95))
`;
    return { result: result2, technical, publicText, script };
  }

  // plot.js
  var ns = "http://www.w3.org/2000/svg";
  var ink = "#163542";
  var muted = "#506570";
  var colors = ["#00766c", "#c64d2b"];
  function element(tag, attrs, content) {
    const node = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attrs))
      node.setAttribute(key, value);
    if (content !== void 0) node.textContent = content;
    return node;
  }
  function number(value) {
    return String(Number(value.toPrecision(4))).replace(/^-/, "\u2212");
  }
  function scale(values) {
    let min = Infinity, max = -Infinity;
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
  function spread(points, x, y, radius = 56) {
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
    function label(x2, y2, text, width, size = 15, weight = 400, anchor = "middle", fill = ink) {
      context.font = weight + " " + size + "px Arial";
      const fit = Math.min(1, width / context.measureText(text).width);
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
          text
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
        line(p.px, p.py, q.px, q.py, "#a4b3b8", 1.5, p.id);
      }
    }
    groups.forEach(({ mean: mean2, name }, i) => {
      const x2 = centers[i];
      const color = colors[i];
      for (const { px, py, id, value } of sets[i]) {
        const attrs = i ? { x: px - 5.5, y: py - 5.5, width: 11, height: 11 } : { cx: px, cy: py, r: 6 };
        draw(
          i ? "rect" : "circle",
          { ...attrs, fill: color, stroke: "white", "stroke-width": 1.3 },
          id + " \xB7 " + name + " \xB7 " + value + " " + unit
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
    for (const { px, py, id, value } of spread(changes, 606, effect.y, 46)) {
      draw(
        "circle",
        { cx: px, cy: py, r: 5, stroke: ink, "stroke-width": 1.6, fill: "white" },
        id + " \xB7 Change " + number(value) + " " + effectUnit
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
  function pad(value, width) {
    var s = value + "", length = s.length;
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
    function parse2(text, f) {
      var convert, columns, rows = parseRows(text, function(row, i) {
        if (convert) return convert(row, i - 1);
        columns = row, convert = f ? customConverter(row, f) : objectConverter(row);
      });
      rows.columns = columns || [];
      return rows;
    }
    function parseRows(text, f) {
      var rows = [], N = text.length, I = 0, n = 0, t, eof = N <= 0, eol = false;
      if (text.charCodeAt(N - 1) === NEWLINE) --N;
      if (text.charCodeAt(N - 1) === RETURN) --N;
      function token() {
        if (eof) return EOF;
        if (eol) return eol = false, EOL;
        var i, j = I, c;
        if (text.charCodeAt(j) === QUOTE) {
          while (I++ < N && text.charCodeAt(I) !== QUOTE || text.charCodeAt(++I) === QUOTE) ;
          if ((i = I) >= N) eof = true;
          else if ((c = text.charCodeAt(I++)) === NEWLINE) eol = true;
          else if (c === RETURN) {
            eol = true;
            if (text.charCodeAt(I) === NEWLINE) ++I;
          }
          return text.slice(j + 1, i - 1).replace(/""/g, '"');
        }
        while (I < N) {
          if ((c = text.charCodeAt(i = I++)) === NEWLINE) eol = true;
          else if (c === RETURN) {
            eol = true;
            if (text.charCodeAt(I) === NEWLINE) ++I;
          } else if (c !== DELIMITER) continue;
          return text.slice(j, i);
        }
        return eof = true, text.slice(j, N);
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
    function formatValue(value) {
      return value == null ? "" : value instanceof Date ? formatDate(value) : reFormat.test(value += "") ? '"' + value.replace(/"/g, '""') + '"' : value;
    }
    return {
      parse: parse2,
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
  function parse(text) {
    const read = text.includes("	") ? tsvParseRows : csvParseRows;
    const rows = read(text.replace(/^\uFEFF/, ""));
    if (rows[0]?.length === 3 && rows[0].every((v, i) => v.trim().toLowerCase() === header[i]))
      rows.shift();
    check(rows);
    return rows;
  }
  function check(rows) {
    if (!Array.isArray(rows) || !rows.length || rows.length > 1e4 || rows.some(
      (row) => !Array.isArray(row) || row.length !== 3 || row.some((v) => typeof v !== "string")
    ))
      throw Error(
        "Use 1 to 10,000 rows with three columns each (id, condition, value)."
      );
  }
  function example() {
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
        [79, 60]
      ].flatMap(([a, b], i) => [
        ["D0" + (i + 1), "Control", String(a)],
        ["D0" + (i + 1), "Treatment", String(b)]
      ])
    };
  }
  function parseProject(text) {
    const {
      version,
      title,
      unit,
      paired,
      repeats,
      reverse = false,
      rows
    } = JSON.parse(text);
    if (version !== 1 || typeof reverse !== "boolean" || typeof title !== "string" || typeof unit !== "string" || typeof paired !== "boolean" || typeof repeats !== "boolean")
      throw Error("Expected a Fieldglass version 1 project.");
    check(rows);
    return { version, title, unit, paired, repeats, reverse, rows };
  }
  function csv2(project2) {
    return csvFormatRows([header, ...project2.rows]);
  }

  // main.js
  function evaluate(project2) {
    const summary = report(project2);
    return { ...summary, svg: plot(summary.result, project2) };
  }
  function download(kind, project2, width) {
    const formats = {
      html: ["text/html", () => readingCopy(project2, evaluate(project2))],
      svg: [
        "image/svg+xml",
        () => {
          const { svg } = evaluate(project2);
          svg.setAttribute("width", String(width) === "89" ? "89mm" : "175mm");
          return new XMLSerializer().serializeToString(svg);
        }
      ],
      r: ["text/plain", () => report(project2).script],
      csv: [
        "text/csv",
        () => {
          if (project2.rows.some(
            (row) => row.slice(0, 2).some((v) => /^\s*[=+@-]/.test(v)) || !Number.isFinite(Number(row[2]))
          ))
            throw Error(
              "Check numeric values and remove formula prefixes from labels before spreadsheet export."
            );
          return csv2(project2);
        }
      ],
      json: [
        "application/json",
        () => {
          const text = JSON.stringify({ ...project2, version: 1 }, null, 2);
          parseProject(text);
          return text;
        }
      ]
    };
    const [type, generate] = formats[kind];
    const link = document.createElement("a");
    link.download = "fieldglass." + kind;
    link.href = URL.createObjectURL(new Blob([generate()], { type }));
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 3e4);
  }

  // ui.js
  var byId = (id) => document.getElementById(id);
  var body = document.querySelector("tbody");
  var dialog = document.querySelector("dialog");
  var exportsList = document.querySelectorAll("[data-kind]");
  var project = example();
  var audience = "technical";
  var result;
  function render() {
    byId("notice").textContent = "";
    try {
      result = evaluate(project);
      byId("chart").replaceChildren(result.svg);
      byId("error").textContent = "";
    } catch (error) {
      result = null;
      byId("chart").replaceChildren();
      byId("error").textContent = error.message;
    }
    byId("caption").textContent = result?.[audience] ?? "";
    byId("reverse").disabled = !result;
    for (const button of exportsList)
      button.disabled = !result && ["svg", "r", "html"].includes(button.dataset.kind);
  }
  byId("reverse").onclick = () => {
    project.reverse = !project.reverse;
    render();
  };
  function showSheet() {
    for (const key of ["title", "unit"]) byId(key).value = project[key];
    for (const key of ["paired", "repeats"]) byId(key).checked = project[key];
    body.replaceChildren();
    byId("count").textContent = project.rows.length + " rows";
    project.rows.forEach((row, i) => {
      const tr = body.insertRow();
      tr.insertCell().textContent = i + 1;
      row.forEach((value, j) => {
        const input = document.createElement("input");
        input.setAttribute(
          "aria-label",
          ["Unit ID", "Condition", "Value"][j] + " row " + (i + 1)
        );
        input.value = value;
        input.oninput = () => {
          row[j] = input.value;
          render();
        };
        input.onkeydown = (e) => {
          if (e.key === "Enter")
            body.rows[i + 1]?.cells[j + 1].firstChild.focus();
        };
        input.onpaste = (e) => {
          const text = e.clipboardData.getData("text/plain");
          if (/[\t\n\r]/.test(text)) {
            e.preventDefault();
            openImport(text);
          }
        };
        tr.insertCell().append(input);
      });
      const remove = document.createElement("button");
      remove.textContent = "\xD7";
      remove.setAttribute("aria-label", "Delete row " + (i + 1));
      remove.onclick = () => {
        project.rows.splice(i, 1);
        showSheet();
        body.rows[Math.min(i, body.rows.length - 1)]?.querySelector("button").focus();
      };
      tr.insertCell().append(remove);
    });
    render();
  }
  for (const key of ["title", "unit", "paired", "repeats"]) {
    const input = byId(key);
    input.oninput = () => {
      project[key] = input.type === "checkbox" ? input.checked : input.value;
      render();
    };
  }
  byId("add").onclick = () => {
    project.rows.push(["", "", ""]);
    showSheet();
    body.lastElementChild.querySelector("input").focus();
  };
  for (const key of ["technical", "publicText"]) {
    byId(key).onclick = () => {
      byId(audience).setAttribute("aria-pressed", "false");
      audience = key;
      byId(key).setAttribute("aria-pressed", "true");
      byId("caption").textContent = result?.[key] ?? "";
    };
  }
  for (const button of exportsList)
    button.onclick = () => {
      try {
        download(button.dataset.kind, project, byId("width").value);
      } catch (error) {
        byId("notice").textContent = error.message;
      }
    };
  var file = byId("file");
  var paste = byId("paste");
  function openImport(text = "") {
    file.value = "";
    paste.value = text;
    byId("problem").textContent = "";
    dialog.showModal();
    paste.focus();
  }
  byId("open").onclick = () => openImport();
  byId("cancel").onclick = () => dialog.close();
  file.onchange = () => {
    if (file.files.length) paste.value = "";
  };
  paste.oninput = () => {
    file.value = "";
  };
  byId("apply").onclick = async () => {
    const selected = file.files[0];
    try {
      const text = selected ? await selected.text() : paste.value;
      if (!dialog.open || selected !== file.files[0]) return;
      const saved = /\.json$/i.test(selected?.name);
      project = saved ? parseProject(text) : {
        title: "Measurement",
        unit: "",
        paired: false,
        repeats: false,
        rows: parse(text)
      };
      byId("source").textContent = saved ? "Saved project" : "Imported data";
      showSheet();
      dialog.close();
      byId("title").focus();
    } catch (error) {
      byId("problem").textContent = error.message;
    }
  };
  showSheet();
})();
