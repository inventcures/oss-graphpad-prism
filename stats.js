// log Gamma(a + 1/2) - log Gamma(a), via recurrence and Stirling expansion.
function halfRatio(a) {
  let correction = 0;
  while (a < 16) {
    correction -= Math.log1p(0.5 / a);
    a++;
  }
  const z = 1 / (a * a);
  return (
    correction +
    Math.log(a) / 2 +
    (-1 / 8 +
      z * (1 / 192 + z * (-1 / 640 + z * (17 / 14336 - (z * 31) / 18432)))) /
      a
  );
}

// Incomplete beta continued fraction (DLMF 8.17.22), modified Lentz iteration.
function fraction(x, a, b) {
  const safe = (n) => (Math.abs(n) < 1e-280 ? 1e-280 : n);
  let c = 1;
  let d = 1 / safe(1 - ((a + b) * x) / (a + 1));
  let product = d;
  for (let i = 1; i <= 1000; i++) {
    const s = a + 2 * i;
    const even = (i * (b - i) * x) / ((s - 1) * s);
    const odd = (-(a + i) * (a + b + i) * x) / (s * (s + 1));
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
  const r = (t * t) / df;
  const x = 1 / (1 + r);
  const y = r * x;
  if (!x) return 0;
  const factor = Math.exp(
    halfRatio(a) - Math.log(Math.PI) / 2 - a * Math.log1p(r) + Math.log(y) / 2,
  );
  return y > 1.5 / (a + 2.5)
    ? (factor * fraction(x, a, 0.5)) / a
    : 1 - 2 * factor * fraction(y, 0.5, a);
}

function critical(df) {
  // The largest 97.5th percentile for df >= 1 is 12.706...
  let lower = 0,
    upper = 13;
  for (let i = 0; i < 50; i++) {
    const mid = (lower + upper) / 2;
    if (twoSided(mid, df) > 0.05) lower = mid;
    else upper = mid;
  }
  return upper;
}

// When all values are within a factor of two, subtracting this origin is exact.
function origin(values) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (min * 2 >= max) return min;
  if (max * 2 <= min) return max;
  return 0;
}

function mean(values, offset = origin(values)) {
  if (values.length === 1) return values[0];
  // Keep the low bits when an addend is much smaller than the running sum.
  let sum = 0,
    correction = 0;
  for (const x of values) {
    const value = x - offset;
    const next = sum + value;
    correction +=
      Math.abs(sum) >= Math.abs(value)
        ? sum - next + value
        : value - next + sum;
    sum = next;
  }
  return offset + (sum + correction) / values.length;
}

function standardError(values, measurements = values) {
  // Constant decimal changes may differ by a few rounding units after subtraction.
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (max === min) return 0;
  const scale = Math.max(...measurements.map(Math.abs));
  if (max - min <= 10 * Number.EPSILON * scale)
    throw Error(
      "The variation is too small to distinguish from rounding. Check the original readings.",
    );
  const offset = origin(values);
  const centered = values.map((x) => x - offset);
  const m = mean(centered, 0);
  // hypot scales its arguments before squaring.
  return (
    Math.hypot(...centered.map((x) => x - m)) /
    Math.sqrt(values.length * (values.length - 1))
  );
}

export function analyze({
  rows,
  paired = false,
  repeats = false,
  reverse = false,
}) {
  const data = new Map();
  for (const [index, row] of rows.entries()) {
    if (row.length !== 3)
      throw Error(`Row ${index + 1} needs exactly three fields.`);
    const [id, name, raw] = row.map((x) => x.trim());
    if (row.some((value) => value !== value.trim()))
      throw Error(
        `Row ${index + 1} contains extra spaces. Remove spaces at the start or end of each cell.`,
      );
    if (!id || !name)
      throw Error(`Row ${index + 1} needs a unit ID and condition.`);
    if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(raw))
      throw Error(`Enter a numeric outcome in row ${index + 1}.`);
    const value = Number(raw);
    if (
      !Number.isFinite(value) ||
      (value === 0 && /[1-9]/.test(raw.split(/e/i)[0]))
    )
      throw Error(
        `The outcome in row ${index + 1} is outside the numeric range. Rescale the measurements.`,
      );
    if (!data.has(name)) {
      if (data.size === 2)
        throw Error(
          `Row ${index + 1} introduces a third condition, ${name}. Check its spelling or compare just two conditions.`,
        );
      data.set(name, new Map());
    }
    const units = data.get(name);
    if (units.has(id) && !repeats)
      throw Error(
        `Row ${index + 1} repeats ID ${id} in ${name}. Confirm averaging or correct the ID.`,
      );
    if (!units.has(id)) units.set(id, { row: index + 1, values: [] });
    units.get(id).values.push(value);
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
          `Row ${row} has ID ${id} in ${name} but no match in ${other}. Check the ID or add the missing measurement.`,
        );
      if (!paired && match)
        throw Error(
          `Row ${Math.max(row, match.row)} shares ID ${id} across conditions. Use distinct IDs for independent groups or pair measurements from the same unit.`,
        );
    }
  }
  for (const [name, units] of data)
    if (units.size < 2)
      throw Error(`${name} needs at least two independent units.`);
  const groups = Array.from(data, ([name, units]) => {
    const points = Array.from(units, ([id, { values }]) => ({
      id,
      value: mean(values),
    }));
    if (paired) points.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    return { name, points, mean: mean(points.map((p) => p.value)) };
  });
  if (reverse) groups.reverse();
  const [a, b] = groups.map((g) => g.points.map((p) => p.value));
  let difference, se, df;
  if (paired) {
    const changes = b.map((value, i) => value - a[i]);
    difference = mean(changes);
    se = standardError(changes, [...a, ...b]);
    df = changes.length - 1;
  } else {
    // Subtract the shared baseline before rounding either mean.
    const offset = origin([...a, ...b]);
    difference = offset
      ? mean(
          b.map((x) => x - offset),
          0,
        ) -
        mean(
          a.map((x) => x - offset),
          0,
        )
      : groups[1].mean - groups[0].mean;
    const sa = standardError(a),
      sb = standardError(b);
    se = Math.hypot(sa, sb);
    df =
      1 / ((sa / se) ** 4 / (a.length - 1) + (sb / se) ** 4 / (b.length - 1));
  }
  if (
    !(se > 10 * Number.EPSILON * Math.abs(difference)) ||
    se < 2 ** -1022 ||
    !Number.isFinite(se) ||
    !Number.isFinite(df) ||
    groups.some((group) => !Number.isFinite(group.mean))
  )
    throw Error(
      "Cannot estimate uncertainty. Check for zero variation or extreme values.",
    );
  const width = critical(df) * se;
  if (!Number.isFinite(Math.abs(difference) + width))
    throw Error(
      "Cannot estimate uncertainty at this scale. Rescale the measurements.",
    );
  return {
    groups,
    difference,
    low: difference - width,
    high: difference + width,
    p: twoSided(difference / se, df),
    df,
  };
}
