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

function mean(values) {
  return values.reduce((sum, x) => sum + x, 0) / values.length;
}

function varianceOfMean(values) {
  const m = mean(values);
  return (
    values.reduce((sum, x) => sum + (x - m) ** 2, 0) /
    values.length /
    (values.length - 1)
  );
}

export function analyze({ rows, paired, repeats, reverse }) {
  const data = new Map();
  for (const [index, row] of rows.entries()) {
    if (row.length !== 3)
      throw Error(`Row ${index + 1} needs exactly three fields.`);
    const [id, name, raw] = row.map((x) => x.trim());
    if (!id || !name)
      throw Error(`Row ${index + 1} needs a unit ID and condition.`);
    if (
      !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(raw) ||
      !Number.isFinite(Number(raw))
    )
      throw Error(`Enter a numeric outcome in row ${index + 1}.`);
    if (!data.has(name)) data.set(name, new Map());
    const units = data.get(name);
    if (units.has(id) && !repeats)
      throw Error(
        `Repeated ID ${id} in ${name}. Confirm averaging or correct the ID.`,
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
      "Independent groups cannot share unit IDs. Check IDs or choose paired analysis.",
    );
  const groups = Array.from(data, ([name, units]) => {
    const points = Array.from(units, ([id, values]) => ({
      id,
      value: mean(values),
    }));
    if (paired) points.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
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
    const va = varianceOfMean(a),
      vb = varianceOfMean(b);
    variance = va + vb;
    df =
      1 /
      ((va / variance) ** 2 / (a.length - 1) +
        (vb / variance) ** 2 / (b.length - 1));
  }
  if (
    !(variance > 0) ||
    !Number.isFinite(variance) ||
    !Number.isFinite(difference)
  )
    throw Error(
      "Cannot estimate uncertainty. Check for zero variation or extreme values.",
    );
  const se = Math.sqrt(variance);
  const width = critical(df) * se;
  return {
    groups,
    difference,
    low: difference - width,
    high: difference + width,
    p: twoSided(difference / se, df),
    df,
  };
}
