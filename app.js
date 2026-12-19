(() => {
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
    function parse(text, f) {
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

  // src/stats/distributions.js
  var SQRT2 = Math.SQRT2;
  var LOG_SQRT_2PI = 0.5 * Math.log(2 * Math.PI);
  function arrayMin(values) {
    let m = Infinity;
    for (let i = 0; i < values.length; i++) if (values[i] < m) m = values[i];
    return m;
  }
  function arrayMax(values) {
    let m = -Infinity;
    for (let i = 0; i < values.length; i++) if (values[i] > m) m = values[i];
    return m;
  }
  function quantileType7(sorted, p) {
    const n = sorted.length;
    if (!n) return NaN;
    if (n === 1) return sorted[0];
    const h2 = (n - 1) * p;
    const lo = Math.floor(h2);
    const hi = Math.min(n - 1, lo + 1);
    return sorted[lo] + (h2 - lo) * (sorted[hi] - sorted[lo]);
  }
  function median(values) {
    if (!values.length) return NaN;
    const sorted = values.slice().sort((a, b) => a - b);
    return quantileType7(sorted, 0.5);
  }
  var LANCZOS_G = 7;
  var LANCZOS_C = [
    0.9999999999998099,
    676.5203681218851,
    -1259.1392167224028,
    771.3234287776531,
    -176.6150291621406,
    12.507343278686905,
    -0.13857109526572012,
    9984369578019572e-21,
    15056327351493116e-23
  ];
  function lnGamma(z) {
    if (z < 0.5) {
      return Math.log(Math.PI / Math.sin(Math.PI * z)) - lnGamma(1 - z);
    }
    let x = LANCZOS_C[0];
    const zm = z - 1;
    for (let i = 1; i < LANCZOS_C.length; i++) x += LANCZOS_C[i] / (zm + i);
    const t = zm + LANCZOS_G + 0.5;
    return LOG_SQRT_2PI + (zm + 0.5) * Math.log(t) - t + Math.log(x);
  }
  function halfRatio(a) {
    let correction = 0;
    while (a < 16) {
      correction -= Math.log1p(0.5 / a);
      a++;
    }
    const z = 1 / (a * a);
    return correction + Math.log(a) / 2 + (-1 / 8 + z * (1 / 192 + z * (-1 / 640 + z * (17 / 14336 - z * 31 / 18432)))) / a;
  }
  function betaFraction(x, a, b) {
    const safe = (n) => Math.abs(n) < 1e-280 ? 1e-280 : n;
    let c = 1;
    let d = 1 / safe(1 - (a + b) * x / (a + 1));
    let product = d;
    for (let i = 1; i <= 1e3; i++) {
      const s = a + 2 * i;
      const even = i * (b - i) * x / ((s - 1) * s);
      const odd = -(a + i) * (a + b + i) * x / (s * (s + 1));
      for (let j = 0; j < 2; j++) {
        const coeff = j === 0 ? even : odd;
        d = 1 / safe(1 + coeff * d);
        c = safe(1 + coeff / c);
        product *= c * d;
      }
      if (Math.abs(c * d - 1) < 1e-14) return product;
    }
    throw Error("Unable to converge incomplete beta continued fraction.");
  }
  function regIncBeta(x, a, b) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    const lnPrefix = lnGamma(a + b) - lnGamma(a) - lnGamma(b) + a * Math.log(x) + b * Math.log1p(-x);
    const front = Math.exp(lnPrefix);
    if (x < (a + 1) / (a + b + 2)) {
      return Math.min(1, Math.max(0, front * betaFraction(x, a, b) / a));
    }
    return Math.min(
      1,
      Math.max(0, 1 - front * betaFraction(1 - x, b, a) / b)
    );
  }
  function gammaSeries(a, x) {
    let sum = 1 / a;
    let term = sum;
    for (let n = 1; n <= 1e3; n++) {
      term *= x / (a + n);
      sum += term;
      if (Math.abs(term) < Math.abs(sum) * 1e-15) {
        return sum * Math.exp(-x + a * Math.log(x) - lnGamma(a));
      }
    }
    return sum * Math.exp(-x + a * Math.log(x) - lnGamma(a));
  }
  function gammaCF(a, x) {
    const safe = (n) => Math.abs(n) < 1e-280 ? 1e-280 : n;
    let b = x + 1 - a;
    let c = 1 / 1e-280;
    let d = 1 / safe(b);
    let h2 = d;
    for (let i = 1; i <= 1e3; i++) {
      const an = -i * (i - a);
      b += 2;
      d = 1 / safe(an * d + b);
      c = safe(b + an / c);
      const del = c * d;
      h2 *= del;
      if (Math.abs(del - 1) < 1e-14) break;
    }
    return Math.exp(-x + a * Math.log(x) - lnGamma(a)) * h2;
  }
  function regIncGammaQ(a, x) {
    if (x <= 0) return 1;
    if (x < a + 1) return Math.min(1, Math.max(0, 1 - gammaSeries(a, x)));
    return Math.min(1, Math.max(0, gammaCF(a, x)));
  }
  function normalCdf(z) {
    if (!Number.isFinite(z)) return z > 0 ? 1 : 0;
    if (z === 0) return 0.5;
    const az = Math.abs(z);
    if (az > 38) return z > 0 ? 1 : 0;
    const p = 0.5 * regIncGammaQ(0.5, 0.5 * az * az);
    return z > 0 ? 1 - p : p;
  }
  function normalSf(z) {
    if (!Number.isFinite(z)) return z > 0 ? 0 : 1;
    if (z === 0) return 0.5;
    const az = Math.abs(z);
    if (az > 38) return z > 0 ? 0 : 1;
    const q = 0.5 * regIncGammaQ(0.5, 0.5 * az * az);
    return z > 0 ? q : 1 - q;
  }
  function normalInv(p) {
    if (p <= 0) return -Infinity;
    if (p >= 1) return Infinity;
    if (p === 0.5) return 0;
    const a = [
      -39.69683028665376,
      220.9460984245205,
      -275.9285104469687,
      138.357751867269,
      -30.66479806614716,
      2.506628277459239
    ];
    const b = [
      -54.47609879822406,
      161.5858368580409,
      -155.6989798598866,
      66.80131188771972,
      -13.28068155288572
    ];
    const c = [
      -0.007784894002430293,
      -0.3223964580411365,
      -2.400758277161838,
      -2.549732539343734,
      4.374664141464968,
      2.938163982698783
    ];
    const d = [
      0.007784695709041462,
      0.3224671290700398,
      2.445134137142996,
      3.754408661907416
    ];
    const pLow = 0.02425;
    const pHigh = 1 - pLow;
    let x;
    if (p < pLow) {
      const q = Math.sqrt(-2 * Math.log(p));
      x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    } else if (p <= pHigh) {
      const q = p - 0.5;
      const r = q * q;
      x = (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
    } else {
      const q = Math.sqrt(-2 * Math.log(1 - p));
      x = -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    }
    const e = normalCdf(x) - p;
    const u = e * Math.sqrt(2 * Math.PI) * Math.exp(0.5 * x * x);
    x = x - u / (1 + 0.5 * x * u);
    return x;
  }
  function tTwoSided(t, df) {
    if (!Number.isFinite(t)) return 0;
    if (t === 0) return 1;
    const a = df / 2;
    const r = t * t / df;
    const x = 1 / (1 + r);
    const y = r * x;
    if (!x) return 0;
    const factor = Math.exp(
      halfRatio(a) - Math.log(Math.PI) / 2 - a * Math.log1p(r) + Math.log(y) / 2
    );
    return Math.min(
      1,
      Math.max(
        0,
        y > 1.5 / (a + 2.5) ? factor * betaFraction(x, a, 0.5) / a : 1 - 2 * factor * betaFraction(y, 0.5, a)
      )
    );
  }
  function tCritical(df, alpha = 0.05) {
    if (df <= 0 || alpha <= 0 || alpha >= 1) return NaN;
    let lower = 0;
    let upper = Math.max(14, Math.abs(normalInv(alpha / 2)) * 2 + 2);
    while (tTwoSided(upper, df) > alpha && upper < 1e9) upper *= 2;
    for (let i = 0; i < 80; i++) {
      const mid = (lower + upper) / 2;
      if (tTwoSided(mid, df) > alpha) lower = mid;
      else upper = mid;
      if (upper - lower < 1e-13 * (1 + upper)) break;
    }
    return upper;
  }
  function fUpperTail(F, df1, df2) {
    if (F <= 0) return 1;
    if (!Number.isFinite(F)) return 0;
    const x = df2 / (df2 + df1 * F);
    return regIncBeta(x, df2 / 2, df1 / 2);
  }
  function chi2UpperTail(x, df) {
    if (x <= 0) return 1;
    if (!Number.isFinite(x)) return 0;
    return regIncGammaQ(df / 2, x / 2);
  }
  var GL24_X = [
    -0.9951872199970213,
    -0.9747285559713095,
    -0.9382745520027328,
    -0.8864155270044011,
    -0.820001985973903,
    -0.7401241915785544,
    -0.6480936519369755,
    -0.5454214713888396,
    -0.4337935076260451,
    -0.3150426796961634,
    -0.1911188674736163,
    -0.0640568928626056,
    0.0640568928626056,
    0.1911188674736163,
    0.3150426796961634,
    0.4337935076260451,
    0.5454214713888396,
    0.6480936519369755,
    0.7401241915785544,
    0.820001985973903,
    0.8864155270044011,
    0.9382745520027328,
    0.9747285559713095,
    0.9951872199970213
  ];
  var GL24_W = [
    0.0123412297999872,
    0.0285313886289337,
    0.0442774388174198,
    0.0592985849154368,
    0.0733464814110803,
    0.0861901615319533,
    0.0976186521041139,
    0.1074442701159656,
    0.1155056680537256,
    0.1216704729278034,
    0.1258374563468283,
    0.1279381953467522,
    0.1279381953467522,
    0.1258374563468283,
    0.1216704729278034,
    0.1155056680537256,
    0.1074442701159656,
    0.0976186521041139,
    0.0861901615319533,
    0.0733464814110803,
    0.0592985849154368,
    0.0442774388174198,
    0.0285313886289337,
    0.0123412297999872
  ];
  function stdNormalPdf(z) {
    return Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
  }
  function rangeCdfNormal(w, k) {
    if (w <= 0) return 0;
    const panels = [
      [-6, 0],
      [0, 6]
    ];
    let total = 0;
    for (let p = 0; p < panels.length; p++) {
      const a = panels[p][0];
      const b = panels[p][1];
      const half = 0.5 * (b - a);
      const mid = 0.5 * (a + b);
      let sum = 0;
      for (let i = 0; i < GL24_X.length; i++) {
        const z = mid + half * GL24_X[i];
        const diff = normalCdf(z + w) - normalCdf(z);
        if (diff > 0) {
          sum += GL24_W[i] * stdNormalPdf(z) * Math.pow(diff, k - 1);
        }
      }
      total += half * sum;
    }
    return Math.min(1, Math.max(0, k * total));
  }
  function studentizedRangePValue(q, k, df) {
    if (q <= 0) return 1;
    if (k <= 2) return tTwoSided(q / SQRT2, df);
    if (!Number.isFinite(df) || df > 5e3) {
      return Math.min(1, Math.max(0, 1 - rangeCdfNormal(q, k)));
    }
    const s = Math.sqrt(1 / (2 * df));
    const lo = Math.max(1e-5, 1 - 6.5 * s);
    const hi = 1 + 6.5 * s;
    const lnConst = 0.5 * df * Math.log(df) - 0.5 * df * Math.log(2) - lnGamma(df / 2);
    const panels = [
      [lo, Math.min(hi, 1)],
      [Math.min(hi, 1), hi]
    ];
    let cdf = 0;
    for (let p = 0; p < panels.length; p++) {
      const a = panels[p][0];
      const b = panels[p][1];
      if (b <= a) continue;
      const half = 0.5 * (b - a);
      const mid = 0.5 * (a + b);
      let sum = 0;
      for (let i = 0; i < GL24_X.length; i++) {
        const u = mid + half * GL24_X[i];
        if (u <= 0) continue;
        const lnPdf = Math.log(2) + lnConst + (df - 1) * Math.log(u) - 0.5 * df * u * u;
        if (lnPdf > -700) {
          sum += GL24_W[i] * Math.exp(lnPdf) * rangeCdfNormal(q * u, k);
        }
      }
      cdf += half * sum;
    }
    return Math.min(1, Math.max(0, 1 - cdf));
  }
  function studentizedRangeCritical(k, df, alpha = 0.05) {
    let lo = 0;
    let hi = 10;
    while (studentizedRangePValue(hi, k, df) > alpha && hi < 200) hi *= 1.5;
    for (let i = 0; i < 42; i++) {
      const mid = (lo + hi) / 2;
      if (studentizedRangePValue(mid, k, df) > alpha) lo = mid;
      else hi = mid;
      if (hi - lo < 1e-5) break;
    }
    return hi;
  }
  function dunnettPValue(tAbs, kGroups, df, groupNs) {
    if (tAbs <= 0) return 1;
    const m = kGroups - 1;
    if (m <= 1) return tTwoSided(tAbs, df);
    const n0 = groupNs[0];
    const rhos = [];
    for (let j = 1; j < kGroups; j++) {
      const nj = groupNs[j];
      rhos.push(nj / (nj + n0));
    }
    const sqrts = rhos.map((r) => ({ sr: Math.sqrt(r), s1r: Math.sqrt(1 - r) }));
    function condProb(c) {
      let total = 0;
      const half = 6;
      for (let i = 0; i < GL24_X.length; i++) {
        const z = half * GL24_X[i];
        let prod = 1;
        for (let j = 0; j < m; j++) {
          const { sr, s1r } = sqrts[j];
          const up = (c - sr * z) / s1r;
          const lo2 = (-c - sr * z) / s1r;
          const p = normalCdf(up) - normalCdf(lo2);
          if (p <= 0) {
            prod = 0;
            break;
          }
          prod *= p;
        }
        total += GL24_W[i] * stdNormalPdf(z) * prod;
      }
      return half * total;
    }
    if (!Number.isFinite(df) || df > 5e3) {
      return Math.min(1, Math.max(0, 1 - condProb(tAbs)));
    }
    const s = Math.sqrt(1 / (2 * df));
    const lo = Math.max(1e-5, 1 - 6.5 * s);
    const hi = 1 + 6.5 * s;
    const lnConst = 0.5 * df * Math.log(df) - 0.5 * df * Math.log(2) - lnGamma(df / 2);
    const panels = [
      [lo, Math.min(hi, 1)],
      [Math.min(hi, 1), hi]
    ];
    let cdf = 0;
    for (let p = 0; p < panels.length; p++) {
      const a = panels[p][0];
      const b = panels[p][1];
      if (b <= a) continue;
      const half = 0.5 * (b - a);
      const mid = 0.5 * (a + b);
      let sum = 0;
      for (let i = 0; i < GL24_X.length; i++) {
        const u = mid + half * GL24_X[i];
        const lnPdf = Math.log(2) + lnConst + (df - 1) * Math.log(u) - 0.5 * df * u * u;
        if (lnPdf > -700) {
          sum += GL24_W[i] * Math.exp(lnPdf) * condProb(tAbs * u);
        }
      }
      cdf += half * sum;
    }
    return Math.min(1, Math.max(0, 1 - cdf));
  }
  function poly(cc, nord, x) {
    let ret = cc[0];
    if (nord > 1) {
      let p = x * cc[nord - 1];
      for (let j = nord - 2; j >= 1; j--) p = (p + cc[j]) * x;
      ret += p;
    }
    return ret;
  }
  function shapiroWilk(values) {
    const n = values.length;
    if (n < 3 || n > 5e3) {
      return { W: NaN, p: NaN, normal: null, skipped: true, reason: "Requires 3 to 5,000 observations." };
    }
    const x = values.slice().sort((a2, b) => a2 - b);
    const range = x[n - 1] - x[0];
    if (range === 0) {
      return { W: 1, p: 1, normal: true, constant: true };
    }
    const y = x.map((v) => (v - x[0]) / range);
    const c1 = [0, 0.221157, -0.147981, -2.07119, 4.434685, -2.706056];
    const c2 = [0, 0.042981, -0.293762, -1.752461, 5.682633, -3.582633];
    const c3 = [0.544, -0.39978, 0.025054, -6714e-7];
    const c4 = [1.3822, -0.77857, 0.062767, -20322e-7];
    const c5 = [-1.5861, -0.31082, -0.083751, 38915e-7];
    const c6 = [-0.4803, -0.082676, 30302e-7];
    const g = [-2.273, 0.459];
    const nn2 = Math.floor(n / 2);
    const a = new Array(nn2 + 1).fill(0);
    if (n === 3) {
      a[1] = 0.7071067811865475;
    } else {
      let summ2 = 0;
      const m = new Array(nn2 + 1).fill(0);
      for (let i = 1; i <= nn2; i++) {
        const val = normalInv((n - i + 1 - 0.375) / (n + 0.25));
        m[i] = val;
        summ2 += val * val;
      }
      summ2 *= 2;
      const ssumm2 = Math.sqrt(summ2);
      const rsn = 1 / Math.sqrt(n);
      const a1 = poly(c1, 6, rsn) + m[1] / ssumm2;
      if (n > 5) {
        const a2 = poly(c2, 6, rsn) + m[2] / ssumm2;
        const fac = Math.sqrt(
          (summ2 - 2 * m[1] * m[1] - 2 * m[2] * m[2]) / (1 - 2 * a1 * a1 - 2 * a2 * a2)
        );
        a[1] = a1;
        a[2] = a2;
        for (let i = 3; i <= nn2; i++) a[i] = m[i] / fac;
      } else {
        const fac = Math.sqrt((summ2 - 2 * m[1] * m[1]) / (1 - 2 * a1 * a1));
        a[1] = a1;
        for (let i = 2; i <= nn2; i++) a[i] = m[i] / fac;
      }
    }
    let meanY = 0;
    for (let i = 0; i < n; i++) meanY += y[i];
    meanY /= n;
    let ss = 0;
    for (let i = 0; i < n; i++) {
      const d = y[i] - meanY;
      ss += d * d;
    }
    let sa = 0;
    for (let i = 1; i <= nn2; i++) {
      sa += a[i] * (y[n - i] - y[i - 1]);
    }
    const W = Math.min(1, Math.max(0, sa * sa / ss));
    const w1 = Math.max(1e-16, 1 - W);
    let pw;
    if (n === 3) {
      const pi6 = 1.909859317102744;
      const stqr = 1.0471975511965976;
      pw = pi6 * (Math.asin(Math.sqrt(W)) - stqr);
      pw = Math.max(0, Math.min(1, pw));
    } else if (n <= 11) {
      const gamma = poly(g, 2, n);
      if (Math.log(w1) >= gamma) {
        pw = 1e-19;
      } else {
        const yTrans = -Math.log(gamma - Math.log(w1));
        const mu = poly(c3, 4, n);
        const sigma = Math.exp(poly(c4, 4, n));
        pw = normalSf((yTrans - mu) / sigma);
      }
    } else {
      const lnN = Math.log(n);
      const yTrans = Math.log(w1);
      const mu = poly(c5, 4, lnN);
      const sigma = Math.exp(poly(c6, 3, lnN));
      pw = normalSf((yTrans - mu) / sigma);
    }
    return { W, p: pw, normal: pw >= 0.05 };
  }
  function brownForsytheVariance(groups) {
    const k = groups.length;
    if (k < 2) return { F: NaN, df1: 0, df2: 0, p: NaN, equalVariance: null };
    const zGroups = [];
    let N = 0;
    for (let g = 0; g < k; g++) {
      const vals = groups[g];
      if (vals.length < 2) {
        return { F: NaN, df1: k - 1, df2: 0, p: NaN, equalVariance: null };
      }
      const med = median(vals);
      const zs = vals.map((v) => Math.abs(v - med));
      zGroups.push(zs);
      N += vals.length;
    }
    const df1 = k - 1;
    const df2 = N - k;
    if (df2 <= 0) return { F: NaN, df1, df2, p: NaN, equalVariance: null };
    let grandSum = 0;
    for (let g = 0; g < k; g++) {
      for (let i = 0; i < zGroups[g].length; i++) grandSum += zGroups[g][i];
    }
    const grandMean = grandSum / N;
    let ssBetween = 0;
    let ssWithin = 0;
    for (let g = 0; g < k; g++) {
      const zs = zGroups[g];
      let s = 0;
      for (let i = 0; i < zs.length; i++) s += zs[i];
      const m = s / zs.length;
      const d = m - grandMean;
      ssBetween += zs.length * d * d;
      for (let i = 0; i < zs.length; i++) {
        const e = zs[i] - m;
        ssWithin += e * e;
      }
    }
    if (ssWithin === 0) {
      return {
        F: ssBetween === 0 ? 0 : Infinity,
        df1,
        df2,
        p: ssBetween === 0 ? 1 : 0,
        equalVariance: ssBetween === 0
      };
    }
    const F = ssBetween / df1 / (ssWithin / df2);
    const p = fUpperTail(F, df1, df2);
    return { F, df1, df2, p, equalVariance: p >= 0.05 };
  }
  function grubbsOutlier(values, alpha = 0.05) {
    const n = values.length;
    if (n < 3) return { G: 0, Gcrit: Infinity, p: 1, outlierIndex: -1, value: null, isOutlier: false };
    let sum = 0;
    for (let i = 0; i < n; i++) sum += values[i];
    const m = sum / n;
    let ss = 0;
    let maxDev = -1;
    let outlierIndex = 0;
    for (let i = 0; i < n; i++) {
      const dev = Math.abs(values[i] - m);
      ss += dev * dev;
      if (dev > maxDev) {
        maxDev = dev;
        outlierIndex = i;
      }
    }
    const sd = Math.sqrt(ss / (n - 1));
    if (sd === 0) {
      return { G: 0, Gcrit: Infinity, p: 1, outlierIndex: -1, value: null, isOutlier: false };
    }
    const G = maxDev / sd;
    const tCritVal = tCritical(n - 2, alpha / n);
    const Gcrit = (n - 1) / Math.sqrt(n) * Math.sqrt(tCritVal * tCritVal / (n - 2 + tCritVal * tCritVal));
    const denom = (n - 1) * (n - 1) / n - G * G;
    let p = 0;
    if (denom > 0) {
      const tObs = Math.sqrt((n - 2) * G * G / denom);
      p = Math.min(1, n * tTwoSided(tObs, n - 2));
    }
    return {
      G,
      Gcrit,
      p,
      outlierIndex,
      value: values[outlierIndex],
      isOutlier: p < alpha
    };
  }
  function routOutliers(values, Q = 0.01) {
    const n = values.length;
    if (n < 4) return { outlierIndices: [], median: median(values), rsdr: 0, Q };
    const med = median(values);
    const absDevs = values.map((v) => Math.abs(v - med));
    const mad = median(absDevs);
    if (mad === 0) {
      const outlierIndices2 = [];
      for (let i = 0; i < n; i++) if (values[i] !== med) outlierIndices2.push(i);
      return { outlierIndices: outlierIndices2.length <= n * 0.3 ? outlierIndices2 : [], median: med, rsdr: 0, Q };
    }
    const scale = mad / 0.6744897501960817;
    let mu = med;
    for (let iter = 0; iter < 30; iter++) {
      let num = 0;
      let den = 0;
      for (let i = 0; i < n; i++) {
        const u = (values[i] - mu) / scale;
        const w = 1 / (1 + u * u);
        num += w * values[i];
        den += w;
      }
      const next = num / den;
      if (Math.abs(next - mu) < 1e-12 * (1 + Math.abs(mu))) {
        mu = next;
        break;
      }
      mu = next;
    }
    const absRes = values.map((v, i) => ({ i, r: Math.abs(v - mu) }));
    const sortedR = absRes.map((o) => o.r).sort((a, b) => a - b);
    const rsdr = quantileType7(sortedR, 0.682689492137086) * (n / (n - 1));
    if (rsdr === 0) return { outlierIndices: [], median: mu, rsdr: 0, Q };
    absRes.sort((a, b) => a.r - b.r);
    const df = n - 1;
    const start = Math.max(0, Math.floor(n * 0.7));
    let cutoff = -1;
    for (let k = start; k < n; k++) {
      const rank = k + 1;
      const t = absRes[k].r / rsdr;
      const p = tTwoSided(t, df);
      const alphaI = Q * (n - rank + 1) / n;
      if (p <= alphaI) {
        cutoff = k;
        break;
      }
    }
    const outlierIndices = cutoff >= 0 ? absRes.slice(cutoff).map((o) => o.i).sort((a, b) => a - b) : [];
    return { outlierIndices, median: mu, rsdr, Q };
  }

  // src/stats/comparisons.js
  function safeOrigin(values) {
    if (!values.length) return 0;
    const min = arrayMin(values);
    const max = arrayMax(values);
    if (min > 0 && min * 2 >= max) return min;
    if (max < 0 && max * 2 <= min) return max;
    if (min === max) return min;
    return 0;
  }
  function neumaierMean(values, offset = safeOrigin(values)) {
    if (!values.length) return NaN;
    if (values.length === 1) return values[0];
    let sum = 0;
    let correction = 0;
    for (let i = 0; i < values.length; i++) {
      const value = values[i] - offset;
      const next = sum + value;
      correction += Math.abs(sum) >= Math.abs(value) ? sum - next + value : value - next + sum;
      sum = next;
    }
    return offset + (sum + correction) / values.length;
  }
  function scaledHypot(values) {
    let maxAbs = 0;
    for (let i = 0; i < values.length; i++) {
      const a = Math.abs(values[i]);
      if (a > maxAbs) maxAbs = a;
    }
    if (maxAbs === 0) return 0;
    if (!Number.isFinite(maxAbs)) return Infinity;
    let sumSq = 0;
    for (let i = 0; i < values.length; i++) {
      const r = values[i] / maxAbs;
      sumSq += r * r;
    }
    return maxAbs * Math.sqrt(sumSq);
  }
  function safeSD(values, measurements = values, { allowTinyJitter = false } = {}) {
    const n = values.length;
    if (n < 2) return 0;
    const min = arrayMin(values);
    const max = arrayMax(values);
    if (max === min) return 0;
    let scale = 0;
    for (let i = 0; i < measurements.length; i++) {
      const a = Math.abs(measurements[i]);
      if (a > scale) scale = a;
    }
    if (max - min <= 10 * Number.EPSILON * scale) {
      if (allowTinyJitter) return 0;
      throw Error(
        "The variation is too small to distinguish from rounding. Check the original readings."
      );
    }
    const offset = safeOrigin(values);
    const centered = values.map((x) => x - offset);
    const m = neumaierMean(centered, 0);
    const devs = centered.map((x) => x - m);
    return scaledHypot(devs) / Math.sqrt(n - 1);
  }
  function safeSE(values, measurements = values, opts = {}) {
    if (values.length < 2) return 0;
    return safeSD(values, measurements, opts) / Math.sqrt(values.length);
  }
  function descriptiveStats(values, alpha = 0.05) {
    const n = values.length;
    if (!n) {
      return { n: 0, mean: NaN, sd: NaN, sem: NaN, ciLow: NaN, ciHigh: NaN, ci95Low: NaN, ci95High: NaN, median: NaN, q1: NaN, q3: NaN, iqr: NaN, min: NaN, max: NaN, cv: NaN };
    }
    const sorted = values.slice().sort((a, b) => a - b);
    const m = neumaierMean(values);
    const sd = n >= 2 ? safeSD(values, values, { allowTinyJitter: true }) : 0;
    const sem = n >= 2 ? sd / Math.sqrt(n) : 0;
    const tCrit = n >= 2 ? tCritical(n - 1, alpha) : NaN;
    const ciHalf = n >= 2 ? tCrit * sem : NaN;
    const t95 = n >= 2 ? alpha === 0.05 ? tCrit : tCritical(n - 1, 0.05) : NaN;
    const q1 = quantileType7(sorted, 0.25);
    const med = quantileType7(sorted, 0.5);
    const q3 = quantileType7(sorted, 0.75);
    return {
      n,
      mean: m,
      sd,
      sem,
      ciLow: n >= 2 ? m - ciHalf : NaN,
      ciHigh: n >= 2 ? m + ciHalf : NaN,
      ci95Low: n >= 2 ? m - t95 * sem : NaN,
      ci95High: n >= 2 ? m + t95 * sem : NaN,
      median: med,
      q1,
      q3,
      iqr: q3 - q1,
      min: sorted[0],
      max: sorted[n - 1],
      cv: m !== 0 && n >= 2 ? sd / Math.abs(m) * 100 : NaN
    };
  }
  function averageRanks(values) {
    const n = values.length;
    const indexed = values.map((v, i2) => ({ v, i: i2 })).sort((a, b) => a.v - b.v);
    const ranks = new Array(n);
    let tieSum = 0;
    let i = 0;
    while (i < n) {
      let j = i;
      while (j + 1 < n && indexed[j + 1].v === indexed[i].v) j++;
      const avgRank = 0.5 * (i + j) + 1;
      for (let k = i; k <= j; k++) ranks[indexed[k].i] = avgRank;
      const t = j - i + 1;
      if (t > 1) tieSum += t * t * t - t;
      i = j + 1;
    }
    return { ranks, tieSum };
  }
  function validateNumericCell(raw, rowNum) {
    if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(raw)) {
      throw Error(`Enter a numeric outcome in row ${rowNum}.`);
    }
    const value = Number(raw);
    if (!Number.isFinite(value) || value === 0 && /[1-9]/.test(raw.split(/e/i)[0])) {
      throw Error(`The outcome in row ${rowNum} is outside the numeric range. Rescale the measurements.`);
    }
    return value;
  }
  function extractPlotGroups({ rows = [], excludedIndices = [], superPlot = false } = {}) {
    const excludedSet = new Set(excludedIndices);
    const map = /* @__PURE__ */ new Map();
    for (let idx = 0; idx < rows.length; idx++) {
      const row = rows[idx];
      if (!Array.isArray(row) || row.length < 3) continue;
      const id = String(row[0] ?? "").trim();
      const name = String(row[1] ?? "").trim();
      const raw = String(row[2] ?? "").trim();
      const replicate = row.length >= 4 ? String(row[3] ?? "").trim() : "";
      if (!name) continue;
      const num = Number(raw);
      if (!raw || !Number.isFinite(num)) continue;
      if (!map.has(name)) map.set(name, { name, points: [], excludedPoints: [], technicalPoints: [] });
      const g = map.get(name);
      const point = { id: id || `R${idx + 1}`, value: num, rowIndex: idx, replicate, excluded: excludedSet.has(idx) };
      if (point.excluded) {
        g.excludedPoints.push(point);
      } else if (superPlot && replicate) {
        g.technicalPoints.push(point);
      } else {
        g.points.push(point);
      }
    }
    const groups = Array.from(map.values());
    if (superPlot) {
      for (const g of groups) {
        const repMap = /* @__PURE__ */ new Map();
        for (const pt of g.technicalPoints) {
          if (!repMap.has(pt.replicate)) repMap.set(pt.replicate, []);
          repMap.get(pt.replicate).push(pt.value);
        }
        g.points = Array.from(repMap, ([rep, vals]) => ({
          id: rep,
          replicate: rep,
          value: neumaierMean(vals),
          count: vals.length
        }));
      }
    }
    for (const g of groups) {
      const vals = g.points.map((p) => p.value);
      g.desc = descriptiveStats(vals);
      g.mean = g.desc.mean;
    }
    return groups;
  }
  function mannWhitneyExactTwoSided(uObs, n1, n2) {
    const totalWays = choose(n1 + n2, n1);
    if (!Number.isFinite(totalWays) || totalWays > 1e12) return null;
    const maxU = n1 * n2;
    const uLo = Math.min(uObs, maxU - uObs);
    const m = n1 + n2;
    const target = uLo + n1 * (n1 + 1) / 2;
    const dp = Array.from({ length: n1 + 1 }, () => new Float64Array(target + 1));
    dp[0][0] = 1;
    for (let val = 1; val <= m; val++) {
      const kMax = Math.min(n1, val);
      for (let k = kMax; k >= 1; k--) {
        const sMax = target;
        for (let s = sMax; s >= val; s--) {
          dp[k][s] += dp[k - 1][s - val];
        }
      }
    }
    let tailWays = 0;
    for (let s = 0; s <= target; s++) tailWays += dp[n1][s];
    return Math.min(1, 2 * tailWays / totalWays);
  }
  function choose(n, k) {
    if (k < 0 || k > n) return 0;
    k = Math.min(k, n - k);
    let res = 1;
    for (let i = 1; i <= k; i++) res = res * (n - k + i) / i;
    return res;
  }
  function hodgesLehmann(a, b, alpha = 0.05) {
    const diffs = [];
    if (a.length * b.length <= 25e3) {
      for (let i = 0; i < b.length; i++) {
        for (let j = 0; j < a.length; j++) diffs.push(b[i] - a[j]);
      }
      diffs.sort((x, y) => x - y);
      const est = quantileType7(diffs, 0.5);
      const m = a.length * b.length;
      const z = Math.abs(normalCdf(0) === 0.5 ? 1.959963984540054 : 1.959963984540054);
      const zVal = alpha === 0.05 ? z : Math.abs(tCritical(1e6, alpha));
      const mu = m / 2;
      const sd = Math.sqrt(a.length * b.length * (a.length + b.length + 1) / 12);
      const kLo = Math.max(0, Math.floor(mu - zVal * sd));
      const kHi = Math.min(m - 1, Math.ceil(mu + zVal * sd) - 1);
      return { est, low: diffs[kLo], high: diffs[Math.max(kLo, kHi)] };
    }
    return { est: median(b) - median(a), low: NaN, high: NaN };
  }
  function mannWhitneyTest(a, b, alpha = 0.05) {
    const n1 = a.length;
    const n2 = b.length;
    const combined = a.concat(b);
    const { ranks, tieSum } = averageRanks(combined);
    let r1 = 0;
    for (let i = 0; i < n1; i++) r1 += ranks[i];
    const u1 = r1 - n1 * (n1 + 1) / 2;
    const u2 = n1 * n2 - u1;
    const U = Math.min(u1, u2);
    let p;
    if (tieSum === 0 && n1 + n2 <= 30 && n1 <= 15 && n2 <= 15) {
      p = mannWhitneyExactTwoSided(U, n1, n2);
    }
    if (p === void 0 || p === null) {
      const N = n1 + n2;
      const meanU = n1 * n2 / 2;
      const tieFactor = tieSum / (N * (N - 1));
      const varU = n1 * n2 / 12 * (N + 1 - tieFactor);
      if (varU <= 0) {
        p = 1;
      } else {
        const z = (Math.abs(u1 - meanU) - 0.5) / Math.sqrt(varU);
        p = z <= 0 ? 1 : Math.min(1, 2 * normalSf(z));
      }
    }
    const hl = hodgesLehmann(a, b, alpha);
    const rankBiserial = 2 * (u2 - meanUVal(n1, n2)) / (n1 * n2);
    return { U, p, hodgesLehmann: hl.est, low: hl.low, high: hl.high, rankBiserial };
  }
  function meanUVal(n1, n2) {
    return n1 * n2 / 2;
  }
  function wilcoxonExactTwoSided(wObs, n) {
    const maxW = n * (n + 1) / 2;
    const wLo = Math.min(wObs, maxW - wObs);
    const dp = new Float64Array(wLo + 1);
    dp[0] = 1;
    for (let i = 1; i <= n; i++) {
      for (let s = wLo; s >= i; s--) dp[s] += dp[s - i];
    }
    let tail = 0;
    for (let s = 0; s <= wLo; s++) tail += dp[s];
    return Math.min(1, 2 * tail / Math.pow(2, n));
  }
  function wilcoxonSignedRank(diffs, alpha = 0.05) {
    const nonZero = diffs.filter((d) => d !== 0);
    const n = nonZero.length;
    if (!n) return { W: 0, wPos: 0, wNeg: 0, p: 1, medianDiff: 0, low: 0, high: 0 };
    const absVals = nonZero.map((d) => Math.abs(d));
    const { ranks, tieSum } = averageRanks(absVals);
    let wPos = 0;
    let wNeg = 0;
    for (let i = 0; i < n; i++) {
      if (nonZero[i] > 0) wPos += ranks[i];
      else wNeg += ranks[i];
    }
    const W = Math.max(wPos, wNeg);
    let p;
    if (tieSum === 0 && n <= 25) {
      p = wilcoxonExactTwoSided(Math.min(wPos, wNeg), n);
    } else {
      const meanW = n * (n + 1) / 4;
      const varW = n * (n + 1) * (2 * n + 1) / 24 - tieSum / 48;
      if (varW <= 0) {
        p = 1;
      } else {
        const z = (Math.abs(wPos - meanW) - 0.5) / Math.sqrt(varW);
        p = z <= 0 ? 1 : Math.min(1, 2 * normalSf(z));
      }
    }
    const walsh = [];
    if (n <= 200) {
      for (let i = 0; i < n; i++) {
        for (let j = i; j < n; j++) walsh.push(0.5 * (nonZero[i] + nonZero[j]));
      }
      walsh.sort((x, y) => x - y);
    }
    const medianDiff = walsh.length ? quantileType7(walsh, 0.5) : median(diffs);
    let low = NaN;
    let high = NaN;
    if (walsh.length >= 2) {
      const zVal = alpha === 0.05 ? 1.959963984540054 : Math.abs(tCritical(1e6, alpha));
      const m = walsh.length;
      const mu = n * (n + 1) / 4;
      const sd = Math.sqrt(n * (n + 1) * (2 * n + 1) / 24);
      const kLo = Math.max(0, Math.floor(mu - zVal * sd));
      const kHi = Math.min(m - 1, Math.ceil(mu + zVal * sd) - 1);
      low = walsh[kLo];
      high = walsh[Math.max(kLo, kHi)];
    }
    return { W, wPos, wNeg, p, medianDiff, low, high, effectiveN: n };
  }
  function analyzeTwoGroup({
    rows,
    paired = false,
    repeats = false,
    reverse = false,
    method = "auto",
    alpha = 0.05,
    superPlot = false,
    excludedIndices = [],
    strict = true
  }) {
    const excludedSet = new Set(excludedIndices);
    const data = /* @__PURE__ */ new Map();
    const excludedByGroup = /* @__PURE__ */ new Map();
    const technicalByGroup = /* @__PURE__ */ new Map();
    for (let index = 0; index < rows.length; index++) {
      const row = rows[index];
      if (!Array.isArray(row) || row.length < 3 || strict && row.length > 4) {
        throw Error(`Row ${index + 1} needs exactly three fields.`);
      }
      const rawId = String(row[0]);
      const rawName = String(row[1]);
      const rawVal = String(row[2]);
      if (strict && (rawId !== rawId.trim() || rawName !== rawName.trim() || rawVal !== rawVal.trim())) {
        throw Error(
          `Row ${index + 1} contains extra spaces. Remove spaces at the start or end of each cell.`
        );
      }
      const id = rawId.trim();
      const name = rawName.trim();
      const raw = rawVal.trim();
      const replicate = row.length >= 4 ? String(row[3] ?? "").trim() : "";
      if (!id || !name) {
        throw Error(`Row ${index + 1} needs a unit ID and condition.`);
      }
      const value = validateNumericCell(raw, index + 1);
      if (!data.has(name)) {
        if (data.size === 2) {
          throw Error(
            `Row ${index + 1} introduces a third condition, ${name}. Check its spelling or compare just two conditions.`
          );
        }
        data.set(name, /* @__PURE__ */ new Map());
        excludedByGroup.set(name, []);
        technicalByGroup.set(name, []);
      }
      if (excludedSet.has(index)) {
        excludedByGroup.get(name).push({ id, value, rowIndex: index, replicate });
        continue;
      }
      if (superPlot && replicate) {
        technicalByGroup.get(name).push({ id, value, rowIndex: index, replicate });
        const units2 = data.get(name);
        if (!units2.has(replicate)) units2.set(replicate, { row: index + 1, values: [] });
        units2.get(replicate).values.push(value);
        continue;
      }
      const units = data.get(name);
      if (units.has(id) && !repeats) {
        throw Error(
          `Row ${index + 1} repeats ID ${id} in ${name}. Confirm averaging or correct the ID.`
        );
      }
      if (!units.has(id)) units.set(id, { row: index + 1, values: [] });
      units.get(id).values.push(value);
    }
    if (data.size !== 2) throw Error("Enter exactly two conditions.");
    const [first, second] = data.keys();
    const isPaired = method === "paired" || method === "wilcoxon" ? true : paired;
    for (const [name, units] of data) {
      if (superPlot && !isPaired) continue;
      if (!isPaired && name === first) continue;
      const other = name === first ? second : first;
      for (const [id, { row }] of units) {
        const match = data.get(other).get(id);
        if (isPaired && !match) {
          throw Error(
            `Row ${row} has ID ${id} in ${name} but no match in ${other}. Check the ID or add the missing measurement.`
          );
        }
        if (!isPaired && match) {
          throw Error(
            `Row ${Math.max(row, match.row)} shares ID ${id} across conditions. Use distinct IDs for independent groups or pair measurements from the same unit.`
          );
        }
      }
    }
    for (const [name, units] of data) {
      if (units.size < 2) {
        throw Error(`${name} needs at least two independent units.`);
      }
    }
    const groups = Array.from(data, ([name, units]) => {
      const points = Array.from(units, ([id, { values }]) => ({
        id,
        value: neumaierMean(values),
        count: values.length
      }));
      if (isPaired) points.sort((a2, b2) => a2.id < b2.id ? -1 : a2.id > b2.id ? 1 : 0);
      const vals = points.map((p2) => p2.value);
      const desc = descriptiveStats(vals, alpha);
      const sw = shapiroWilk(vals);
      const rout = routOutliers(vals, 0.01);
      const grubbs = grubbsOutlier(vals, 0.05);
      return {
        name,
        points,
        mean: desc.mean,
        desc,
        technicalPoints: technicalByGroup.get(name),
        excludedPoints: excludedByGroup.get(name),
        normality: sw,
        rout: {
          ...rout,
          ids: rout.outlierIndices.map((i) => points[i].id)
        },
        grubbs: {
          ...grubbs,
          id: grubbs.outlierIndex >= 0 ? points[grubbs.outlierIndex].id : null
        }
      };
    });
    if (reverse) groups.reverse();
    const a = groups[0].points.map((p2) => p2.value);
    const b = groups[1].points.map((p2) => p2.value);
    const resolvedMethod = method === "auto" ? isPaired ? "paired" : "welch" : method;
    let difference, se, df, tStat = NaN, low, high, p, extra = {};
    const sharedMeasurements = a.concat(b);
    const offset = safeOrigin(sharedMeasurements);
    const rawDiff = offset ? neumaierMean(b.map((x) => x - offset), 0) - neumaierMean(a.map((x) => x - offset), 0) : groups[1].mean - groups[0].mean;
    const varianceTest = !isPaired ? brownForsytheVariance([a, b]) : null;
    let diffNormality = null;
    if (isPaired) {
      const changes = b.map((value, i) => value - a[i]);
      diffNormality = shapiroWilk(changes);
      difference = neumaierMean(changes);
      if (resolvedMethod === "wilcoxon") {
        const w = wilcoxonSignedRank(changes, alpha);
        difference = w.medianDiff;
        low = w.low;
        high = w.high;
        p = w.p;
        df = changes.length - 1;
        se = NaN;
        extra = { W: w.W, wPos: w.wPos, wNeg: w.wNeg, effectiveN: w.effectiveN };
      } else {
        se = safeSE(changes, sharedMeasurements);
        df = changes.length - 1;
        const sdDiff = se * Math.sqrt(changes.length);
        extra.cohensD = sdDiff > 0 ? difference / sdDiff : NaN;
        extra.hedgesG = Number.isFinite(extra.cohensD) && changes.length >= 2 ? extra.cohensD * (1 - 3 / (4 * df - 1)) : NaN;
      }
    } else if (resolvedMethod === "mann-whitney") {
      const mw = mannWhitneyTest(a, b, alpha);
      difference = mw.hodgesLehmann;
      low = mw.low;
      high = mw.high;
      p = mw.p;
      df = a.length + b.length - 2;
      se = NaN;
      extra = { U: mw.U, hodgesLehmann: mw.hodgesLehmann, rankBiserial: mw.rankBiserial };
    } else if (resolvedMethod === "student") {
      difference = rawDiff;
      const sdA = safeSD(a, a, { allowTinyJitter: true });
      const sdB = safeSD(b, b, { allowTinyJitter: true });
      df = a.length + b.length - 2;
      const sp2 = ((a.length - 1) * sdA * sdA + (b.length - 1) * sdB * sdB) / df;
      const sp = Math.sqrt(sp2);
      se = sp * Math.sqrt(1 / a.length + 1 / b.length);
      extra.cohensD = sp > 0 ? difference / sp : NaN;
      extra.hedgesG = Number.isFinite(extra.cohensD) ? extra.cohensD * (1 - 3 / (4 * df - 1)) : NaN;
    } else {
      difference = rawDiff;
      const sdA = safeSD(a, a, { allowTinyJitter: true });
      const sdB = safeSD(b, b, { allowTinyJitter: true });
      const sa = sdA / Math.sqrt(a.length);
      const sb = sdB / Math.sqrt(b.length);
      se = Math.hypot(sa, sb);
      const va = sa > 0 ? Math.pow(sa / se, 4) / (a.length - 1) : 0;
      const vb = sb > 0 ? Math.pow(sb / se, 4) / (b.length - 1) : 0;
      df = va + vb > 0 ? 1 / (va + vb) : NaN;
      const sPool = Math.sqrt((sdA * sdA + sdB * sdB) / 2);
      extra.cohensD = sPool > 0 ? difference / sPool : NaN;
      extra.hedgesG = Number.isFinite(extra.cohensD) && a.length + b.length > 3 ? extra.cohensD * (1 - 3 / (4 * (a.length + b.length - 2) - 1)) : NaN;
    }
    if (resolvedMethod !== "mann-whitney" && resolvedMethod !== "wilcoxon") {
      let anyGroupFinite = groups.every((g) => Number.isFinite(g.mean));
      if (!(se > 10 * Number.EPSILON * Math.abs(difference)) || se < Math.pow(2, -1022) || !Number.isFinite(se) || !Number.isFinite(df) || !anyGroupFinite) {
        throw Error(
          "Cannot estimate uncertainty. Check for zero variation or extreme values."
        );
      }
      const width = tCritical(df, alpha) * se;
      if (!Number.isFinite(Math.abs(difference) + width)) {
        throw Error(
          "Cannot estimate uncertainty at this scale. Rescale the measurements."
        );
      }
      tStat = difference / se;
      low = difference - width;
      high = difference + width;
      p = tTwoSided(tStat, df);
    }
    return {
      paradigm: "column",
      method: resolvedMethod,
      paired: isPaired,
      superPlot,
      alpha,
      groups,
      difference,
      se,
      t: tStat,
      df,
      low,
      high,
      p,
      varianceTest,
      diffNormality,
      ...extra
    };
  }
  function analyzeOneWay({
    rows,
    method = "anova",
    postHoc = "auto",
    alpha = 0.05,
    superPlot = false,
    repeats = false,
    excludedIndices = []
  }) {
    const excludedSet = new Set(excludedIndices);
    const data = /* @__PURE__ */ new Map();
    const excludedByGroup = /* @__PURE__ */ new Map();
    const technicalByGroup = /* @__PURE__ */ new Map();
    for (let idx = 0; idx < rows.length; idx++) {
      const row = rows[idx];
      if (!Array.isArray(row) || row.length < 3) {
        throw Error(`Row ${idx + 1} needs ID, condition, and value.`);
      }
      const id = String(row[0] ?? "").trim();
      const name = String(row[1] ?? "").trim();
      const raw = String(row[2] ?? "").trim();
      const replicate = row.length >= 4 ? String(row[3] ?? "").trim() : "";
      if (!id || !name) throw Error(`Row ${idx + 1} needs a unit ID and condition.`);
      const value = validateNumericCell(raw, idx + 1);
      if (!data.has(name)) {
        data.set(name, /* @__PURE__ */ new Map());
        excludedByGroup.set(name, []);
        technicalByGroup.set(name, []);
      }
      if (excludedSet.has(idx)) {
        excludedByGroup.get(name).push({ id, value, rowIndex: idx, replicate });
        continue;
      }
      if (superPlot && replicate) {
        technicalByGroup.get(name).push({ id, value, rowIndex: idx, replicate });
        const units2 = data.get(name);
        if (!units2.has(replicate)) units2.set(replicate, []);
        units2.get(replicate).push(value);
        continue;
      }
      const units = data.get(name);
      if (units.has(id) && !repeats) {
        throw Error(`Row ${idx + 1} repeats ID ${id} in ${name}. Confirm averaging or use SuperPlot mode.`);
      }
      if (!units.has(id)) units.set(id, []);
      units.get(id).push(value);
    }
    const k = data.size;
    if (k < 2) throw Error("Enter at least two groups.");
    const groups = Array.from(data, ([name, units]) => {
      const points = Array.from(units, ([id, vals2]) => ({
        id,
        value: neumaierMean(vals2),
        count: vals2.length
      }));
      const vals = points.map((p) => p.value);
      const desc = descriptiveStats(vals, alpha);
      const rout = routOutliers(vals, 0.01);
      return {
        name,
        points,
        values: vals,
        mean: desc.mean,
        desc,
        technicalPoints: technicalByGroup.get(name),
        excludedPoints: excludedByGroup.get(name),
        normality: shapiroWilk(vals),
        rout: { ...rout, ids: rout.outlierIndices.map((i) => points[i].id) }
      };
    });
    for (const g of groups) {
      if (g.points.length < 2) {
        throw Error(`${g.name} needs at least two independent units.`);
      }
    }
    const allVals = groups.flatMap((g) => g.values);
    const N = allVals.length;
    const ns = groups.map((g) => g.values.length);
    const offset = safeOrigin(allVals);
    const grandMean = neumaierMean(allVals, offset);
    const varianceTest = brownForsytheVariance(groups.map((g) => g.values));
    let ssBetween = 0;
    let ssWithin = 0;
    for (const g of groups) {
      const d = g.mean - grandMean;
      ssBetween += g.values.length * d * d;
      for (const v of g.values) {
        const e = v - g.mean;
        ssWithin += e * e;
      }
    }
    const df1 = k - 1;
    const df2 = N - k;
    const msBetween = ssBetween / df1;
    const msWithin = ssWithin / df2;
    const ssTotal = ssBetween + ssWithin;
    const etaSquared = ssTotal > 0 ? ssBetween / ssTotal : 0;
    const omegaSquared = ssTotal + msWithin > 0 ? Math.max(0, (ssBetween - df1 * msWithin) / (ssTotal + msWithin)) : 0;
    let omnibus = {};
    if (method === "welch-anova") {
      const ws = groups.map((g) => {
        const v = g.desc.sd * g.desc.sd;
        return v > 0 ? g.values.length / v : 0;
      });
      const sumW = ws.reduce((a, b) => a + b, 0);
      if (sumW === 0) throw Error("Cannot compute Welch ANOVA with zero variance in all groups.");
      const yStar = ws.reduce((acc, w, i) => acc + w * groups[i].mean, 0) / sumW;
      const num = ws.reduce((acc, w, i) => acc + w * Math.pow(groups[i].mean - yStar, 2), 0) / (k - 1);
      const lam = ws.reduce((acc, w, i) => acc + Math.pow(1 - w / sumW, 2) / (groups[i].values.length - 1), 0);
      const denom = 1 + 2 * (k - 2) / (k * k - 1) * lam;
      const F = num / denom;
      const df2W = (k * k - 1) / (3 * lam);
      omnibus = { F, df1, df2: df2W, p: fUpperTail(F, df1, df2W), ssBetween, ssWithin, msBetween, msWithin, etaSquared, omegaSquared };
    } else if (method === "brown-forsythe-anova") {
      const denom = groups.reduce((acc, g) => acc + (1 - g.values.length / N) * g.desc.sd * g.desc.sd, 0);
      const F = denom > 0 ? ssBetween / denom : Infinity;
      const c = groups.map((g) => denom > 0 ? (1 - g.values.length / N) * g.desc.sd * g.desc.sd / denom : 0);
      const invDf2 = c.reduce((acc, ci, i) => acc + ci * ci / (groups[i].values.length - 1), 0);
      const df2BF = invDf2 > 0 ? 1 / invDf2 : df2;
      omnibus = { F, df1, df2: df2BF, p: fUpperTail(F, df1, df2BF), ssBetween, ssWithin, msBetween, msWithin, etaSquared, omegaSquared };
    } else if (method === "kruskal-wallis") {
      const { ranks, tieSum } = averageRanks(allVals);
      let pos = 0;
      let sumR2N = 0;
      for (const g of groups) {
        let rSum = 0;
        for (let i = 0; i < g.values.length; i++) rSum += ranks[pos++];
        sumR2N += rSum * rSum / g.values.length;
      }
      const Hraw = 12 / (N * (N + 1)) * sumR2N - 3 * (N + 1);
      const tieFactor = 1 - tieSum / (N * N * N - N);
      const H = tieFactor > 0 ? Hraw / tieFactor : Hraw;
      const p = chi2UpperTail(H, df1);
      omnibus = { H, df1, df2, p, meanRanks: (() => {
        let p2 = 0;
        return groups.map((g) => {
          let s = 0;
          for (let i = 0; i < g.values.length; i++) s += ranks[p2++];
          return s / g.values.length;
        });
      })() };
    } else {
      if (msWithin === 0) {
        omnibus = { F: ssBetween === 0 ? 0 : Infinity, df1, df2, p: ssBetween === 0 ? 1 : 0, ssBetween, ssWithin, msBetween, msWithin, etaSquared, omegaSquared };
      } else {
        const F = msBetween / msWithin;
        omnibus = { F, df1, df2, p: fUpperTail(F, df1, df2), ssBetween, ssWithin, msBetween, msWithin, etaSquared, omegaSquared };
      }
    }
    const chosenPostHoc = postHoc === "auto" ? method === "kruskal-wallis" ? "dunn" : method === "welch-anova" || method === "brown-forsythe-anova" ? "games-howell" : "tukey" : postHoc;
    const comparisons = [];
    if (chosenPostHoc === "dunnett") {
      for (let j = 1; j < k; j++) {
        const diff = groups[j].mean - groups[0].mean;
        const se = Math.sqrt(msWithin * (1 / ns[0] + 1 / ns[j]));
        const tAbs = se > 0 ? Math.abs(diff) / se : 0;
        const pAdj = se > 0 ? dunnettPValue(tAbs, k, df2, ns) : diff === 0 ? 1 : 0;
        comparisons.push({
          groupA: groups[0].name,
          groupB: groups[j].name,
          difference: diff,
          se,
          p: pAdj,
          low: NaN,
          high: NaN,
          significant: pAdj < alpha,
          method: "dunnett"
        });
      }
    } else if (chosenPostHoc === "dunn") {
      const { ranks, tieSum } = averageRanks(allVals);
      let pos = 0;
      const meanRanks = groups.map((g) => {
        let s = 0;
        for (let i = 0; i < g.values.length; i++) s += ranks[pos++];
        return s / g.values.length;
      });
      const baseVar = N * (N + 1) / 12 - tieSum / (12 * (N - 1));
      const rawComps = [];
      for (let i = 0; i < k; i++) {
        for (let j = i + 1; j < k; j++) {
          const diff = meanRanks[j] - meanRanks[i];
          const se = Math.sqrt(baseVar * (1 / ns[i] + 1 / ns[j]));
          const z = se > 0 ? Math.abs(diff) / se : 0;
          const pRaw = se > 0 ? Math.min(1, 2 * normalSf(z)) : 1;
          rawComps.push({ groupA: groups[i].name, groupB: groups[j].name, difference: diff, se, pRaw });
        }
      }
      const m = rawComps.length;
      const order = rawComps.map((_, idx) => idx).sort((a, b) => rawComps[a].pRaw - rawComps[b].pRaw);
      let runningMax = 0;
      order.forEach((idx, rank) => {
        const pSidak = 1 - Math.pow(1 - rawComps[idx].pRaw, m - rank);
        runningMax = Math.max(runningMax, Math.min(1, pSidak));
        rawComps[idx].p = runningMax;
      });
      for (const c of rawComps) {
        comparisons.push({
          groupA: c.groupA,
          groupB: c.groupB,
          difference: c.difference,
          se: c.se,
          p: c.p,
          low: NaN,
          high: NaN,
          significant: c.p < alpha,
          method: "dunn"
        });
      }
    } else if (chosenPostHoc === "games-howell") {
      for (let i = 0; i < k; i++) {
        for (let j = i + 1; j < k; j++) {
          const vi = groups[i].desc.sd * groups[i].desc.sd;
          const vj = groups[j].desc.sd * groups[j].desc.sd;
          const diff = groups[j].mean - groups[i].mean;
          const se2 = vi / ns[i] + vj / ns[j];
          const se = Math.sqrt(se2);
          const dfGH = se2 > 0 ? se2 * se2 / (vi * vi / (ns[i] * ns[i] * (ns[i] - 1)) + vj * vj / (ns[j] * ns[j] * (ns[j] - 1))) : 1;
          const q = se > 0 ? Math.abs(diff) / se * Math.SQRT2 : 0;
          const pAdj = se > 0 ? studentizedRangePValue(q, k, dfGH) : diff === 0 ? 1 : 0;
          const qCrit = studentizedRangeCritical(k, dfGH, alpha);
          const half = qCrit * se / Math.SQRT2;
          comparisons.push({
            groupA: groups[i].name,
            groupB: groups[j].name,
            difference: diff,
            se,
            p: pAdj,
            low: diff - half,
            high: diff + half,
            significant: pAdj < alpha,
            method: "games-howell"
          });
        }
      }
    } else if (chosenPostHoc === "holm-sidak") {
      const rawComps = [];
      for (let i = 0; i < k; i++) {
        for (let j = i + 1; j < k; j++) {
          const diff = groups[j].mean - groups[i].mean;
          const se = Math.sqrt(msWithin * (1 / ns[i] + 1 / ns[j]));
          const t = se > 0 ? Math.abs(diff) / se : 0;
          const pRaw = se > 0 ? tTwoSided(t, df2) : diff === 0 ? 1 : 0;
          rawComps.push({ groupA: groups[i].name, groupB: groups[j].name, difference: diff, se, pRaw });
        }
      }
      const m = rawComps.length;
      const order = rawComps.map((_, idx) => idx).sort((a, b) => rawComps[a].pRaw - rawComps[b].pRaw);
      let runningMax = 0;
      order.forEach((idx, rank) => {
        const pSidak = 1 - Math.pow(1 - rawComps[idx].pRaw, m - rank);
        runningMax = Math.max(runningMax, Math.min(1, pSidak));
        rawComps[idx].p = runningMax;
      });
      const tCrit = tCritical(df2, 1 - Math.pow(1 - alpha, 1 / m));
      for (const c of rawComps) {
        const half = tCrit * c.se;
        comparisons.push({
          groupA: c.groupA,
          groupB: c.groupB,
          difference: c.difference,
          se: c.se,
          p: c.p,
          low: c.difference - half,
          high: c.difference + half,
          significant: c.p < alpha,
          method: "holm-sidak"
        });
      }
    } else {
      const qCrit = studentizedRangeCritical(k, df2, alpha);
      for (let i = 0; i < k; i++) {
        for (let j = i + 1; j < k; j++) {
          const diff = groups[j].mean - groups[i].mean;
          const se = Math.sqrt(msWithin / 2 * (1 / ns[i] + 1 / ns[j]));
          const q = se > 0 ? Math.abs(diff) / se : 0;
          const pAdj = se > 0 ? studentizedRangePValue(q, k, df2) : diff === 0 ? 1 : 0;
          const half = qCrit * se;
          comparisons.push({
            groupA: groups[i].name,
            groupB: groups[j].name,
            difference: diff,
            se,
            p: pAdj,
            low: diff - half,
            high: diff + half,
            significant: pAdj < alpha,
            method: "tukey"
          });
        }
      }
    }
    return {
      paradigm: "column",
      method,
      postHoc: chosenPostHoc,
      superPlot,
      alpha,
      groups,
      grandMean,
      varianceTest,
      ...omnibus,
      comparisons
    };
  }
  function analyzeTwoWay({ rows, alpha = 0.05 }) {
    const rowLevels = [];
    const colLevels = [];
    const cellMap = /* @__PURE__ */ new Map();
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const rowName = String(r.row ?? r[0] ?? "").trim();
      const colName = String(r.col ?? r[1] ?? "").trim();
      const valRaw = r.value !== void 0 ? r.value : r[2];
      const val = Number(valRaw);
      if (!rowName || !colName || !Number.isFinite(val)) continue;
      if (!rowLevels.includes(rowName)) rowLevels.push(rowName);
      if (!colLevels.includes(colName)) colLevels.push(colName);
      const key = `${rowName}\0${colName}`;
      if (!cellMap.has(key)) cellMap.set(key, []);
      cellMap.get(key).push(val);
    }
    const a = rowLevels.length;
    const b = colLevels.length;
    if (a < 2 || b < 2) {
      throw Error("Two-way ANOVA needs at least 2 levels in both row and column factors.");
    }
    const cells = [];
    let N = 0;
    let ssError = 0;
    let sumInvN = 0;
    let balanced = true;
    let firstN = null;
    for (let i = 0; i < a; i++) {
      const rowArr = [];
      for (let j = 0; j < b; j++) {
        const vals = cellMap.get(`${rowLevels[i]}\0${colLevels[j]}`) || [];
        if (!vals.length) {
          throw Error(`Missing observations in cell (${rowLevels[i]}, ${colLevels[j]}).`);
        }
        if (firstN === null) firstN = vals.length;
        else if (vals.length !== firstN) balanced = false;
        const desc = descriptiveStats(vals, alpha);
        for (const v of vals) {
          const e = v - desc.mean;
          ssError += e * e;
        }
        N += vals.length;
        sumInvN += 1 / vals.length;
        rowArr.push({ row: rowLevels[i], col: colLevels[j], values: vals, desc });
      }
      cells.push(rowArr);
    }
    const dfError = N - a * b;
    if (dfError <= 0) throw Error("Two-way ANOVA requires replicate observations within cells (df error > 0).");
    const msError = ssError / dfError;
    const nh = a * b / sumInvN;
    const rowMeans = rowLevels.map(
      (_, i) => neumaierMean(colLevels.map((_2, j) => cells[i][j].desc.mean))
    );
    const colMeans = colLevels.map(
      (_, j) => neumaierMean(rowLevels.map((_2, i) => cells[i][j].desc.mean))
    );
    const grandMean = neumaierMean(rowMeans);
    let ssRow = 0;
    for (let i = 0; i < a; i++) ssRow += Math.pow(rowMeans[i] - grandMean, 2);
    ssRow *= nh * b;
    let ssCol = 0;
    for (let j = 0; j < b; j++) ssCol += Math.pow(colMeans[j] - grandMean, 2);
    ssCol *= nh * a;
    let ssInt = 0;
    for (let i = 0; i < a; i++) {
      for (let j = 0; j < b; j++) {
        const resid = cells[i][j].desc.mean - rowMeans[i] - colMeans[j] + grandMean;
        ssInt += resid * resid;
      }
    }
    ssInt *= nh;
    const ssTotal = ssRow + ssCol + ssInt + ssError;
    const dfRow = a - 1;
    const dfCol = b - 1;
    const dfInt = dfRow * dfCol;
    const makeEffect = (ss, df) => {
      const ms = ss / df;
      const F = msError > 0 ? ms / msError : ss === 0 ? 0 : Infinity;
      const p = msError > 0 ? fUpperTail(F, df, dfError) : ss === 0 ? 1 : 0;
      const pctVar = ssTotal > 0 ? ss / ssTotal * 100 : 0;
      return { ss, df, ms, F, p, pctVar };
    };
    const mSimple = a * (b * (b - 1) / 2);
    const simpleEffects = [];
    for (let i = 0; i < a; i++) {
      for (let j1 = 0; j1 < b; j1++) {
        for (let j2 = j1 + 1; j2 < b; j2++) {
          const c1 = cells[i][j1];
          const c2 = cells[i][j2];
          const diff = c2.desc.mean - c1.desc.mean;
          const se = Math.sqrt(msError * (1 / c1.desc.n + 1 / c2.desc.n));
          const t = se > 0 ? Math.abs(diff) / se : 0;
          const pRaw = se > 0 ? tTwoSided(t, dfError) : diff === 0 ? 1 : 0;
          const pAdj = Math.min(1, 1 - Math.pow(1 - pRaw, mSimple));
          simpleEffects.push({
            row: rowLevels[i],
            colA: colLevels[j1],
            colB: colLevels[j2],
            difference: diff,
            se,
            p: pAdj,
            significant: pAdj < alpha
          });
        }
      }
    }
    return {
      paradigm: "grouped",
      method: "two-way-anova",
      balanced,
      alpha,
      rowLevels,
      colLevels,
      cells,
      N,
      grandMean,
      effects: {
        row: makeEffect(ssRow, dfRow),
        col: makeEffect(ssCol, dfCol),
        interaction: makeEffect(ssInt, dfInt),
        residual: { ss: ssError, df: dfError, ms: msError, pctVar: ssTotal > 0 ? ssError / ssTotal * 100 : 0 }
      },
      simpleEffects
    };
  }

  // src/stats/nlreg.js
  function invertMatrix(A) {
    const n = A.length;
    const M = A.map((row, i) => {
      const ext = new Array(2 * n).fill(0);
      for (let j = 0; j < n; j++) ext[j] = row[j];
      ext[n + i] = 1;
      return ext;
    });
    for (let col = 0; col < n; col++) {
      let pivotRow = col;
      let maxVal = Math.abs(M[col][col]);
      for (let r = col + 1; r < n; r++) {
        const v = Math.abs(M[r][col]);
        if (v > maxVal) {
          maxVal = v;
          pivotRow = r;
        }
      }
      if (maxVal < 1e-18 || !Number.isFinite(maxVal)) return null;
      if (pivotRow !== col) {
        const tmp = M[col];
        M[col] = M[pivotRow];
        M[pivotRow] = tmp;
      }
      const diag = M[col][col];
      for (let j = 0; j < 2 * n; j++) M[col][j] /= diag;
      for (let r = 0; r < n; r++) {
        if (r === col) continue;
        const factor = M[r][col];
        for (let j = 0; j < 2 * n; j++) M[r][j] -= factor * M[col][j];
      }
    }
    return M.map((row) => row.slice(n));
  }
  function solveLinear(A, b) {
    const n = A.length;
    const M = A.map((row, i) => row.concat([b[i]]));
    for (let col = 0; col < n; col++) {
      let pivotRow = col;
      let maxVal = Math.abs(M[col][col]);
      for (let r = col + 1; r < n; r++) {
        const v = Math.abs(M[r][col]);
        if (v > maxVal) {
          maxVal = v;
          pivotRow = r;
        }
      }
      if (maxVal < 1e-24 || !Number.isFinite(maxVal)) return null;
      if (pivotRow !== col) {
        const tmp = M[col];
        M[col] = M[pivotRow];
        M[pivotRow] = tmp;
      }
      const diag = M[col][col];
      for (let r = col + 1; r < n; r++) {
        const f = M[r][col] / diag;
        for (let j = col; j <= n; j++) M[r][j] -= f * M[col][j];
      }
    }
    const x = new Array(n).fill(0);
    for (let r = n - 1; r >= 0; r--) {
      let sum = M[r][n];
      for (let j = r + 1; j < n; j++) sum -= M[r][j] * x[j];
      x[r] = sum / M[r][r];
    }
    return x;
  }
  function levenbergMarquardt(fn, xs, ys, p0, options = {}) {
    const {
      maxIter = 250,
      tol = 1e-10,
      bounds = null,
      fixed = null,
      alpha = 0.05
    } = options;
    const n = xs.length;
    const k = p0.length;
    const freeIdx = [];
    for (let j = 0; j < k; j++) if (!fixed || fixed[j] === null || fixed[j] === void 0) freeIdx.push(j);
    const m = freeIdx.length;
    const params = p0.slice();
    if (fixed) {
      for (let j = 0; j < k; j++) if (fixed[j] !== null && fixed[j] !== void 0) params[j] = fixed[j];
    }
    const clamp = (arr) => {
      if (!bounds) return arr;
      return arr.map((v, j) => {
        const b = bounds[j];
        if (!b) return v;
        let out = v;
        if (b[0] !== null && b[0] !== void 0 && out < b[0]) out = b[0];
        if (b[1] !== null && b[1] !== void 0 && out > b[1]) out = b[1];
        return out;
      });
    };
    const evalResiduals = (p) => {
      const r = new Array(n);
      let rss2 = 0;
      for (let i = 0; i < n; i++) {
        const pred = fn(xs[i], p);
        if (!Number.isFinite(pred)) return { r: null, rss: Infinity };
        const ri = ys[i] - pred;
        r[i] = ri;
        rss2 += ri * ri;
      }
      return { r, rss: rss2 };
    };
    let current = clamp(params);
    let { r: res, rss } = evalResiduals(current);
    let lambda = 1e-3;
    let converged = false;
    const yMean = neumaierMean(ys);
    let sst = 0;
    for (let i = 0; i < n; i++) sst += Math.pow(ys[i] - yMean, 2);
    for (let iter = 0; iter < maxIter && m > 0; iter++) {
      const J = Array.from({ length: n }, () => new Array(m).fill(0));
      for (let c = 0; c < m; c++) {
        const j = freeIdx[c];
        const h2 = Math.max(1e-7, 1e-6 * Math.abs(current[j]));
        const pPlus = current.slice();
        const pMinus = current.slice();
        pPlus[j] += h2;
        pMinus[j] -= h2;
        for (let i = 0; i < n; i++) {
          const yP = fn(xs[i], pPlus);
          const yM = fn(xs[i], pMinus);
          J[i][c] = Number.isFinite(yP) && Number.isFinite(yM) ? (yP - yM) / (2 * h2) : 0;
        }
      }
      const JTJ = Array.from({ length: m }, () => new Array(m).fill(0));
      const JTr = new Array(m).fill(0);
      for (let c1 = 0; c1 < m; c1++) {
        let g = 0;
        for (let i = 0; i < n; i++) g += J[i][c1] * res[i];
        JTr[c1] = g;
        for (let c2 = c1; c2 < m; c2++) {
          let s = 0;
          for (let i = 0; i < n; i++) s += J[i][c1] * J[i][c2];
          JTJ[c1][c2] = s;
          JTJ[c2][c1] = s;
        }
      }
      let accepted = false;
      for (let tryD = 0; tryD < 12; tryD++) {
        const A = JTJ.map(
          (row, r) => row.map((val, c) => r === c ? val + lambda * Math.max(1e-8, Math.abs(val)) : val)
        );
        const deltaFree = solveLinear(A, JTr);
        if (!deltaFree) {
          lambda *= 10;
          continue;
        }
        const next = current.slice();
        let maxRelStep = 0;
        for (let c = 0; c < m; c++) {
          const j = freeIdx[c];
          next[j] += deltaFree[c];
          const rel = Math.abs(deltaFree[c]) / Math.max(1e-8, Math.abs(current[j]));
          if (rel > maxRelStep) maxRelStep = rel;
        }
        const nextClamped = clamp(next);
        const nextEval = evalResiduals(nextClamped);
        if (nextEval.rss < rss) {
          const improvement = Math.abs(rss - nextEval.rss) / Math.max(1e-12, rss);
          current = nextClamped;
          res = nextEval.r;
          rss = nextEval.rss;
          lambda = Math.max(1e-12, lambda / 5);
          accepted = true;
          if (improvement < tol || maxRelStep < tol) {
            converged = true;
          }
          break;
        }
        lambda = Math.min(1e12, lambda * 10);
      }
      if (converged || !accepted && lambda >= 1e11) break;
    }
    const df = Math.max(1, n - m);
    const s2 = rss / df;
    const rmse = Math.sqrt(s2);
    const ses = new Array(k).fill(0);
    let covFull = Array.from({ length: k }, () => new Array(k).fill(0));
    if (m > 0 && n > m) {
      const J = Array.from({ length: n }, () => new Array(m).fill(0));
      for (let c = 0; c < m; c++) {
        const j = freeIdx[c];
        const h2 = Math.max(1e-7, 1e-6 * Math.abs(current[j]));
        const pPlus = current.slice();
        const pMinus = current.slice();
        pPlus[j] += h2;
        pMinus[j] -= h2;
        for (let i = 0; i < n; i++) {
          const yP = fn(xs[i], pPlus);
          const yM = fn(xs[i], pMinus);
          J[i][c] = Number.isFinite(yP) && Number.isFinite(yM) ? (yP - yM) / (2 * h2) : 0;
        }
      }
      const JTJ = Array.from({ length: m }, () => new Array(m).fill(0));
      for (let c1 = 0; c1 < m; c1++) {
        for (let c2 = c1; c2 < m; c2++) {
          let s = 0;
          for (let i = 0; i < n; i++) s += J[i][c1] * J[i][c2];
          JTJ[c1][c2] = s;
          JTJ[c2][c1] = s;
        }
      }
      const inv = invertMatrix(JTJ);
      if (inv) {
        for (let c1 = 0; c1 < m; c1++) {
          const j1 = freeIdx[c1];
          ses[j1] = Math.sqrt(Math.max(0, inv[c1][c1] * s2));
          for (let c2 = 0; c2 < m; c2++) {
            covFull[j1][freeIdx[c2]] = inv[c1][c2] * s2;
          }
        }
      }
    }
    const r2 = sst > 0 ? Math.max(0, 1 - rss / sst) : 1;
    const adjR2 = n > m + 1 ? 1 - (1 - r2) * (n - 1) / (n - m - 1) : r2;
    const K = m + 1;
    const aic = n * Math.log(Math.max(1e-300, rss / n)) + 2 * K;
    const aicc = n - K - 1 > 0 ? aic + 2 * K * (K + 1) / (n - K - 1) : Infinity;
    const runsTestP = computeRunsTest(xs, res);
    const tCrit = tCritical(df, alpha);
    const ci = current.map((p, j) => [p - tCrit * ses[j], p + tCrit * ses[j]]);
    return {
      params: current,
      ses,
      ci,
      cov: covFull,
      rss,
      sst,
      r2,
      adjR2,
      rmse,
      df,
      kFree: m,
      n,
      aic,
      aicc,
      runsTestP,
      converged,
      residuals: res
    };
  }
  function computeRunsTest(xs, res) {
    const paired = xs.map((x, i) => ({ x, r: res[i] })).sort((a, b) => a.x - b.x);
    const signs = paired.map((o) => o.r > 0 ? 1 : o.r < 0 ? -1 : 0).filter((s) => s !== 0);
    const nPos = signs.filter((s) => s > 0).length;
    const nNeg = signs.length - nPos;
    if (nPos < 2 || nNeg < 2) return NaN;
    let runs = 1;
    for (let i = 1; i < signs.length; i++) if (signs[i] !== signs[i - 1]) runs++;
    const mu = 1 + 2 * nPos * nNeg / (nPos + nNeg);
    const varR = 2 * nPos * nNeg * (2 * nPos * nNeg - nPos - nNeg) / ((nPos + nNeg) * (nPos + nNeg) * (nPos + nNeg - 1));
    if (varR <= 0) return NaN;
    const z = (Math.abs(runs - mu) - 0.5) / Math.sqrt(varR);
    return z <= 0 ? 1 : Math.min(1, 2 * normalSf(z));
  }
  var XY_MODELS = {
    "4pl-inhibitor": {
      id: "4pl-inhibitor",
      label: "4PL Dose-Response (Inhibitor)",
      paramNames: ["Bottom", "Top", "LogIC50", "HillSlope"],
      equation: "Y = Bottom + (Top - Bottom) / (1 + 10^((LogIC50 - X) * HillSlope))",
      fn: (x, p) => {
        const exp = Math.max(-50, Math.min(50, (p[2] - x) * p[3]));
        return p[0] + (p[1] - p[0]) / (1 + Math.pow(10, exp));
      },
      starts: (xs, ys) => {
        const yMin = arrayMin(ys);
        const yMax = arrayMax(ys);
        const xMin = arrayMin(xs);
        const xMax = arrayMax(xs);
        const mid = 0.5 * (xMin + xMax);
        return [
          [yMin, yMax, mid, -1],
          [yMin, yMax, xMin + 0.3 * (xMax - xMin), -1],
          [yMin, yMax, xMin + 0.7 * (xMax - xMin), -1],
          [yMin, yMax, mid, -2],
          [yMin, yMax, mid, -0.6]
        ];
      }
    },
    "4pl-agonist": {
      id: "4pl-agonist",
      label: "4PL Dose-Response (Agonist)",
      paramNames: ["Bottom", "Top", "LogEC50", "HillSlope"],
      equation: "Y = Bottom + (Top - Bottom) / (1 + 10^((LogEC50 - X) * HillSlope))",
      fn: (x, p) => {
        const exp = Math.max(-50, Math.min(50, (p[2] - x) * p[3]));
        return p[0] + (p[1] - p[0]) / (1 + Math.pow(10, exp));
      },
      starts: (xs, ys) => {
        const yMin = arrayMin(ys);
        const yMax = arrayMax(ys);
        const xMin = arrayMin(xs);
        const xMax = arrayMax(xs);
        const mid = 0.5 * (xMin + xMax);
        return [
          [yMin, yMax, mid, 1],
          [yMin, yMax, xMin + 0.3 * (xMax - xMin), 1],
          [yMin, yMax, xMin + 0.7 * (xMax - xMin), 1],
          [yMin, yMax, mid, 2],
          [yMin, yMax, mid, 0.6]
        ];
      }
    },
    "5pl": {
      id: "5pl",
      label: "5PL Asymmetric Sigmoidal",
      paramNames: ["Bottom", "Top", "LogMid", "HillSlope", "S"],
      equation: "Y = Bottom + (Top - Bottom) / (1 + 10^((LogMid - X) * HillSlope))^S",
      fn: (x, p) => {
        const exp = Math.max(-40, Math.min(40, (p[2] - x) * p[3]));
        const s = Math.max(0.05, Math.min(20, p[4]));
        return p[0] + (p[1] - p[0]) / Math.pow(1 + Math.pow(10, exp), s);
      },
      starts: (xs, ys) => {
        const yMin = arrayMin(ys);
        const yMax = arrayMax(ys);
        const xMin = arrayMin(xs);
        const xMax = arrayMax(xs);
        const mid = 0.5 * (xMin + xMax);
        return [
          [yMin, yMax, mid, -1, 1],
          [yMin, yMax, mid, 1, 1]
        ];
      },
      bounds: [null, null, null, null, [0.05, 20]]
    },
    "michaelis-menten": {
      id: "michaelis-menten",
      label: "Michaelis-Menten Enzyme Kinetics",
      paramNames: ["Vmax", "Km"],
      equation: "Y = Vmax * X / (Km + X)",
      fn: (x, p) => p[0] * x / (p[1] + x),
      starts: (xs, ys) => {
        const yMax = Math.max(1e-6, arrayMax(ys));
        const xMed = 0.5 * (arrayMin(xs) + arrayMax(xs));
        return [
          [yMax * 1.1, Math.max(1e-6, xMed * 0.5)],
          [yMax * 1.3, Math.max(1e-6, xMed)]
        ];
      },
      bounds: [[0, null], [1e-12, null]]
    },
    "exp-decay": {
      id: "exp-decay",
      label: "One-Phase Exponential Decay",
      paramNames: ["Y0", "Plateau", "K"],
      equation: "Y = (Y0 - Plateau) * exp(-K * X) + Plateau",
      fn: (x, p) => (p[0] - p[1]) * Math.exp(-p[2] * x) + p[1],
      starts: (xs, ys) => {
        const yMin = arrayMin(ys);
        const yMax = arrayMax(ys);
        const spanX = Math.max(1e-6, arrayMax(xs) - arrayMin(xs));
        return [
          [yMax, yMin, 2 / spanX],
          [yMax, yMin, 0.5 / spanX]
        ];
      },
      bounds: [null, null, [1e-12, null]]
    },
    "exp-assoc": {
      id: "exp-assoc",
      label: "One-Phase Association",
      paramNames: ["Y0", "Plateau", "K"],
      equation: "Y = Y0 + (Plateau - Y0) * (1 - exp(-K * X))",
      fn: (x, p) => p[0] + (p[1] - p[0]) * (1 - Math.exp(-p[2] * x)),
      starts: (xs, ys) => {
        const yMin = arrayMin(ys);
        const yMax = arrayMax(ys);
        const spanX = Math.max(1e-6, arrayMax(xs) - arrayMin(xs));
        return [
          [yMin, yMax, 2 / spanX],
          [yMin, yMax, 0.5 / spanX]
        ];
      },
      bounds: [null, null, [1e-12, null]]
    }
  };
  function fitSingleNonlinear(xs, ys, modelId, options = {}) {
    const spec = XY_MODELS[modelId];
    if (!spec) throw Error(`Unknown nonlinear model: ${modelId}`);
    const candidates = spec.starts(xs, ys);
    let best = null;
    for (const p0 of candidates) {
      const res = levenbergMarquardt(spec.fn, xs, ys, p0, {
        bounds: options.bounds || spec.bounds || null,
        fixed: options.fixed || null,
        alpha: options.alpha || 0.05
      });
      if (!best || res.rss < best.rss) best = res;
    }
    const xMin = arrayMin(xs);
    const xMax = arrayMax(xs);
    const nPts = 80;
    const tCrit = tCritical(best.df, options.alpha || 0.05);
    const curve = [];
    for (let i = 0; i <= nPts; i++) {
      const x = xMin + i / nPts * (xMax - xMin);
      const y = spec.fn(x, best.params);
      const grad = best.params.map((_, j) => {
        const h2 = Math.max(1e-7, 1e-6 * Math.abs(best.params[j]));
        const pP = best.params.slice();
        const pM = best.params.slice();
        pP[j] += h2;
        pM[j] -= h2;
        return (spec.fn(x, pP) - spec.fn(x, pM)) / (2 * h2);
      });
      let varY = 0;
      for (let j1 = 0; j1 < grad.length; j1++) {
        for (let j2 = 0; j2 < grad.length; j2++) {
          varY += grad[j1] * best.cov[j1][j2] * grad[j2];
        }
      }
      const seY = Math.sqrt(Math.max(0, varY));
      curve.push({
        x,
        y,
        ciLow: y - tCrit * seY,
        ciHigh: y + tCrit * seY
      });
    }
    const derived = {};
    if (modelId === "4pl-inhibitor" || modelId === "4pl-agonist") {
      const [bottom, top, logMid, hill] = best.params;
      const w = tCrit * best.ses[2];
      derived.bottom = bottom;
      derived.top = top;
      derived.span = top - bottom;
      derived.hillSlope = hill;
      derived.logIC50 = logMid;
      derived.logEC50 = logMid;
      derived.ic50 = Math.pow(10, logMid);
      derived.ec50 = derived.ic50;
      derived.ic50Low = Math.pow(10, logMid - w);
      derived.ic50High = Math.pow(10, logMid + w);
    } else if (modelId === "5pl") {
      const [bottom, top, logMid, hill, s] = best.params;
      const w = tCrit * best.ses[2];
      const logEC50 = logMid + Math.log10(Math.pow(2, 1 / Math.max(0.05, s)) - 1) / hill;
      derived.bottom = bottom;
      derived.top = top;
      derived.hillSlope = hill;
      derived.asymmetry = s;
      derived.logIC50 = logEC50;
      derived.ic50 = Math.pow(10, logEC50);
      derived.ic50Low = Math.pow(10, logEC50 - w);
      derived.ic50High = Math.pow(10, logEC50 + w);
    } else if (modelId === "michaelis-menten") {
      derived.vmax = best.params[0];
      derived.km = best.params[1];
    } else if (modelId === "exp-decay" || modelId === "exp-assoc") {
      derived.y0 = best.params[0];
      derived.plateau = best.params[1];
      derived.k = best.params[2];
      derived.halfLife = best.params[2] > 0 ? Math.LN2 / best.params[2] : Infinity;
      derived.span = Math.abs(best.params[0] - best.params[1]);
    }
    return {
      modelId,
      modelLabel: spec.label,
      equation: spec.equation,
      paramNames: spec.paramNames,
      ...best,
      derived,
      curve
    };
  }
  function spearmanRho(xs, ys) {
    const rank = (arr) => {
      const idx = arr.map((v, i2) => ({ v, i: i2 })).sort((a, b) => a.v - b.v);
      const r = new Array(arr.length);
      let i = 0;
      while (i < arr.length) {
        let j = i;
        while (j + 1 < arr.length && idx[j + 1].v === idx[i].v) j++;
        const avg = 0.5 * (i + j) + 1;
        for (let k = i; k <= j; k++) r[idx[k].i] = avg;
        i = j + 1;
      }
      return r;
    };
    const rx = rank(xs);
    const ry = rank(ys);
    const mx = neumaierMean(rx);
    const my = neumaierMean(ry);
    let num = 0, dx2 = 0, dy2 = 0;
    for (let i = 0; i < rx.length; i++) {
      const dx = rx[i] - mx;
      const dy = ry[i] - my;
      num += dx * dy;
      dx2 += dx * dx;
      dy2 += dy * dy;
    }
    return dx2 > 0 && dy2 > 0 ? num / Math.sqrt(dx2 * dy2) : 0;
  }
  function fitLinear(xs, ys, alpha = 0.05) {
    const n = xs.length;
    const mx = neumaierMean(xs);
    const my = neumaierMean(ys);
    let sxx = 0, sxy = 0, syy = 0;
    for (let i = 0; i < n; i++) {
      const dx = xs[i] - mx;
      const dy = ys[i] - my;
      sxx += dx * dx;
      sxy += dx * dy;
      syy += dy * dy;
    }
    if (sxx === 0) throw Error("Linear regression requires variation in X.");
    const slope = sxy / sxx;
    const intercept = my - slope * mx;
    const residuals = ys.map((y, i) => y - (intercept + slope * xs[i]));
    let rss = 0;
    for (const r of residuals) rss += r * r;
    const df = Math.max(1, n - 2);
    const s2 = rss / df;
    const rmse = Math.sqrt(s2);
    const seSlope = Math.sqrt(s2 / sxx);
    const seIntercept = Math.sqrt(s2 * (1 / n + mx * mx / sxx));
    const tCrit = tCritical(df, alpha);
    const tSlope = seSlope > 0 ? slope / seSlope : slope === 0 ? 0 : Infinity;
    const p = seSlope > 0 ? tTwoSided(tSlope, df) : slope === 0 ? 1 : 0;
    const r2 = syy > 0 ? Math.max(0, 1 - rss / syy) : 1;
    const pearsonR = sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : 0;
    let rLow = NaN, rHigh = NaN;
    if (n >= 4 && Math.abs(pearsonR) < 1) {
      const z = 0.5 * Math.log((1 + pearsonR) / (1 - pearsonR));
      const seZ = 1 / Math.sqrt(n - 3);
      rLow = Math.tanh(z - 1.959963984540054 * seZ);
      rHigh = Math.tanh(z + 1.959963984540054 * seZ);
    }
    const rho = spearmanRho(xs, ys);
    const xMin = arrayMin(xs);
    const xMax = arrayMax(xs);
    const curve = [];
    for (let i = 0; i <= 60; i++) {
      const x = xMin + i / 60 * (xMax - xMin);
      const y = intercept + slope * x;
      const seY = Math.sqrt(s2 * (1 / n + Math.pow(x - mx, 2) / sxx));
      const sePred = Math.sqrt(s2 * (1 + 1 / n + Math.pow(x - mx, 2) / sxx));
      curve.push({
        x,
        y,
        ciLow: y - tCrit * seY,
        ciHigh: y + tCrit * seY,
        predLow: y - tCrit * sePred,
        predHigh: y + tCrit * sePred
      });
    }
    return {
      modelId: "linear",
      modelLabel: "Simple Linear Regression",
      equation: "Y = Intercept + Slope * X",
      paramNames: ["Intercept", "Slope"],
      params: [intercept, slope],
      ses: [seIntercept, seSlope],
      ci: [
        [intercept - tCrit * seIntercept, intercept + tCrit * seIntercept],
        [slope - tCrit * seSlope, slope + tCrit * seSlope]
      ],
      rss,
      sst: syy,
      r2,
      adjR2: n > 2 ? 1 - (1 - r2) * (n - 1) / (n - 2) : r2,
      rmse,
      df,
      kFree: 2,
      n,
      p,
      F: seSlope > 0 ? tSlope * tSlope : Infinity,
      converged: true,
      residuals,
      derived: {
        slope,
        intercept,
        pearsonR,
        rLow,
        rHigh,
        spearmanRho: rho,
        p
      },
      curve
    };
  }
  function summarizeSeriesByX(points) {
    const byX = /* @__PURE__ */ new Map();
    for (const pt of points) {
      if (!Number.isFinite(pt.x) || !Number.isFinite(pt.y)) continue;
      if (!byX.has(pt.x)) byX.set(pt.x, []);
      byX.get(pt.x).push(pt.y);
    }
    return Array.from(byX, ([x, ys]) => {
      const mean = neumaierMean(ys);
      const sd = ys.length >= 2 ? safeSD(ys, ys, { allowTinyJitter: true }) : 0;
      const sem = ys.length >= 2 ? sd / Math.sqrt(ys.length) : 0;
      return { x, y: mean, sd, sem, n: ys.length, ys };
    }).sort((a, b) => a.x - b.x);
  }
  function analyzeXY({
    series,
    model = "4pl-inhibitor",
    alpha = 0.05,
    fixed = null,
    blandAltman = false
  }) {
    const fits = series.map((s) => {
      const valid = s.points.filter((pt) => !pt.excluded && Number.isFinite(pt.x) && Number.isFinite(pt.y));
      const xs = valid.map((p) => p.x);
      const ys = valid.map((p) => p.y);
      const summary = summarizeSeriesByX(valid);
      if (valid.length < 3) {
        return { name: s.name, points: valid, summary, insufficient: true, modelId: model };
      }
      const fit = model === "linear" ? fitLinear(xs, ys, alpha) : fitSingleNonlinear(xs, ys, model, { alpha, fixed });
      return { name: s.name, points: valid, summary, ...fit };
    });
    let curveComparison = null;
    if (series.length >= 2 && (model === "4pl-inhibitor" || model === "4pl-agonist") && !fits[0].insufficient && !fits[1].insufficient) {
      curveComparison = compareCurvesFTest(series[0], series[1], model, alpha);
    }
    let ba = null;
    if (blandAltman && series.length >= 1) {
      const pts = series[0].points.filter((p) => !p.excluded && Number.isFinite(p.x) && Number.isFinite(p.y));
      if (pts.length >= 2) {
        const diffs = pts.map((p) => p.y - p.x);
        const avgs = pts.map((p) => 0.5 * (p.x + p.y));
        const bias = neumaierMean(diffs);
        const sdDiff = safeSD(diffs, diffs, { allowTinyJitter: true });
        ba = {
          bias,
          sdDiff,
          loaLow: bias - 1.959963984540054 * sdDiff,
          loaHigh: bias + 1.959963984540054 * sdDiff,
          points: pts.map((p, i) => ({ x: avgs[i], y: diffs[i], id: p.id }))
        };
      }
    }
    return {
      paradigm: "xy",
      model,
      alpha,
      fits,
      curveComparison,
      blandAltman: ba
    };
  }
  function compareCurvesFTest(seriesA, seriesB, modelId = "4pl-inhibitor", alpha = 0.05) {
    const ptsA = seriesA.points.filter((p2) => !p2.excluded && Number.isFinite(p2.x) && Number.isFinite(p2.y));
    const ptsB = seriesB.points.filter((p2) => !p2.excluded && Number.isFinite(p2.x) && Number.isFinite(p2.y));
    const fitA = fitSingleNonlinear(ptsA.map((p2) => p2.x), ptsA.map((p2) => p2.y), modelId, { alpha });
    const fitB = fitSingleNonlinear(ptsB.map((p2) => p2.x), ptsB.map((p2) => p2.y), modelId, { alpha });
    const rssSep = fitA.rss + fitB.rss;
    const dfSep = fitA.n + fitB.n - 8;
    const spec = XY_MODELS[modelId];
    const combinedX = ptsA.map((p2) => p2.x).concat(ptsB.map((p2) => p2.x));
    const combinedY = ptsA.map((p2) => p2.y).concat(ptsB.map((p2) => p2.y));
    const isB = ptsA.map(() => 0).concat(ptsB.map(() => 1));
    const idx = combinedX.map((_, i) => i);
    const sharedFn = (i, p2) => {
      const x = combinedX[i];
      if (isB[i] === 0) return spec.fn(x, [p2[0], p2[1], p2[6], p2[2]]);
      return spec.fn(x, [p2[3], p2[4], p2[6], p2[5]]);
    };
    const p0Shared = [
      fitA.params[0],
      fitA.params[1],
      fitA.params[3],
      fitB.params[0],
      fitB.params[1],
      fitB.params[3],
      0.5 * (fitA.params[2] + fitB.params[2])
    ];
    const nullFit = levenbergMarquardt(sharedFn, idx, combinedY, p0Shared, { alpha });
    const dfNull = combinedY.length - 7;
    const df1 = dfNull - dfSep;
    const df2 = dfSep;
    const num = Math.max(0, (nullFit.rss - rssSep) / df1);
    const den = rssSep / Math.max(1, df2);
    const F = den > 0 ? num / den : 0;
    const p = df2 > 0 ? fUpperTail(F, df1, df2) : 1;
    const nTot = combinedY.length;
    const aiccSep = nTot * Math.log(Math.max(1e-300, rssSep / nTot)) + 2 * 9 + 2 * 9 * 10 / Math.max(1, nTot - 10);
    const aiccShared = nTot * Math.log(Math.max(1e-300, nullFit.rss / nTot)) + 2 * 8 + 2 * 8 * 9 / Math.max(1, nTot - 9);
    return {
      groupA: seriesA.name,
      groupB: seriesB.name,
      ic50A: fitA.derived.ic50,
      ic50B: fitB.derived.ic50,
      foldShift: fitB.derived.ic50 / fitA.derived.ic50,
      sharedLogIC50: nullFit.params[6],
      F,
      df1,
      df2,
      p,
      deltaAICc: aiccShared - aiccSep,
      // positive favors separate IC50s
      preferSeparate: p < alpha
    };
  }

  // src/stats/survival.js
  function analyzeSurvival({ rows, alpha = 0.05 }) {
    const groupNames = [];
    const rawByGroup = /* @__PURE__ */ new Map();
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const group = String(r.group ?? r[0] ?? "").trim();
      const time = Number(r.time !== void 0 ? r.time : r[1]);
      const event = Number(r.event !== void 0 ? r.event : r[2]) ? 1 : 0;
      if (!group || !Number.isFinite(time) || time < 0) continue;
      if (!rawByGroup.has(group)) {
        groupNames.push(group);
        rawByGroup.set(group, []);
      }
      rawByGroup.get(group).push({ time, event });
    }
    if (!groupNames.length) throw Error("Enter at least one survival group with valid times.");
    const zCrit = Math.abs(normalInv(alpha / 2));
    let maxTime = 0;
    for (const g of groupNames) {
      for (const obs of rawByGroup.get(g)) if (obs.time > maxTime) maxTime = obs.time;
    }
    const groups = groupNames.map((name) => {
      const obs = rawByGroup.get(name).slice().sort((a, b) => a.time - b.time);
      const totalN = obs.length;
      const totalEvents = obs.filter((o) => o.event === 1).length;
      const totalCensored = totalN - totalEvents;
      const uniqueTimes = Array.from(new Set(obs.map((o) => o.time))).sort((a, b) => a - b);
      const curve = [{ time: 0, survival: 1, se: 0, ciLow: 1, ciHigh: 1, atRisk: totalN, events: 0, censored: 0 }];
      let s = 1;
      let greenwoodSum = 0;
      let atRisk = totalN;
      let medianSurvival = null;
      for (const t of uniqueTimes) {
        let events = 0;
        let censored = 0;
        for (const o of obs) {
          if (o.time === t) {
            if (o.event === 1) events++;
            else censored++;
          }
        }
        if (events > 0) {
          s *= 1 - events / atRisk;
          if (atRisk > events) {
            greenwoodSum += events / (atRisk * (atRisk - events));
          }
          const se = s * Math.sqrt(greenwoodSum);
          let ciLow = 0;
          let ciHigh = 1;
          if (s > 0 && s < 1 && greenwoodSum > 0) {
            const lnNegLnS = Math.log(-Math.log(s));
            const seLL = Math.sqrt(greenwoodSum) / Math.abs(Math.log(s));
            ciLow = Math.max(0, Math.min(1, Math.exp(-Math.exp(lnNegLnS + zCrit * seLL))));
            ciHigh = Math.max(0, Math.min(1, Math.exp(-Math.exp(lnNegLnS - zCrit * seLL))));
          } else if (s === 0) {
            ciLow = 0;
            ciHigh = 0;
          }
          curve.push({ time: t, survival: s, se, ciLow, ciHigh, atRisk, events, censored });
          if (medianSurvival === null && s <= 0.5) medianSurvival = t;
        } else {
          const prev = curve[curve.length - 1];
          curve.push({
            time: t,
            survival: prev.survival,
            se: prev.se,
            ciLow: prev.ciLow,
            ciHigh: prev.ciHigh,
            atRisk,
            events: 0,
            censored
          });
        }
        atRisk -= events + censored;
      }
      return {
        name,
        n: totalN,
        events: totalEvents,
        censored: totalCensored,
        medianSurvival,
        curve,
        raw: obs
      };
    });
    const nTicks = 5;
    const stepRaw = maxTime / nTicks;
    const base = Math.pow(10, Math.floor(Math.log10(Math.max(1e-6, stepRaw))));
    const step = ([1, 2, 2.5, 5, 10].find((f) => f * base >= stepRaw) || 10) * base;
    const riskTimes = [];
    for (let t = 0; t <= maxTime + step * 0.01 && riskTimes.length < 8; t += step) {
      riskTimes.push(Number(t.toPrecision(6)));
    }
    const riskTable = {
      times: riskTimes,
      rows: groups.map((g) => ({
        name: g.name,
        counts: riskTimes.map((t) => g.raw.filter((o) => o.time >= t).length)
      }))
    };
    const k = groups.length;
    let logRank = null;
    let gehanBreslow = null;
    let hazardRatio = null;
    if (k >= 2) {
      const allEventTimes = Array.from(
        new Set(groups.flatMap((g) => g.raw.filter((o) => o.event === 1).map((o) => o.time)))
      ).sort((a, b) => a - b);
      if (k === 2) {
        let O1 = 0, E1 = 0, O2 = 0, E2 = 0, V = 0;
        let gbNum = 0, gbV = 0;
        for (const t of allEventTimes) {
          const n1 = groups[0].raw.filter((o) => o.time >= t).length;
          const n2 = groups[1].raw.filter((o) => o.time >= t).length;
          const d1 = groups[0].raw.filter((o) => o.time === t && o.event === 1).length;
          const d2 = groups[1].raw.filter((o) => o.time === t && o.event === 1).length;
          const n = n1 + n2;
          const d = d1 + d2;
          if (n === 0) continue;
          const e1 = d * n1 / n;
          const e2 = d * n2 / n;
          O1 += d1;
          E1 += e1;
          O2 += d2;
          E2 += e2;
          if (n > 1) {
            const v = n1 * n2 * d * (n - d) / (n * n * (n - 1));
            V += v;
            gbNum += n * (d1 - e1);
            gbV += n * n * v;
          }
        }
        const chi2LR = V > 0 ? Math.pow(O1 - E1, 2) / V : 0;
        const pLR = V > 0 ? chi2UpperTail(chi2LR, 1) : 1;
        logRank = { chi2: chi2LR, df: 1, p: pLR, O1, E1, O2, E2 };
        const chi2GB = gbV > 0 ? gbNum * gbNum / gbV : 0;
        const pGB = gbV > 0 ? chi2UpperTail(chi2GB, 1) : 1;
        gehanBreslow = { chi2: chi2GB, df: 1, p: pGB };
        if (E1 > 0 && E2 > 0 && O1 > 0 && O2 > 0) {
          const hr = O1 / E1 / (O2 / E2);
          const seLnHR = Math.sqrt(1 / E1 + 1 / E2);
          hazardRatio = {
            hr,
            ciLow: Math.exp(Math.log(hr) - zCrit * seLnHR),
            ciHigh: Math.exp(Math.log(hr) + zCrit * seLnHR),
            label: `${groups[0].name} / ${groups[1].name}`
          };
        }
      } else {
        const O = new Array(k).fill(0);
        const E = new Array(k).fill(0);
        const V = Array.from({ length: k - 1 }, () => new Array(k - 1).fill(0));
        for (const t of allEventTimes) {
          const ns = groups.map((g) => g.raw.filter((o) => o.time >= t).length);
          const ds = groups.map((g) => g.raw.filter((o) => o.time === t && o.event === 1).length);
          const n = ns.reduce((a, b) => a + b, 0);
          const d = ds.reduce((a, b) => a + b, 0);
          if (n <= 1) continue;
          for (let i = 0; i < k; i++) {
            O[i] += ds[i];
            E[i] += d * ns[i] / n;
          }
          const fac = d * (n - d) / (n * n * (n - 1));
          for (let i = 0; i < k - 1; i++) {
            for (let j = 0; j < k - 1; j++) {
              V[i][j] += i === j ? fac * ns[i] * (n - ns[i]) : -fac * ns[i] * ns[j];
            }
          }
        }
        const diff = O.slice(0, k - 1).map((o, i) => o - E[i]);
        const chi2 = solveQuadForm(V, diff);
        logRank = { chi2, df: k - 1, p: chi2UpperTail(chi2, k - 1) };
        gehanBreslow = logRank;
      }
    }
    return {
      paradigm: "survival",
      alpha,
      groups,
      maxTime,
      riskTable,
      logRank,
      gehanBreslow,
      hazardRatio
    };
  }
  function solveQuadForm(V, b) {
    const n = V.length;
    const M = V.map((row, i) => row.concat([b[i]]));
    for (let col = 0; col < n; col++) {
      let p = col;
      for (let r = col + 1; r < n; r++) if (Math.abs(M[r][col]) > Math.abs(M[p][col])) p = r;
      if (Math.abs(M[p][col]) < 1e-18) return 0;
      const tmp = M[col];
      M[col] = M[p];
      M[p] = tmp;
      for (let r = col + 1; r < n; r++) {
        const f = M[r][col] / M[col][col];
        for (let j = col; j <= n; j++) M[r][j] -= f * M[col][j];
      }
    }
    const x = new Array(n).fill(0);
    for (let r = n - 1; r >= 0; r--) {
      let s = M[r][n];
      for (let j = r + 1; j < n; j++) s -= M[r][j] * x[j];
      x[r] = s / M[r][r];
    }
    let q = 0;
    for (let i = 0; i < n; i++) q += b[i] * x[i];
    return Math.max(0, q);
  }
  function logFact(n) {
    return lnGamma(n + 1);
  }
  function hypergeomProb(a, b, c, d) {
    const n = a + b + c + d;
    return Math.exp(
      logFact(a + b) + logFact(c + d) + logFact(a + c) + logFact(b + d) - (logFact(n) + logFact(a) + logFact(b) + logFact(c) + logFact(d))
    );
  }
  function analyzeContingency({ rowLabels, colLabels, matrix, alpha = 0.05 }) {
    const R = matrix.length;
    const C = matrix[0]?.length || 0;
    if (R < 2 || C < 2) throw Error("Contingency table must be at least 2x2.");
    const rowTotals = matrix.map((r) => r.reduce((s, v) => s + v, 0));
    const colTotals = Array.from({ length: C }, (_, j) => matrix.reduce((s, r) => s + r[j], 0));
    const grandTotal = rowTotals.reduce((s, v) => s + v, 0);
    if (grandTotal <= 0) throw Error("Contingency table must contain positive counts.");
    const expected = matrix.map(
      (_, i) => Array.from({ length: C }, (_2, j) => rowTotals[i] * colTotals[j] / grandTotal)
    );
    let chi2 = 0;
    let lowExpected = false;
    for (let i = 0; i < R; i++) {
      for (let j = 0; j < C; j++) {
        const e = expected[i][j];
        if (e < 5) lowExpected = true;
        if (e > 0) chi2 += Math.pow(matrix[i][j] - e, 2) / e;
      }
    }
    const df = (R - 1) * (C - 1);
    const pChi2 = chi2UpperTail(chi2, df);
    const minDim = Math.min(R - 1, C - 1);
    const cramersV = Math.sqrt(chi2 / (grandTotal * minDim));
    const zCrit = Math.abs(normalInv(alpha / 2));
    let fisher = null;
    let oddsRatio = null;
    let relativeRisk = null;
    let yatesChi2 = null;
    let sensitivity = NaN, specificity = NaN, ppv = NaN, npv = NaN;
    if (R === 2 && C === 2) {
      const a = matrix[0][0], b = matrix[0][1];
      const c = matrix[1][0], d = matrix[1][1];
      const pObs = hypergeomProb(a, b, c, d);
      const aMin = Math.max(0, a + b - (b + d));
      const aMax = Math.min(a + b, a + c);
      let pTwo = 0;
      for (let x = aMin; x <= aMax; x++) {
        const px = hypergeomProb(x, a + b - x, a + c - x, b + d - (a + b - x));
        if (px <= pObs + 1e-12) pTwo += px;
      }
      fisher = { p: Math.min(1, pTwo) };
      const yc = Math.max(0, Math.abs(a * d - b * c) - grandTotal / 2);
      const denomY = (a + b) * (c + d) * (a + c) * (b + d);
      yatesChi2 = denomY > 0 ? { chi2: grandTotal * yc * yc / denomY, p: chi2UpperTail(grandTotal * yc * yc / denomY, 1) } : null;
      const hasZero = a === 0 || b === 0 || c === 0 || d === 0;
      const aa = hasZero ? a + 0.5 : a;
      const bb = hasZero ? b + 0.5 : b;
      const cc = hasZero ? c + 0.5 : c;
      const dd = hasZero ? d + 0.5 : d;
      const or = aa * dd / (bb * cc);
      const seLnOR = Math.sqrt(1 / aa + 1 / bb + 1 / cc + 1 / dd);
      oddsRatio = {
        estimate: or,
        ciLow: Math.exp(Math.log(or) - zCrit * seLnOR),
        ciHigh: Math.exp(Math.log(or) + zCrit * seLnOR),
        corrected: hasZero
      };
      const r1 = aa / (aa + bb);
      const r2 = cc / (cc + dd);
      const rr = r1 / r2;
      const seLnRR = Math.sqrt(1 / aa - 1 / (aa + bb) + 1 / cc - 1 / (cc + dd));
      relativeRisk = {
        estimate: rr,
        ciLow: Math.exp(Math.log(rr) - zCrit * seLnRR),
        ciHigh: Math.exp(Math.log(rr) + zCrit * seLnRR),
        corrected: hasZero
      };
      sensitivity = a + c > 0 ? a / (a + c) : NaN;
      specificity = b + d > 0 ? d / (b + d) : NaN;
      ppv = a + b > 0 ? a / (a + b) : NaN;
      npv = c + d > 0 ? d / (c + d) : NaN;
    }
    return {
      paradigm: "contingency",
      rowLabels,
      colLabels,
      matrix,
      rowTotals,
      colTotals,
      grandTotal,
      expected,
      lowExpected,
      chiSquare: { chi2, df, p: pChi2 },
      yatesChi2,
      cramersV,
      fisher,
      oddsRatio,
      relativeRisk,
      sensitivity,
      specificity,
      ppv,
      npv
    };
  }
  function analyzeROC({ controls, cases, higherIsCase = true, alpha = 0.05 }) {
    const m = cases.length;
    const n = controls.length;
    if (m < 2 || n < 2) throw Error("ROC analysis requires at least 2 controls and 2 cases.");
    const X = higherIsCase ? cases.slice() : cases.map((v) => -v);
    const Y = higherIsCase ? controls.slice() : controls.map((v) => -v);
    const V10 = new Array(m).fill(0);
    const V01 = new Array(n).fill(0);
    let aucSum = 0;
    for (let i = 0; i < m; i++) {
      let s = 0;
      for (let j = 0; j < n; j++) {
        const psi = X[i] > Y[j] ? 1 : X[i] === Y[j] ? 0.5 : 0;
        s += psi;
        V01[j] += psi;
      }
      V10[i] = s / n;
      aucSum += V10[i];
    }
    const auc = aucSum / m;
    for (let j = 0; j < n; j++) V01[j] /= m;
    let s10 = 0;
    for (let i = 0; i < m; i++) s10 += Math.pow(V10[i] - auc, 2);
    s10 /= m - 1;
    let s01 = 0;
    for (let j = 0; j < n; j++) s01 += Math.pow(V01[j] - auc, 2);
    s01 /= n - 1;
    const se = Math.sqrt(Math.max(0, s10 / m + s01 / n));
    const zCrit = Math.abs(normalInv(alpha / 2));
    const ciLow = Math.max(0, auc - zCrit * se);
    const ciHigh = Math.min(1, auc + zCrit * se);
    const z = se > 0 ? Math.abs(auc - 0.5) / se : auc === 0.5 ? 0 : Infinity;
    const p = se > 0 ? Math.min(1, 2 * normalSf(z)) : auc === 0.5 ? 1 : 0;
    const uniqueVals = Array.from(new Set(X.concat(Y))).sort((a, b) => b - a);
    const points = [{ threshold: Infinity, tpr: 0, fpr: 0, specificity: 1, youdenJ: 0 }];
    let best = { threshold: uniqueVals[0], tpr: 0, fpr: 0, sensitivity: 0, specificity: 1, j: -1 };
    for (const t of uniqueVals) {
      const tp = X.filter((v) => v >= t).length;
      const fp = Y.filter((v) => v >= t).length;
      const tpr = tp / m;
      const fpr = fp / n;
      const spec = 1 - fpr;
      const j = tpr + spec - 1;
      const rawThreshold = higherIsCase ? t : -t;
      points.push({ threshold: rawThreshold, tpr, fpr, sensitivity: tpr, specificity: spec, youdenJ: j });
      if (j > best.j) {
        best = { threshold: rawThreshold, tpr, fpr, sensitivity: tpr, specificity: spec, j };
      }
    }
    points.push({ threshold: -Infinity, tpr: 1, fpr: 1, specificity: 0, youdenJ: 0 });
    return {
      paradigm: "roc",
      higherIsCase,
      alpha,
      nControls: n,
      nCases: m,
      auc,
      se,
      ciLow,
      ciHigh,
      p,
      youden: best,
      points
    };
  }

  // src/stats/diagnostics.js
  function fmtP(p) {
    if (!Number.isFinite(p)) return "\u2014";
    if (p < 1e-4) return "< 0.0001";
    return p.toPrecision(3);
  }
  function methodRecommendation(sheet, analysis) {
    if (!analysis) {
      return {
        chosenName: "Waiting for complete data",
        rationale: "Add valid numeric observations to compute a test and confidence interval.",
        alternativeTest: null
      };
    }
    if (analysis.paradigm === "column") {
      const k = analysis.groups?.length || 0;
      if (k === 2) {
        const m = analysis.method;
        const vt = analysis.varianceTest;
        const dn = analysis.diffNormality;
        if (m === "paired") {
          const skew = dn && !dn.skipped && dn.p < 0.05;
          return {
            chosenName: "Paired t-test",
            rationale: skew ? `Matched pairs share the same units; differences look skewed (Shapiro-Wilk p = ${fmtP(dn.p)}). Consider comparing with Wilcoxon signed-rank.` : `Matched pairs share the same donor or sample, so we test within-pair differences directly.`,
            alternativeTest: "wilcoxon",
            alternativeLabel: "Compare with Wilcoxon signed-rank"
          };
        }
        if (m === "wilcoxon") {
          return {
            chosenName: "Wilcoxon signed-rank test",
            rationale: "Rank-based test for paired differences that does not assume a bell-shaped distribution.",
            alternativeTest: "paired",
            alternativeLabel: "Compare with Paired t-test"
          };
        }
        if (m === "mann-whitney") {
          return {
            chosenName: "Mann-Whitney U test",
            rationale: "Compares ranks between independent groups without assuming normality, reporting the Hodges-Lehmann median difference.",
            alternativeTest: "welch",
            alternativeLabel: "Compare with Welch's t-test"
          };
        }
        if (m === "student") {
          const unEq2 = vt && Number.isFinite(vt.p) && vt.p < 0.05;
          return {
            chosenName: "Student's pooled t-test",
            rationale: unEq2 ? `Assumes equal variance, though your groups show unequal spread (Brown-Forsythe p = ${fmtP(vt.p)}). Welch's t-test is safer.` : "Assumes equal variance across both independent groups.",
            alternativeTest: "welch",
            alternativeLabel: "Switch to Welch's t-test"
          };
        }
        const unEq = vt && Number.isFinite(vt.p) && vt.p < 0.05;
        return {
          chosenName: "Welch's t-test (unequal variances)",
          rationale: unEq ? `Your groups have noticeably different spread (Brown-Forsythe p = ${fmtP(vt.p)}), so Welch's t-test avoids the equal-variance assumption.` : "Safe default for two independent groups: matches Student's t when variances are equal and stays valid when they differ.",
          alternativeTest: "mann-whitney",
          alternativeLabel: "Compare with Mann-Whitney U"
        };
      }
      const labels = {
        anova: "Ordinary one-way ANOVA",
        "welch-anova": "Welch's one-way ANOVA",
        "brown-forsythe-anova": "Brown-Forsythe ANOVA",
        "kruskal-wallis": "Kruskal-Wallis test"
      };
      const postLabels = {
        tukey: "Tukey HSD",
        dunnett: "Dunnett (vs control)",
        "holm-sidak": "Holm-Sidak",
        "games-howell": "Games-Howell",
        dunn: "Dunn's test"
      };
      return {
        chosenName: `${labels[analysis.method] || "One-way ANOVA"} + ${postLabels[analysis.postHoc] || analysis.postHoc}`,
        rationale: analysis.varianceTest && !analysis.varianceTest.equalVariance ? `Groups show unequal spread (Brown-Forsythe p = ${fmtP(analysis.varianceTest.p)}). Welch ANOVA with Games-Howell handles heteroscedasticity reliably.` : `Compares all ${k} group means simultaneously while controlling family-wise error.`,
        alternativeTest: analysis.method === "kruskal-wallis" ? "anova" : "kruskal-wallis",
        alternativeLabel: analysis.method === "kruskal-wallis" ? "Compare with One-way ANOVA" : "Compare with Kruskal-Wallis"
      };
    }
    if (analysis.paradigm === "xy") {
      return {
        chosenName: analysis.fits?.[0]?.modelLabel || analysis.model,
        rationale: analysis.model.startsWith("4pl") || analysis.model === "5pl" ? "Parameterized in log10(concentration) space so IC50/EC50 confidence bounds are strictly positive and properly asymmetric." : "Fits the selected biophysical or linear model via least squares with delta-method 95% confidence bands.",
        alternativeTest: null
      };
    }
    if (analysis.paradigm === "grouped") {
      return {
        chosenName: "Two-way ANOVA (Type III SS)",
        rationale: analysis.balanced ? "Evaluates main effects of both factors and their interaction simultaneously with balanced cells." : "Uses unweighted cell-means Type III sums of squares so unbalanced sample sizes do not bias factor order.",
        alternativeTest: null
      };
    }
    if (analysis.paradigm === "survival") {
      return {
        chosenName: "Kaplan-Meier + Log-rank (Mantel-Cox)",
        rationale: "Uses Greenwood variance on the complementary log-log scale so 95% survival confidence bands remain strictly inside [0, 1].",
        alternativeTest: null
      };
    }
    if (analysis.paradigm === "contingency") {
      const is2x2 = analysis.matrix?.length === 2 && analysis.matrix?.[0]?.length === 2;
      return {
        chosenName: is2x2 ? "Fisher's exact test + Odds Ratio" : "Pearson Chi-square test",
        rationale: is2x2 ? "Exact hypergeometric test valid even when expected cell counts are small, with Haldane-Anscombe 0.5 correction on zero cells." : "Tests independence across categorical rows and columns and reports Cramer's V effect size.",
        alternativeTest: null
      };
    }
    if (analysis.paradigm === "roc") {
      return {
        chosenName: "Empirical ROC + DeLong 95% CI",
        rationale: "Uses DeLong placement-value variance for a distribution-free AUC confidence interval and Youden's J for the optimal threshold.",
        alternativeTest: null
      };
    }
    return { chosenName: "Analysis", rationale: "", alternativeTest: null };
  }
  function auditSheet(sheet, analysis) {
    const findings = [];
    const unit = (sheet?.unit || "").trim();
    if (sheet?.paradigm !== "contingency" && sheet?.paradigm !== "roc" && !unit) {
      findings.push({
        level: "warn",
        code: "MISSING_UNITS",
        title: "Add measurement units",
        detail: "Saloni Dattani's data-viz rule: every quantitative chart should state its units (for example %, nM, mm\xB3, or fold-change).",
        fixLabel: null
      });
    }
    if (analysis?.paradigm === "column") {
      const groups = analysis.groups || [];
      if (analysis.superPlot) {
        const bioN = groups.map((g) => g.points.length).join(", ");
        const techN = groups.map((g) => g.technicalPoints?.length || 0).join(", ");
        findings.push({
          level: "info",
          code: "SUPERPLOT_BIO_REPLICATES",
          title: "SuperPlot anti-pseudoreplication active",
          detail: `Plotted technical readings (${techN}) softly in the background while computing stats strictly on biological replicate means (N = ${bioN}).`
        });
      }
      if (analysis.varianceTest && Number.isFinite(analysis.varianceTest.p) && analysis.varianceTest.p < 0.05) {
        const isSafe = ["welch", "welch-anova", "brown-forsythe-anova", "mann-whitney", "kruskal-wallis"].includes(analysis.method);
        findings.push({
          level: isSafe ? "info" : "warn",
          code: "UNEQUAL_VARIANCE",
          title: isSafe ? "Unequal spread handled cleanly" : "Unequal spread detected",
          detail: `Brown-Forsythe p = ${fmtP(analysis.varianceTest.p)}. ${isSafe ? `Active test (${analysis.method}) does not assume equal variances.` : "Switch to Welch's test / Games-Howell to avoid inflated false positives."}`,
          fixLabel: isSafe ? null : groups.length === 2 ? "Switch to Welch" : "Switch to Welch ANOVA",
          fixPatch: isSafe ? null : { config: { method: groups.length === 2 ? "welch" : "welch-anova" } }
        });
      }
      const nonNormal = groups.filter((g) => g.normality && !g.normality.skipped && g.normality.p < 0.05);
      if (nonNormal.length > 0 && !["mann-whitney", "wilcoxon", "kruskal-wallis"].includes(analysis.method)) {
        findings.push({
          level: "warn",
          code: "NON_NORMALITY",
          title: `Skewed distribution in ${nonNormal.map((g) => g.name).join(", ")}`,
          detail: `Shapiro-Wilk rejected normality (p = ${fmtP(nonNormal[0].normality.p)}). Consider comparing with a rank-based test.`,
          fixLabel: groups.length === 2 ? "Try Mann-Whitney U" : "Try Kruskal-Wallis",
          fixPatch: { config: { method: groups.length === 2 ? analysis.paired ? "wilcoxon" : "mann-whitney" : "kruskal-wallis" } }
        });
      }
      const flaggedOutliers = groups.flatMap(
        (g) => (g.rout?.ids || []).map((id) => ({ group: g.name, id }))
      );
      if (flaggedOutliers.length > 0) {
        findings.push({
          level: "warn",
          code: "ROUT_OUTLIER",
          title: `${flaggedOutliers.length} potential outlier${flaggedOutliers.length > 1 ? "s" : ""} (ROUT Q = 1%)`,
          detail: `Flagged: ${flaggedOutliers.map((o) => `${o.id} in ${o.group}`).join(", ")}. Only exclude a point with a documented technical reason.`
        });
      }
      if (groups.some((g) => g.desc?.sd === 0)) {
        findings.push({
          level: "info",
          code: "CONSTANT_ARM",
          title: "Constant readings in one group",
          detail: "One group has zero spread (SD = 0, common when readings are at a detection limit). Raw observations remain visible."
        });
      }
      if (sheet?.style?.plotType === "bar") {
        findings.push({
          level: "warn",
          code: "WEISSGERBER_BAR",
          title: "Show individual data points",
          detail: "Bar charts hide sample distribution and outliers (Weissgerber et al., PLOS Biology 2015). Switch to Dots + CI, Estimation, or Raincloud.",
          fixLabel: "Switch to Dots + CI",
          fixPatch: { style: { plotType: "dots" } }
        });
      }
    }
    if (analysis?.paradigm === "xy") {
      for (const fit of analysis.fits || []) {
        if (fit.insufficient) continue;
        if (Number.isFinite(fit.runsTestP) && fit.runsTestP < 0.05) {
          findings.push({
            level: "warn",
            code: "SYSTEMATIC_RESIDUALS",
            title: `Systematic curve deviation in ${fit.name}`,
            detail: `Runs test p = ${fmtP(fit.runsTestP)} suggests residuals cluster above/below the fit. Check whether a 5PL asymmetric or alternative model fits better.`
          });
        }
        if (Number.isFinite(fit.r2) && fit.r2 < 0.85) {
          findings.push({
            level: "warn",
            code: "LOW_R2",
            title: `Modest fit quality in ${fit.name} (R\xB2 = ${fit.r2.toFixed(2)})`,
            detail: "Inspect concentration range, replicates, and outlier points before interpreting IC50/EC50."
          });
        }
      }
    }
    if (analysis?.paradigm === "contingency" && analysis.lowExpected && !analysis.fisher) {
      findings.push({
        level: "warn",
        code: "LOW_EXPECTED_CELL",
        title: "Small expected cell count (< 5)",
        detail: "Chi-square approximation can be anti-conservative when expected counts drop below 5. Interpret exact p-values carefully."
      });
    }
    if (analysis?.paradigm === "survival" && analysis.groups?.some((g) => g.censored > 0)) {
      const totalC = analysis.groups.reduce((s, g) => s + g.censored, 0);
      findings.push({
        level: "info",
        code: "CENSORED_OBSERVATIONS",
        title: `${totalC} censored observation${totalC > 1 ? "s" : ""} tracked`,
        detail: "Tick marks along the Kaplan-Meier curve indicate right-censored subjects; number-at-risk counts update beneath the X-axis."
      });
    }
    if (sheet?.style?.palette === "rainbow") {
      findings.push({
        level: "warn",
        code: "CVD_PALETTE",
        title: "Switch to a colorblind-safe palette",
        detail: "Rainbow/jet scales create false boundaries and collapse under deuteranopia. Use Okabe-Ito or Fieldglass.",
        fixLabel: "Use Okabe-Ito",
        fixPatch: { style: { palette: "okabe-ito" } }
      });
    }
    return findings;
  }
  function sensitivityComparison(rows, opts, altMethod) {
    try {
      const alt = analyzeTwoGroup({ ...opts, rows, method: altMethod, strict: false });
      return {
        method: altMethod,
        difference: alt.difference,
        low: alt.low,
        high: alt.high,
        p: alt.p
      };
    } catch (err) {
      return { method: altMethod, error: err.message };
    }
  }

  // src/workbook/model.js
  function makeId(prefix = "sheet") {
    return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
  }
  function defaultStyle(paradigm, extra = {}) {
    const plotDefaults = {
      column: "estimation",
      xy: "curve",
      grouped: "trajectory",
      survival: "km",
      contingency: "stacked",
      roc: "roc"
    };
    return {
      plotType: plotDefaults[paradigm] || "dots",
      palette: "fieldglass",
      errorBar: "ci95",
      // ci95 | sd | sem | iqr
      showPoints: true,
      showBrackets: "exact",
      // exact | stars | off
      showCI: true,
      showRiskTable: true,
      showHowToRead: true,
      journalPreset: "nature-2col",
      ...extra
    };
  }
  function defaultSciComm(extra = {}) {
    return {
      headline: "",
      subtitle: "",
      aliases: {},
      showReadingGuide: true,
      readingGuide: "",
      sourceFooter: "",
      ...extra
    };
  }
  function createSheet(opts = {}) {
    const paradigm = opts.paradigm || "column";
    return {
      id: opts.id || makeId("sheet"),
      name: opts.name || "Untitled Sheet",
      paradigm,
      title: opts.title || "Untitled analysis",
      unit: opts.unit ?? "",
      xLabel: opts.xLabel || (paradigm === "xy" ? "Log10 [Concentration]" : paradigm === "survival" ? "Time" : ""),
      xUnit: opts.xUnit || (paradigm === "survival" ? "days" : ""),
      xLog: Boolean(opts.xLog),
      synthetic: Boolean(opts.synthetic),
      sourceKind: opts.sourceKind || (opts.synthetic ? "example" : "user"),
      config: {
        paired: false,
        repeats: false,
        reverse: false,
        superPlot: false,
        method: "auto",
        postHoc: "auto",
        model: paradigm === "xy" ? "4pl-inhibitor" : void 0,
        alpha: 0.05,
        higherIsCase: true,
        blandAltman: false,
        ...opts.config || {}
      },
      style: defaultStyle(paradigm, opts.style),
      excludedKeys: Array.isArray(opts.excludedKeys) ? opts.excludedKeys.slice() : [],
      excludeReasons: { ...opts.excludeReasons || {} },
      hygieneLog: Array.isArray(opts.hygieneLog) ? opts.hygieneLog.slice() : [],
      scicomm: defaultSciComm(opts.scicomm),
      data: opts.data || (paradigm === "contingency" ? { rowLabels: ["Group A", "Group B"], colLabels: ["Event", "No event"], matrix: [[10, 5], [4, 11]] } : paradigm === "xy" ? { series: [{ name: "Series 1", points: [] }], unknowns: [] } : { rows: [] })
    };
  }
  function createExampleSheet(kind = "paired") {
    if (kind === "paired") {
      return createSheet({
        id: "sheet_paired",
        name: "Cell viability (paired)",
        paradigm: "column",
        title: "Cell viability after 48 hours",
        unit: "%",
        synthetic: true,
        config: { paired: true, method: "paired" },
        style: { plotType: "estimation", errorBar: "ci95" },
        scicomm: {
          headline: "Treatment lowered cell viability by 24.9 percentage points across 8 matched donors",
          subtitle: "Each line connects the same donor before and after 48 hours of treatment (synthetic example).",
          sourceFooter: "Synthetic teaching example \xB7 8 paired human donors \xB7 95% t confidence interval"
        },
        data: {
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
            [`D0${i + 1}`, "Control", String(a)],
            [`D0${i + 1}`, "Treatment", String(b)]
          ])
        }
      });
    }
    if (kind === "superplot") {
      const expOffsets = [-3.2, 0.4, 2.8];
      const groups = [
        { name: "Vehicle", base: 24 },
        { name: "Drug A", base: 36.5 },
        { name: "Combo", base: 52 }
      ];
      const rows = [];
      for (let gIdx = 0; gIdx < groups.length; gIdx++) {
        const g = groups[gIdx];
        for (let e = 0; e < 3; e++) {
          for (let c = 0; c < 12; c++) {
            const jitter = Math.sin((gIdx * 37 + e * 13 + c * 7) * 1.3) * 5.2 + Math.cos(c * 2.1 + e) * 2.4;
            const val = (g.base + expOffsets[e] + jitter).toFixed(1);
            rows.push([`C${gIdx + 1}_${e + 1}_${c + 1}`, g.name, val, `Exp ${e + 1}`]);
          }
        }
      }
      return createSheet({
        id: "sheet_superplot",
        name: "Nuclear intensity (SuperPlot)",
        paradigm: "column",
        title: "\u03B3-H2AX DNA damage foci per nucleus",
        unit: "foci/cell",
        synthetic: true,
        config: { superPlot: true, method: "anova", postHoc: "tukey" },
        style: { plotType: "superplot", palette: "okabe-ito", errorBar: "ci95", showBrackets: "exact" },
        scicomm: {
          headline: "Combination therapy more than doubled DNA damage foci compared with Vehicle",
          subtitle: "108 individual cells measured across 3 independent experiments (stats computed on N = 3 experiments, not pooled cells).",
          sourceFooter: "Synthetic SuperPlot example \xB7 Lord et al. (JCB 2020) convention \xB7 One-way ANOVA + Tukey HSD on biological replicates"
        },
        data: { rows }
      });
    }
    if (kind === "dose-response") {
      const concs = [-10, -9.5, -9, -8.5, -8, -7.5, -7, -6.5, -6, -5.5, -5];
      const makeSeries = (name, bottom, top, logIC50, hill, seed) => ({
        name,
        points: concs.flatMap((x, i) => {
          const yTrue = bottom + (top - bottom) / (1 + Math.pow(10, (logIC50 - x) * hill));
          return [0, 1, 2].map((rep) => {
            const noise = Math.sin((i + 1) * 3.1 + rep * 2.7 + seed) * 3.2;
            return { x, y: Number((yTrue + noise).toFixed(1)), id: `${name}_${i}_${rep}` };
          });
        })
      });
      return createSheet({
        id: "sheet_doseresponse",
        name: "IC50 Dose-Response (4PL)",
        paradigm: "xy",
        title: "Kinase inhibitor potency: WT vs Resistant Mutant",
        unit: "% viability",
        xLabel: "log10 [Inhibitor] (M)",
        xUnit: "M",
        xLog: true,
        synthetic: true,
        config: { model: "4pl-inhibitor" },
        style: { plotType: "curve", palette: "okabe-ito", showCI: true },
        scicomm: {
          headline: "Resistant mutation shifts drug potency 14-fold higher (less sensitive)",
          subtitle: "Triplicate cell viability measurements across 11 drug concentrations with 4PL curve fits and 95% confidence bands.",
          aliases: { WT: "Sensitive (Wild-type)", "Mutant (T790M)": "Resistant mutant" },
          sourceFooter: "Synthetic pharmacology example \xB7 4PL log-inhibitor fit \xB7 Extra sum-of-squares F-test compares IC50s"
        },
        data: {
          series: [
            makeSeries("WT", 6, 99, -7.85, -1.15, 0.3),
            makeSeries("Mutant (T790M)", 8, 98, -6.7, -1.05, 1.7)
          ],
          unknowns: [50, 75, 25]
        }
      });
    }
    if (kind === "grouped") {
      const days = ["Day 0", "Day 7", "Day 14", "Day 21"];
      const means = {
        Vehicle: [110, 290, 610, 1080],
        "Drug A": [108, 225, 390, 560],
        "Drug A + Anti-PD1": [112, 165, 205, 190]
      };
      const rows = [];
      for (const [arm, vals] of Object.entries(means)) {
        vals.forEach((m, dIdx) => {
          for (let r = 0; r < 5; r++) {
            const jitter = Math.sin((dIdx + 1) * 4.2 + r * 1.9 + arm.length) * (m * 0.11);
            rows.push({ row: arm, col: days[dIdx], value: Number(Math.max(40, m + jitter).toFixed(0)) });
          }
        });
      }
      return createSheet({
        id: "sheet_grouped",
        name: "Tumor growth (2-Way)",
        paradigm: "grouped",
        title: "Xenograft tumor volume over 21 days",
        unit: "mm\xB3",
        synthetic: true,
        config: { method: "two-way-anova" },
        style: { plotType: "trajectory", palette: "tol-vibrant", errorBar: "ci95" },
        scicomm: {
          headline: "Combination therapy halted tumor growth by day 21 while Vehicle grew 10-fold",
          subtitle: "Mean tumor volume (mm\xB3) with 95% confidence intervals across n = 5 mice per treatment arm.",
          sourceFooter: "Synthetic oncology example \xB7 Two-way ANOVA (Type III sums of squares) + Sidak simple-effects post-hoc"
        },
        data: { rows }
      });
    }
    if (kind === "survival") {
      const control = [
        [14, 1],
        [18, 1],
        [21, 1],
        [24, 1],
        [26, 0],
        [28, 1],
        [30, 1],
        [33, 1],
        [35, 1],
        [38, 1],
        [41, 0],
        [44, 1],
        [47, 1],
        [52, 1],
        [56, 1],
        [62, 0],
        [68, 1],
        [74, 1]
      ];
      const treated = [
        [25, 0],
        [34, 1],
        [42, 0],
        [48, 1],
        [55, 0],
        [60, 1],
        [66, 0],
        [72, 1],
        [79, 0],
        [85, 1],
        [92, 0],
        [98, 1],
        [104, 0],
        [110, 0],
        [115, 1],
        [118, 0],
        [120, 0],
        [120, 0]
      ];
      const rows = [
        ...control.map(([time, event]) => ({ group: "Control", time, event })),
        ...treated.map(([time, event]) => ({ group: "Anti-PD1 + Vaccine", time, event }))
      ];
      return createSheet({
        id: "sheet_survival",
        name: "Survival (Kaplan-Meier)",
        paradigm: "survival",
        title: "Overall survival following checkpoint immunotherapy",
        unit: "Survival probability",
        xLabel: "Time since randomization",
        xUnit: "days",
        synthetic: true,
        style: { plotType: "km", palette: "okabe-ito", showCI: true, showRiskTable: true },
        scicomm: {
          headline: "Immunotherapy substantially extended survival compared with Control",
          subtitle: "Kaplan-Meier survival curves with 95% log-log confidence bands, censoring ticks, and number-at-risk table (n = 18/arm).",
          sourceFooter: "Synthetic preclinical survival example \xB7 Log-rank (Mantel-Cox) test & Mantel-Haenszel hazard ratio"
        },
        data: { rows }
      });
    }
    if (kind === "contingency") {
      return createSheet({
        id: "sheet_contingency",
        name: "Biomarker response (2\xD72)",
        paradigm: "contingency",
        title: "Objective response rate by biomarker status",
        unit: "patients",
        synthetic: true,
        style: { plotType: "stacked", palette: "okabe-ito" },
        scicomm: {
          headline: "Biomarker-positive patients were far more likely to respond to therapy",
          subtitle: "Stacked response proportions showing exact counts and percentages per cohort (n = 48 total).",
          sourceFooter: "Synthetic clinical example \xB7 Two-sided Fisher's exact test + Woolf Odds Ratio 95% CI"
        },
        data: {
          rowLabels: ["Biomarker+", "Biomarker\u2212"],
          colLabels: ["Responder", "Non-responder"],
          matrix: [
            [18, 6],
            [5, 19]
          ]
        }
      });
    }
    if (kind === "roc") {
      return createSheet({
        id: "sheet_roc",
        name: "ctDNA ROC biomarker",
        paradigm: "roc",
        title: "Liquid biopsy ctDNA score separating cancer cases from controls",
        unit: "score (VAF index)",
        synthetic: true,
        config: { higherIsCase: true },
        style: { plotType: "roc", palette: "okabe-ito" },
        scicomm: {
          headline: "Blood biomarker strongly distinguishes cancer samples from healthy controls",
          subtitle: "Empirical ROC curve with DeLong 95% AUC confidence interval and optimal Youden cutoff marked.",
          sourceFooter: "Synthetic diagnostic example \xB7 n = 20 healthy controls vs n = 20 Stage II\u2013III cases"
        },
        data: {
          controls: [0.4, 0.7, 0.9, 1.1, 1.2, 1.4, 1.6, 1.8, 2, 2.1, 2.3, 2.5, 2.7, 2.8, 3, 3.3, 3.5, 3.9, 4.4, 5.1],
          cases: [2.6, 3.4, 3.8, 4.2, 4.7, 5, 5.3, 5.8, 6.1, 6.4, 6.9, 7.2, 7.5, 7.8, 8.1, 8.6, 9, 9.4, 10.2, 11.5]
        }
      });
    }
    return createExampleSheet("paired");
  }
  function createDefaultWorkbook() {
    const s1 = createExampleSheet("paired");
    const s2 = createExampleSheet("dose-response");
    const s3 = createExampleSheet("survival");
    return {
      version: 2,
      title: "Fieldglass Research Workbook",
      activeSheetId: s1.id,
      audience: "peer",
      cvdMode: "normal",
      sheets: [s1, s2, s3],
      layouts: [
        {
          id: "layout_main",
          name: "Figure 1 (3-Panel)",
          preset: "nature-2col",
          grid: "1+2",
          panelLabels: "lower",
          sheetIds: [s1.id, s2.id, s3.id]
        }
      ]
    };
  }
  function upgradeV1Project(v1) {
    const sheet = createSheet({
      id: makeId("sheet"),
      name: (v1.title || "Comparison").slice(0, 28),
      paradigm: "column",
      title: v1.title || "Comparison of two conditions",
      unit: v1.unit || "",
      synthetic: Boolean(v1.synthetic),
      sourceKind: v1.synthetic ? "example" : "user",
      config: {
        paired: Boolean(v1.paired),
        repeats: Boolean(v1.repeats),
        reverse: Boolean(v1.reverse),
        method: v1.paired ? "paired" : "welch"
      },
      style: { plotType: "estimation", errorBar: "ci95" },
      data: { rows: v1.rows.map((r) => r.slice()) }
    });
    return {
      version: 2,
      title: sheet.title,
      activeSheetId: sheet.id,
      audience: "peer",
      cvdMode: "normal",
      sheets: [sheet],
      layouts: []
    };
  }
  function parseWorkbook(text) {
    const raw = JSON.parse(text);
    if (raw && raw.version === 1 && Array.isArray(raw.rows)) {
      return upgradeV1Project(raw);
    }
    if (!raw || raw.version !== 2 || !Array.isArray(raw.sheets) || raw.sheets.length === 0) {
      throw Error("Expected a Fieldglass v1 project or v2 workbook JSON.");
    }
    const sheets = raw.sheets.map((s) => createSheet(s));
    const activeSheetId = sheets.some((s) => s.id === raw.activeSheetId) ? raw.activeSheetId : sheets[0].id;
    return {
      version: 2,
      title: String(raw.title || "Fieldglass Workbook"),
      activeSheetId,
      audience: raw.audience === "scicomm" ? "scicomm" : "peer",
      cvdMode: ["normal", "deuteranopia", "protanopia", "tritanopia", "grayscale"].includes(raw.cvdMode) ? raw.cvdMode : "normal",
      sheets,
      layouts: Array.isArray(raw.layouts) ? raw.layouts : []
    };
  }
  function getExcludedIndices(sheet) {
    if (!sheet.excludedKeys?.length) return [];
    const keySet = new Set(sheet.excludedKeys);
    const rows = sheet.data?.rows || [];
    const out = [];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const key = Array.isArray(r) ? `${r[0]}|${r[1]}|${i}` : String(i);
      const idKey = Array.isArray(r) ? `${r[0]}|${r[1]}` : String(i);
      if (keySet.has(key) || keySet.has(idKey) || keySet.has(String(i))) out.push(i);
    }
    return out;
  }
  function evaluateSheet(sheet) {
    const excludedIndices = getExcludedIndices(sheet);
    let analysis = null;
    let rawGroups = null;
    let error = null;
    try {
      if (sheet.paradigm === "column") {
        const rows = sheet.data?.rows || [];
        rawGroups = extractPlotGroups({ rows, excludedIndices, superPlot: sheet.config.superPlot });
        const distinctGroups = new Set(
          rows.filter((_, idx) => !excludedIndices.includes(idx)).map((r) => String(r[1] ?? "").trim()).filter(Boolean)
        );
        if (distinctGroups.size === 2 && !["anova", "welch-anova", "brown-forsythe-anova", "kruskal-wallis"].includes(sheet.config.method)) {
          analysis = analyzeTwoGroup({
            rows,
            paired: sheet.config.paired,
            repeats: sheet.config.repeats,
            reverse: sheet.config.reverse,
            method: sheet.config.method || "auto",
            alpha: sheet.config.alpha || 0.05,
            superPlot: sheet.config.superPlot,
            excludedIndices,
            strict: false
          });
        } else {
          const oneWayMethod = ["anova", "welch-anova", "brown-forsythe-anova", "kruskal-wallis"].includes(sheet.config.method) ? sheet.config.method : "anova";
          analysis = analyzeOneWay({
            rows,
            method: oneWayMethod,
            postHoc: sheet.config.postHoc || "auto",
            alpha: sheet.config.alpha || 0.05,
            superPlot: sheet.config.superPlot,
            repeats: sheet.config.repeats,
            excludedIndices
          });
        }
      } else if (sheet.paradigm === "xy") {
        const series = (sheet.data?.series || []).map((s) => ({
          name: s.name,
          points: (s.points || []).map((pt, i) => ({
            ...pt,
            excluded: sheet.excludedKeys?.includes(`${s.name}|${i}`)
          }))
        }));
        analysis = analyzeXY({
          series,
          model: sheet.config.model || "4pl-inhibitor",
          alpha: sheet.config.alpha || 0.05,
          blandAltman: Boolean(sheet.config.blandAltman)
        });
      } else if (sheet.paradigm === "grouped") {
        analysis = analyzeTwoWay({ rows: sheet.data?.rows || [], alpha: sheet.config.alpha || 0.05 });
      } else if (sheet.paradigm === "survival") {
        analysis = analyzeSurvival({ rows: sheet.data?.rows || [], alpha: sheet.config.alpha || 0.05 });
      } else if (sheet.paradigm === "contingency") {
        analysis = analyzeContingency({
          rowLabels: sheet.data?.rowLabels || [],
          colLabels: sheet.data?.colLabels || [],
          matrix: sheet.data?.matrix || [],
          alpha: sheet.config.alpha || 0.05
        });
      } else if (sheet.paradigm === "roc") {
        analysis = analyzeROC({
          controls: sheet.data?.controls || [],
          cases: sheet.data?.cases || [],
          higherIsCase: sheet.config.higherIsCase !== false,
          alpha: sheet.config.alpha || 0.05
        });
      }
    } catch (err) {
      error = err.message;
    }
    const findings = auditSheet(sheet, analysis);
    const recommendation = methodRecommendation(sheet, analysis);
    return { analysis, rawGroups, findings, recommendation, error, excludedIndices };
  }

  // src/io/hygiene.js
  var MISSING_RE = /^(na|n\/a|nan|null|blank|empty|skipped|-|—|\.)$/i;
  var BLQ_RE = /^(nd|blq|bloq|<lloq|<lod|undetermined|bdl|<\s*\d+(?:[.,]\d+)?)$/i;
  var OVRFLW_RE = /^(ovrflw|over|overflow|sat|>uloq|>\s*\d+(?:[.,]\d+)?)$/i;
  var EXCEL_DATE_GENE_MAP = {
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
    "4-oct": "POU5F1 (OCT4)"
  };
  var GENE_DATE_RE = /^(?:([1-9]|[12]\d|3[01])-(mar|sep|oct|dec|feb|aug)|(mar|sep|oct|dec|feb|aug)-0?([1-9]|[12]\d|3[01]))$/i;
  var RIKEN_SCI_RE = /^\d+\.\d+E\+\d{2}$/i;
  function classifyCellValue(raw, decimalMode = "dot") {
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
      if (/^[+-]?\d{1,3}(\.\d{3})*,\d+$/.test(numStr)) {
        numStr = numStr.replace(/\./g, "").replace(",", ".");
      } else if (/^[+-]?\d+,\d+$/.test(numStr)) {
        numStr = numStr.replace(",", ".");
      }
    } else {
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
  function detectDecimalMode(rows) {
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
    const isTsv = firstLine.includes("	");
    const isSemi = !isTsv && firstLine.includes(";") && !firstLine.includes(",");
    let matrix;
    if (isTsv) matrix = tsvParseRows(cleaned);
    else if (isSemi) matrix = cleaned.split("\n").map((l) => l.split(";").map((c) => c.replace(/^"|"$/g, "")));
    else matrix = csvParseRows(cleaned);
    return { matrix, delimiter: isTsv ? "	" : isSemi ? ";" : "," };
  }
  function detectGeneDateMangling(matrix) {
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
      const numericCount = tokens.filter((t) => /^-?\d+(?:[.,]\d+)?$/.test(t.value)).length;
      if (numericCount > tokens.length * 0.5) continue;
      for (const t of tokens) {
        const low = t.value.toLowerCase();
        if (GENE_DATE_RE.test(t.value) || EXCEL_DATE_GENE_MAP[low]) {
          warnings.push({
            row: t.row,
            col: c + 1,
            value: t.value,
            suggestion: EXCEL_DATE_GENE_MAP[low] || "Possible gene symbol converted to a date by Excel"
          });
        } else if (RIKEN_SCI_RE.test(t.value) && c === 0) {
          warnings.push({
            row: t.row,
            col: c + 1,
            value: t.value,
            suggestion: "Possible Excel scientific-notation conversion of a clone/gene ID"
          });
        }
      }
    }
    return warnings;
  }
  function suggestParadigm(matrix) {
    if (matrix.length < 2) return "column";
    const head = matrix[0].map((h2) => String(h2 ?? "").trim().toLowerCase());
    const joined = head.join(" ");
    if (/survival|event|status|censor/.test(joined) && /time|day|week|month/.test(joined)) return "survival";
    if (/conc|dose|log\[|substrate|inhibitor/.test(joined) || head[0] === "x") return "xy";
    if (/roc|biomarker|score|marker/.test(joined) && /case|control|outcome|label/.test(joined)) return "roc";
    if (head.length === 3 && matrix.length >= 3) {
      const counts = matrix.slice(1).every((r) => r.length >= 3 && /^[0-9]+$/.test(String(r[1]).trim()) && /^[0-9]+$/.test(String(r[2]).trim()));
      if (counts && matrix.length <= 6 && !/id|donor|sample|subject/.test(head[0])) return "contingency";
    }
    return "column";
  }
  function sanitizeLabText(rawText, { decimalMode = "auto" } = {}) {
    const { matrix: rawMatrix, delimiter } = splitMatrix(rawText);
    const hygieneLog = [];
    let trimmedCount = 0;
    const trimmed = rawMatrix.map(
      (row) => row.map((cell) => {
        const orig = String(cell ?? "");
        const clean = orig.replace(/[\u00A0\u200B]/g, " ").trim();
        if (clean !== orig) trimmedCount++;
        return { raw: orig, clean };
      })
    );
    let removedTrailingRows = 0;
    while (trimmed.length > 0 && trimmed[trimmed.length - 1].every((c) => c.clean === "")) {
      trimmed.pop();
      removedTrailingRows++;
    }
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
    const seenByRaw = /* @__PURE__ */ new Set();
    const seenByClean = /* @__PURE__ */ new Map();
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
        message: `Trimming spaces merged "${trimCollisions[0].value}" with a duplicate ID \u2014 verify they are the same unit.`
      });
    }
    const chosenDecimal = decimalMode === "auto" ? detectDecimalMode(matrix.slice(1)) : decimalMode;
    if (chosenDecimal === "comma") {
      hygieneLog.push({
        kind: "comma_decimal",
        count: 1,
        message: "Detected European decimal commas (e.g., 42,8 \u2192 42.8)."
      });
    }
    const flags = [];
    let percentCount = 0;
    const parsedBody = matrix.slice(1).map(
      (row, rIdx) => row.map((cell, cIdx) => {
        const cls = classifyCellValue(cell, chosenDecimal);
        if (cls.kind === "flag") {
          flags.push({ row: rIdx + 2, col: cIdx + 1, rawText: cls.rawText, flag: cls.flag });
        }
        if (cls.hadPercent) percentCount++;
        return cls;
      })
    );
    if (flags.length > 0) {
      const summary = flags.slice(0, 3).map((f) => `${f.flag} (row ${f.row})`).join(", ");
      hygieneLog.push({
        kind: "assay_flag",
        count: flags.length,
        details: flags,
        message: `Found ${flags.length} assay/missing flag${flags.length > 1 ? "s" : ""}: ${summary}. Kept visible & excluded from math \u2014 never silently turned into 0.`
      });
    }
    if (percentCount > 0) {
      hygieneLog.push({
        kind: "percent_stripped",
        count: percentCount,
        message: `Stripped % from ${percentCount} numeric cell${percentCount > 1 ? "s" : ""} (suggested unit: %).`
      });
    }
    const geneWarnings = detectGeneDateMangling(matrix);
    if (geneWarnings.length > 0) {
      hygieneLog.push({
        kind: "gene_date_warning",
        count: geneWarnings.length,
        details: geneWarnings,
        message: `Possible Excel date conversion: ${geneWarnings.slice(0, 3).map((w) => `"${w.value}" \u2192 ${w.suggestion}`).join("; ")}.`
      });
    }
    const headers = matrix[0] || [];
    const headerCounts = /* @__PURE__ */ new Map();
    let lastNonEmpty = "";
    let sparseCount = 0;
    const expandedHeaders = headers.map((h2) => {
      if (h2) {
        lastNonEmpty = h2;
        headerCounts.set(h2, (headerCounts.get(h2) || 0) + 1);
        return h2;
      }
      if (lastNonEmpty) {
        sparseCount++;
        return lastNonEmpty;
      }
      return "";
    });
    const hasRepeatedSubcolumns = Array.from(headerCounts.values()).some((c) => c > 1) || sparseCount > 0 && headerCounts.size >= 1;
    if (hasRepeatedSubcolumns) {
      hygieneLog.push({
        kind: "subcolumns_grouped",
        count: expandedHeaders.length,
        details: expandedHeaders,
        message: `Detected replicate subcolumns across ${headerCounts.size} group${headerCounts.size > 1 ? "s" : ""} (${Array.from(headerCounts.keys()).join(", ")}).`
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
      hygieneLog
    };
  }

  // src/io/pzfx.js
  function unescapeXml(s) {
    return String(s ?? "").replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&apos;", "'").replaceAll("&amp;", "&");
  }
  function escapeXml(s) {
    return String(s ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");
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
  function parsePzfx(xmlText) {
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
      const rowTitles = rowTitleBlocks.length ? extractBlocks(rowTitleBlocks[0].body, "Subcolumn").flatMap((sc) => extractValues(sc.body)).map((v) => v.raw) : [];
      if (tableType === "xy" && xCols.length && yCols.length) {
        const xVals = extractBlocks(xCols[0].body, "Subcolumn").flatMap((sc) => extractValues(sc.body)).map((v) => Number(v.raw));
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
            data: { series, unknowns: [] }
          })
        );
      } else if (tableType === "survival" && xCols.length && yCols.length) {
        const times = extractBlocks(xCols[0].body, "Subcolumn").flatMap((sc) => extractValues(sc.body)).map((v) => Number(v.raw));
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
            data: { rows }
          })
        );
      } else if (tableType === "contingency" && yCols.length >= 2) {
        const colLabels = yCols.map((yc, i) => extractTitle(yc.body, `Col ${i + 1}`));
        const colData = yCols.map(
          (yc) => extractBlocks(yc.body, "Subcolumn").flatMap((sc) => extractValues(sc.body)).map((v) => Number(v.raw) || 0)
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
            data: { rowLabels, colLabels, matrix }
          })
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
                  value: Number(v.raw)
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
            data: { rows }
          })
        );
      } else {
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
            data: { rows }
          })
        );
      }
    }
    return sheets;
  }
  function exportPzfx(sheet) {
    const title = escapeXml(sheet.title || sheet.name || "Fieldglass Export");
    const lines = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<GraphPadPrismFile PrismXMLVersion="5.00">',
      '<Created><OriginalVersion CreatedByProgram="Fieldglass Studio" CreatedByVersion="1.0"/></Created>'
    ];
    if (sheet.paradigm === "xy") {
      const series = sheet.data?.series || [];
      const xs = Array.from(
        new Set(series.flatMap((s) => (s.points || []).map((p) => p.x)))
      ).sort((a, b) => a - b);
      const maxReps = Math.max(
        1,
        ...series.map(
          (s) => Math.max(
            1,
            ...xs.map((x) => (s.points || []).filter((p) => p.x === x).length)
          )
        )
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
            if (pt !== void 0) {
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

  // src/io/instruments.js
  function parseRowsAuto(text) {
    const clean = String(text ?? "").replace(/^\uFEFF/, "").replace(/\r\n|\r/g, "\n").trim();
    const first = clean.split("\n", 1)[0] || "";
    return first.includes("	") ? tsvParseRows(clean) : csvParseRows(clean);
  }
  function detectInstrument(rawText) {
    const text = String(rawText ?? "");
    const rows = parseRowsAuto(text);
    if (rows.length < 2) return null;
    const headerLow = rows[0].map((h2) => String(h2 ?? "").trim().toLowerCase()).join(" ");
    const hasPlateCols = rows[0].length >= 13 && String(rows[0][1]).trim() === "1" && String(rows[0][12]).trim() === "12";
    const hasPlateRows = rows.length >= 9 && rows.slice(1, 9).every((r, i) => String(r[0] ?? "").trim().toUpperCase() === String.fromCharCode(65 + i));
    if (hasPlateCols && hasPlateRows) return "plate-96";
    if (/target_?ct|target_?cq/.test(headerLow) && /ref_?ct|ref_?cq|housekeep/.test(headerLow)) {
      return "qpcr-ddct";
    }
    if (/nanodrop|nucleic acid\s*\(ng\/u?l\)|a260\/a280|260\/280/.test(headerLow)) {
      return "nanodrop";
    }
    if (/qubit|assay conc/.test(headerLow)) {
      return "qubit";
    }
    return null;
  }
  function parseInstrument(rawText, kind = detectInstrument(rawText)) {
    const rows = parseRowsAuto(rawText);
    if (kind === "plate-96") {
      const series = [
        {
          name: "Plate Mean (Rows A\u2013H)",
          points: []
        }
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
        title: "96-well plate readout across columns 1\u201312",
        unit: "OD / RFU",
        xLabel: "Plate column",
        sourceKind: "instrument",
        config: { model: "4pl-inhibitor" },
        data: { series, unknowns: [] }
      });
    }
    if (kind === "qpcr-ddct") {
      const head = rows[0].map((h2) => h2.trim().toLowerCase());
      const iSample = Math.max(0, head.findIndex((h2) => /sample|id|well/.test(h2)));
      const iCond = Math.max(1, head.findIndex((h2) => /cond|group|treat/.test(h2)));
      const iTarget = head.findIndex((h2) => /target/.test(h2));
      const iRef = head.findIndex((h2) => /ref|housekeep/.test(h2));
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
        name: "qPCR 2^-\u0394\u0394Ct",
        paradigm: "column",
        title: `Relative expression vs ${refCond} (2^\u2212\u0394\u0394Ct)`,
        unit: "fold change",
        sourceKind: "instrument",
        config: { method: "auto" },
        style: { plotType: "dots" },
        hygieneLog: [
          { kind: "qpcr_ddct", count: entries.length, message: `Computed \u0394\u0394Ct normalized to ${refCond} (mean \u0394Ct = ${calMean.toFixed(2)}).` }
        ],
        data: { rows: outRows }
      });
    }
    if (kind === "nanodrop" || kind === "qubit") {
      const head = rows[0].map((h2) => h2.trim().toLowerCase());
      const iSample = Math.max(0, head.findIndex((h2) => /sample|name|id/.test(h2)));
      const iConc = head.findIndex((h2) => /conc|ng\/u?l|nucleic/.test(h2));
      const iCond = head.findIndex((h2) => /group|cond|type/.test(h2));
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
        unit: "ng/\xB5L",
        sourceKind: "instrument",
        style: { plotType: "dots" },
        data: { rows: outRows }
      });
    }
    throw Error("Unrecognized lab instrument format.");
  }

  // src/plot/svg.js
  function escapeXml2(value) {
    return String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  }
  var VOID_TAGS = /* @__PURE__ */ new Set([
    "circle",
    "rect",
    "line",
    "ellipse",
    "polygon",
    "polyline",
    "path",
    "feColorMatrix"
  ]);
  function h(tag, attrs = {}, children = []) {
    const kids = Array.isArray(children) ? children.filter((c) => c !== null && c !== void 0 && c !== false) : children !== null && children !== void 0 && children !== false ? [children] : [];
    return { tag, attrs, children: kids };
  }
  function renderVNode(node) {
    if (typeof node === "string" || typeof node === "number") return escapeXml2(node);
    if (!node || !node.tag) return "";
    const attrStr = Object.entries(node.attrs || {}).filter(([, v]) => v !== null && v !== void 0 && v !== false).map(([k, v]) => ` ${k}="${escapeXml2(v)}"`).join("");
    if (!node.children.length && VOID_TAGS.has(node.tag)) {
      return `<${node.tag}${attrStr}/>`;
    }
    const inner = node.children.map(renderVNode).join("");
    return `<${node.tag}${attrStr}>${inner}</${node.tag}>`;
  }
  function stripSvgPrivacy(svgString, { keepTitle = false } = {}) {
    let out = String(svgString ?? "");
    if (!keepTitle) {
      out = out.replace(/<title>[\s\S]*?<\/title>/g, "");
    }
    out = out.replace(/\s+data-unit="[^"]*"/g, "");
    out = out.replace(/\s+data-group="[^"]*"/g, "");
    out = out.replace(/\s+data-row="[^"]*"/g, "");
    out = out.replace(/\s+filter="url\(#fg-cvd-[^"]+\)"/g, "");
    out = out.replace(/<defs id="fg-cvd-defs">[\s\S]*?<\/defs>/g, "");
    return out;
  }
  function estimateTextWidth(text, fontSize = 12, weight = 400) {
    const s = String(text ?? "");
    let w = 0;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if ("iljtI.,:;!| ".includes(ch)) w += 0.28;
      else if ("mwMW%".includes(ch)) w += 0.85;
      else if (ch >= "A" && ch <= "Z") w += 0.67;
      else if (ch >= "0" && ch <= "9") w += 0.56;
      else if ("\u2212\u2013\u2014".includes(ch)) w += 0.56;
      else w += 0.52;
    }
    const boldFactor = weight >= 600 ? 1.07 : 1;
    return w * fontSize * boldFactor;
  }
  function fitText(text, maxWidth, fontSize = 12, weight = 400, minFontSize = 9.5) {
    const s = String(text ?? "");
    const est = estimateTextWidth(s, fontSize, weight);
    if (est <= maxWidth || maxWidth <= 0) return { text: s, fontSize };
    const scaled = fontSize * (maxWidth / est);
    if (scaled >= minFontSize) return { text: s, fontSize: Number(scaled.toFixed(2)) };
    const ratio = maxWidth / estimateTextWidth(s, minFontSize, weight);
    const keep = Math.max(4, Math.floor(s.length * ratio) - 1);
    return { text: s.slice(0, keep).trimEnd() + "\u2026", fontSize: minFontSize };
  }
  function wrapLines(text, maxWidth, fontSize = 12, weight = 400, maxLines = 3) {
    const words = String(text ?? "").split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const lines = [];
    let cur = words[0];
    for (let i = 1; i < words.length; i++) {
      const cand = cur + " " + words[i];
      if (estimateTextWidth(cand, fontSize, weight) <= maxWidth) {
        cur = cand;
      } else {
        lines.push(cur);
        if (lines.length === maxLines - 1) {
          const rest = words.slice(i).join(" ");
          lines.push(fitText(rest, maxWidth, fontSize, weight, fontSize).text);
          return lines;
        }
        cur = words[i];
      }
    }
    lines.push(cur);
    return lines;
  }

  // src/plot/theme.js
  var INK = "#111315";
  var MUTED = "#52565E";
  var GRID = "#EAECEF";
  var SPINE = "#272A30";
  var PALETTES = {
    fieldglass: ["#0F5C4D", "#C84B31", "#255C99", "#7B4B94", "#B37400", "#52565E"],
    "okabe-ito": ["#0072B2", "#D55E00", "#009E73", "#E69F00", "#CC79A7", "#56B4E9", "#000000"],
    "tol-bright": ["#4477AA", "#EE6677", "#228833", "#CCBB44", "#66CCEE", "#AA3377", "#666666"],
    "tol-vibrant": ["#0077BB", "#EE7733", "#009988", "#CC3311", "#33BBEE", "#EE3377", "#555555"],
    monochrome: ["#0f172a", "#475569", "#7c8ca1", "#94a3b8", "#1e293b"]
  };
  var SHAPES = ["circle", "square", "triangle", "diamond", "inv-triangle"];
  var DASHES = ["none", "7 4", "2 3", "10 3 2 3", "5 2"];
  var JOURNAL_PRESETS = {
    "nature-1col": { label: "Nature \xB7 Single column (89 mm)", widthMm: 89, panelCase: "lower" },
    "nature-2col": { label: "Nature \xB7 Double column (183 mm)", widthMm: 183, panelCase: "lower" },
    "cell-1col": { label: "Cell \xB7 Single column (85 mm)", widthMm: 85, panelCase: "upper" },
    "cell-2col": { label: "Cell \xB7 Double column (174 mm)", widthMm: 174, panelCase: "upper" },
    "science-1col": { label: "Science \xB7 Single column (57 mm)", widthMm: 57, panelCase: "upper" },
    "science-2col": { label: "Science \xB7 Double column (184 mm)", widthMm: 184, panelCase: "upper" },
    "fieldglass-wide": { label: "Fieldglass \xB7 Wide (175 mm)", widthMm: 175, panelCase: "lower" },
    "slide-16x9": { label: "Presentation Slide \xB7 16:9 (254 mm)", widthMm: 254, panelCase: "upper" }
  };
  var CVD_MATRICES = {
    deuteranopia: "0.367322 0.860646 -0.227968 0 0 0.280085 0.672501 0.047413 0 0 -0.011820 0.042940 0.968881 0 0 0 0 0 1 0",
    protanopia: "0.152286 1.052583 -0.204868 0 0 0.114503 0.786281 0.099216 0 0 -0.003882 -0.048116 1.051998 0 0 0 0 0 1 0",
    tritanopia: "1.255528 -0.076749 -0.178779 0 0 -0.078411 0.930809 0.147602 0 0 0.004733 0.691367 0.303900 0 0 0 0 0 1 0",
    grayscale: "0.2126 0.7152 0.0722 0 0 0.2126 0.7152 0.0722 0 0 0.2126 0.7152 0.0722 0 0 0 0 0 1 0"
  };
  function cvdFilterDefs(mode) {
    if (!mode || mode === "normal" || !CVD_MATRICES[mode]) return null;
    return h("defs", { id: "fg-cvd-defs" }, [
      h(
        "filter",
        { id: `fg-cvd-${mode}`, "color-interpolation-filters": "linearRGB" },
        [h("feColorMatrix", { type: "matrix", values: CVD_MATRICES[mode] })]
      )
    ]);
  }
  function fmtNum(val, sig = 4) {
    if (!Number.isFinite(val)) return "\u2014";
    if (val === 0) return "0";
    const abs = Math.abs(val);
    if (abs >= 1e5 || abs > 0 && abs < 1e-3) {
      return val.toExponential(2).replace("-", "\u2212").replace("+", "");
    }
    return String(Number(val.toPrecision(sig))).replace(/^-/, "\u2212");
  }
  function fmtP2(p) {
    if (!Number.isFinite(p)) return "P = \u2014";
    if (p < 1e-4) return "P < 0.0001";
    if (p < 1e-3) return `P = ${p.toExponential(1)}`;
    return `P = ${Number(p.toPrecision(3))}`;
  }
  function pToStars(p) {
    if (!Number.isFinite(p)) return "\u2014";
    if (p < 1e-4) return "****";
    if (p < 1e-3) return "***";
    if (p < 0.01) return "**";
    if (p < 0.05) return "*";
    return "ns";
  }
  function resolveLabel(raw, sheet, audience) {
    if (audience === "scicomm" && sheet?.scicomm?.aliases && sheet.scicomm.aliases[raw]) {
      return sheet.scicomm.aliases[raw];
    }
    return String(raw ?? "");
  }
  function niceScale(values, { includeZero = false, targetTicks = 5, pad: pad2 = 0.08 } = {}) {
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
    const lo = min - (includeZero && min === 0 ? 0 : range * pad2);
    const hi = max + (includeZero && max === 0 ? 0 : range * pad2);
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
  function drawShape(kind, cx, cy, r, attrs = {}, titleText = null) {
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
  function layoutBrackets(comparisons, xMap, topY, stepY = 24, mode = "exact") {
    if (mode === "off" || !comparisons?.length) return [];
    const items = comparisons.filter((c) => xMap.has(c.groupA) && xMap.has(c.groupB)).map((c) => {
      const x1 = Math.min(xMap.get(c.groupA), xMap.get(c.groupB));
      const x2 = Math.max(xMap.get(c.groupA), xMap.get(c.groupB));
      return { ...c, x1, x2, span: x2 - x1 };
    }).sort((a, b) => a.span - b.span || a.x1 - b.x1);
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
        label: mode === "stars" ? pToStars(item.p) : fmtP2(item.p)
      });
    }
    return placed;
  }
  function relaxLabelY(items, minGap = 14, minY = 20, maxY = 300) {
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
  function buildChromeHeader({ width, sheet, audience, panelLabel, defaultHeadline, defaultSubtitle }) {
    const nodes = [];
    let topOffset = 18;
    const padX = 20;
    if (audience === "scicomm") {
      const headline = (sheet.synthetic ? "Example \xB7 " : "") + (sheet.scicomm?.headline || defaultHeadline || sheet.title || "Scientific comparison");
      const hLines = wrapLines(headline, width - padX * 2, 17, 700, 2);
      hLines.forEach((line, i) => {
        nodes.push(
          h("text", { x: padX, y: topOffset + 16 + i * 21, "font-size": 17, "font-weight": 700, fill: INK }, line)
        );
      });
      topOffset += hLines.length * 21 + 4;
      const sub = sheet.scicomm?.subtitle || defaultSubtitle || "";
      if (sub) {
        const sLines = wrapLines(sub, width - padX * 2, 11.5, 400, 2);
        sLines.forEach((line, i) => {
          nodes.push(
            h("text", { x: padX, y: topOffset + 12 + i * 15, "font-size": 11.5, fill: MUTED }, line)
          );
        });
        topOffset += sLines.length * 15 + 6;
      }
    } else {
      let titleX = padX;
      if (panelLabel) {
        nodes.push(
          h("text", { x: padX, y: topOffset + 14, "font-size": 18, "font-weight": 700, fill: INK }, panelLabel)
        );
        titleX = padX + 20;
      }
      const peerTitle = (sheet.synthetic ? "Example \xB7 " : "") + (sheet.title || sheet.name || "");
      const fitted = fitText(peerTitle, width - titleX - padX, 15.5, 600, 11);
      nodes.push(
        h("text", { x: titleX, y: topOffset + 13, "font-size": fitted.fontSize, "font-weight": 600, fill: INK }, fitted.text)
      );
      topOffset += 26;
    }
    return { nodes, topOffset };
  }
  function buildChromeFooter({ width, y, sheet, audience, readingGuide }) {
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
    const footer = sheet.scicomm?.sourceFooter || `${sheet.synthetic ? "Synthetic example data \xB7 " : ""}Generated locally with Fieldglass Studio`;
    const fitted = fitText(footer, width - 40, 9.8, 400, 9);
    nodes.push(h("text", { x: 20, y: cy + 12, "font-size": fitted.fontSize, fill: "#64748b" }, fitted.text));
    return { nodes, extraHeight: cy + 20 - y };
  }

  // src/plot/renderers.js
  var FONT = "Arial, Helvetica, sans-serif";
  function beeswarmOffsets(points, yFn, maxRadius = 38) {
    if (!points.length) return [];
    const gap = points.length > 40 ? 9 : 12;
    const bins = /* @__PURE__ */ new Map();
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
    const yFn = (v) => yBot - (v - scale.min) / (scale.max - scale.min || 1) * (yBot - yTop);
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
          ...isZero ? { "stroke-dasharray": "4 3" } : {}
        })
      );
      nodes.push(
        h("line", { x1: xLeft - 5, y1: py, x2: xLeft, y2: py, stroke: SPINE, "stroke-width": 1 })
      );
      nodes.push(
        h(
          "text",
          { x: xLeft - 9, y: py + 3.5, "text-anchor": "end", "font-size": 10.5, fill: MUTED },
          fmtNum(t, 6)
        )
      );
    }
    nodes.push(h("line", { x1: xLeft, y1: yTop, x2: xLeft, y2: yBot, stroke: SPINE, "stroke-width": 1.1 }));
    if (label) {
      nodes.push(
        h("text", { x: xLeft - 5, y: yTop - 11, "text-anchor": "start", "font-size": 11.5, "font-weight": 600, fill: INK }, label)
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
      h("line", { x1: x - 12, y1: yc, x2: x + 12, y2: yc, stroke: color, "stroke-width": 3.2 })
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
          "stroke-width": 1.1
        })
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
            fill: b.significant ? INK : MUTED
          },
          b.label
        )
      );
    }
    return nodes;
  }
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
    const defaultHeadline = analysis && k === 2 && Number.isFinite(analysis.difference) ? `${gNames[1]} averaged ${fmtNum(Math.abs(analysis.difference))} ${effectUnit} ${analysis.difference >= 0 ? "higher" : "lower"} than ${gNames[0]}` : `${sheet.title || "Group comparison"}`;
    const defaultSubtitle = analysis ? `${unitLabel}${effectUnit ? "" : ""} \xB7 ${groups.map((g, i) => `${gNames[i]} n=${g.points.length}`).join(", ")} \xB7 ${errType === "ci95" ? "95% CI" : errType.toUpperCase()}` : `${groups.length} groups (raw observations shown)`;
    const header = buildChromeHeader({
      width: W,
      sheet,
      audience,
      panelLabel,
      defaultHeadline,
      defaultSubtitle
    });
    const yTop = header.topOffset + (plotType !== "estimation" && analysis?.comparisons?.length ? 76 : 38);
    const yBot = yTop + 230;
    const body = [];
    let svgH = yBot + 62;
    if (!k) {
      body.push(h("text", { x: W / 2, y: yTop + 100, "text-anchor": "middle", "font-size": 14, fill: MUTED }, "Add measurements to preview your figure."));
    } else if (isEst) {
      const paired = Boolean(analysis.paired);
      const rawVals = groups.flatMap((g) => [
        ...g.points.map((p) => p.value),
        ...(g.excludedPoints || []).map((p) => p.value)
      ]);
      const rawScale = niceScale(rawVals, { pad: 0.1 });
      const yAx = renderYAxis(rawScale, 72, 428, yTop, yBot, { label: unitLabel });
      body.push(...yAx.nodes);
      body.push(h("line", { x1: 454, y1: yTop - 12, x2: 454, y2: yBot + 40, stroke: GRID, "stroke-width": 1.2 }));
      body.push(
        h(
          "text",
          { x: 476, y: yTop - 18, "font-size": 11.5, "font-weight": 600, fill: INK },
          `${paired ? "Change" : "Mean difference"}${effectUnit ? ` (${effectUnit})` : ""}`
        )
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
              h("line", { x1: p.px, y1: p.py, x2: q.px, y2: q.py, stroke: "#94a3b8", "stroke-width": 1.3, "data-unit": p.id })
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
              `${p.id} \xB7 ${g.name} \xB7 ${fmtNum(p.value)} ${sheet.unit || ""}`
            )
          );
        }
        for (const ep of g.excludedPoints || []) {
          const py = yAx.yFn(ep.value);
          body.push(
            h("g", { opacity: 0.45, "data-unit": ep.id }, [
              h("line", { x1: x - 4, y1: py - 4, x2: x + 4, y2: py + 4, stroke: MUTED, "stroke-width": 1.6 }),
              h("line", { x1: x + 4, y1: py - 4, x2: x - 4, y2: py + 4, stroke: MUTED, "stroke-width": 1.6 }),
              h("title", {}, `${ep.id} (Excluded) \xB7 ${fmtNum(ep.value)}`)
            ])
          );
        }
        const mx = x + (i ? 58 : -58);
        body.push(h("line", { x1: mx - 10, y1: yAx.yFn(g.mean), x2: mx + 10, y2: yAx.yFn(g.mean), stroke: col, "stroke-width": 3.5 }));
        const labelFitted = fitText(gNames[i], 150, 12.5, 700, 9.5);
        body.push(h("text", { x, y: yBot + 24, "text-anchor": "middle", "font-size": labelFitted.fontSize, "font-weight": 700, fill: col }, labelFitted.text));
        body.push(h("text", { x, y: yBot + 40, "text-anchor": "middle", "font-size": 10.5, fill: MUTED }, `Mean ${fmtNum(g.mean)} (n = ${g.points.length})`));
      });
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
              h("title", {}, `${c.id} \xB7 Change ${fmtNum(c.value)} ${effectUnit}`)
            ])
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
      const contrastLabel = fitText(`${gNames[1]} \u2212 ${gNames[0]}`, 220, 12.5, 700, 9.5);
      body.push(h("text", { x: 636, y: yBot + 24, "text-anchor": "middle", "font-size": contrastLabel.fontSize, "font-weight": 700, fill: INK }, contrastLabel.text));
      body.push(
        h(
          "text",
          { x: 636, y: yBot + 40, "text-anchor": "middle", "font-size": 10.5, fill: MUTED },
          `${fmtNum(analysis.difference)} (95% CI ${fmtNum(analysis.low)} to ${fmtNum(analysis.high)})`
        )
      );
    } else {
      const allVals = groups.flatMap((g) => [
        ...g.points.map((p) => p.value),
        ...(g.technicalPoints || []).map((p) => p.value),
        ...(g.excludedPoints || []).map((p) => p.value),
        ...g.desc ? getBounds(g.desc, errType) : []
      ]).filter(Number.isFinite);
      const yScale = niceScale(allVals, { includeZero: plotType === "bar", pad: 0.1 });
      const xLeft = 78;
      const xRight = W - 26;
      const yAx = renderYAxis(yScale, xLeft, xRight, yTop, yBot, { label: unitLabel });
      body.push(...yAx.nodes);
      body.push(h("line", { x1: xLeft, y1: yBot, x2: xRight, y2: yBot, stroke: SPINE, "stroke-width": 1.1 }));
      const slotW = (xRight - xLeft) / k;
      const xMap = /* @__PURE__ */ new Map();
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
          const grid = Array.from({ length: 36 }, (_, idx) => yScale.min + idx / 35 * (yScale.max - yScale.min));
          const dens = gaussianKde(vals, grid);
          const maxD = Math.max(...dens, 1e-9);
          const maxW = Math.min(44, slotW * 0.34);
          const pts = grid.map((val, idx) => `${(cx - 8 - dens[idx] / maxD * maxW).toFixed(1)},${yAx.yFn(val).toFixed(1)}`);
          body.push(
            h("path", {
              d: `M ${cx - 8} ${yAx.yFn(grid[0]).toFixed(1)} L ${pts.join(" L ")} L ${cx - 8} ${yAx.yFn(grid[grid.length - 1]).toFixed(1)} Z`,
              fill: col,
              opacity: 0.28,
              stroke: col,
              "stroke-width": 1.2
            })
          );
        }
        if (plotType === "superplot" && g.technicalPoints?.length) {
          const techPts = beeswarmOffsets(g.technicalPoints, yAx.yFn, Math.min(46, slotW * 0.34));
          for (const tp of techPts) {
            const rCol = repColors.get(tp.replicate) || col;
            body.push(
              h("circle", { cx: cx + tp.dx, cy: tp.py, r: 3.4, fill: rCol, opacity: 0.42, "data-unit": tp.id, "data-group": g.name }, [
                h("title", {}, `${tp.id} (${tp.replicate}) \xB7 ${fmtNum(tp.value)} ${sheet.unit || ""}`)
              ])
            );
          }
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
                `${bp.replicate} mean (n=${bp.count} cells) \xB7 ${fmtNum(bp.value)} ${sheet.unit || ""}`
              )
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
                `${p.id} \xB7 ${g.name} \xB7 ${fmtNum(p.value)} ${sheet.unit || ""}`
              )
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
        const subLabel = plotType === "superplot" && g.technicalPoints?.length ? `N=${g.points.length} exp (${g.technicalPoints.length} cells)` : `n = ${g.points.length}`;
        body.push(h("text", { x: cx, y: yBot + 37, "text-anchor": "middle", "font-size": 10, fill: MUTED }, subLabel));
      });
      let comps = analysis?.comparisons || [];
      if (!comps.length && analysis && k === 2 && Number.isFinite(analysis.p)) {
        comps = [{ groupA: groups[0].name, groupB: groups[1].name, p: analysis.p, significant: analysis.p < (analysis.alpha || 0.05) }];
      }
      const bracketMode = sheet.style?.showBrackets || "exact";
      const placed = layoutBrackets(comps, xMap, yTop - 16, 22, bracketMode);
      body.push(...drawBrackets(placed));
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
    const guide = plotType === "superplot" ? "Faint small dots show individual technical readings; large outlined shapes show independent biological replicate averages, colored by experiment. Bars and P-values use biological replicates only." : plotType === "raincloud" ? "Shaded curves show the distribution shape; dots show individual observations; bars mark the summary and uncertainty interval." : isEst ? "Each dot is one unit; lines link paired units. The right axis shows the difference between groups with its 95% confidence interval." : "Dots show individual observations; horizontal bars mark group averages with error bars.";
    const footer = buildChromeFooter({ width: W, y: svgH - 8, sheet, audience, readingGuide: guide });
    svgH += footer.extraHeight;
    return { width: W, height: svgH, header: header.nodes, body, footer: footer.nodes };
  }
  function renderXYSvg(sheet, analysis, opts) {
    const { audience, panelLabel } = opts;
    const palette = PALETTES[sheet.style?.palette] || PALETTES.fieldglass;
    const W = 760;
    const isBA = Boolean(sheet.config?.blandAltman && analysis?.blandAltman);
    const defaultHeadline = analysis?.curveComparison ? `${analysis.curveComparison.groupB} shifts potency ${fmtNum(analysis.curveComparison.foldShift, 3)}-fold vs ${analysis.curveComparison.groupA}` : sheet.title || "Dose-response / XY fit";
    const defaultSubtitle = isBA ? "Bland-Altman difference vs average plot with bias and 95% limits of agreement" : `${sheet.unit || "Response"} vs ${sheet.xLabel || "X"} \xB7 ${(analysis?.fits || []).length} series \xB7 ${analysis?.model || ""}`;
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
      const yAx = renderYAxis(yS, xLeft, xRight, yTop, yBot, { label: "Difference (Y \u2212 X)", zeroDash: true });
      const xFn = (x) => xLeft + (x - xS.min) / (xS.max - xS.min || 1) * (xRight - xLeft);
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
        [ba.loaLow, `\u22121.96 SD (${fmtNum(ba.loaLow)})`, "5 4"]
      ]) {
        const py = yAx.yFn(val);
        body.push(h("line", { x1: xLeft, y1: py, x2: xRight, y2: py, stroke: INK, "stroke-width": 1.4, ...dash !== "none" ? { "stroke-dasharray": dash } : {} }));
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
        ...(f.curve || []).map((c) => c.y)
      ]);
      const xS = niceScale(allX, { pad: 0.05 });
      const yS = niceScale(allY, { pad: 0.1 });
      const yAx = renderYAxis(yS, xLeft, xRight, yTop, yBot, { label: sheet.unit || "Response" });
      const xFn = (x) => xLeft + (x - xS.min) / (xS.max - xS.min || 1) * (xRight - xLeft);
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
        if (sheet.style?.showCI !== false && fit.curve?.length) {
          const top = fit.curve.map((c) => `${xFn(c.x).toFixed(1)},${Math.max(yTop, Math.min(yBot, yAx.yFn(c.ciHigh))).toFixed(1)}`);
          const bot = fit.curve.slice().reverse().map((c) => `${xFn(c.x).toFixed(1)},${Math.max(yTop, Math.min(yBot, yAx.yFn(c.ciLow))).toFixed(1)}`);
          body.push(h("path", { d: `M ${top.join(" L ")} L ${bot.join(" L ")} Z`, fill: col, opacity: 0.14 }));
        }
        if (fit.curve?.length) {
          const d = fit.curve.map((c, idx) => `${idx === 0 ? "M" : "L"} ${xFn(c.x).toFixed(1)} ${yAx.yFn(c.y).toFixed(1)}`).join(" ");
          body.push(h("path", { d, fill: "none", stroke: col, "stroke-width": 2.4, ...dash !== "none" ? { "stroke-dasharray": dash } : {} }));
          const last = fit.curve[fit.curve.length - 1];
          endLabels.push({
            y: yAx.yFn(last.y),
            name: resolveLabel(fit.name, sheet, audience),
            col,
            sub: Number.isFinite(fit.derived?.ic50) ? `IC50 ${fmtNum(fit.derived.ic50, 3)}` : Number.isFinite(fit.derived?.km) ? `Km ${fmtNum(fit.derived.km, 3)}` : `R\xB2 = ${fit.r2?.toFixed(3)}`
          });
        }
        if (Number.isFinite(fit.derived?.logIC50) && fit.derived.logIC50 >= xS.min && fit.derived.logIC50 <= xS.max) {
          const pxMid = xFn(fit.derived.logIC50);
          const yMid = yAx.yFn(0.5 * ((fit.derived.top || 100) + (fit.derived.bottom || 0)));
          body.push(h("line", { x1: pxMid, y1: yMid, x2: pxMid, y2: yBot, stroke: col, "stroke-width": 1.1, "stroke-dasharray": "3 3", opacity: 0.75 }));
        }
        for (const s of fit.summary || []) {
          const px = xFn(s.x);
          const py = yAx.yFn(s.y);
          if (s.n >= 2 && s.sd > 0) {
            body.push(h("line", { x1: px, y1: yAx.yFn(s.y - s.sd), x2: px, y2: yAx.yFn(s.y + s.sd), stroke: col, "stroke-width": 1.3 }));
          }
          body.push(drawShape(shape, px, py, 4.4, { fill: col, stroke: "white", "stroke-width": 1 }, `${fit.name} \xB7 X=${s.x} \xB7 Mean=${fmtNum(s.y)} (n=${s.n})`));
        }
      });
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
            `Extra SS F-test (IC50 shift ${fmtNum(cmp.foldShift, 3)}\xD7): F(${cmp.df1},${cmp.df2}) = ${fmtNum(cmp.F, 3)}, ${fmtP2(cmp.p)}`
          )
        );
      }
    }
    let svgH = yBot + 56;
    const footer = buildChromeFooter({
      width: W,
      y: svgH - 8,
      sheet,
      audience,
      readingGuide: "Points show replicate means (\xB1 SD); smooth curves and shaded ribbons show the fitted model and 95% confidence band. Dashed drops mark IC50/EC50."
    });
    svgH += footer.extraHeight;
    return { width: W, height: svgH, header: header.nodes, body, footer: footer.nodes };
  }
  function renderGroupedSvg(sheet, analysis, opts) {
    const { audience, panelLabel } = opts;
    const palette = PALETTES[sheet.style?.palette] || PALETTES.fieldglass;
    const W = 760;
    const rowLevels = analysis?.rowLevels || [];
    const colLevels = analysis?.colLevels || [];
    const errType = sheet.style?.errorBar || "ci95";
    const defaultSubtitle = `${sheet.unit || "Outcome"} \xB7 Two-way ANOVA (Type III SS) \xB7 Interaction ${fmtP2(analysis?.effects?.interaction?.p)}`;
    const header = buildChromeHeader({ width: W, sheet, audience, panelLabel, defaultHeadline: sheet.title, defaultSubtitle });
    const yTop = header.topOffset + 24;
    const yBot = yTop + 244;
    const xLeft = 76;
    const xRight = W - 150;
    const body = [];
    const allVals = (analysis?.cells || []).flatMap(
      (r) => r.flatMap((c) => [...c.values, ...getBounds(c.desc, errType)])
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
      body.push(h("path", { d, fill: "none", stroke: col, "stroke-width": 2.2, ...dash !== "none" ? { "stroke-dasharray": dash } : {} }));
      for (const p of pts) {
        const [ctr, lo, hi] = getBounds(p.cell.desc, errType);
        body.push(h("line", { x1: p.cx, y1: yAx.yFn(lo), x2: p.cx, y2: yAx.yFn(hi), stroke: col, "stroke-width": 1.5 }));
        body.push(h("line", { x1: p.cx - 4, y1: yAx.yFn(lo), x2: p.cx + 4, y2: yAx.yFn(lo), stroke: col, "stroke-width": 1.4 }));
        body.push(h("line", { x1: p.cx - 4, y1: yAx.yFn(hi), x2: p.cx + 4, y2: yAx.yFn(hi), stroke: col, "stroke-width": 1.4 }));
        body.push(drawShape(shape, p.cx, yAx.yFn(ctr), 5, { fill: col, stroke: "white", "stroke-width": 1.1 }, `${rl} \xB7 ${p.cell.col} \xB7 Mean ${fmtNum(ctr)} (n=${p.cell.desc.n})`));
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
          `Interaction: F(${analysis.effects.interaction.df},${analysis.effects.residual.df}) = ${fmtNum(analysis.effects.interaction.F, 3)}, ${fmtP2(analysis.effects.interaction.p)}`
        )
      );
    }
    let svgH = yBot + 48;
    const footer = buildChromeFooter({
      width: W,
      y: svgH - 8,
      sheet,
      audience,
      readingGuide: "Lines connect group averages across timepoints or factor levels; vertical bars show the 95% confidence interval for each cell."
    });
    svgH += footer.extraHeight;
    return { width: W, height: svgH, header: header.nodes, body, footer: footer.nodes };
  }
  function renderSurvivalSvg(sheet, analysis, opts) {
    const { audience, panelLabel } = opts;
    const palette = PALETTES[sheet.style?.palette] || PALETTES.fieldglass;
    const W = 760;
    const groups = analysis?.groups || [];
    const defaultHeadline = analysis?.hazardRatio ? `Survival differed substantially (${fmtP2(analysis.logRank?.p)}; HR = ${fmtNum(analysis.hazardRatio.hr, 2)})` : sheet.title || "Kaplan-Meier survival";
    const defaultSubtitle = `Kaplan-Meier curves with 95% log-log CI bands and censoring ticks \xB7 ${groups.map((g) => `${g.name} n=${g.n}`).join(", ")}`;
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
    const xFn = (t) => xLeft + t / (xS.max || 1) * (xRight - xLeft);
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
          h("path", { d: `M ${topBand.join(" L ")} L ${botBand.reverse().join(" L ")} Z`, fill: col, opacity: 0.13 })
        );
      }
      body.push(h("path", { d: stepD, fill: "none", stroke: col, "stroke-width": 2.4, ...dash !== "none" ? { "stroke-dasharray": dash } : {} }));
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
        sub: g.medianSurvival !== null ? `Med ${g.medianSurvival}` : "Med NR"
      });
    });
    for (const lbl of relaxLabelY(endLabels, 26, yTop + 12, yBot - 8)) {
      const f = fitText(lbl.name, 130, 11.5, 700, 9.5);
      body.push(h("text", { x: xRight + 10, y: lbl.labelY, "font-size": f.fontSize, "font-weight": 700, fill: lbl.col }, f.text));
      body.push(h("text", { x: xRight + 10, y: lbl.labelY + 13, "font-size": 9.8, fill: MUTED }, lbl.sub));
    }
    if (analysis?.logRank) {
      const lrText = `Log-rank ${fmtP2(analysis.logRank.p)}${analysis.hazardRatio ? ` \xB7 HR ${fmtNum(analysis.hazardRatio.hr, 2)} (95% CI ${fmtNum(analysis.hazardRatio.ciLow, 2)}\u2013${fmtNum(analysis.hazardRatio.ciHigh, 2)})` : ""}`;
      body.push(h("text", { x: xLeft + 6, y: yBot - 10, "font-size": 10.2, "font-weight": 600, fill: INK }, lrText));
    }
    let svgH = yBot + 50;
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
      readingGuide: "Each step down marks an event; short vertical ticks mark censored subjects. Shaded bands show 95% confidence intervals."
    });
    svgH += footer.extraHeight;
    return { width: W, height: svgH, header: header.nodes, body, footer: footer.nodes };
  }
  function renderContingencySvg(sheet, analysis, opts) {
    const { audience, panelLabel } = opts;
    const palette = PALETTES[sheet.style?.palette] || PALETTES.fieldglass;
    const W = 760;
    const { rowLabels = [], colLabels = [], matrix = [], rowTotals = [] } = analysis || {};
    const defaultHeadline = analysis?.oddsRatio ? `${rowLabels[0]} vs ${rowLabels[1]}: OR = ${fmtNum(analysis.oddsRatio.estimate, 3)} (${fmtP2(analysis.fisher?.p)})` : sheet.title || "Contingency proportions";
    const defaultSubtitle = `Stacked proportions showing exact counts and percentages (N = ${analysis?.grandTotal || 0})`;
    const header = buildChromeHeader({ width: W, sheet, audience, panelLabel, defaultHeadline, defaultSubtitle });
    const yTop = header.topOffset + 32;
    const barH = 44;
    const gap = 22;
    const xLeft = 140;
    const barW = W - xLeft - 48;
    const body = [];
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
              `${val}/${total} (${Math.round(pct * 100)}%)`
            )
          );
        }
        curX += w;
      });
    });
    const statY = yTop + rowLabels.length * (barH + gap) + 12;
    const statText = analysis?.fisher ? `Fisher's exact ${fmtP2(analysis.fisher.p)} \xB7 OR = ${fmtNum(analysis.oddsRatio.estimate, 3)} (95% CI ${fmtNum(analysis.oddsRatio.ciLow, 3)}\u2013${fmtNum(analysis.oddsRatio.ciHigh, 3)})` : `Pearson \u03C7\xB2(${analysis?.chiSquare?.df}) = ${fmtNum(analysis?.chiSquare?.chi2, 3)}, ${fmtP2(analysis?.chiSquare?.p)} \xB7 Cram\xE9r's V = ${fmtNum(analysis?.cramersV, 3)}`;
    body.push(h("text", { x: xLeft, y: statY, "font-size": 11, "font-weight": 600, fill: INK }, statText));
    let svgH = statY + 26;
    const footer = buildChromeFooter({
      width: W,
      y: svgH - 8,
      sheet,
      audience,
      readingGuide: "Each horizontal bar totals 100% of its group. Labels show raw counts alongside percentages."
    });
    svgH += footer.extraHeight;
    return { width: W, height: svgH, header: header.nodes, body, footer: footer.nodes };
  }
  function renderROCSvg(sheet, analysis, opts) {
    const { audience, panelLabel } = opts;
    const palette = PALETTES[sheet.style?.palette] || PALETTES.fieldglass;
    const W = 760;
    const defaultHeadline = `Diagnostic AUC = ${analysis.auc.toFixed(3)} (95% CI ${analysis.ciLow.toFixed(3)}\u2013${analysis.ciHigh.toFixed(3)})`;
    const defaultSubtitle = `Sensitivity vs false-positive rate \xB7 n = ${analysis.nControls} controls vs ${analysis.nCases} cases (DeLong CI)`;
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
    body.push(h("text", { x: xLeft + size / 2, y: yBot + 36, "text-anchor": "middle", "font-size": 11.5, "font-weight": 600, fill: INK }, "1 \u2212 Specificity (FPR)"));
    body.push(h("line", { x1: xLeft, y1: yBot, x2: xRight, y2: yTop, stroke: "#94a3b8", "stroke-width": 1.3, "stroke-dasharray": "5 4" }));
    const col = palette[0];
    const pts = analysis.points || [];
    const lineD = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${xFn(p.fpr).toFixed(1)} ${yFn(p.tpr).toFixed(1)}`).join(" ");
    const areaD = `${lineD} L ${xRight} ${yBot} L ${xLeft} ${yBot} Z`;
    body.push(h("path", { d: areaD, fill: col, opacity: 0.14 }));
    body.push(h("path", { d: lineD, fill: "none", stroke: col, "stroke-width": 2.6 }));
    if (analysis.youden) {
      const yx = xFn(analysis.youden.fpr);
      const yy = yFn(analysis.youden.tpr);
      body.push(h("circle", { cx: yx, cy: yy, r: 6.2, fill: palette[1] || "#D55E00", stroke: "white", "stroke-width": 1.6 }));
      body.push(h("text", { x: xRight + 34, y: yTop + 44, "font-size": 14, "font-weight": 700, fill: INK }, `AUC = ${analysis.auc.toFixed(3)}`));
      body.push(h("text", { x: xRight + 34, y: yTop + 64, "font-size": 11.5, fill: MUTED }, `95% CI: ${analysis.ciLow.toFixed(3)} to ${analysis.ciHigh.toFixed(3)}`));
      body.push(h("text", { x: xRight + 34, y: yTop + 82, "font-size": 11.5, fill: MUTED }, `${fmtP2(analysis.p)} vs 0.50 (chance)`));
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
      readingGuide: "The closer the curve hugs the top-left corner, the better the biomarker separates cases from controls. Dashed line equals random guessing (AUC = 0.5)."
    });
    svgH += footer.extraHeight;
    return { width: W, height: svgH, header: header.nodes, body, footer: footer.nodes };
  }
  function renderSheetSvg(sheet, evaluated, options = {}) {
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
    const heightMm = Number((widthMm * parts.height / parts.width).toFixed(2));
    const filterDef = cvdMode !== "normal" ? cvdFilterDefs(cvdMode) : null;
    const contentGroup = h(
      "g",
      filterDef ? { filter: `url(#fg-cvd-${cvdMode})` } : {},
      [...parts.header, ...parts.body, ...parts.footer]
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
        fill: INK
      },
      [
        filterDef,
        h("desc", {}, `${sheet.title || sheet.name}. ${audience === "scicomm" ? "Science communication view." : "Publication view."}`),
        h("rect", { width: parts.width, height: parts.height, fill: "#ffffff" }),
        contentGroup
      ]
    );
    const xml = renderVNode(svgNode);
    return {
      svg: stripIds ? stripSvgPrivacy(xml) : xml,
      width: parts.width,
      height: parts.height,
      widthMm,
      heightMm
    };
  }
  function renderLayoutSvg(workbook2, layout, evaluatedMap, options = {}) {
    const audience = options.audience || workbook2.audience || "peer";
    const preset = JOURNAL_PRESETS[layout.preset || "nature-2col"] || JOURNAL_PRESETS["nature-2col"];
    const totalW = 1540;
    const pad2 = 20;
    const sheetIds = (layout.sheetIds || []).filter((id) => workbook2.sheets.some((s) => s.id === id)).slice(0, 4);
    if (!sheetIds.length) {
      const empty = h("svg", { xmlns: "http://www.w3.org/2000/svg", width: `${preset.widthMm}mm`, height: "60mm", viewBox: "0 0 760 220", "font-family": FONT }, [
        h("rect", { width: 760, height: 220, fill: "#fff" }),
        h("text", { x: 380, y: 110, "text-anchor": "middle", fill: MUTED, "font-size": 16 }, "Select sheets to compose a multi-panel figure.")
      ]);
      return { svg: renderVNode(empty), widthMm: preset.widthMm, heightMm: 60 };
    }
    const labelChar = (i) => layout.panelLabels === "upper" ? String.fromCharCode(65 + i) : String.fromCharCode(97 + i);
    const panels = sheetIds.map((id, i) => {
      const sheet = workbook2.sheets.find((s) => s.id === id);
      const ev = evaluatedMap.get(id);
      const rendered = renderSheetSvg(sheet, ev, { audience, panelLabel: labelChar(i), stripIds: Boolean(options.stripIds) });
      return { ...rendered, sheet };
    });
    let placements = [];
    let totalH = 440;
    if (layout.grid === "1x2" || panels.length === 2 && !layout.grid) {
      const h0 = Math.max(panels[0].height, panels[1]?.height || 400);
      totalH = h0 + pad2 * 2;
      placements = [
        { p: panels[0], x: 0, y: pad2, w: 760, h: panels[0].height },
        panels[1] ? { p: panels[1], x: 780, y: pad2, w: 760, h: panels[1].height } : null
      ].filter(Boolean);
    } else if (layout.grid === "2x1") {
      let cy = pad2;
      placements = panels.slice(0, 2).map((p) => {
        const item = { p, x: 390, y: cy, w: 760, h: p.height };
        cy += p.height + pad2;
        return item;
      });
      totalH = cy;
    } else if (layout.grid === "1+2" && panels.length >= 3) {
      const hTop = Math.max(panels[0].height, panels[1].height);
      placements = [
        { p: panels[0], x: 0, y: pad2, w: 760, h: panels[0].height },
        { p: panels[1], x: 780, y: pad2, w: 760, h: panels[1].height },
        { p: panels[2], x: 0, y: hTop + pad2 * 2, w: 1540, h: panels[2].height * 1.15 }
      ];
      totalH = hTop + panels[2].height * 1.15 + pad2 * 3;
    } else {
      const row1H = Math.max(panels[0]?.height || 380, panels[1]?.height || 380);
      const row2H = Math.max(panels[2]?.height || 0, panels[3]?.height || 0);
      placements = [
        panels[0] ? { p: panels[0], x: 0, y: pad2, w: 760, h: panels[0].height } : null,
        panels[1] ? { p: panels[1], x: 780, y: pad2, w: 760, h: panels[1].height } : null,
        panels[2] ? { p: panels[2], x: 0, y: row1H + pad2 * 2, w: 760, h: panels[2].height } : null,
        panels[3] ? { p: panels[3], x: 780, y: row1H + pad2 * 2, w: 760, h: panels[3].height } : null
      ].filter(Boolean);
      totalH = row1H + (row2H ? row2H + pad2 : 0) + pad2 * 2;
    }
    const embedded = placements.map(({ p, x, y, w, h: ph }) => {
      const inner = p.svg.replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "");
      return `<svg x="${x}" y="${y}" width="${w}" height="${ph}" viewBox="0 0 ${p.width} ${p.height}">${inner}</svg>`;
    });
    const heightMm = Number((preset.widthMm * totalH / totalW).toFixed(2));
    const xml = `<svg xmlns="http://www.w3.org/2000/svg" width="${preset.widthMm}mm" height="${heightMm}mm" viewBox="0 0 ${totalW} ${totalH}" font-family="${FONT}"><rect width="${totalW}" height="${totalH}" fill="#ffffff"/>${embedded.join("")}</svg>`;
    return {
      svg: options.stripIds ? stripSvgPrivacy(xml) : xml,
      widthMm: preset.widthMm,
      heightMm,
      panelCount: placements.length
    };
  }

  // src/report/narratives.js
  function escapeHtml(value) {
    return String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  }
  function unitSuffix(unit) {
    const u = String(unit ?? "").trim();
    if (!u) return "";
    return u === "%" ? " percentage points" : ` ${u}`;
  }
  function generateNarratives(sheet, evaluated) {
    const a = evaluated?.analysis;
    const lead = sheet.synthetic ? "Synthetic example. " : "";
    const exclCount = (evaluated?.excludedIndices || []).length;
    const exclNote = exclCount ? ` ${exclCount} observation${exclCount > 1 ? "s were" : " was"} excluded non-destructively prior to analysis (see exclusion log).` : "";
    if (!a) {
      return {
        headline: sheet.title || "Waiting for data",
        publicText: `${lead}Complete the data table to generate plain-language and technical summaries.`,
        technical: `${lead}Analysis unavailable: ${evaluated?.error || "incomplete data"}.`,
        rScript: "# Incomplete dataset \u2014 complete the sheet to generate an R reproduction script.\n",
        pythonScript: "# Incomplete dataset \u2014 complete the sheet to generate a Python reproduction script.\n"
      };
    }
    if (a.paradigm === "column" && a.groups.length === 2) {
      const [g0, g1] = a.groups;
      const n0 = g0.points.length;
      const n1 = g1.points.length;
      const suf = unitSuffix(sheet.unit);
      const l0 = resolveLabel(g0.name, sheet, "scicomm");
      const l1 = resolveLabel(g1.name, sheet, "scicomm");
      const contrast = `${g1.name} minus ${g0.name}`;
      const includesZero = Number.isFinite(a.low) && Number.isFinite(a.high) && a.low <= 0 && a.high >= 0;
      const dirWord = a.difference >= 0 ? "higher" : "lower";
      const headline = sheet.scicomm?.headline || (includesZero ? `No clear difference detected between ${l1} and ${l0}` : `${l1} averaged ${fmtNum(Math.abs(a.difference))}${suf} ${dirWord} than ${l0}`);
      const testName = {
        paired: "two-sided paired t-test",
        welch: "two-sided Welch's t-test",
        student: "two-sided Student's t-test",
        "mann-whitney": "two-sided Mann-Whitney U test",
        wilcoxon: "two-sided Wilcoxon signed-rank test"
      }[a.method] || a.method;
      const technical2 = `${lead}${contrast}: estimate ${fmtNum(a.difference)}${suf}${Number.isFinite(a.low) ? ` (95% CI ${fmtNum(a.low)} to ${fmtNum(a.high)}${suf})` : ""}. ${testName}${Number.isFinite(a.t) ? `, t(${fmtNum(a.df)}) = ${fmtNum(a.t)}` : `, df = ${fmtNum(a.df)}`}, ${fmtP2(a.p)}${Number.isFinite(a.hedgesG) ? `, Hedges' g = ${fmtNum(a.hedgesG, 3)}` : ""}. ${a.paired ? `${n0} matched pairs` : `${n0} vs ${n1} independent units`}.${a.superPlot ? " Statistical inference used biological replicate means to prevent pseudoreplication." : ""}${exclNote}`;
      const publicText2 = `${lead}On average, ${l1} was ${fmtNum(Math.abs(a.difference))}${suf} ${dirWord} than ${l0} (${Number.isFinite(a.low) ? `95% confidence interval: ${fmtNum(a.low)} to ${fmtNum(a.high)}${suf}` : "rank-based comparison"}). ${includesZero ? "Because the uncertainty range includes zero, the data are also compatible with no average difference." : "The uncertainty range excludes zero; the study design determines whether this reflects a causal effect."} Based on ${a.paired ? `${n0} matched pairs` : `${n0} units in ${l0} and ${n1} in ${l1}`}.${exclNote}`;
      const vecA = g0.points.map((p) => p.value).join(", ");
      const vecB = g1.points.map((p) => p.value).join(", ");
      const rScript2 = `# ${lead}Fieldglass Studio reproducible R script (unit IDs omitted)
# Contrast: ${contrast}
a <- c(${vecA})
b <- c(${vecB})
${a.method === "mann-whitney" ? "print(wilcox.test(b, a, paired = FALSE, conf.int = TRUE))" : a.method === "wilcoxon" ? "print(wilcox.test(b, a, paired = TRUE, conf.int = TRUE))" : `print(t.test(b, a, paired = ${a.paired ? "TRUE" : "FALSE"}, var.equal = ${a.method === "student" ? "TRUE" : "FALSE"}, conf.level = ${1 - a.alpha}))`}
`;
      const pythonScript2 = `# ${lead}Fieldglass Studio reproducible Python script (unit IDs omitted)
# Contrast: ${contrast}
import numpy as np
from scipy import stats

a = np.array([${vecA}])
b = np.array([${vecB}])
${a.method === "mann-whitney" ? "res = stats.mannwhitneyu(b, a, alternative='two-sided')" : a.method === "wilcoxon" ? "res = stats.wilcoxon(b - a)" : a.paired ? "res = stats.ttest_rel(b, a)" : `res = stats.ttest_ind(b, a, equal_var=${a.method === "student" ? "True" : "False"})`}
print(f"diff={np.mean(b) - np.mean(a):.4g}, stat={res.statistic:.4g}, p={res.pvalue:.4g}")
`;
      return { headline, publicText: publicText2, technical: technical2, rScript: rScript2, pythonScript: pythonScript2 };
    }
    if (a.paradigm === "column") {
      const k = a.groups.length;
      const gSummary = a.groups.map((g) => `${g.name} (n=${g.points.length}, mean=${fmtNum(g.mean)})`).join("; ");
      const omnibusText = a.method === "kruskal-wallis" ? `Kruskal-Wallis H = ${fmtNum(a.H)}, df = ${a.df1}, ${fmtP2(a.p)}` : `F(${a.df1}, ${fmtNum(a.df2, 3)}) = ${fmtNum(a.F, 3)}, ${fmtP2(a.p)}${Number.isFinite(a.etaSquared) ? `, \u03B7\xB2 = ${a.etaSquared.toFixed(3)}` : ""}`;
      const technical2 = `${lead}${k}-group comparison (${a.method}, post-hoc: ${a.postHoc}): ${omnibusText}. Groups: ${gSummary}.${a.superPlot ? " SuperPlot biological replicate means used for all statistical inference (avoiding pseudoreplication)." : ""}${exclNote}`;
      const publicText2 = `${lead}Comparing ${k} groups (${a.groups.map((g) => g.name).join(", ")}). The overall statistical test shows ${fmtP2(a.p)}.${a.superPlot ? " All individual cells are plotted faintly behind each experiment's average, and the test uses only independent experiments." : ""}${exclNote}`;
      const vecLinesR = a.groups.map((g, i) => `g${i + 1} <- c(${g.points.map((p) => p.value).join(", ")})`).join("\n");
      const rScript2 = `# ${lead}Fieldglass Studio reproducible R script (IDs omitted)
${vecLinesR}
df <- data.frame(
  value = c(${a.groups.map((_, i) => `g${i + 1}`).join(", ")}),
  group = factor(rep(c(${a.groups.map((g) => JSON.stringify(g.name)).join(", ")}), times = c(${a.groups.map((g) => g.points.length).join(", ")})))
)
fit <- aov(value ~ group, data = df)
print(summary(fit))
print(TukeyHSD(fit))
`;
      const pyLines = a.groups.map((g, i) => `g${i + 1} = np.array([${g.points.map((p) => p.value).join(", ")}])`).join("\n");
      const pythonScript2 = `# ${lead}Fieldglass Studio reproducible Python script (IDs omitted)
import numpy as np
from scipy import stats

${pyLines}
stat, p = stats.f_oneway(${a.groups.map((_, i) => `g${i + 1}`).join(", ")})
print(f"F={stat:.4g}, p={p:.4g}")
`;
      return { headline: sheet.scicomm?.headline || sheet.title, publicText: publicText2, technical: technical2, rScript: rScript2, pythonScript: pythonScript2 };
    }
    if (a.paradigm === "xy") {
      const fSummaries = (a.fits || []).filter((f) => !f.insufficient).map((f) => {
        if (Number.isFinite(f.derived?.ic50)) {
          return `${f.name}: IC50 = ${fmtNum(f.derived.ic50, 3)} (95% CI ${fmtNum(f.derived.ic50Low, 3)} to ${fmtNum(f.derived.ic50High, 3)}), Hill = ${fmtNum(f.derived.hillSlope, 3)}, R\xB2 = ${f.r2.toFixed(3)}`;
        }
        if (Number.isFinite(f.derived?.km)) {
          return `${f.name}: Vmax = ${fmtNum(f.derived.vmax, 3)}, Km = ${fmtNum(f.derived.km, 3)}, R\xB2 = ${f.r2.toFixed(3)}`;
        }
        if (Number.isFinite(f.derived?.halfLife)) {
          return `${f.name}: t\xBD = ${fmtNum(f.derived.halfLife, 3)}, K = ${fmtNum(f.derived.k, 3)}, R\xB2 = ${f.r2.toFixed(3)}`;
        }
        return `${f.name}: slope = ${fmtNum(f.derived?.slope, 3)}, R\xB2 = ${f.r2.toFixed(3)}, r = ${fmtNum(f.derived?.pearsonR, 3)}`;
      }).join(" | ");
      const cmpText = a.curveComparison ? ` Extra sum-of-squares F-test comparing IC50s: F(${a.curveComparison.df1}, ${a.curveComparison.df2}) = ${fmtNum(a.curveComparison.F, 3)}, ${fmtP2(a.curveComparison.p)}, fold-shift = ${fmtNum(a.curveComparison.foldShift, 3)}\xD7.` : "";
      const technical2 = `${lead}${a.model} regression. ${fSummaries}.${cmpText}${exclNote}`;
      const publicText2 = `${lead}${a.curveComparison ? `Comparing ${a.curveComparison.groupB} against ${a.curveComparison.groupA} shows a ${fmtNum(a.curveComparison.foldShift, 3)}-fold shift in half-maximal concentration (IC50, ${fmtP2(a.curveComparison.p)}).` : `Fitted curve summary: ${fSummaries}.`}`;
      const first = a.fits?.[0];
      const xs = first ? first.points.map((p) => p.x).join(", ") : "";
      const ys = first ? first.points.map((p) => p.y).join(", ") : "";
      const rScript2 = `# ${lead}Fieldglass Studio reproducible R script (${a.model})
x <- c(${xs})
y <- c(${ys})
# Install 'drc' for 4PL/5PL dose-response verification:
# library(drc); fit <- drm(y ~ x, fct = LL.4(names=c("Slope","Lower","Upper","ED50"))); summary(fit)
print(data.frame(x = x, y = y)[1:min(6, length(x)), ])
`;
      const pythonScript2 = `# ${lead}Fieldglass Studio reproducible Python script (${a.model})
import numpy as np
from scipy.optimize import curve_fit

x = np.array([${xs}])
y = np.array([${ys}])
def model_4pl(x, bottom, top, log_ic50, hill):
    return bottom + (top - bottom) / (1.0 + 10.0 ** ((log_ic50 - x) * hill))
popt, pcov = curve_fit(model_4pl, x, y, p0=[y.min(), y.max(), np.median(x), -1.0], maxfev=10000)
print("4PL params (bottom, top, logIC50, hill):", popt)
print("IC50:", 10.0 ** popt[2])
`;
      return { headline: sheet.scicomm?.headline || sheet.title, publicText: publicText2, technical: technical2, rScript: rScript2, pythonScript: pythonScript2 };
    }
    if (a.paradigm === "grouped") {
      const e = a.effects;
      const technical2 = `${lead}Two-way ANOVA (Type III unweighted cell-means SS, ${a.balanced ? "balanced" : "unbalanced"}). Row factor: F(${e.row.df}, ${e.residual.df}) = ${fmtNum(e.row.F, 3)}, ${fmtP2(e.row.p)} (${e.row.pctVar.toFixed(1)}% var). Column factor: F(${e.col.df}, ${e.residual.df}) = ${fmtNum(e.col.F, 3)}, ${fmtP2(e.col.p)} (${e.col.pctVar.toFixed(1)}% var). Interaction: F(${e.interaction.df}, ${e.residual.df}) = ${fmtNum(e.interaction.F, 3)}, ${fmtP2(e.interaction.p)} (${e.interaction.pctVar.toFixed(1)}% var).`;
      const publicText2 = `${lead}Tracks how ${a.rowLevels.join(", ")} change across ${a.colLevels.join(", ")}. The interaction test (${fmtP2(e.interaction.p)}) indicates whether the groups follow different trajectories over time or conditions.`;
      const rowsData = sheet.data?.rows || [];
      const rScript2 = `# ${lead}Fieldglass Studio Two-Way ANOVA R script
df <- data.frame(
  row = factor(c(${rowsData.map((r) => JSON.stringify(r.row)).join(", ")})),
  col = factor(c(${rowsData.map((r) => JSON.stringify(r.col)).join(", ")})),
  value = c(${rowsData.map((r) => r.value).join(", ")})
)
fit <- aov(value ~ row * col, data = df)
print(summary(fit))
`;
      const pythonScript2 = `# ${lead}Fieldglass Studio Two-Way ANOVA summary check
import numpy as np
rows = [${rowsData.map((r) => `(${JSON.stringify(r.row)}, ${JSON.stringify(r.col)}, ${r.value})`).join(", ")}]
print("Loaded", len(rows), "factorial observations.")
`;
      return { headline: sheet.scicomm?.headline || sheet.title, publicText: publicText2, technical: technical2, rScript: rScript2, pythonScript: pythonScript2 };
    }
    if (a.paradigm === "survival") {
      const gTxt = a.groups.map((g) => `${g.name}: n=${g.n}, events=${g.events}, median=${g.medianSurvival ?? "not reached"}`).join("; ");
      const hrTxt = a.hazardRatio ? ` Mantel-Haenszel HR (${a.hazardRatio.label}) = ${fmtNum(a.hazardRatio.hr, 3)} (95% CI ${fmtNum(a.hazardRatio.ciLow, 3)} to ${fmtNum(a.hazardRatio.ciHigh, 3)}).` : "";
      const technical2 = `${lead}Kaplan-Meier survival analysis with Greenwood log-log 95% CIs. ${gTxt}. Log-rank (Mantel-Cox) \u03C7\xB2(${a.logRank?.df}) = ${fmtNum(a.logRank?.chi2, 3)}, ${fmtP2(a.logRank?.p)}.${hrTxt}`;
      const publicText2 = `${lead}Compares survival over time across ${a.groups.map((g) => g.name).join(" and ")}. Log-rank test: ${fmtP2(a.logRank?.p)}.${a.hazardRatio ? ` Estimated relative risk (hazard ratio): ${fmtNum(a.hazardRatio.hr, 2)}.` : ""}`;
      const rows = sheet.data?.rows || [];
      const rScript2 = `# ${lead}Fieldglass Studio Kaplan-Meier Survival R script
library(survival)
time <- c(${rows.map((r) => r.time).join(", ")})
event <- c(${rows.map((r) => r.event).join(", ")})
group <- factor(c(${rows.map((r) => JSON.stringify(r.group)).join(", ")}))
print(survdiff(Surv(time, event) ~ group))
`;
      const pythonScript2 = `# ${lead}Fieldglass Studio Kaplan-Meier Survival Python script (requires lifelines)
times = [${rows.map((r) => r.time).join(", ")}]
events = [${rows.map((r) => r.event).join(", ")}]
groups = [${rows.map((r) => JSON.stringify(r.group)).join(", ")}]
print("Loaded", len(times), "survival records.")
`;
      return { headline: sheet.scicomm?.headline || sheet.title, publicText: publicText2, technical: technical2, rScript: rScript2, pythonScript: pythonScript2 };
    }
    if (a.paradigm === "contingency") {
      const technical2 = a.fisher ? `${lead}2\xD72 contingency table (N = ${a.grandTotal}). Two-sided Fisher's exact test ${fmtP2(a.fisher.p)}. Odds ratio = ${fmtNum(a.oddsRatio.estimate, 3)} (95% CI ${fmtNum(a.oddsRatio.ciLow, 3)} to ${fmtNum(a.oddsRatio.ciHigh, 3)}). Relative risk = ${fmtNum(a.relativeRisk.estimate, 3)}.` : `${lead}Contingency table (N = ${a.grandTotal}). Pearson \u03C7\xB2(${a.chiSquare.df}) = ${fmtNum(a.chiSquare.chi2, 3)}, ${fmtP2(a.chiSquare.p)}, Cram\xE9r's V = ${fmtNum(a.cramersV, 3)}.`;
      const publicText2 = `${lead}Compares outcome counts across ${a.rowLabels.join(" and ")} (${a.grandTotal} total observations). ${a.oddsRatio ? `Odds ratio: ${fmtNum(a.oddsRatio.estimate, 2)} (${fmtP2(a.fisher.p)}).` : `Chi-square test: ${fmtP2(a.chiSquare.p)}.`}`;
      const matStr = a.matrix.map((r) => `c(${r.join(", ")})`).join(", ");
      const rScript2 = `# ${lead}Fieldglass Studio Contingency R script
mat <- rbind(${matStr})
print(fisher.test(mat))
print(chisq.test(mat))
`;
      const pythonScript2 = `# ${lead}Fieldglass Studio Contingency Python script
from scipy import stats
mat = [${a.matrix.map((r) => `[${r.join(", ")}]`).join(", ")}]
print("chi2:", stats.chi2_contingency(mat))
${a.matrix.length === 2 && a.matrix[0].length === 2 ? 'print("fisher:", stats.fisher_exact(mat))' : ""}
`;
      return { headline: sheet.scicomm?.headline || sheet.title, publicText: publicText2, technical: technical2, rScript: rScript2, pythonScript: pythonScript2 };
    }
    const technical = `${lead}Empirical ROC analysis (n = ${a.nControls} controls, ${a.nCases} cases). AUC = ${a.auc.toFixed(3)} (DeLong 95% CI ${a.ciLow.toFixed(3)} to ${a.ciHigh.toFixed(3)}), ${fmtP2(a.p)} vs 0.50. Optimal Youden threshold = ${fmtNum(a.youden.threshold, 3)} (sensitivity ${(a.youden.sensitivity * 100).toFixed(1)}%, specificity ${(a.youden.specificity * 100).toFixed(1)}%).`;
    const publicText = `${lead}The biomarker achieves an AUC of ${a.auc.toFixed(2)} (where 0.50 is chance and 1.00 is perfect separation). At the optimal cutoff (${fmtNum(a.youden.threshold, 3)}), it correctly flags ${(a.youden.sensitivity * 100).toFixed(0)}% of cases and ${(a.youden.specificity * 100).toFixed(0)}% of controls.`;
    const rScript = `# ${lead}Fieldglass Studio ROC Python/R script
controls <- c(${(sheet.data?.controls || []).join(", ")})
cases <- c(${(sheet.data?.cases || []).join(", ")})
# library(pROC); print(ci.auc(roc(c(rep(0,length(controls)), rep(1,length(cases))), c(controls, cases))))
`;
    const pythonScript = `# ${lead}Fieldglass Studio ROC Python script
import numpy as np
from scipy import stats
controls = np.array([${(sheet.data?.controls || []).join(", ")}])
cases = np.array([${(sheet.data?.cases || []).join(", ")}])
u, p = stats.mannwhitneyu(cases, controls, alternative="greater")
print(f"AUC={u / (len(cases) * len(controls)):.4f}")
`;
    return { headline: sheet.scicomm?.headline || sheet.title, publicText, technical, rScript, pythonScript };
  }
  function generateHtmlReport(sheet, evaluated, svgString, { stripIds = true } = {}) {
    const narr = generateNarratives(sheet, evaluated);
    const safeSvg = stripIds ? stripSvgPrivacy(svgString) : svgString;
    const title = escapeHtml(sheet.title || sheet.name || "Fieldglass Report");
    const findingsHtml = (evaluated?.findings || []).map(
      (f) => `<li><strong>${escapeHtml(f.title)}:</strong> ${escapeHtml(f.detail)}</li>`
    ).join("\n");
    let tableHtml = "";
    const a = evaluated?.analysis;
    if (a?.paradigm === "column") {
      const rows = a.groups.map(
        (g) => `<tr><td>${escapeHtml(g.name)}</td><td>${g.points.length}</td><td>${fmtNum(g.mean)}</td><td>${fmtNum(g.desc?.sd)}</td><td>${fmtNum(g.desc?.median)}</td></tr>`
      );
      tableHtml = `<table><caption>Group summary (${escapeHtml(sheet.unit)})</caption><thead><tr><th>Group</th><th>N</th><th>Mean</th><th>SD</th><th>Median</th></tr></thead><tbody>${rows.join("")}</tbody></table>`;
    } else if (a?.paradigm === "contingency") {
      const head = `<tr><th></th>${a.colLabels.map((c) => `<th>${escapeHtml(c)}</th>`).join("")}</tr>`;
      const body = a.matrix.map((r, i) => `<tr><td>${escapeHtml(a.rowLabels[i])}</td>${r.map((v) => `<td>${v}</td>`).join("")}</tr>`).join("");
      tableHtml = `<table><caption>Observed counts</caption><thead>${head}</thead><tbody>${body}</tbody></table>`;
    }
    return `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>body{font:16px/1.5 system-ui,-apple-system,sans-serif;color:#122b47;max-width:860px;margin:3vw auto;padding:1.2rem;overflow-wrap:anywhere}svg,table{width:100%;height:auto}table{border-collapse:collapse;font-variant-numeric:tabular-nums;margin-top:1rem}td,th{padding:.45em .6em;border-bottom:1px solid #dae2eb;text-align:right}th:first-child,td:first-child{text-align:left}h2{margin-top:1.4rem;font-size:1.15rem}ul{padding-left:1.2rem}</style>
<h1>${title}</h1>
<p>${escapeHtml(narr.publicText)}</p>
${safeSvg}
<h2>Statistical summary</h2>
<p>${escapeHtml(narr.technical)}</p>
${tableHtml}
${findingsHtml ? `<h2>Pre-flight audit notes</h2><ul>${findingsHtml}</ul>` : ""}
</html>`;
  }

  // src/socratic/tutor.js
  var SUBSKILLS = [
    { id: "design", label: "Study design & independence" },
    { id: "assumptions", label: "Assumptions & outliers" },
    { id: "uncertainty", label: "Effect size & uncertainty" },
    { id: "modeling", label: "Modeling & multiplicity" },
    { id: "visual", label: "Visual honesty & audience" }
  ];
  function createTutorState() {
    const levels = {};
    const streak = {};
    for (const s of SUBSKILLS) {
      levels[s.id] = 1;
      streak[s.id] = 0;
    }
    return {
      levels,
      streak,
      currentSubskill: "design",
      attemptsOnCurrent: 0,
      history: [],
      activeQuestion: null
    };
  }
  function renderSkillMapAscii(state) {
    const total = SUBSKILLS.reduce((sum, s) => sum + (state.levels[s.id] || 0), 0);
    const max = SUBSKILLS.length * 5;
    const pct = Math.round(total / max * 100);
    const bar = (filled, width = 10) => "\u2588".repeat(filled) + "\u2591".repeat(width - filled);
    const lines = [
      `Topic: Biostatistical & Visual Rigor       overall: ${bar(Math.round(pct / 10))} ${pct}%`,
      "\u2500".repeat(65)
    ];
    for (const s of SUBSKILLS) {
      const lv = state.levels[s.id] || 0;
      const tag = s.id === state.currentSubskill ? "<- current focus" : lv >= 4 ? "* independent" : "";
      lines.push(`${s.label.padEnd(32)} [${bar(lv * 2)}] ${lv}/5  ${tag}`);
    }
    lines.push("\u2500".repeat(65));
    return lines.join("\n");
  }
  function generateQuestion(sheet, evaluated, subskillId) {
    const a = evaluated?.analysis;
    const sub = subskillId || "design";
    if (sub === "design") {
      if (a?.paradigm === "column" && a.superPlot) {
        const bioN = a.groups[0]?.points?.length || 3;
        const techN = a.groups[0]?.technicalPoints?.length || 36;
        return {
          id: "q_design_superplot",
          subskill: "design",
          prompt: `Your SuperPlot shows ${techN} readings across ${bioN} independent experiments in "${a.groups[0].name}". If someone ran an ANOVA treating all ${techN} cells per group as independent samples, what goes wrong?`,
          options: [
            { key: "a", text: "It inflates effective sample size (pseudoreplication) and shrinks SEs falsely, raising false positives." },
            { key: "b", text: "It has no effect on the P value as long as the mean is unchanged." },
            { key: "c", text: "It makes the test overly conservative and hides real biological differences." }
          ],
          correctKey: "a",
          narrowHint: "Cells from the same dish share batch variability. Does each cell give a completely independent estimate of the treatment effect?",
          devilsAdvocate: "Defend your choice: when *would* pooling cells be statistically legitimate?"
        };
      }
      if (a?.paradigm === "column" && a.paired) {
        return {
          id: "q_design_paired",
          subskill: "design",
          prompt: `This sheet compares ${a.groups[0].points.length} matched pairs (${a.groups[0].name} vs ${a.groups[1].name}). What happens to the P value if you accidentally switch to an unpaired Welch t-test?`,
          options: [
            { key: "a", text: "It usually loses power because between-donor baseline variability stays in the denominator instead of canceling out." },
            { key: "b", text: "It always gives the exact same P value because the group means are identical." },
            { key: "c", text: "It doubles the degrees of freedom safely without violating any assumption." }
          ],
          correctKey: "a",
          narrowHint: "Look at the connecting lines on your Estimation Plot. Do donors start at very different baselines?",
          devilsAdvocate: "Could pairing ever slightly *reduce* power? Under what correlation between paired measurements?"
        };
      }
      return {
        id: "q_design_unit",
        subskill: "design",
        prompt: `Before trusting any P value on "${sheet.title || "this sheet"}", what defines the true sample size N?`,
        options: [
          { key: "a", text: "The number of independent experimental units assigned to each condition (donors, mice, independent batches)." },
          { key: "b", text: "The total number of technical pipetting wells or instrument reads." },
          { key: "c", text: "The largest row index visible in the spreadsheet." }
        ],
        correctKey: "a",
        narrowHint: "If you read the exact same tube 10 times, did you learn 10\xD7 more about biological variation across donors?",
        devilsAdvocate: "If technical replicate counts differ (e.g., 2 reads for donor A, 5 for donor B), how should each donor be weighted?"
      };
    }
    if (sub === "assumptions") {
      const hasUnequal = (evaluated?.findings || []).some((f) => f.code === "UNEQUAL_VARIANCE");
      const hasOutlier = (evaluated?.findings || []).some((f) => f.code === "ROUT_OUTLIER");
      if (hasOutlier) {
        return {
          id: "q_assump_outlier",
          subskill: "assumptions",
          prompt: "ROUT (Q = 1%) flagged a potential outlier in your sheet. What is the only scientifically defensible reason to exclude it from the primary analysis?",
          options: [
            { key: "a", text: "A documented lab or technical error (e.g., pipetting bubble, cracked tube)\u2014and report both analyses transparently." },
            { key: "b", text: "Because removing it pushes P below 0.05." },
            { key: "c", text: "Automatically delete every point more than 1.5 SD from the mean." }
          ],
          correctKey: "a",
          narrowHint: "Could an extreme measurement represent real biological heterogeneity (e.g., a responder subpopulation)?",
          devilsAdvocate: "What should you write in the Methods section if you keep vs exclude that flagged point?"
        };
      }
      return {
        id: "q_assump_welch",
        subskill: "assumptions",
        prompt: hasUnequal ? "Your groups show unequal variance (Brown-Forsythe rejected homoscedasticity). Why does Fieldglass recommend Welch's t-test over Student's pooled t-test?" : "Why is Welch's t-test a safer default than Student's pooled t-test even when variances look similar?",
        options: [
          { key: "a", text: "Welch avoids the equal-variance assumption, preventing inflated false positives when group spreads or sample sizes differ." },
          { key: "b", text: "Welch assumes data are skewed and uses medians instead of means." },
          { key: "c", text: "Welch ignores outliers automatically." }
        ],
        correctKey: "a",
        narrowHint: "Compare how Student's pooled variance weights the two groups when n1 = 4 and n2 = 20 with very different SDs.",
        devilsAdvocate: "When would you choose Mann-Whitney U *instead* of Welch's t-test?"
      };
    }
    if (sub === "uncertainty") {
      if (a?.paradigm === "xy" && a.fits?.[0]?.derived?.ic50) {
        return {
          id: "q_unc_ic50",
          subskill: "uncertainty",
          prompt: "Why does Fieldglass compute IC50 confidence intervals in log10(concentration) space and exponentiate the endpoints instead of using IC50 \xB1 1.96 \xD7 SE?",
          options: [
            { key: "a", text: "Potency uncertainty is multiplicative across orders of magnitude; linear symmetric CIs can even produce impossible negative IC50s." },
            { key: "b", text: "Because log10 transforms are required to make R\xB2 equal 1." },
            { key: "c", text: "Symmetric Wald bounds are always wider and never valid." }
          ],
          correctKey: "a",
          narrowHint: "Suppose IC50 = 10 nM with SE = 8 nM. What would IC50 \u2212 2 \xD7 SE equal?",
          devilsAdvocate: "How does a 14\xD7 IC50 shift look on a linear vs log10 concentration axis?"
        };
      }
      if (a?.paradigm === "survival") {
        return {
          id: "q_unc_km",
          subskill: "uncertainty",
          prompt: "Near survival = 1.0 or 0.0, why does Fieldglass use Greenwood's log-log confidence interval instead of S(t) \xB1 1.96 \xD7 SE?",
          options: [
            { key: "a", text: "Linear CIs can leak outside [0, 1] (like 108% or \u22125% survival), whereas log-log bounds stay strictly inside [0, 1]." },
            { key: "b", text: "Log-log CIs ignore censored subjects to make the band narrower." },
            { key: "c", text: "They turn the Kaplan-Meier curve into a straight line." }
          ],
          correctKey: "a",
          narrowHint: "Can a survival probability ever exceed 100% or fall below 0%?",
          devilsAdvocate: "Why do tick marks for right-censored mice matter to a peer reviewer reading the curve?"
        };
      }
      return {
        id: "q_unc_ci",
        subskill: "uncertainty",
        prompt: "If a 95% confidence interval for the mean difference spans \u22122 to +14 units (P = 0.12), what does that tell a careful reader?",
        options: [
          { key: "a", text: "The data are compatible with anything from a small decrease (\u22122), zero effect, to a substantial increase (+14)\u2014not proof of 'no effect'." },
          { key: "b", text: "It proves with 95% certainty that the treatment has zero effect." },
          { key: "c", text: "The experiment failed and must be discarded." }
        ],
        correctKey: "a",
        narrowHint: "Look at the upper bound (+14). Would a 14-unit effect be biologically meaningful if it were real?",
        devilsAdvocate: "How would you explain 'no statistically significant difference' without falsely claiming equivalence?"
      };
    }
    if (sub === "modeling") {
      if (a?.paradigm === "grouped") {
        return {
          id: "q_mod_twoway",
          subskill: "modeling",
          prompt: "Your mouse study has unequal group sizes because one animal left early. Why does Fieldglass use Type III sums of squares in Two-Way ANOVA?",
          options: [
            { key: "a", text: "So factor main effects are invariant to the order you list them in the table." },
            { key: "b", text: "So the missing animal is automatically imputed as zero." },
            { key: "c", text: "To reduce degrees of freedom and make P values smaller." }
          ],
          correctKey: "a",
          narrowHint: "In sequential (Type I) sums of squares, swapping Factor A and Factor B changes the F-statistics on unbalanced data.",
          devilsAdvocate: "If the A \xD7 B interaction P value is < 0.001, should you interpret main effects in isolation?"
        };
      }
      return {
        id: "q_mod_mult",
        subskill: "modeling",
        prompt: "If you compare 4 treatment groups (6 pairwise comparisons) using 6 unadjusted t-tests instead of Tukey HSD / ANOVA, what happens to your family-wise false-positive rate at \u03B1 = 0.05?",
        options: [
          { key: "a", text: "It inflates from 5% to roughly 26% (1 \u2212 0.95^6), increasing false discoveries." },
          { key: "b", text: "It stays fixed at exactly 5%." },
          { key: "c", text: "It shrinks below 1%." }
        ],
        correctKey: "a",
        narrowHint: "Calculate the chance of NO false positive across 6 independent tests: 0.95^6 \u2248 0.735.",
        devilsAdvocate: "When would Dunnett's test be preferred over Tukey HSD?"
      };
    }
    return {
      id: "q_vis_honesty",
      subskill: "visual",
      prompt: "Which change makes your figure clearest and most honest for BOTH scientific peers and lay audiences (Saloni Dattani's principles)?",
      options: [
        { key: "a", text: "Show raw points alongside uncertainty, label units explicitly, use colorblind-safe palettes with distinct shapes, and direct-label series." },
        { key: "b", text: "Hide individual points behind 3D bars with a truncated Y-axis to make the difference pop." },
        { key: "c", text: "Use red vs green without shape differences and rotate all axis labels 90 degrees." }
      ],
      correctKey: "a",
      narrowHint: "Think about what happens to red/green bars when printed in grayscale or viewed by a reader with deuteranopia.",
      devilsAdvocate: "Why should a bar chart always start at zero, whereas a dot/line plot can sometimes use a non-zero baseline?"
    };
  }
  function evaluateAnswer(state, question, selectedKey) {
    const isCorrect = selectedKey === question.correctKey;
    const sub = question.subskill;
    const next = {
      ...state,
      levels: { ...state.levels },
      streak: { ...state.streak },
      history: state.history.concat([{ questionId: question.id, subskill: sub, selectedKey, correct: isCorrect }])
    };
    let feedback;
    if (isCorrect) {
      next.streak[sub] = (next.streak[sub] || 0) + 1;
      next.attemptsOnCurrent = 0;
      if (next.streak[sub] >= 2 || next.levels[sub] < 2) {
        next.levels[sub] = Math.min(5, (next.levels[sub] || 0) + 1);
        next.streak[sub] = 0;
      }
      feedback = `Correct. ${question.devilsAdvocate}`;
      const lowest = SUBSKILLS.slice().sort((a, b) => (next.levels[a.id] || 0) - (next.levels[b.id] || 0))[0];
      next.currentSubskill = lowest.id;
    } else {
      next.streak[sub] = 0;
      next.attemptsOnCurrent = (next.attemptsOnCurrent || 0) + 1;
      if (next.attemptsOnCurrent >= 2) {
        const rightOpt = question.options.find((o) => o.key === question.correctKey);
        feedback = `Not quite \u2014 here is the key point: ${rightOpt.text} Let's revisit this concept later.`;
        next.attemptsOnCurrent = 0;
      } else {
        feedback = `Not quite. ${question.narrowHint}`;
      }
    }
    return { state: next, correct: isCorrect, feedback };
  }

  // src/ui/picker.js
  var EXPERIMENT_CARDS = [
    {
      paradigm: "column",
      example: "superplot",
      question: "Compare 2+ groups or SuperPlot?",
      examples: "Paired donors, ELISA, FACS, Western blot, nested cell imaging",
      svg: `<svg viewBox="0 0 120 68" aria-hidden="true">
      <line x1="14" y1="56" x2="108" y2="56" stroke="#94a3b8" stroke-width="1.2"/>
      <line x1="14" y1="10" x2="14" y2="56" stroke="#94a3b8" stroke-width="1.2"/>
      <g fill="#0072B2" opacity="0.38"><circle cx="34" cy="40" r="2.6"/><circle cx="38" cy="44" r="2.6"/><circle cx="30" cy="34" r="2.6"/><circle cx="42" cy="38" r="2.6"/><circle cx="35" cy="48" r="2.6"/></g>
      <circle cx="36" cy="40" r="5" fill="#0072B2" stroke="#122b47" stroke-width="1.4"/>
      <g fill="#D55E00" opacity="0.38"><circle cx="66" cy="24" r="2.6"/><circle cx="72" cy="28" r="2.6"/><circle cx="62" cy="18" r="2.6"/><circle cx="70" cy="22" r="2.6"/><circle cx="68" cy="30" r="2.6"/></g>
      <circle cx="68" cy="24" r="5" fill="#D55E00" stroke="#122b47" stroke-width="1.4"/>
      <g fill="#009E73" opacity="0.38"><circle cx="94" cy="16" r="2.6"/><circle cx="99" cy="14" r="2.6"/><circle cx="90" cy="20" r="2.6"/></g>
      <circle cx="95" cy="17" r="5" fill="#009E73" stroke="#122b47" stroke-width="1.4"/>
      <path d="M36 12 L36 9 L68 9 L68 12" fill="none" stroke="#334155" stroke-width="1"/>
    </svg>`
    },
    {
      paradigm: "xy",
      example: "dose-response",
      question: "Fit a dose\u2013response IC50 or kinetics curve?",
      examples: "4PL/5PL drug titration, enzyme kinetics, standard curve, linear",
      svg: `<svg viewBox="0 0 120 68" aria-hidden="true">
      <line x1="14" y1="56" x2="108" y2="56" stroke="#94a3b8" stroke-width="1.2"/>
      <line x1="14" y1="10" x2="14" y2="56" stroke="#94a3b8" stroke-width="1.2"/>
      <path d="M18 18 C42 18 46 50 104 50" fill="none" stroke="#0072B2" stroke-width="2.2"/>
      <path d="M18 18 C62 18 66 50 104 50" fill="none" stroke="#D55E00" stroke-width="2" stroke-dasharray="4 3"/>
      <line x1="50" y1="34" x2="50" y2="56" stroke="#0072B2" stroke-width="1" stroke-dasharray="2 2"/>
      <g fill="#0072B2"><circle cx="24" cy="18" r="2.5"/><circle cx="38" cy="21" r="2.5"/><circle cx="50" cy="34" r="2.5"/><circle cx="64" cy="46" r="2.5"/><circle cx="88" cy="50" r="2.5"/></g>
    </svg>`
    },
    {
      paradigm: "grouped",
      example: "grouped",
      question: "Track 2 factors or tumor growth over time?",
      examples: "Genotype \xD7 Treatment, tumor volume over days, 2-way ANOVA",
      svg: `<svg viewBox="0 0 120 68" aria-hidden="true">
      <line x1="14" y1="56" x2="108" y2="56" stroke="#94a3b8" stroke-width="1.2"/>
      <line x1="14" y1="10" x2="14" y2="56" stroke="#94a3b8" stroke-width="1.2"/>
      <polyline points="22,48 48,38 74,24 100,13" fill="none" stroke="#D55E00" stroke-width="2.2"/>
      <polyline points="22,49 48,46 74,43 100,41" fill="none" stroke="#0077BB" stroke-width="2.2" stroke-dasharray="5 3"/>
      <g fill="#D55E00"><circle cx="22" cy="48" r="3"/><circle cx="48" cy="38" r="3"/><circle cx="74" cy="24" r="3"/><circle cx="100" cy="13" r="3"/></g>
      <g fill="#0077BB"><rect x="19" y="46" width="6" height="6"/><rect x="45" y="43" width="6" height="6"/><rect x="71" y="40" width="6" height="6"/><rect x="97" y="38" width="6" height="6"/></g>
    </svg>`
    },
    {
      paradigm: "survival",
      example: "survival",
      question: "Compare survival curves with censoring?",
      examples: "Mouse Kaplan-Meier, remission, log-rank test, risk table",
      svg: `<svg viewBox="0 0 120 68" aria-hidden="true">
      <line x1="14" y1="56" x2="108" y2="56" stroke="#94a3b8" stroke-width="1.2"/>
      <line x1="14" y1="10" x2="14" y2="56" stroke="#94a3b8" stroke-width="1.2"/>
      <polyline points="14,14 40,14 40,22 68,22 68,30 100,30" fill="none" stroke="#0072B2" stroke-width="2.2"/>
      <polyline points="14,14 28,14 28,28 48,28 48,42 74,42 74,52 96,52" fill="none" stroke="#D55E00" stroke-width="2" stroke-dasharray="5 3"/>
      <line x1="56" y1="19" x2="56" y2="25" stroke="#0072B2" stroke-width="1.6"/>
      <line x1="86" y1="27" x2="86" y2="33" stroke="#0072B2" stroke-width="1.6"/>
    </svg>`
    },
    {
      paradigm: "contingency",
      example: "contingency",
      question: "Compare responder counts (2\xD72 or R\xD7C)?",
      examples: "Responder vs non-responder, Fisher's exact, chi-square, odds ratio",
      svg: `<svg viewBox="0 0 120 68" aria-hidden="true">
      <rect x="20" y="16" width="62" height="16" rx="2" fill="#0072B2"/>
      <rect x="83" y="16" width="21" height="16" rx="2" fill="#cbd5e1"/>
      <rect x="20" y="38" width="22" height="16" rx="2" fill="#0072B2"/>
      <rect x="43" y="38" width="61" height="16" rx="2" fill="#cbd5e1"/>
      <text x="51" y="27" font-size="9" font-weight="700" fill="#fff" text-anchor="middle">75%</text>
      <text x="73" y="49" font-size="9" font-weight="700" fill="#334155" text-anchor="middle">73%</text>
    </svg>`
    },
    {
      paradigm: "roc",
      example: "roc",
      question: "Evaluate a diagnostic biomarker ROC?",
      examples: "Sensitivity vs specificity, DeLong AUC, Youden cutoff",
      svg: `<svg viewBox="0 0 120 68" aria-hidden="true">
      <line x1="30" y1="56" x2="90" y2="56" stroke="#94a3b8" stroke-width="1.2"/>
      <line x1="30" y1="10" x2="30" y2="56" stroke="#94a3b8" stroke-width="1.2"/>
      <line x1="30" y1="56" x2="90" y2="10" stroke="#cbd5e1" stroke-width="1.2" stroke-dasharray="3 3"/>
      <path d="M30 56 L30 34 L38 22 L52 14 L90 10 L90 56 Z" fill="#0072B2" opacity="0.16"/>
      <polyline points="30,56 30,34 38,22 52,14 90,10" fill="none" stroke="#0072B2" stroke-width="2.2"/>
      <circle cx="38" cy="22" r="4" fill="#D55E00" stroke="#fff" stroke-width="1.3"/>
    </svg>`
    }
  ];

  // src/ui/tour.js
  var TOUR_STORAGE_KEY = "fieldglass_tour_seen_v1";
  var TOUR_STEPS = [
    {
      id: "paired-live-edit",
      badge: "Step 1 of 7 \xB7 Paired Donors",
      title: "Live data \u2194 publication figure",
      body: "Meet our mini cancer study (AURK-47). Each dot is one human donor before and after 48h treatment. Lines connect matched pairs; the right axis shows the mean change and 95% confidence interval.",
      highlight: "#figureCanvas",
      actionLabel: "Try live edit (D01: 65 \u2192 75)",
      enter(api) {
        api.openSheetByExample("paired");
        api.setAudience("peer");
        api.switchTab("figure");
      },
      action(api) {
        api.demoEditPaired();
      }
    },
    {
      id: "superplot",
      badge: "Step 2 of 7 \xB7 Anti-Pseudoreplication",
      title: "Stop pseudoreplication with SuperPlots",
      body: "108 cells were imaged across 3 independent experiments. Pooling all 108 cells as N inflates significance falsely. Fieldglass shows every cell softly in the background while running ANOVA + Tukey strictly on the N = 3 biological replicates.",
      highlight: "#plotTypeSelect",
      actionLabel: null,
      enter(api) {
        api.openSheetByExample("superplot");
        api.setAudience("peer");
        api.switchTab("figure");
      }
    },
    {
      id: "dose-response",
      badge: "Step 3 of 7 \xB7 Pharmacology 4PL",
      title: "IC50 curves & resistance fold-shift",
      body: "Comparing wild-type vs. T790M resistant mutant across 11 log-spaced concentrations. Potency is fitted in log\u2081\u2080 space so IC50 confidence bounds are strictly positive and properly asymmetric, with an Extra SS F-test quantifying the 14.3\xD7 shift.",
      highlight: "#methodSelect",
      actionLabel: null,
      enter(api) {
        api.openSheetByExample("dose-response");
        api.setAudience("peer");
        api.switchTab("figure");
      }
    },
    {
      id: "exclusion",
      badge: "Step 4 of 7 \xB7 Honest Sensitivity",
      title: "Non-destructive outlier exclusion",
      body: "Never delete data silently. Click \u2298 on any row to strike it through, ghost it on the plot, and see the live delta strip track how the effect size and P value move \u2014 including an alert if P crosses 0.05.",
      highlight: "#exclusionBar",
      actionLabel: "Toggle demo exclusion",
      enter(api) {
        api.openSheetByExample("superplot");
        api.setAudience("peer");
        api.switchTab("figure");
        api.ensureDemoExclusion(true);
      },
      action(api) {
        api.toggleDemoExclusion();
      }
    },
    {
      id: "scicomm",
      badge: "Step 5 of 7 \xB7 Dual-Audience SciComm",
      title: "One math engine \u2192 Peer & lay audiences",
      body: "Here is Kaplan-Meier survival with Greenwood log-log 95% CIs (guaranteed inside [0, 1]), censoring ticks, and an aligned number-at-risk table. Flipping to SciComm adds an active-claim headline, reading guide, and plain-language footer without altering a single number.",
      highlight: "#audSciComm",
      actionLabel: "Toggle Peer \u2194 SciComm",
      enter(api) {
        api.ensureDemoExclusion(false);
        api.openSheetByExample("survival");
        api.setAudience("scicomm");
        api.switchTab("figure");
      },
      action(api) {
        api.toggleAudience();
      }
    },
    {
      id: "socratic-cvd",
      badge: "Step 6 of 7 \xB7 Reviewer #2 Armor",
      title: "Socratic Reviewer & color-vision audit",
      body: "Test your statistical reasoning on your actual dataset with our Jane Street\u2013style Socratic Reviewer (live 0\u20135 mastery map), or open the 4-Up Machado (2009) CVD audit to verify your chart stays legible under deuteranopia, protanopia, and grayscale.",
      highlight: "#tabSocratic",
      actionLabel: "Open 4-Up CVD Audit",
      enter(api) {
        api.setAudience("peer");
        api.switchTab("socratic");
      },
      action(api) {
        api.openCvdAudit();
      }
    },
    {
      id: "layout-export",
      badge: "Step 7 of 7 \xB7 Publication & Agents",
      title: "Multi-panel Nature figure & zero lock-in",
      body: "Combine live sheets into a Nature 183 mm multi-panel figure with synchronized labels (a, b, c). Export ID-free SVG/PNG, runnable R & Python scripts, GraphPad Prism .pzfx, standalone offline Fieldglass.html, or connect AI agents via CLI & stdio MCP.",
      highlight: "#layoutBtn",
      actionLabel: "Open Figure Composer",
      enter(api) {
        api.switchTab("figure");
      },
      action(api) {
        api.openLayoutComposer();
      }
    }
  ];
  function createTourController(api, { doc = globalThis.document, storage = globalThis.localStorage } = {}) {
    let index = -1;
    let active = false;
    let lastHighlighted = null;
    function clearHighlight() {
      if (lastHighlighted) {
        lastHighlighted.classList?.remove("tour-highlight");
        lastHighlighted = null;
      }
    }
    function applyHighlight(selector) {
      clearHighlight();
      if (!selector || !doc?.querySelector) return;
      const el = doc.querySelector(selector);
      if (el && !el.hidden) {
        el.classList?.add("tour-highlight");
        lastHighlighted = el;
      }
    }
    function markSeen() {
      try {
        storage?.setItem(TOUR_STORAGE_KEY, "1");
      } catch {
      }
    }
    function renderCard() {
      const card = doc?.getElementById("tourCard");
      if (!card) return;
      if (!active || index < 0 || index >= TOUR_STEPS.length) {
        card.hidden = true;
        clearHighlight();
        return;
      }
      const step = TOUR_STEPS[index];
      card.hidden = false;
      doc.getElementById("tourBadge").textContent = step.badge;
      doc.getElementById("tourTitle").textContent = step.title;
      doc.getElementById("tourBody").textContent = step.body;
      const actionBtn = doc.getElementById("tourActionBtn");
      if (step.actionLabel && step.action) {
        actionBtn.hidden = false;
        actionBtn.textContent = step.actionLabel;
        actionBtn.onclick = () => step.action(api);
      } else {
        actionBtn.hidden = true;
        actionBtn.onclick = null;
      }
      const dots = doc.getElementById("tourDots");
      dots.replaceChildren();
      TOUR_STEPS.forEach((s, i) => {
        const d = doc.createElement("button");
        d.type = "button";
        d.className = "tour-dot";
        d.setAttribute("aria-label", `Go to step ${i + 1}: ${s.title}`);
        d.setAttribute("aria-current", i === index ? "step" : "false");
        d.onclick = () => goTo(i);
        dots.append(d);
      });
      const prevBtn = doc.getElementById("tourPrevBtn");
      const nextBtn = doc.getElementById("tourNextBtn");
      prevBtn.disabled = index === 0;
      nextBtn.textContent = index === TOUR_STEPS.length - 1 ? "Finish tour" : "Next \u2192";
      applyHighlight(step.highlight);
    }
    function goTo(nextIdx) {
      if (nextIdx < 0) return;
      if (nextIdx >= TOUR_STEPS.length) {
        stop();
        return;
      }
      active = true;
      index = nextIdx;
      const step = TOUR_STEPS[index];
      api.closeModals?.();
      step.enter?.(api);
      renderCard();
    }
    function start(startIdx = 0) {
      markSeen();
      const banner = doc?.getElementById("tourWelcome");
      if (banner) banner.hidden = true;
      goTo(startIdx);
    }
    function stop() {
      active = false;
      index = -1;
      clearHighlight();
      api.closeModals?.();
      api.ensureDemoExclusion?.(false);
      renderCard();
      markSeen();
    }
    function next() {
      if (!active) return start(0);
      goTo(index + 1);
    }
    function prev() {
      if (!active || index <= 0) return;
      goTo(index - 1);
    }
    function shouldShowWelcome() {
      try {
        return !storage?.getItem(TOUR_STORAGE_KEY);
      } catch {
        return false;
      }
    }
    return {
      start,
      stop,
      next,
      prev,
      goTo,
      shouldShowWelcome,
      getState: () => ({ active, index, total: TOUR_STEPS.length, stepId: TOUR_STEPS[index]?.id || null })
    };
  }

  // ui.js
  var DRAFT_KEY = "fieldglass_studio_v2_draft";
  var $ = (id) => document.getElementById(id);
  var setText = (id, v) => {
    const el = $(id);
    if (el) el.textContent = v;
  };
  var workbook = createDefaultWorkbook();
  var past = [];
  var future = [];
  var activeTab = "figure";
  var codeKind = "publicText";
  var lastEval = null;
  var lastRenderedSvg = null;
  var lastSavedJson = JSON.stringify(workbook);
  var tutorState = createTutorState();
  var lastSensitivity = null;
  var lastSocraticFeedback = null;
  var pendingImport = null;
  var draftTimer = null;
  function activeSheet() {
    return workbook.sheets.find((s) => s.id === workbook.activeSheetId) || workbook.sheets[0];
  }
  function notify(msg) {
    const bar = $("statusBar");
    bar.textContent = msg;
    bar.hidden = !msg;
    if (msg) {
      clearTimeout(notify._t);
      notify._t = setTimeout(() => {
        bar.hidden = true;
      }, 4500);
    }
  }
  function checkpoint() {
    past.push(structuredClone(workbook));
    if (past.length > 35) past.shift();
    future.length = 0;
    scheduleDraft();
  }
  function scheduleDraft() {
    clearTimeout(draftTimer);
    draftTimer = setTimeout(() => {
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify(workbook));
        setText("saveState", "Draft saved locally");
      } catch {
      }
    }, 450);
  }
  function undo() {
    if (!past.length) return;
    future.push(structuredClone(workbook));
    workbook = past.pop();
    lastSensitivity = null;
    renderAll();
    notify("Undid last change.");
  }
  function redo() {
    if (!future.length) return;
    past.push(structuredClone(workbook));
    workbook = future.pop();
    lastSensitivity = null;
    renderAll();
    notify("Redid change.");
  }
  try {
    const savedDraft = localStorage.getItem(DRAFT_KEY);
    if (savedDraft && savedDraft !== lastSavedJson) {
      const parsed = parseWorkbook(savedDraft);
      if (parsed?.sheets?.length) {
        $("draftBanner").hidden = false;
        $("restoreDraftBtn").onclick = () => {
          checkpoint();
          workbook = parsed;
          $("draftBanner").hidden = true;
          renderAll();
          notify("Restored local workbook draft.");
        };
        $("dismissDraftBtn").onclick = () => {
          localStorage.removeItem(DRAFT_KEY);
          $("draftBanner").hidden = true;
        };
      }
    }
  } catch {
  }
  function renderSheetTabs() {
    const nav = $("sheetTabs");
    nav.replaceChildren();
    for (const s of workbook.sheets) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sheet-tab";
      btn.textContent = s.name || s.title || "Sheet";
      btn.setAttribute("aria-current", s.id === workbook.activeSheetId ? "true" : "false");
      btn.onclick = () => {
        workbook.activeSheetId = s.id;
        lastSensitivity = null;
        lastSocraticFeedback = null;
        tutorState.activeQuestion = null;
        renderAll();
      };
      nav.append(btn);
    }
  }
  function toggleExclude(key) {
    checkpoint();
    const s = activeSheet();
    const idx = s.excludedKeys.indexOf(key);
    if (idx >= 0) s.excludedKeys.splice(idx, 1);
    else s.excludedKeys.push(key);
    renderResults();
    renderGrid();
  }
  function renderExclusionBar(s, ev) {
    const bar = $("exclusionBar");
    const count = (ev.excludedIndices || []).length;
    if (!count) {
      bar.hidden = true;
      return;
    }
    bar.hidden = false;
    bar.replaceChildren();
    const span = document.createElement("span");
    let deltaText = "";
    if (s.paradigm === "column" && ev.analysis?.difference !== void 0) {
      const allEv = evaluateSheet({ ...s, excludedKeys: [] });
      if (allEv.analysis?.difference !== void 0) {
        const crossed = allEv.analysis.p >= 0.05 !== ev.analysis.p >= 0.05;
        deltaText = ` \xB7 Effect ${fmtNum(allEv.analysis.difference, 3)} \u2192 ${fmtNum(ev.analysis.difference, 3)} \xB7 ${fmtP2(allEv.analysis.p)}${crossed ? " (crossed 0.05)" : ""}`;
      }
    }
    span.textContent = `${count} reading${count > 1 ? "s" : ""} excluded (non-destructive)${deltaText}`;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "small-btn";
    btn.textContent = "Restore all";
    btn.onclick = () => {
      checkpoint();
      s.excludedKeys = [];
      renderGrid();
      renderResults();
    };
    bar.append(span, btn);
  }
  function makeCellInput(val, isNum, onCommit, ariaLabel) {
    const inp = document.createElement("input");
    inp.type = "text";
    inp.value = val ?? "";
    inp.spellcheck = false;
    if (isNum) {
      inp.className = "num";
      inp.inputMode = "decimal";
    }
    inp.setAttribute("aria-label", ariaLabel);
    let first = true;
    inp.onfocus = () => {
      first = true;
    };
    inp.oninput = () => {
      if (first) {
        checkpoint();
        first = false;
      }
      onCommit(inp.value);
      renderResults();
    };
    inp.onkeydown = (e) => {
      const td = inp.closest("td");
      const tr = inp.closest("tr");
      const tbody = tr?.parentElement;
      if (!td || !tr || !tbody) return;
      const ci = td.cellIndex;
      const ri = tr.sectionRowIndex;
      if (e.key === "ArrowDown" || e.key === "Enter") {
        e.preventDefault();
        tbody.rows[ri + 1]?.cells[ci]?.querySelector("input")?.focus();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        tbody.rows[ri - 1]?.cells[ci]?.querySelector("input")?.focus();
      }
    };
    return inp;
  }
  function renderGrid() {
    const s = activeSheet();
    const tbl = $("dataGrid");
    tbl.replaceChildren();
    const thead = tbl.createTHead();
    const hRow = thead.insertRow();
    const tbody = tbl.createTBody();
    const meta = $("metaStrip");
    meta.replaceChildren();
    const badge = document.createElement("span");
    badge.className = "pill";
    badge.textContent = s.paradigm.toUpperCase();
    meta.append(badge);
    if (s.unit) {
      const u = document.createElement("span");
      u.textContent = `Units: ${s.unit}`;
      meta.append(u);
    }
    const addHeader = (cols) => {
      hRow.insertCell().textContent = "#";
      hRow.cells[0].tagName;
      hRow.replaceChildren();
      ["#", ...cols, ""].forEach((c) => {
        const th = document.createElement("th");
        if (typeof c === "string") th.textContent = c;
        else {
          th.textContent = c.label;
          if (c.role) {
            const rc = document.createElement("span");
            rc.className = "role-chip";
            rc.textContent = c.role;
            th.append(rc);
          }
        }
        hRow.append(th);
      });
    };
    if (s.paradigm === "column") {
      const rows = s.data.rows || [];
      const hasBio = Boolean(s.config.superPlot || rows.some((r) => r.length >= 4 && r[3]));
      const cols = hasBio ? [{ label: "Unit ID", role: "ID" }, { label: "Group", role: "Factor" }, { label: `Value`, role: s.unit || "#" }, { label: "Bio Rep", role: "N" }] : [{ label: "Unit ID", role: "ID" }, { label: "Group", role: "Factor" }, { label: `Value`, role: s.unit || "#" }];
      addHeader(cols);
      const exclSet = new Set(s.excludedKeys || []);
      const rowCount = document.createElement("span");
      rowCount.textContent = `${rows.length} rows`;
      meta.append(rowCount);
      const pLbl = document.createElement("label");
      pLbl.className = "check-row";
      pLbl.style.marginLeft = "auto";
      const pChk = document.createElement("input");
      pChk.type = "checkbox";
      pChk.checked = Boolean(s.config.paired);
      pChk.onchange = () => {
        checkpoint();
        s.config.paired = pChk.checked;
        s.config.method = pChk.checked ? "paired" : "welch";
        renderAll();
      };
      pLbl.append(pChk, "Paired");
      meta.append(pLbl);
      rows.forEach((r, i) => {
        const tr = tbody.insertRow();
        const key = `${r[0]}|${r[1]}|${i}`;
        const isEx = exclSet.has(key) || exclSet.has(`${r[0]}|${r[1]}`);
        tr.dataset.unit = r[0];
        if (isEx) tr.classList.add("excluded");
        const numCell = tr.insertCell();
        numCell.className = "row-num";
        numCell.textContent = String(i + 1);
        const nCols = hasBio ? 4 : 3;
        for (let c = 0; c < nCols; c++) {
          const td = tr.insertCell();
          td.append(
            makeCellInput(
              r[c] ?? "",
              c === 2,
              (val) => {
                rows[i][c] = val;
              },
              `Row ${i + 1} col ${c + 1}`
            )
          );
        }
        const act = tr.insertCell();
        act.className = "row-act";
        const exBtn = document.createElement("button");
        exBtn.type = "button";
        exBtn.title = isEx ? "Include reading" : "Exclude reading (non-destructive)";
        exBtn.textContent = isEx ? "\u21BA" : "\u2298";
        exBtn.onclick = () => toggleExclude(key);
        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.title = "Delete row";
        delBtn.textContent = "\xD7";
        delBtn.onclick = () => {
          checkpoint();
          rows.splice(i, 1);
          renderAll();
        };
        act.append(exBtn, delBtn);
      });
    } else if (s.paradigm === "xy") {
      addHeader([{ label: "Series", role: "Curve" }, { label: s.xLabel || "X", role: "X" }, { label: s.unit || "Y", role: "Y" }]);
      const flat = [];
      (s.data.series || []).forEach((ser) => {
        (ser.points || []).forEach((pt, idx) => flat.push({ ser, pt, idx }));
      });
      meta.append(`${s.data.series.length} series \xB7 ${flat.length} points`);
      flat.forEach(({ ser, pt, idx }, rowI) => {
        const tr = tbody.insertRow();
        const key = `${ser.name}|${idx}`;
        if (s.excludedKeys.includes(key)) tr.classList.add("excluded");
        const nc = tr.insertCell();
        nc.className = "row-num";
        nc.textContent = String(rowI + 1);
        tr.insertCell().append(makeCellInput(ser.name, false, (v) => {
          ser.name = v;
        }, "Series"));
        tr.insertCell().append(makeCellInput(String(pt.x), true, (v) => {
          pt.x = Number(v);
        }, "X"));
        tr.insertCell().append(makeCellInput(String(pt.y), true, (v) => {
          pt.y = Number(v);
        }, "Y"));
        const act = tr.insertCell();
        act.className = "row-act";
        const exBtn = document.createElement("button");
        exBtn.type = "button";
        exBtn.textContent = s.excludedKeys.includes(key) ? "\u21BA" : "\u2298";
        exBtn.title = "Exclude/include point";
        exBtn.onclick = () => toggleExclude(key);
        act.append(exBtn);
      });
    } else if (s.paradigm === "grouped") {
      addHeader([{ label: "Factor A", role: "Arm" }, { label: "Factor B", role: "Time" }, { label: s.unit || "Value", role: "#" }]);
      const rows = s.data.rows || [];
      meta.append(`${rows.length} observations`);
      rows.forEach((r, i) => {
        const tr = tbody.insertRow();
        const nc = tr.insertCell();
        nc.className = "row-num";
        nc.textContent = String(i + 1);
        tr.insertCell().append(makeCellInput(r.row, false, (v) => {
          r.row = v;
        }, "Factor A"));
        tr.insertCell().append(makeCellInput(r.col, false, (v) => {
          r.col = v;
        }, "Factor B"));
        tr.insertCell().append(makeCellInput(String(r.value), true, (v) => {
          r.value = Number(v);
        }, "Value"));
        const act = tr.insertCell();
        act.className = "row-act";
        const del = document.createElement("button");
        del.type = "button";
        del.textContent = "\xD7";
        del.onclick = () => {
          checkpoint();
          rows.splice(i, 1);
          renderAll();
        };
        act.append(del);
      });
    } else if (s.paradigm === "survival") {
      addHeader([{ label: "Group", role: "Arm" }, { label: `Time (${s.xUnit || "d"})`, role: "T" }, { label: "Event (1/0)", role: "Status" }]);
      const rows = s.data.rows || [];
      meta.append(`${rows.length} subjects (1=event, 0=censored)`);
      rows.forEach((r, i) => {
        const tr = tbody.insertRow();
        const nc = tr.insertCell();
        nc.className = "row-num";
        nc.textContent = String(i + 1);
        tr.insertCell().append(makeCellInput(r.group, false, (v) => {
          r.group = v;
        }, "Group"));
        tr.insertCell().append(makeCellInput(String(r.time), true, (v) => {
          r.time = Number(v);
        }, "Time"));
        tr.insertCell().append(makeCellInput(String(r.event), true, (v) => {
          r.event = Number(v) ? 1 : 0;
        }, "Event"));
        const act = tr.insertCell();
        act.className = "row-act";
        const del = document.createElement("button");
        del.type = "button";
        del.textContent = "\xD7";
        del.onclick = () => {
          checkpoint();
          rows.splice(i, 1);
          renderAll();
        };
        act.append(del);
      });
    } else if (s.paradigm === "contingency") {
      const { rowLabels, colLabels, matrix } = s.data;
      addHeader([{ label: "Row Group", role: "Factor" }, ...colLabels.map((c) => ({ label: c, role: "Count" }))]);
      meta.append(`${rowLabels.length}\xD7${colLabels.length} counts table`);
      matrix.forEach((row, i) => {
        const tr = tbody.insertRow();
        const nc = tr.insertCell();
        nc.className = "row-num";
        nc.textContent = String(i + 1);
        tr.insertCell().append(makeCellInput(rowLabels[i], false, (v) => {
          rowLabels[i] = v;
        }, "Row label"));
        row.forEach((val, j) => {
          tr.insertCell().append(makeCellInput(String(val), true, (v) => {
            matrix[i][j] = Math.max(0, Math.round(Number(v) || 0));
          }, "Count"));
        });
        tr.insertCell().className = "row-act";
      });
    } else if (s.paradigm === "roc") {
      addHeader([{ label: "Cohort", role: "Class" }, { label: s.unit || "Score", role: "#" }]);
      const combined = [
        ...(s.data.controls || []).map((v, i) => ({ group: "Control", arr: s.data.controls, i, v })),
        ...(s.data.cases || []).map((v, i) => ({ group: "Case", arr: s.data.cases, i, v }))
      ];
      meta.append(`${s.data.controls.length} controls \xB7 ${s.data.cases.length} cases`);
      combined.forEach((item, idx) => {
        const tr = tbody.insertRow();
        const nc = tr.insertCell();
        nc.className = "row-num";
        nc.textContent = String(idx + 1);
        tr.insertCell().textContent = item.group;
        tr.cells[1].style.padding = "5px 8px";
        tr.insertCell().append(makeCellInput(String(item.v), true, (v) => {
          item.arr[item.i] = Number(v);
        }, "Score"));
        tr.insertCell().className = "row-act";
      });
    }
  }
  function populateQuickControls(s) {
    const pt = $("plotTypeSelect");
    const ms = $("methodSelect");
    const qa = $("quickActionBtn");
    pt.replaceChildren();
    ms.replaceChildren();
    qa.hidden = true;
    const addOpts = (sel, items, val) => {
      for (const [k, label] of items) {
        const o = document.createElement("option");
        o.value = k;
        o.textContent = label;
        o.selected = k === val;
        sel.append(o);
      }
    };
    if (s.paradigm === "column") {
      addOpts(pt, [["estimation", "Estimation"], ["dots", "Dots + CI"], ["raincloud", "Raincloud"], ["superplot", "SuperPlot"], ["bar", "Bar + Dots"]], s.style.plotType);
      addOpts(ms, [
        ["auto", "Auto (Welch/Paired)"],
        ["welch", "Welch's t"],
        ["paired", "Paired t"],
        ["student", "Student's t"],
        ["mann-whitney", "Mann-Whitney U"],
        ["wilcoxon", "Wilcoxon signed-rank"],
        ["anova", "1-Way ANOVA (Tukey)"],
        ["welch-anova", "Welch ANOVA (G-H)"],
        ["kruskal-wallis", "Kruskal-Wallis (Dunn)"]
      ], s.config.method || "auto");
      qa.hidden = false;
      qa.textContent = "Swap direction";
      qa.onclick = () => {
        checkpoint();
        s.config.reverse = !s.config.reverse;
        renderResults();
      };
    } else if (s.paradigm === "xy") {
      addOpts(pt, [["curve", "Curve + CI"], ["ba", "Bland-Altman"]], s.config.blandAltman ? "ba" : "curve");
      addOpts(ms, [
        ["4pl-inhibitor", "4PL Inhibitor (IC50)"],
        ["4pl-agonist", "4PL Agonist (EC50)"],
        ["5pl", "5PL Asymmetric"],
        ["michaelis-menten", "Michaelis-Menten"],
        ["exp-decay", "Exp. Decay (t\xBD)"],
        ["exp-assoc", "One-Phase Assoc."],
        ["linear", "Linear Regression"]
      ], s.config.model || "4pl-inhibitor");
      qa.hidden = false;
      qa.textContent = s.xLog ? "Linear X" : "Log10 X";
      qa.onclick = () => {
        checkpoint();
        s.xLog = !s.xLog;
        renderResults();
        populateQuickControls(s);
      };
    } else if (s.paradigm === "grouped") {
      addOpts(pt, [["trajectory", "Trajectory"]], "trajectory");
      addOpts(ms, [["two-way-anova", "Two-Way ANOVA (III)"]], "two-way-anova");
    } else if (s.paradigm === "survival") {
      addOpts(pt, [["km", "Kaplan-Meier"]], "km");
      addOpts(ms, [["log-rank", "Log-rank (Mantel-Cox)"]], "log-rank");
      qa.hidden = false;
      qa.textContent = s.style.showRiskTable === false ? "Show risk table" : "Hide risk table";
      qa.onclick = () => {
        checkpoint();
        s.style.showRiskTable = s.style.showRiskTable === false;
        renderResults();
        populateQuickControls(s);
      };
    } else if (s.paradigm === "contingency") {
      addOpts(pt, [["stacked", "100% Stacked Bars"]], "stacked");
      addOpts(ms, [["fisher", "Fisher's Exact / \u03C7\xB2"]], "fisher");
    } else {
      addOpts(pt, [["roc", "ROC Curve"]], "roc");
      addOpts(ms, [["delong", "DeLong AUC CI"]], "delong");
      qa.hidden = false;
      qa.textContent = s.config.higherIsCase === false ? "Higher = Case" : "Lower = Case";
      qa.onclick = () => {
        checkpoint();
        s.config.higherIsCase = s.config.higherIsCase === false;
        renderResults();
        populateQuickControls(s);
      };
    }
    pt.onchange = () => {
      checkpoint();
      if (s.paradigm === "xy") {
        s.config.blandAltman = pt.value === "ba";
      } else {
        s.style.plotType = pt.value;
      }
      renderResults();
    };
    ms.onchange = () => {
      checkpoint();
      if (s.paradigm === "xy") s.config.model = ms.value;
      else s.config.method = ms.value;
      lastSensitivity = null;
      renderResults();
    };
  }
  function renderVerdict(s, ev) {
    const vs = $("verdictStrip");
    vs.replaceChildren();
    const main = document.createElement("div");
    main.className = "verdict-main";
    const strong = document.createElement("strong");
    const sub = document.createElement("span");
    sub.className = "verdict-sub";
    const a = ev.analysis;
    if (!a) {
      strong.textContent = "Showing raw data \u2014 awaiting complete input";
      sub.textContent = ev.error || "Add at least two observations per group.";
    } else if (a.paradigm === "column" && a.groups.length === 2) {
      const unit = (s.unit || "").trim() === "%" ? "percentage points" : (s.unit || "").trim();
      strong.textContent = `${fmtNum(a.difference)} ${unit}`.trim();
      sub.textContent = `${a.groups[1].name} \u2212 ${a.groups[0].name} \xB7 95% CI ${fmtNum(a.low)} to ${fmtNum(a.high)} \xB7 ${fmtP2(a.p)}`;
    } else if (a.paradigm === "column") {
      strong.textContent = `${a.method === "kruskal-wallis" ? `H = ${fmtNum(a.H)}` : `F(${a.df1}, ${fmtNum(a.df2, 3)}) = ${fmtNum(a.F, 3)}`} \xB7 ${fmtP2(a.p)}`;
      sub.textContent = `${ev.recommendation.chosenName} \xB7 ${a.groups.length} groups`;
    } else if (a.paradigm === "xy") {
      if (a.curveComparison) {
        strong.textContent = `IC50 shift: ${fmtNum(a.curveComparison.foldShift, 3)}\xD7 (${fmtP2(a.curveComparison.p)})`;
        sub.textContent = `${a.fits[0]?.name} IC50 = ${fmtNum(a.fits[0]?.derived?.ic50, 3)} vs ${a.fits[1]?.name} = ${fmtNum(a.fits[1]?.derived?.ic50, 3)}`;
      } else {
        const f0 = a.fits[0];
        strong.textContent = f0?.derived?.ic50 ? `IC50 = ${fmtNum(f0.derived.ic50, 3)}` : `R\xB2 = ${f0?.r2?.toFixed(3) ?? "\u2014"}`;
        sub.textContent = ev.recommendation.chosenName;
      }
    } else if (a.paradigm === "grouped") {
      strong.textContent = `Interaction F(${a.effects.interaction.df},${a.effects.residual.df}) = ${fmtNum(a.effects.interaction.F, 3)} \xB7 ${fmtP2(a.effects.interaction.p)}`;
      sub.textContent = "Two-way ANOVA (Type III unweighted cell-means SS)";
    } else if (a.paradigm === "survival") {
      strong.textContent = `Log-rank ${fmtP2(a.logRank?.p)}${a.hazardRatio ? ` \xB7 HR = ${fmtNum(a.hazardRatio.hr, 2)}` : ""}`;
      sub.textContent = a.groups.map((g) => `${g.name}: median ${g.medianSurvival ?? "NR"}`).join(" \xB7 ");
    } else if (a.paradigm === "contingency") {
      strong.textContent = a.oddsRatio ? `Odds Ratio = ${fmtNum(a.oddsRatio.estimate, 2)} \xB7 ${fmtP2(a.fisher.p)}` : `\u03C7\xB2(${a.chiSquare.df}) = ${fmtNum(a.chiSquare.chi2, 2)} \xB7 ${fmtP2(a.chiSquare.p)}`;
      sub.textContent = `N = ${a.grandTotal} total counts`;
    } else {
      strong.textContent = `AUC = ${a.auc.toFixed(3)} (95% CI ${a.ciLow.toFixed(3)}\u2013${a.ciHigh.toFixed(3)})`;
      sub.textContent = `${fmtP2(a.p)} vs 0.50 \xB7 Optimal cutoff ${fmtNum(a.youden.threshold, 3)}`;
    }
    main.append(strong, sub);
    const pills = document.createElement("div");
    pills.className = "verdict-pills";
    const mPill = document.createElement("span");
    mPill.className = "pill pill-ok";
    mPill.textContent = ev.recommendation.chosenName;
    pills.append(mPill);
    const warns = ev.findings.filter((f) => f.level === "warn");
    if (warns.length) {
      const wBtn = document.createElement("button");
      wBtn.type = "button";
      wBtn.className = "pill pill-warn";
      wBtn.textContent = `${warns.length} check${warns.length > 1 ? "s" : ""} \u2192`;
      wBtn.onclick = () => switchTab("analysis");
      pills.append(wBtn);
    }
    vs.append(main, pills);
  }
  function renderAnalysisTab(s, ev) {
    const mc = $("methodCard");
    mc.replaceChildren();
    const kicker = document.createElement("div");
    kicker.className = "kicker";
    kicker.textContent = "METHOD RECOMMENDATION";
    const h3 = document.createElement("h3");
    h3.textContent = ev.recommendation.chosenName;
    const p = document.createElement("p");
    p.textContent = ev.recommendation.rationale;
    mc.append(kicker, h3, p);
    if (ev.recommendation.alternativeTest && s.paradigm === "column" && ev.analysis?.groups?.length === 2) {
      const row = document.createElement("div");
      row.style.marginTop = "6px";
      const cmpBtn = document.createElement("button");
      cmpBtn.type = "button";
      cmpBtn.className = "small-btn";
      cmpBtn.textContent = ev.recommendation.alternativeLabel || "Compare alternative test";
      cmpBtn.onclick = () => {
        lastSensitivity = sensitivityComparison(
          s.data.rows,
          { paired: s.config.paired, repeats: s.config.repeats, reverse: s.config.reverse, superPlot: s.config.superPlot, excludedIndices: ev.excludedIndices },
          ev.recommendation.alternativeTest
        );
        renderAnalysisTab(s, ev);
      };
      row.append(cmpBtn);
      mc.append(row);
    }
    if (lastSensitivity) {
      const sb = document.createElement("div");
      sb.className = "sensitivity-box";
      if (lastSensitivity.error) {
        sb.textContent = `Sensitivity check (${lastSensitivity.method}): ${lastSensitivity.error}`;
      } else {
        const agree = lastSensitivity.p < 0.05 === ev.analysis.p < 0.05;
        sb.innerHTML = `<strong>Side-by-side (${lastSensitivity.method}):</strong> est = ${fmtNum(lastSensitivity.difference)}, ${fmtP2(lastSensitivity.p)}. ${agree ? "\u2713 Agrees with primary test conclusion." : "\u26A0 Differs across 0.05 \u2014 report both transparently."}`;
      }
      mc.append(sb);
    }
    const fl = $("findingsList");
    fl.replaceChildren();
    for (const f of ev.findings) {
      const card = document.createElement("div");
      card.className = `finding ${f.level}`;
      const body = document.createElement("div");
      body.innerHTML = `<strong>${f.title}</strong><br/><span>${f.detail}</span>`;
      card.append(body);
      if (f.fixLabel && f.fixPatch) {
        const fixBtn = document.createElement("button");
        fixBtn.type = "button";
        fixBtn.className = "small-btn";
        fixBtn.textContent = f.fixLabel;
        fixBtn.onclick = () => {
          checkpoint();
          if (f.fixPatch.config) Object.assign(s.config, f.fixPatch.config);
          if (f.fixPatch.style) Object.assign(s.style, f.fixPatch.style);
          renderAll();
          notify(`Applied: ${f.fixLabel}`);
        };
        card.append(fixBtn);
      }
      fl.append(card);
    }
    const st = $("statsTables");
    st.replaceChildren();
    const a = ev.analysis;
    if (!a) return;
    const tbl = document.createElement("table");
    const head = tbl.createTHead().insertRow();
    const tb = tbl.createTBody();
    if (a.paradigm === "column") {
      ["Group", "N", "Mean", "SD", "Median", "95% CI"].forEach((h2) => {
        const th = document.createElement("th");
        th.textContent = h2;
        head.append(th);
      });
      for (const g of a.groups) {
        const tr = tb.insertRow();
        [g.name, g.points.length, fmtNum(g.mean), fmtNum(g.desc?.sd), fmtNum(g.desc?.median), `${fmtNum(g.desc?.ci95Low)}\u2013${fmtNum(g.desc?.ci95High)}`].forEach((v) => {
          tr.insertCell().textContent = String(v);
        });
      }
      st.append(tbl);
      if (a.comparisons?.length) {
        const ct = document.createElement("table");
        const ch = ct.createTHead().insertRow();
        ["Comparison", "Diff", "Adj. P", "Sig?"].forEach((h2) => {
          const th = document.createElement("th");
          th.textContent = h2;
          ch.append(th);
        });
        const cb = ct.createTBody();
        for (const c of a.comparisons) {
          const tr = cb.insertRow();
          [`${c.groupB} vs ${c.groupA}`, fmtNum(c.difference), fmtP2(c.p), c.significant ? "Yes" : "No"].forEach((v) => {
            tr.insertCell().textContent = String(v);
          });
        }
        st.append(ct);
      }
    } else if (a.paradigm === "xy") {
      ["Series", "Model", "Potency / Key Param", "95% CI", "R\xB2"].forEach((h2) => {
        const th = document.createElement("th");
        th.textContent = h2;
        head.append(th);
      });
      for (const f of a.fits || []) {
        const tr = tb.insertRow();
        const key = f.derived?.ic50 ? `IC50 = ${fmtNum(f.derived.ic50, 3)}` : f.derived?.km ? `Km = ${fmtNum(f.derived.km, 3)}` : f.derived?.halfLife ? `t\xBD = ${fmtNum(f.derived.halfLife, 3)}` : `slope = ${fmtNum(f.derived?.slope, 3)}`;
        const ci = f.derived?.ic50Low ? `${fmtNum(f.derived.ic50Low, 3)}\u2013${fmtNum(f.derived.ic50High, 3)}` : "\u2014";
        [f.name, f.modelId, key, ci, f.r2?.toFixed(3) ?? "\u2014"].forEach((v) => {
          tr.insertCell().textContent = String(v);
        });
      }
      st.append(tbl);
    } else if (a.paradigm === "grouped") {
      ["Effect", "F", "df", "P", "% Variation"].forEach((h2) => {
        const th = document.createElement("th");
        th.textContent = h2;
        head.append(th);
      });
      for (const [label, e] of [["Row factor", a.effects.row], ["Column factor", a.effects.col], ["Interaction", a.effects.interaction]]) {
        const tr = tb.insertRow();
        [label, fmtNum(e.F, 3), `${e.df}, ${a.effects.residual.df}`, fmtP2(e.p), `${e.pctVar.toFixed(1)}%`].forEach((v) => {
          tr.insertCell().textContent = String(v);
        });
      }
      st.append(tbl);
    } else if (a.paradigm === "survival") {
      ["Arm", "N", "Events", "Censored", "Median"].forEach((h2) => {
        const th = document.createElement("th");
        th.textContent = h2;
        head.append(th);
      });
      for (const g of a.groups) {
        const tr = tb.insertRow();
        [g.name, g.n, g.events, g.censored, g.medianSurvival ?? "NR"].forEach((v) => {
          tr.insertCell().textContent = String(v);
        });
      }
      st.append(tbl);
    } else if (a.paradigm === "contingency") {
      ["", ...a.colLabels, "Total"].forEach((h2) => {
        const th = document.createElement("th");
        th.textContent = h2;
        head.append(th);
      });
      a.matrix.forEach((r, i) => {
        const tr = tb.insertRow();
        [a.rowLabels[i], ...r, a.rowTotals[i]].forEach((v) => {
          tr.insertCell().textContent = String(v);
        });
      });
      st.append(tbl);
    } else {
      ["Metric", "Value"].forEach((h2) => {
        const th = document.createElement("th");
        th.textContent = h2;
        head.append(th);
      });
      [["AUC (DeLong)", a.auc.toFixed(4)], ["95% CI", `${a.ciLow.toFixed(3)} to ${a.ciHigh.toFixed(3)}`], ["Optimal cutoff (Youden J)", `${fmtNum(a.youden.threshold, 3)} (J=${a.youden.j.toFixed(2)})`], ["Sensitivity", `${(a.youden.sensitivity * 100).toFixed(1)}%`], ["Specificity", `${(a.youden.specificity * 100).toFixed(1)}%`]].forEach((pair) => {
        const tr = tb.insertRow();
        pair.forEach((v) => {
          tr.insertCell().textContent = v;
        });
      });
      st.append(tbl);
    }
  }
  function renderSocraticTab(s, ev) {
    setText("skillMap", renderSkillMapAscii(tutorState));
    const card = $("socraticCard");
    card.replaceChildren();
    const q = tutorState.activeQuestion || generateQuestion(s, ev, tutorState.currentSubskill);
    tutorState.activeQuestion = q;
    const prompt2 = document.createElement("p");
    prompt2.style.fontWeight = "650";
    prompt2.textContent = q.prompt;
    card.append(prompt2);
    for (const opt of q.options) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "socratic-opt";
      btn.textContent = `${opt.key.toUpperCase()})  ${opt.text}`;
      btn.onclick = () => {
        const res = evaluateAnswer(tutorState, q, opt.key);
        tutorState = res.state;
        lastSocraticFeedback = { correct: res.correct, text: res.feedback };
        if (res.correct) tutorState.activeQuestion = null;
        renderSocraticTab(s, ev);
      };
      card.append(btn);
    }
    if (lastSocraticFeedback) {
      const fb = document.createElement("div");
      fb.className = `socratic-feedback ${lastSocraticFeedback.correct ? "" : "wrong"}`;
      fb.textContent = lastSocraticFeedback.text;
      card.append(fb);
    }
  }
  function renderResults() {
    const s = activeSheet();
    const ev = evaluateSheet(s);
    lastEval = ev;
    const rendered = renderSheetSvg(s, ev, {
      audience: workbook.audience,
      cvdMode: workbook.cvdMode,
      stripIds: false
    });
    lastRenderedSvg = rendered;
    const parser = new DOMParser();
    const doc = parser.parseFromString(rendered.svg, "image/svg+xml");
    const svgEl = doc.documentElement;
    $("figureCanvas").replaceChildren(svgEl);
    svgEl.onclick = (e) => {
      const mark = e.target.closest("[data-unit]");
      if (!mark) return;
      const uid = mark.dataset.unit;
      const tr = [...$("dataGrid").tBodies[0].rows].find((r) => r.dataset.unit === uid);
      if (tr) {
        tr.scrollIntoView({ block: "center", behavior: "smooth" });
        tr.classList.add("linked");
        setTimeout(() => tr.classList.remove("linked"), 1800);
      }
    };
    renderExclusionBar(s, ev);
    renderVerdict(s, ev);
    renderAnalysisTab(s, ev);
    const narr = generateNarratives(s, ev);
    setText("codeOutput", narr[codeKind] || narr.publicText);
    const warnCount = ev.findings.filter((f) => f.level === "warn").length;
    const pill = $("findingCount");
    pill.hidden = !warnCount;
    pill.textContent = String(warnCount);
    if (activeTab === "socratic") renderSocraticTab(s, ev);
    const cvdBanner = $("cvdBanner");
    cvdBanner.hidden = workbook.cvdMode === "normal";
    setText("cvdBannerText", `Viewing ${workbook.cvdMode} simulation (Machado 2009 linearRGB). Publication exports are unaffected.`);
  }
  function syncDrawerFields() {
    const s = activeSheet();
    $("paletteSelect").value = s.style.palette || "fieldglass";
    $("errorBarSelect").value = s.style.errorBar || "ci95";
    $("bracketSelect").value = s.style.showBrackets || "exact";
    $("presetSelect").value = s.style.journalPreset || "nature-2col";
    $("showCICheck").checked = s.style.showCI !== false;
    $("showRiskCheck").checked = s.style.showRiskTable !== false;
    $("logXCheck").checked = Boolean(s.xLog);
    $("scicommHeadline").value = s.scicomm?.headline || "";
    $("scicommSubtitle").value = s.scicomm?.subtitle || "";
    $("showGuideCheck").checked = s.scicomm?.showReadingGuide !== false;
    $("scicommFooter").value = s.scicomm?.sourceFooter || "";
    const aliasWrap = $("aliasInputs");
    aliasWrap.replaceChildren();
    const groupNames = s.paradigm === "column" ? Array.from(new Set((s.data.rows || []).map((r) => String(r[1] || "").trim()).filter(Boolean))) : s.paradigm === "xy" ? (s.data.series || []).map((ser) => ser.name) : [];
    for (const gn of groupNames.slice(0, 6)) {
      const row = document.createElement("div");
      row.className = "alias-row";
      const lbl = document.createElement("span");
      lbl.textContent = gn;
      const inp = document.createElement("input");
      inp.type = "text";
      inp.placeholder = `Plain alias for ${gn}`;
      inp.value = s.scicomm?.aliases?.[gn] || "";
      inp.oninput = () => {
        if (!s.scicomm.aliases) s.scicomm.aliases = {};
        s.scicomm.aliases[gn] = inp.value;
        renderResults();
      };
      row.append(lbl, inp);
      aliasWrap.append(row);
    }
  }
  function renderAll() {
    const s = activeSheet();
    renderSheetTabs();
    setText("sourceBadge", s.synthetic ? "Example" : s.sourceKind === "pzfx" ? "Prism .pzfx" : s.sourceKind === "instrument" ? "Instrument" : "Your data");
    $("sheetTitleInput").value = s.title || "";
    $("audPeer").setAttribute("aria-pressed", workbook.audience === "peer");
    $("audSciComm").setAttribute("aria-pressed", workbook.audience === "scicomm");
    $("undoBtn").disabled = !past.length;
    $("redoBtn").disabled = !future.length;
    setText("saveState", JSON.stringify(workbook) === lastSavedJson ? "Saved" : "Unsaved changes");
    populateQuickControls(s);
    renderGrid();
    renderResults();
    if (!$("customizeDrawer").hidden) syncDrawerFields();
  }
  function switchTab(name) {
    activeTab = name;
    for (const [t, btnId, panelId] of [
      ["figure", "tabFigure", "viewFigure"],
      ["analysis", "tabAnalysis", "viewAnalysis"],
      ["code", "tabCode", "viewCode"],
      ["socratic", "tabSocratic", "viewSocratic"]
    ]) {
      $(btnId).setAttribute("aria-selected", t === name);
      $(panelId).hidden = t !== name;
    }
    if (name === "socratic") renderSocraticTab(activeSheet(), lastEval);
  }
  $("tabFigure").onclick = () => switchTab("figure");
  $("tabAnalysis").onclick = () => switchTab("analysis");
  $("tabCode").onclick = () => switchTab("code");
  $("tabSocratic").onclick = () => switchTab("socratic");
  $("audPeer").onclick = () => {
    workbook.audience = "peer";
    renderAll();
  };
  $("audSciComm").onclick = () => {
    workbook.audience = "scicomm";
    renderAll();
  };
  $("undoBtn").onclick = undo;
  $("redoBtn").onclick = redo;
  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
      if (document.activeElement?.tagName === "INPUT" || document.activeElement?.tagName === "TEXTAREA") return;
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
    }
  });
  $("sheetTitleInput").oninput = (e) => {
    activeSheet().title = e.target.value;
    renderResults();
  };
  $("examplesSelect").onchange = (e) => {
    if (!e.target.value) return;
    checkpoint();
    const s = createExampleSheet(e.target.value);
    s.id = makeId("sheet");
    workbook.sheets.push(s);
    workbook.activeSheetId = s.id;
    e.target.value = "";
    renderAll();
    notify(`Loaded example: ${s.name}`);
  };
  $("addRowBtn").onclick = () => {
    const s = activeSheet();
    checkpoint();
    if (s.paradigm === "column") {
      const g = s.data.rows[0]?.[1] || "Control";
      s.data.rows.push([`U${s.data.rows.length + 1}`, g, ""]);
    } else if (s.paradigm === "xy") {
      s.data.series[0]?.points.push({ x: 0, y: 0 });
    } else if (s.paradigm === "grouped") {
      s.data.rows.push({ row: s.data.rows[0]?.row || "Arm", col: "Day 0", value: 0 });
    } else if (s.paradigm === "survival") {
      s.data.rows.push({ group: s.data.rows[0]?.group || "Control", time: 0, event: 1 });
    } else if (s.paradigm === "roc") {
      s.data.controls.push(0);
    }
    renderGrid();
    renderResults();
  };
  $("unitQuickBtn").onclick = () => {
    const s = activeSheet();
    const next = prompt("Measurement unit (e.g. %, nM, mm\xB3, fold change):", s.unit || "");
    if (next !== null) {
      checkpoint();
      s.unit = next.trim();
      renderAll();
    }
  };
  document.querySelectorAll("[data-code]").forEach((btn) => {
    btn.onclick = () => {
      codeKind = btn.dataset.code;
      document.querySelectorAll("[data-code]").forEach((b) => b.setAttribute("aria-pressed", b === btn));
      const narr = generateNarratives(activeSheet(), lastEval);
      setText("codeOutput", narr[codeKind] || "");
    };
  });
  $("copyCodeBtn").onclick = async () => {
    try {
      await navigator.clipboard.writeText($("codeOutput").textContent);
      notify("Copied to clipboard.");
    } catch {
      notify("Select text to copy manually.");
    }
  };
  $("customizeBtn").onclick = () => {
    const d = $("customizeDrawer");
    d.hidden = !d.hidden;
    if (!d.hidden) syncDrawerFields();
  };
  $("closeDrawerBtn").onclick = () => {
    $("customizeDrawer").hidden = true;
  };
  for (const [id, apply] of [
    ["paletteSelect", (s, v) => {
      s.style.palette = v;
    }],
    ["errorBarSelect", (s, v) => {
      s.style.errorBar = v;
    }],
    ["bracketSelect", (s, v) => {
      s.style.showBrackets = v;
    }],
    ["presetSelect", (s, v) => {
      s.style.journalPreset = v;
    }],
    ["showCICheck", (s, _, el) => {
      s.style.showCI = el.checked;
    }],
    ["showRiskCheck", (s, _, el) => {
      s.style.showRiskTable = el.checked;
    }],
    ["logXCheck", (s, _, el) => {
      s.xLog = el.checked;
    }],
    ["scicommHeadline", (s, v) => {
      s.scicomm.headline = v;
    }],
    ["scicommSubtitle", (s, v) => {
      s.scicomm.subtitle = v;
    }],
    ["showGuideCheck", (s, _, el) => {
      s.scicomm.showReadingGuide = el.checked;
    }],
    ["scicommFooter", (s, v) => {
      s.scicomm.sourceFooter = v;
    }]
  ]) {
    $(id).addEventListener("input", (e) => {
      apply(activeSheet(), e.target.value, e.target);
      renderResults();
    });
  }
  document.querySelectorAll(".close-modal").forEach((b) => {
    b.onclick = () => b.closest("dialog")?.close();
  });
  var pickerGrid = $("pickerGrid");
  for (const card of EXPERIMENT_CARDS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "picker-card";
    btn.innerHTML = `${card.svg}<strong>${card.question}</strong><span>${card.examples}</span><em class="picker-pill">${card.paradigm}</em>`;
    btn.onclick = () => {
      checkpoint();
      const s = createExampleSheet(card.example);
      s.id = makeId("sheet");
      workbook.sheets.push(s);
      workbook.activeSheetId = s.id;
      $("pickerDialog").close();
      renderAll();
      notify(`Created ${s.name}`);
    };
    pickerGrid.append(btn);
  }
  $("newSheetBtn").onclick = () => $("pickerDialog").showModal();
  $("pickerImportBtn").onclick = () => {
    $("pickerDialog").close();
    $("importDialog").showModal();
  };
  $("cvdBtn").onclick = () => {
    const order = ["normal", "deuteranopia", "protanopia", "tritanopia", "grayscale"];
    workbook.cvdMode = order[(order.indexOf(workbook.cvdMode) + 1) % order.length];
    renderResults();
  };
  $("cvdResetBtn").onclick = () => {
    workbook.cvdMode = "normal";
    renderResults();
  };
  $("cvdFourUpBtn").onclick = () => {
    const grid = $("cvdGrid");
    grid.replaceChildren();
    const s = activeSheet();
    for (const mode of ["normal", "deuteranopia", "protanopia", "grayscale"]) {
      const cell = document.createElement("div");
      cell.className = "cvd-cell";
      const title = document.createElement("strong");
      title.textContent = mode;
      const out = renderSheetSvg(s, lastEval, { audience: workbook.audience, cvdMode: mode, stripIds: false });
      cell.append(title);
      const holder = document.createElement("div");
      holder.innerHTML = out.svg;
      cell.append(holder.firstElementChild);
      grid.append(cell);
    }
    $("cvdDialog").showModal();
  };
  function updateLayoutPreview() {
    const layout = {
      id: "preview",
      grid: $("layoutGridSelect").value,
      preset: $("layoutPresetSelect").value,
      panelLabels: $("layoutLabelSelect").value,
      sheetIds: workbook.sheets.slice(0, 4).map((s) => s.id)
    };
    const evMap = new Map(workbook.sheets.map((s) => [s.id, evaluateSheet(s)]));
    const out = renderLayoutSvg(workbook, layout, evMap, { audience: workbook.audience, stripIds: true });
    $("layoutPreview").innerHTML = out.svg;
    return out;
  }
  $("layoutBtn").onclick = () => {
    updateLayoutPreview();
    $("layoutDialog").showModal();
  };
  for (const id of ["layoutGridSelect", "layoutPresetSelect", "layoutLabelSelect"]) {
    $(id).onchange = updateLayoutPreview;
  }
  $("exportLayoutSvgBtn").onclick = () => {
    const out = updateLayoutPreview();
    triggerDownload("fieldglass-figure-layout.svg", new Blob([out.svg], { type: "image/svg+xml" }));
    notify("Downloaded multi-panel layout SVG.");
  };
  function updateImportPreview() {
    pendingImport = null;
    $("importApplyBtn").disabled = true;
    setText("importError", "");
    const pills = $("hygienePills");
    pills.replaceChildren();
    const prev = $("importPreview");
    prev.replaceChildren();
    const raw = $("importPaste").value;
    if (!raw.trim()) return;
    try {
      if (raw.trim().startsWith("{")) {
        const wb = parseWorkbook(raw);
        pendingImport = { kind: "workbook", workbook: wb };
        prev.textContent = `Fieldglass workbook (${wb.sheets.length} sheet${wb.sheets.length > 1 ? "s" : ""}): ${wb.sheets.map((s) => s.name).join(", ")}`;
        $("importApplyBtn").disabled = false;
        return;
      }
      if (/<GraphPadPrismFile|<Table\b/i.test(raw)) {
        const sheets = parsePzfx(raw);
        pendingImport = { kind: "sheets", sheets };
        const p = document.createElement("span");
        p.className = "pill pill-ok";
        p.textContent = `Detected Prism .pzfx (${sheets.length} table${sheets.length > 1 ? "s" : ""})`;
        pills.append(p);
        prev.textContent = sheets.map((s) => `${s.name} (${s.paradigm})`).join(" \xB7 ");
        $("importApplyBtn").disabled = false;
        return;
      }
      const inst = detectInstrument(raw);
      if (inst) {
        const sheet2 = parseInstrument(raw, inst);
        pendingImport = { kind: "sheets", sheets: [sheet2] };
        const p = document.createElement("span");
        p.className = "pill pill-ok";
        p.textContent = `Auto-detected instrument: ${inst}`;
        pills.append(p);
        prev.textContent = `${sheet2.title} (${sheet2.paradigm})`;
        $("importApplyBtn").disabled = false;
        return;
      }
      const hyg = sanitizeLabText(raw, { decimalMode: $("decimalSelect").value });
      for (const item of hyg.hygieneLog) {
        const pill = document.createElement("span");
        pill.className = `pill ${item.kind === "gene_date_warning" || item.kind === "assay_flag" || item.kind === "trim_collision" ? "pill-warn" : ""}`;
        pill.textContent = item.message;
        pills.append(pill);
      }
      const tbl = document.createElement("table");
      const hr = tbl.createTHead().insertRow();
      hyg.headers.forEach((h2) => {
        const th = document.createElement("th");
        th.textContent = h2 || "Col";
        hr.append(th);
      });
      const tb = tbl.createTBody();
      hyg.matrix.slice(1, 7).forEach((r) => {
        const tr = tb.insertRow();
        r.forEach((c) => {
          tr.insertCell().textContent = c;
        });
      });
      prev.append(tbl);
      const paired = $("importPairedCheck").checked;
      const superPlot = $("importSuperPlotCheck").checked;
      const head = hyg.headers;
      const body = hyg.matrix.slice(1);
      const outRows = [];
      if (head.length >= 4 && superPlot) {
        body.forEach((r, i) => {
          if (r[2] !== "") outRows.push([r[0] || `C${i + 1}`, r[1] || "Group", r[2], r[3] || "Exp 1"]);
        });
      } else if (head.length === 3 && /id|donor|subject|sample/i.test(head[0]) && /group|cond/i.test(head[1])) {
        body.forEach((r) => {
          if (r[2] !== "") outRows.push([r[0], r[1], r[2]]);
        });
      } else if (head.length === 3 && /id|donor|subject|sample/i.test(head[0])) {
        body.forEach((r) => {
          if (r[1] !== "") outRows.push([r[0], head[1], r[1]]);
          if (r[2] !== "") outRows.push([r[0], head[2], r[2]]);
        });
      } else {
        body.forEach((r, i) => {
          head.forEach((g, j) => {
            if (g && r[j] !== void 0 && r[j] !== "") outRows.push([`${paired ? "P" : `G${j + 1}_`}${i + 1}`, g, r[j]]);
          });
        });
      }
      const sheet = createSheet({
        name: "Imported Sheet",
        paradigm: "column",
        title: "Imported data",
        unit: hyg.suggestedUnit || "",
        sourceKind: "user",
        hygieneLog: hyg.hygieneLog,
        config: { paired, superPlot, method: paired ? "paired" : "auto" },
        style: { plotType: superPlot ? "superplot" : "estimation" },
        data: { rows: outRows }
      });
      pendingImport = { kind: "sheets", sheets: [sheet] };
      $("importApplyBtn").disabled = !outRows.length;
    } catch (err) {
      setText("importError", err.message);
    }
  }
  $("importBtn").onclick = () => {
    $("importPaste").value = "";
    updateImportPreview();
    $("importDialog").showModal();
  };
  $("importFile").onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    $("importPaste").value = await f.text();
    updateImportPreview();
  };
  $("importPaste").oninput = updateImportPreview;
  $("decimalSelect").onchange = updateImportPreview;
  $("importPairedCheck").onchange = updateImportPreview;
  $("importSuperPlotCheck").onchange = updateImportPreview;
  $("importApplyBtn").onclick = () => {
    if (!pendingImport) return;
    checkpoint();
    if (pendingImport.kind === "workbook") {
      workbook = pendingImport.workbook;
    } else {
      for (const sh of pendingImport.sheets) {
        sh.id = makeId("sheet");
        workbook.sheets.push(sh);
        workbook.activeSheetId = sh.id;
      }
    }
    $("importDialog").close();
    renderAll();
    notify("Imported cleanly. Undo restores previous state.");
  };
  function triggerDownload(filename, blob) {
    const a = document.createElement("a");
    a.download = filename;
    a.href = URL.createObjectURL(blob);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 15e3);
  }
  async function svgToPngBlob(svgStr, scale = 3) {
    const blob = new Blob([svgStr], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const w = (lastRenderedSvg?.width || 760) * scale;
      const h2 = (lastRenderedSvg?.height || 412) * scale;
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(w);
      canvas.height = Math.round(h2);
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      return await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  async function handleExport(kind) {
    const s = activeSheet();
    const stem = (s.synthetic ? "example-" : "") + (s.title || "fieldglass").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 48).replace(/^-|-$/g, "");
    setText("exportError", "");
    try {
      const ev = lastEval || evaluateSheet(s);
      if (kind === "svg" || kind === "png") {
        const clean = renderSheetSvg(s, ev, { audience: workbook.audience, cvdMode: "normal", stripIds: true });
        if (kind === "svg") triggerDownload(`${stem}.svg`, new Blob([clean.svg], { type: "image/svg+xml" }));
        else triggerDownload(`${stem}.png`, await svgToPngBlob(clean.svg, 3));
      } else if (kind === "r") {
        triggerDownload(`${stem}.R`, new Blob([generateNarratives(s, ev).rScript], { type: "text/plain" }));
      } else if (kind === "python") {
        triggerDownload(`${stem}.py`, new Blob([generateNarratives(s, ev).pythonScript], { type: "text/plain" }));
      } else if (kind === "pzfx") {
        triggerDownload(`${stem}.pzfx`, new Blob([exportPzfx(s)], { type: "application/xml" }));
      } else if (kind === "html") {
        const clean = renderSheetSvg(s, ev, { audience: workbook.audience, cvdMode: "normal", stripIds: true });
        triggerDownload(`${stem}.html`, new Blob([generateHtmlReport(s, ev, clean.svg, { stripIds: true })], { type: "text/html" }));
      } else if (kind === "csv") {
        const rows = s.data?.rows || [];
        const csvText = csvFormatRows([["id", "group", "value"], ...rows.map((r) => Array.isArray(r) ? r : [r.row || r.group, r.col || r.time, r.value ?? r.event])]);
        triggerDownload(`${stem}.csv`, new Blob([csvText], { type: "text/csv" }));
      } else if (kind === "json") {
        const json = JSON.stringify(workbook, null, 2);
        lastSavedJson = JSON.stringify(workbook);
        setText("saveState", "Saved");
        triggerDownload(`${stem}-workbook.json`, new Blob([json], { type: "application/json" }));
      }
      $("exportDialog").close();
      notify(`Exported ${kind.toUpperCase()}.`);
    } catch (err) {
      setText("exportError", err.message);
    }
  }
  $("saveBtn").onclick = () => handleExport("json");
  $("exportBtn").onclick = () => {
    setText("exportModeNote", workbook.audience === "scicomm" ? "SciComm (public / talk)" : `Peer (${JOURNAL_PRESETS[activeSheet().style?.journalPreset || "nature-2col"]?.label})`);
    $("exportDialog").showModal();
  };
  document.querySelectorAll("[data-exp]").forEach((btn) => {
    btn.onclick = () => handleExport(btn.dataset.exp);
  });
  renderAll();
  function openSheetByExample(kind) {
    const match = workbook.sheets.find((sh) => sh.id === `sheet_${kind.replaceAll("-", "")}` || sh.id === `sheet_${kind}`);
    if (match) {
      workbook.activeSheetId = match.id;
      lastSensitivity = null;
      lastSocraticFeedback = null;
      tutorState.activeQuestion = null;
      renderAll();
      return match;
    }
    const s = createExampleSheet(kind);
    workbook.sheets.push(s);
    workbook.activeSheetId = s.id;
    lastSensitivity = null;
    lastSocraticFeedback = null;
    tutorState.activeQuestion = null;
    renderAll();
    return s;
  }
  var tour = createTourController({
    openSheetByExample,
    setAudience(mode) {
      workbook.audience = mode === "scicomm" ? "scicomm" : "peer";
      renderAll();
    },
    toggleAudience() {
      workbook.audience = workbook.audience === "scicomm" ? "peer" : "scicomm";
      renderAll();
    },
    switchTab,
    demoEditPaired() {
      const s = openSheetByExample("paired");
      if (s.data?.rows?.[1]) {
        checkpoint();
        s.data.rows[1][2] = s.data.rows[1][2] === "75" ? "65" : "75";
        renderGrid();
        renderResults();
        notify(`Updated D01 Treatment to ${s.data.rows[1][2]}% \u2014 watch the plot and CI move!`);
      }
    },
    ensureDemoExclusion(on) {
      const s = activeSheet();
      if (!s.data?.rows?.length) return;
      const key = `${s.data.rows[0][0]}|${s.data.rows[0][1]}|0`;
      if (on) {
        if (!s.excludedKeys.includes(key)) s.excludedKeys.push(key);
      } else {
        s.excludedKeys = s.excludedKeys.filter((k) => k !== key);
      }
      renderGrid();
      renderResults();
    },
    toggleDemoExclusion() {
      const s = activeSheet();
      if (!s.data?.rows?.length) return;
      const key = `${s.data.rows[0][0]}|${s.data.rows[0][1]}|0`;
      toggleExclude(key);
    },
    openCvdAudit() {
      $("cvdFourUpBtn").click();
    },
    openLayoutComposer() {
      updateLayoutPreview();
      if (!$("layoutDialog").open) $("layoutDialog").showModal();
    },
    closeModals() {
      document.querySelectorAll("dialog[open]").forEach((d) => d.close());
    }
  });
  $("tourBtn").onclick = () => tour.start(0);
  $("tourCloseBtn").onclick = () => tour.stop();
  $("tourPrevBtn").onclick = () => tour.prev();
  $("tourNextBtn").onclick = () => tour.next();
  $("welcomeStartTourBtn").onclick = () => tour.start(0);
  $("welcomeDismissBtn").onclick = () => {
    try {
      localStorage.setItem(TOUR_STORAGE_KEY, "1");
    } catch {
    }
    $("tourWelcome").hidden = true;
  };
  try {
    const params = new URLSearchParams(window.location.search);
    const ex = params.get("example");
    if (ex) openSheetByExample(ex);
    if (params.get("tour") === "1") {
      tour.start(0);
    } else if (tour.shouldShowWelcome()) {
      $("tourWelcome").hidden = false;
    }
  } catch {
  }
})();
