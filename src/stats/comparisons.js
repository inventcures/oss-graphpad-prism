// Group comparisons: descriptive stats, 2-group (Welch, Paired, Student, Mann-Whitney, Wilcoxon),
// SuperPlot biological-replicate aggregation, 1-way ANOVA / Welch / Brown-Forsythe / Kruskal-Wallis
// with Tukey / Dunnett / Holm-Sidak / Games-Howell / Dunn post-hoc, and Type III 2-way ANOVA.
import {
  arrayMin,
  arrayMax,
  quantileType7,
  median,
  normalCdf,
  normalSf,
  tTwoSided,
  tCritical,
  fUpperTail,
  chi2UpperTail,
  studentizedRangePValue,
  studentizedRangeCritical,
  dunnettPValue,
  shapiroWilk,
  brownForsytheVariance,
  grubbsOutlier,
  routOutliers,
} from "./distributions.js";

// Sterbenz-exact origin shifting when all values are within a factor of two.
export function safeOrigin(values) {
  if (!values.length) return 0;
  const min = arrayMin(values);
  const max = arrayMax(values);
  if (min > 0 && min * 2 >= max) return min;
  if (max < 0 && max * 2 <= min) return max;
  if (min === max) return min;
  return 0;
}

// Neumaier compensated summation for full double precision.
export function neumaierMean(values, offset = safeOrigin(values)) {
  if (!values.length) return NaN;
  if (values.length === 1) return values[0];
  let sum = 0;
  let correction = 0;
  for (let i = 0; i < values.length; i++) {
    const value = values[i] - offset;
    const next = sum + value;
    correction +=
      Math.abs(sum) >= Math.abs(value)
        ? sum - next + value
        : value - next + sum;
    sum = next;
  }
  return offset + (sum + correction) / values.length;
}

// Iterative Euclidean norm scaled by max abs value (no spread operator, overflow-safe).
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

export function safeSD(values, measurements = values, { allowTinyJitter = false } = {}) {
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
      "The variation is too small to distinguish from rounding. Check the original readings.",
    );
  }
  const offset = safeOrigin(values);
  const centered = values.map((x) => x - offset);
  const m = neumaierMean(centered, 0);
  const devs = centered.map((x) => x - m);
  return scaledHypot(devs) / Math.sqrt(n - 1);
}

export function safeSE(values, measurements = values, opts = {}) {
  if (values.length < 2) return 0;
  return safeSD(values, measurements, opts) / Math.sqrt(values.length);
}

export function descriptiveStats(values, alpha = 0.05) {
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
  const t95 = n >= 2 ? (alpha === 0.05 ? tCrit : tCritical(n - 1, 0.05)) : NaN;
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
    cv: m !== 0 && n >= 2 ? (sd / Math.abs(m)) * 100 : NaN,
  };
}

// Rank values with average ranks for ties; also returns tie correction sum sum(t^3 - t).
function averageRanks(values) {
  const n = values.length;
  const indexed = values.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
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
  if (!Number.isFinite(value) || (value === 0 && /[1-9]/.test(raw.split(/e/i)[0]))) {
    throw Error(`The outcome in row ${rowNum} is outside the numeric range. Rescale the measurements.`);
  }
  return value;
}

// Non-blocking raw extraction so the SVG canvas still plots data when inference fails (e.g. n=1 or zero variance).
export function extractPlotGroups({ rows = [], excludedIndices = [], superPlot = false } = {}) {
  const excludedSet = new Set(excludedIndices);
  const map = new Map();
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
      const repMap = new Map();
      for (const pt of g.technicalPoints) {
        if (!repMap.has(pt.replicate)) repMap.set(pt.replicate, []);
        repMap.get(pt.replicate).push(pt.value);
      }
      g.points = Array.from(repMap, ([rep, vals]) => ({
        id: rep,
        replicate: rep,
        value: neumaierMean(vals),
        count: vals.length,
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

// Exact Mann-Whitney U distribution via dynamic programming (small n, no ties).
function mannWhitneyExactTwoSided(uObs, n1, n2) {
  const totalWays = choose(n1 + n2, n1);
  if (!Number.isFinite(totalWays) || totalWays > 1e12) return null;
  const maxU = n1 * n2;
  const uLo = Math.min(uObs, maxU - uObs);
  // DP: ways[k][s] = number of subsets of size k from {1..m} summing to s
  const m = n1 + n2;
  const target = uLo + (n1 * (n1 + 1)) / 2;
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
  return Math.min(1, (2 * tailWays) / totalWays);
}

function choose(n, k) {
  if (k < 0 || k > n) return 0;
  k = Math.min(k, n - k);
  let res = 1;
  for (let i = 1; i <= k; i++) res = (res * (n - k + i)) / i;
  return res;
}

// Hodges-Lehmann median of all pairwise differences (b_j - a_i).
function hodgesLehmann(a, b, alpha = 0.05) {
  const diffs = [];
  if (a.length * b.length <= 25000) {
    for (let i = 0; i < b.length; i++) {
      for (let j = 0; j < a.length; j++) diffs.push(b[i] - a[j]);
    }
    diffs.sort((x, y) => x - y);
    const est = quantileType7(diffs, 0.5);
    const m = a.length * b.length;
    const z = Math.abs(normalCdf(0) === 0.5 ? 1.959963984540054 : 1.959963984540054);
    const zVal = alpha === 0.05 ? z : Math.abs(tCritical(1e6, alpha));
    const mu = m / 2;
    const sd = Math.sqrt((a.length * b.length * (a.length + b.length + 1)) / 12);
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
  const u1 = r1 - (n1 * (n1 + 1)) / 2;
  const u2 = n1 * n2 - u1;
  const U = Math.min(u1, u2);
  let p;
  if (tieSum === 0 && n1 + n2 <= 30 && n1 <= 15 && n2 <= 15) {
    p = mannWhitneyExactTwoSided(U, n1, n2);
  }
  if (p === undefined || p === null) {
    const N = n1 + n2;
    const meanU = (n1 * n2) / 2;
    const tieFactor = tieSum / (N * (N - 1));
    const varU = ((n1 * n2) / 12) * (N + 1 - tieFactor);
    if (varU <= 0) {
      p = 1;
    } else {
      const z = (Math.abs(u1 - meanU) - 0.5) / Math.sqrt(varU);
      p = z <= 0 ? 1 : Math.min(1, 2 * normalSf(z));
    }
  }
  const hl = hodgesLehmann(a, b, alpha);
  const rankBiserial = (2 * (u2 - meanUVal(n1, n2))) / (n1 * n2);
  return { U, p, hodgesLehmann: hl.est, low: hl.low, high: hl.high, rankBiserial };
}
function meanUVal(n1, n2) {
  return (n1 * n2) / 2;
}

// Exact Wilcoxon signed-rank two-sided p-value (small n, no ties, no zeros).
function wilcoxonExactTwoSided(wObs, n) {
  const maxW = (n * (n + 1)) / 2;
  const wLo = Math.min(wObs, maxW - wObs);
  const dp = new Float64Array(wLo + 1);
  dp[0] = 1;
  for (let i = 1; i <= n; i++) {
    for (let s = wLo; s >= i; s--) dp[s] += dp[s - i];
  }
  let tail = 0;
  for (let s = 0; s <= wLo; s++) tail += dp[s];
  return Math.min(1, (2 * tail) / Math.pow(2, n));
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
    const meanW = (n * (n + 1)) / 4;
    const varW = (n * (n + 1) * (2 * n + 1)) / 24 - tieSum / 48;
    if (varW <= 0) {
      p = 1;
    } else {
      const z = (Math.abs(wPos - meanW) - 0.5) / Math.sqrt(varW);
      p = z <= 0 ? 1 : Math.min(1, 2 * normalSf(z));
    }
  }
  // Walsh averages for paired Hodges-Lehmann median difference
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
    const mu = (n * (n + 1)) / 4;
    const sd = Math.sqrt((n * (n + 1) * (2 * n + 1)) / 24);
    const kLo = Math.max(0, Math.floor(mu - zVal * sd));
    const kHi = Math.min(m - 1, Math.ceil(mu + zVal * sd) - 1);
    low = walsh[kLo];
    high = walsh[Math.max(kLo, kHi)];
  }
  return { W, wPos, wNeg, p, medianDiff, low, high, effectiveN: n };
}

// Primary two-group comparison (100% compatible with v0.2.0 analyze() invariants).
export function analyzeTwoGroup({
  rows,
  paired = false,
  repeats = false,
  reverse = false,
  method = "auto",
  alpha = 0.05,
  superPlot = false,
  excludedIndices = [],
  strict = true,
}) {
  const excludedSet = new Set(excludedIndices);
  const data = new Map();
  const excludedByGroup = new Map();
  const technicalByGroup = new Map();

  for (let index = 0; index < rows.length; index++) {
    const row = rows[index];
    if (!Array.isArray(row) || row.length < 3 || (strict && row.length > 4)) {
      throw Error(`Row ${index + 1} needs exactly three fields.`);
    }
    const rawId = String(row[0]);
    const rawName = String(row[1]);
    const rawVal = String(row[2]);
    if (strict && (rawId !== rawId.trim() || rawName !== rawName.trim() || rawVal !== rawVal.trim())) {
      throw Error(
        `Row ${index + 1} contains extra spaces. Remove spaces at the start or end of each cell.`,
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
          `Row ${index + 1} introduces a third condition, ${name}. Check its spelling or compare just two conditions.`,
        );
      }
      data.set(name, new Map());
      excludedByGroup.set(name, []);
      technicalByGroup.set(name, []);
    }
    if (excludedSet.has(index)) {
      excludedByGroup.get(name).push({ id, value, rowIndex: index, replicate });
      continue;
    }
    if (superPlot && replicate) {
      technicalByGroup.get(name).push({ id, value, rowIndex: index, replicate });
      const units = data.get(name);
      if (!units.has(replicate)) units.set(replicate, { row: index + 1, values: [] });
      units.get(replicate).values.push(value);
      continue;
    }
    const units = data.get(name);
    if (units.has(id) && !repeats) {
      throw Error(
        `Row ${index + 1} repeats ID ${id} in ${name}. Confirm averaging or correct the ID.`,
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
          `Row ${row} has ID ${id} in ${name} but no match in ${other}. Check the ID or add the missing measurement.`,
        );
      }
      if (!isPaired && match) {
        throw Error(
          `Row ${Math.max(row, match.row)} shares ID ${id} across conditions. Use distinct IDs for independent groups or pair measurements from the same unit.`,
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
      count: values.length,
    }));
    if (isPaired) points.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const vals = points.map((p) => p.value);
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
        ids: rout.outlierIndices.map((i) => points[i].id),
      },
      grubbs: {
        ...grubbs,
        id: grubbs.outlierIndex >= 0 ? points[grubbs.outlierIndex].id : null,
      },
    };
  });
  if (reverse) groups.reverse();

  const a = groups[0].points.map((p) => p.value);
  const b = groups[1].points.map((p) => p.value);
  const resolvedMethod =
    method === "auto"
      ? isPaired
        ? "paired"
        : "welch"
      : method;

  let difference, se, df, tStat = NaN, low, high, p, extra = {};
  const sharedMeasurements = a.concat(b);
  const offset = safeOrigin(sharedMeasurements);
  const rawDiff = offset
    ? neumaierMean(b.map((x) => x - offset), 0) - neumaierMean(a.map((x) => x - offset), 0)
    : groups[1].mean - groups[0].mean;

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
      extra.hedgesG =
        Number.isFinite(extra.cohensD) && changes.length >= 2
          ? extra.cohensD * (1 - 3 / (4 * df - 1))
          : NaN;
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
    extra.hedgesG =
      Number.isFinite(extra.cohensD) ? extra.cohensD * (1 - 3 / (4 * df - 1)) : NaN;
  } else {
    // Welch's unequal-variance t-test (fixes v0.2.0 1-ULP constant-arm jitter bug).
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
    extra.hedgesG =
      Number.isFinite(extra.cohensD) && a.length + b.length > 3
        ? extra.cohensD * (1 - 3 / (4 * (a.length + b.length - 2) - 1))
        : NaN;
  }

  if (resolvedMethod !== "mann-whitney" && resolvedMethod !== "wilcoxon") {
    let anyGroupFinite = groups.every((g) => Number.isFinite(g.mean));
    if (
      !(se > 10 * Number.EPSILON * Math.abs(difference)) ||
      se < Math.pow(2, -1022) ||
      !Number.isFinite(se) ||
      !Number.isFinite(df) ||
      !anyGroupFinite
    ) {
      throw Error(
        "Cannot estimate uncertainty. Check for zero variation or extreme values.",
      );
    }
    const width = tCritical(df, alpha) * se;
    if (!Number.isFinite(Math.abs(difference) + width)) {
      throw Error(
        "Cannot estimate uncertainty at this scale. Rescale the measurements.",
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
    ...extra,
  };
}

// One-way multi-group analysis (3+ groups; also handles 2 groups gracefully).
export function analyzeOneWay({
  rows,
  method = "anova",
  postHoc = "auto",
  alpha = 0.05,
  superPlot = false,
  repeats = false,
  excludedIndices = [],
}) {
  const excludedSet = new Set(excludedIndices);
  const data = new Map();
  const excludedByGroup = new Map();
  const technicalByGroup = new Map();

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
      data.set(name, new Map());
      excludedByGroup.set(name, []);
      technicalByGroup.set(name, []);
    }
    if (excludedSet.has(idx)) {
      excludedByGroup.get(name).push({ id, value, rowIndex: idx, replicate });
      continue;
    }
    if (superPlot && replicate) {
      technicalByGroup.get(name).push({ id, value, rowIndex: idx, replicate });
      const units = data.get(name);
      if (!units.has(replicate)) units.set(replicate, []);
      units.get(replicate).push(value);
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
    const points = Array.from(units, ([id, vals]) => ({
      id,
      value: neumaierMean(vals),
      count: vals.length,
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
      rout: { ...rout, ids: rout.outlierIndices.map((i) => points[i].id) },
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

  // Ordinary One-Way ANOVA sums of squares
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
  const omegaSquared =
    ssTotal + msWithin > 0 ? Math.max(0, (ssBetween - df1 * msWithin) / (ssTotal + msWithin)) : 0;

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
    const denom = 1 + (2 * (k - 2) / (k * k - 1)) * lam;
    const F = num / denom;
    const df2W = (k * k - 1) / (3 * lam);
    omnibus = { F, df1, df2: df2W, p: fUpperTail(F, df1, df2W), ssBetween, ssWithin, msBetween, msWithin, etaSquared, omegaSquared };
  } else if (method === "brown-forsythe-anova") {
    const denom = groups.reduce((acc, g) => acc + (1 - g.values.length / N) * g.desc.sd * g.desc.sd, 0);
    const F = denom > 0 ? ssBetween / denom : Infinity;
    const c = groups.map((g) => (denom > 0 ? ((1 - g.values.length / N) * g.desc.sd * g.desc.sd) / denom : 0));
    const invDf2 = c.reduce((acc, ci, i) => acc + (ci * ci) / (groups[i].values.length - 1), 0);
    const df2BF = invDf2 > 0 ? 1 / invDf2 : df2;
    omnibus = { F, df1, df2: df2BF, p: fUpperTail(F, df1, df2BF), ssBetween, ssWithin, msBetween, msWithin, etaSquared, omegaSquared };
  } else if (method === "kruskal-wallis") {
    const { ranks, tieSum } = averageRanks(allVals);
    let pos = 0;
    let sumR2N = 0;
    for (const g of groups) {
      let rSum = 0;
      for (let i = 0; i < g.values.length; i++) rSum += ranks[pos++];
      sumR2N += (rSum * rSum) / g.values.length;
    }
    const Hraw = (12 / (N * (N + 1))) * sumR2N - 3 * (N + 1);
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

  const chosenPostHoc =
    postHoc === "auto"
      ? method === "kruskal-wallis"
        ? "dunn"
        : method === "welch-anova" || method === "brown-forsythe-anova"
          ? "games-howell"
          : "tukey"
      : postHoc;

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
        method: "dunnett",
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
    const baseVar = (N * (N + 1)) / 12 - tieSum / (12 * (N - 1));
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
    // Holm-Sidak adjustment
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
        method: "dunn",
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
        const dfGH =
          se2 > 0
            ? (se2 * se2) /
              ((vi * vi) / (ns[i] * ns[i] * (ns[i] - 1)) +
                (vj * vj) / (ns[j] * ns[j] * (ns[j] - 1)))
            : 1;
        const q = se > 0 ? (Math.abs(diff) / se) * Math.SQRT2 : 0;
        const pAdj = se > 0 ? studentizedRangePValue(q, k, dfGH) : diff === 0 ? 1 : 0;
        const qCrit = studentizedRangeCritical(k, dfGH, alpha);
        const half = (qCrit * se) / Math.SQRT2;
        comparisons.push({
          groupA: groups[i].name,
          groupB: groups[j].name,
          difference: diff,
          se,
          p: pAdj,
          low: diff - half,
          high: diff + half,
          significant: pAdj < alpha,
          method: "games-howell",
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
        method: "holm-sidak",
      });
    }
  } else {
    // Tukey HSD (exact Studentized range distribution)
    const qCrit = studentizedRangeCritical(k, df2, alpha);
    for (let i = 0; i < k; i++) {
      for (let j = i + 1; j < k; j++) {
        const diff = groups[j].mean - groups[i].mean;
        const se = Math.sqrt((msWithin / 2) * (1 / ns[i] + 1 / ns[j]));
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
          method: "tukey",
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
    comparisons,
  };
}

// Ordinary Two-Way Factorial ANOVA with Type III unweighted-means SS (invariant to factor order on unbalanced cells).
export function analyzeTwoWay({ rows, alpha = 0.05 }) {
  const rowLevels = [];
  const colLevels = [];
  const cellMap = new Map();

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const rowName = String(r.row ?? r[0] ?? "").trim();
    const colName = String(r.col ?? r[1] ?? "").trim();
    const valRaw = r.value !== undefined ? r.value : r[2];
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

  // Harmonic mean cell size (exact Type III SS for balanced and classic unweighted-means Type III for unbalanced).
  const nh = (a * b) / sumInvN;
  const rowMeans = rowLevels.map((_, i) =>
    neumaierMean(colLevels.map((_, j) => cells[i][j].desc.mean)),
  );
  const colMeans = colLevels.map((_, j) =>
    neumaierMean(rowLevels.map((_, i) => cells[i][j].desc.mean)),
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
    const pctVar = ssTotal > 0 ? (ss / ssTotal) * 100 : 0;
    return { ss, df, ms, F, p, pctVar };
  };

  // Simple effects post-hoc (Sidak-adjusted pairwise comparisons across columns within each row level)
  const mSimple = a * ((b * (b - 1)) / 2);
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
          significant: pAdj < alpha,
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
      residual: { ss: ssError, df: dfError, ms: msError, pctVar: ssTotal > 0 ? (ssError / ssTotal) * 100 : 0 },
    },
    simpleEffects,
  };
}
