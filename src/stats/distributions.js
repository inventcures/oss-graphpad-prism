// Double-precision statistical distributions & diagnostic tests.
// Zero external dependencies; safe iterative loops (no unbounded spread calls).

const SQRT2 = Math.SQRT2;
const LOG_SQRT_2PI = 0.5 * Math.log(2 * Math.PI);

// Safe iterative min/max/median helpers (avoid call-stack overflow on large arrays)
export function arrayMin(values) {
  let m = Infinity;
  for (let i = 0; i < values.length; i++) if (values[i] < m) m = values[i];
  return m;
}
export function arrayMax(values) {
  let m = -Infinity;
  for (let i = 0; i < values.length; i++) if (values[i] > m) m = values[i];
  return m;
}
export function quantileType7(sorted, p) {
  const n = sorted.length;
  if (!n) return NaN;
  if (n === 1) return sorted[0];
  const h = (n - 1) * p;
  const lo = Math.floor(h);
  const hi = Math.min(n - 1, lo + 1);
  return sorted[lo] + (h - lo) * (sorted[hi] - sorted[lo]);
}
export function median(values) {
  if (!values.length) return NaN;
  const sorted = values.slice().sort((a, b) => a - b);
  return quantileType7(sorted, 0.5);
}

// Lanczos approximation (g = 7, n = 9) for ln Gamma(z), ~14 digits across Re(z) > 0.
const LANCZOS_G = 7;
const LANCZOS_C = [
  0.99999999999980993, 676.5203681218851, -1259.1392167224028,
  771.32342877765313, -176.61502916214059, 12.507343278686905,
  -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
];

export function lnGamma(z) {
  if (z < 0.5) {
    return (
      Math.log(Math.PI / Math.sin(Math.PI * z)) - lnGamma(1 - z)
    );
  }
  let x = LANCZOS_C[0];
  const zm = z - 1;
  for (let i = 1; i < LANCZOS_C.length; i++) x += LANCZOS_C[i] / (zm + i);
  const t = zm + LANCZOS_G + 0.5;
  return LOG_SQRT_2PI + (zm + 0.5) * Math.log(t) - t + Math.log(x);
}

// log Gamma(a + 1/2) - log Gamma(a), via recurrence + Stirling (exact cancellation-free).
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
function betaFraction(x, a, b) {
  const safe = (n) => (Math.abs(n) < 1e-280 ? 1e-280 : n);
  let c = 1;
  let d = 1 / safe(1 - ((a + b) * x) / (a + 1));
  let product = d;
  for (let i = 1; i <= 1000; i++) {
    const s = a + 2 * i;
    const even = (i * (b - i) * x) / ((s - 1) * s);
    const odd = (-(a + i) * (a + b + i) * x) / (s * (s + 1));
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

export function regIncBeta(x, a, b) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const lnPrefix =
    lnGamma(a + b) -
    lnGamma(a) -
    lnGamma(b) +
    a * Math.log(x) +
    b * Math.log1p(-x);
  const front = Math.exp(lnPrefix);
  if (x < (a + 1) / (a + b + 2)) {
    return Math.min(1, Math.max(0, (front * betaFraction(x, a, b)) / a));
  }
  return Math.min(
    1,
    Math.max(0, 1 - (front * betaFraction(1 - x, b, a)) / b),
  );
}

// Regularized lower incomplete gamma P(a, x) via series expansion.
function gammaSeries(a, x) {
  let sum = 1 / a;
  let term = sum;
  for (let n = 1; n <= 1000; n++) {
    term *= x / (a + n);
    sum += term;
    if (Math.abs(term) < Math.abs(sum) * 1e-15) {
      return sum * Math.exp(-x + a * Math.log(x) - lnGamma(a));
    }
  }
  return sum * Math.exp(-x + a * Math.log(x) - lnGamma(a));
}

// Regularized upper incomplete gamma Q(a, x) via modified Lentz continued fraction.
function gammaCF(a, x) {
  const safe = (n) => (Math.abs(n) < 1e-280 ? 1e-280 : n);
  let b = x + 1 - a;
  let c = 1 / 1e-280;
  let d = 1 / safe(b);
  let h = d;
  for (let i = 1; i <= 1000; i++) {
    const an = -i * (i - a);
    b += 2;
    d = 1 / safe(an * d + b);
    c = safe(b + an / c);
    const del = c * d;
    h *= del;
    if (Math.abs(del - 1) < 1e-14) break;
  }
  return Math.exp(-x + a * Math.log(x) - lnGamma(a)) * h;
}

export function regIncGammaP(a, x) {
  if (x <= 0) return 0;
  if (x < a + 1) return Math.min(1, Math.max(0, gammaSeries(a, x)));
  return Math.min(1, Math.max(0, 1 - gammaCF(a, x)));
}

export function regIncGammaQ(a, x) {
  if (x <= 0) return 1;
  if (x < a + 1) return Math.min(1, Math.max(0, 1 - gammaSeries(a, x)));
  return Math.min(1, Math.max(0, gammaCF(a, x)));
}

// Standard normal CDF via exact relation to incomplete gamma P(1/2, z^2/2).
export function normalCdf(z) {
  if (!Number.isFinite(z)) return z > 0 ? 1 : 0;
  if (z === 0) return 0.5;
  const az = Math.abs(z);
  if (az > 38) return z > 0 ? 1 : 0;
  const p = 0.5 * regIncGammaQ(0.5, 0.5 * az * az);
  return z > 0 ? 1 - p : p;
}

// Standard normal upper-tail survival function P(Z > z) without cancellation.
export function normalSf(z) {
  if (!Number.isFinite(z)) return z > 0 ? 0 : 1;
  if (z === 0) return 0.5;
  const az = Math.abs(z);
  if (az > 38) return z > 0 ? 0 : 1;
  const q = 0.5 * regIncGammaQ(0.5, 0.5 * az * az);
  return z > 0 ? q : 1 - q;
}

// Peter J. Acklam's rational approximation for standard normal quantile (< 1.15e-9 error),
// polished with 1 Halley refinement step to reach ~1e-15 accuracy.
export function normalInv(p) {
  if (p <= 0) return -Infinity;
  if (p >= 1) return Infinity;
  if (p === 0.5) return 0;
  const a = [
    -3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2,
    1.38357751867269e2, -3.066479806614716e1, 2.506628277459239,
  ];
  const b = [
    -5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2,
    6.680131188771972e1, -1.328068155288572e1,
  ];
  const c = [
    -7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838,
    -2.549732539343734, 4.374664141464968, 2.938163982698783,
  ];
  const d = [
    7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996,
    3.754408661907416,
  ];
  const pLow = 0.02425;
  const pHigh = 1 - pLow;
  let x;
  if (p < pLow) {
    const q = Math.sqrt(-2 * Math.log(p));
    x =
      (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  } else if (p <= pHigh) {
    const q = p - 0.5;
    const r = q * q;
    x =
      ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) *
        q) /
      (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  } else {
    const q = Math.sqrt(-2 * Math.log(1 - p));
    x =
      -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  // 1 Halley step for machine precision
  const e = normalCdf(x) - p;
  const u = e * Math.sqrt(2 * Math.PI) * Math.exp(0.5 * x * x);
  x = x - u / (1 + 0.5 * x * u);
  return x;
}

// Preserved from Fieldglass v0.2.0: exact two-sided Student's t p-value.
export function tTwoSided(t, df) {
  if (!Number.isFinite(t)) return 0;
  if (t === 0) return 1;
  const a = df / 2;
  const r = (t * t) / df;
  const x = 1 / (1 + r);
  const y = r * x;
  if (!x) return 0;
  const factor = Math.exp(
    halfRatio(a) - Math.log(Math.PI) / 2 - a * Math.log1p(r) + Math.log(y) / 2,
  );
  return Math.min(
    1,
    Math.max(
      0,
      y > 1.5 / (a + 2.5)
        ? (factor * betaFraction(x, a, 0.5)) / a
        : 1 - 2 * factor * betaFraction(y, 0.5, a),
    ),
  );
}

export function tCritical(df, alpha = 0.05) {
  if (df <= 0 || alpha <= 0 || alpha >= 1) return NaN;
  // Bracket upper bound safely even for very small alpha or df = 1.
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

export function fUpperTail(F, df1, df2) {
  if (F <= 0) return 1;
  if (!Number.isFinite(F)) return 0;
  const x = df2 / (df2 + df1 * F);
  return regIncBeta(x, df2 / 2, df1 / 2);
}

export function chi2UpperTail(x, df) {
  if (x <= 0) return 1;
  if (!Number.isFinite(x)) return 0;
  return regIncGammaQ(df / 2, x / 2);
}

// 24-point Gauss-Legendre nodes and weights on [-1, 1]
const GL24_X = [
  -0.9951872199970213, -0.9747285559713095, -0.9382745520027328,
  -0.8864155270044011, -0.820001985973903, -0.7401241915785544,
  -0.6480936519369755, -0.5454214713888396, -0.4337935076260451,
  -0.3150426796961634, -0.1911188674736163, -0.0640568928626056,
  0.0640568928626056, 0.1911188674736163, 0.3150426796961634,
  0.4337935076260451, 0.5454214713888396, 0.6480936519369755,
  0.7401241915785544, 0.820001985973903, 0.8864155270044011,
  0.9382745520027328, 0.9747285559713095, 0.9951872199970213,
];
const GL24_W = [
  0.0123412297999872, 0.0285313886289337, 0.0442774388174198,
  0.0592985849154368, 0.0733464814110803, 0.0861901615319533,
  0.0976186521041139, 0.1074442701159656, 0.1155056680537256,
  0.1216704729278034, 0.1258374563468283, 0.1279381953467522,
  0.1279381953467522, 0.1258374563468283, 0.1216704729278034,
  0.1155056680537256, 0.1074442701159656, 0.0976186521041139,
  0.0861901615319533, 0.0733464814110803, 0.0592985849154368,
  0.0442774388174198, 0.0285313886289337, 0.0123412297999872,
];

function stdNormalPdf(z) {
  return Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
}

// Normal range CDF: P(W <= w) = k * int_{-inf}^{inf} phi(z) * (Phi(z+w) - Phi(z))^{k-1} dz
function rangeCdfNormal(w, k) {
  if (w <= 0) return 0;
  // Composite 24-pt GL over [-6, 6] split into 2 panels for accuracy on narrow tails.
  const panels = [
    [-6, 0],
    [0, 6],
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

// Exact upper-tail p-value for Tukey's Studentized Range distribution Q_{k, df}.
export function studentizedRangePValue(q, k, df) {
  if (q <= 0) return 1;
  if (k <= 2) return tTwoSided(q / SQRT2, df);
  if (!Number.isFinite(df) || df > 5000) {
    return Math.min(1, Math.max(0, 1 - rangeCdfNormal(q, k)));
  }
  // Integrate over chi/sqrt(df) = u, concentrating panels around u = 1.
  const s = Math.sqrt(1 / (2 * df));
  const lo = Math.max(1e-5, 1 - 6.5 * s);
  const hi = 1 + 6.5 * s;
  const lnConst =
    0.5 * df * Math.log(df) -
    0.5 * df * Math.log(2) -
    lnGamma(df / 2);
  // 2 composite panels across [lo, 1] and [1, hi]
  const panels = [
    [lo, Math.min(hi, 1)],
    [Math.min(hi, 1), hi],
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
      // Density of U = sqrt(chi2_df / df): f_U(u) = 2 * C * u^{df-1} * exp(-df * u^2 / 2)
      const lnPdf =
        Math.log(2) + lnConst + (df - 1) * Math.log(u) - 0.5 * df * u * u;
      if (lnPdf > -700) {
        sum += GL24_W[i] * Math.exp(lnPdf) * rangeCdfNormal(q * u, k);
      }
    }
    cdf += half * sum;
  }
  return Math.min(1, Math.max(0, 1 - cdf));
}

export function studentizedRangeCritical(k, df, alpha = 0.05) {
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

// Two-sided Dunnett's p-value comparing m = kGroups - 1 treatments against control (index 0).
// Uses exact conditional independence representation:
//   P(max_j |T_j| <= d) = E_{U, Z}[ prod_{j=1}^m (Phi((d*U - sqrt(r_j)*Z)/sqrt(1-r_j)) - Phi((-d*U - sqrt(r_j)*Z)/sqrt(1-r_j))) ]
export function dunnettPValue(tAbs, kGroups, df, groupNs) {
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
    // Integrate Z over [-6, 6]
    let total = 0;
    const half = 6;
    for (let i = 0; i < GL24_X.length; i++) {
      const z = half * GL24_X[i];
      let prod = 1;
      for (let j = 0; j < m; j++) {
        const { sr, s1r } = sqrts[j];
        const up = (c - sr * z) / s1r;
        const lo = (-c - sr * z) / s1r;
        const p = normalCdf(up) - normalCdf(lo);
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

  if (!Number.isFinite(df) || df > 5000) {
    return Math.min(1, Math.max(0, 1 - condProb(tAbs)));
  }

  const s = Math.sqrt(1 / (2 * df));
  const lo = Math.max(1e-5, 1 - 6.5 * s);
  const hi = 1 + 6.5 * s;
  const lnConst =
    0.5 * df * Math.log(df) -
    0.5 * df * Math.log(2) -
    lnGamma(df / 2);
  const panels = [
    [lo, Math.min(hi, 1)],
    [Math.min(hi, 1), hi],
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
      const lnPdf =
        Math.log(2) + lnConst + (df - 1) * Math.log(u) - 0.5 * df * u * u;
      if (lnPdf > -700) {
        sum += GL24_W[i] * Math.exp(lnPdf) * condProb(tAbs * u);
      }
    }
    cdf += half * sum;
  }
  return Math.min(1, Math.max(0, 1 - cdf));
}

// Royston (1995) Algorithm AS R94 Shapiro-Wilk normality test (3 <= n <= 5000).
function poly(cc, nord, x) {
  let ret = cc[0];
  if (nord > 1) {
    let p = x * cc[nord - 1];
    for (let j = nord - 2; j >= 1; j--) p = (p + cc[j]) * x;
    ret += p;
  }
  return ret;
}

export function shapiroWilk(values) {
  const n = values.length;
  if (n < 3 || n > 5000) {
    return { W: NaN, p: NaN, normal: null, skipped: true, reason: "Requires 3 to 5,000 observations." };
  }
  const x = values.slice().sort((a, b) => a - b);
  const range = x[n - 1] - x[0];
  if (range === 0) {
    return { W: 1, p: 1, normal: true, constant: true };
  }
  // Normalize to [0, 1] to avoid overflow/underflow
  const y = x.map((v) => (v - x[0]) / range);

  const c1 = [0, 0.221157, -0.147981, -2.07119, 4.434685, -2.706056];
  const c2 = [0, 0.042981, -0.293762, -1.752461, 5.682633, -3.582633];
  const c3 = [0.544, -0.39978, 0.025054, -6.714e-4];
  const c4 = [1.3822, -0.77857, 0.062767, -0.0020322];
  const c5 = [-1.5861, -0.31082, -0.083751, 0.0038915];
  const c6 = [-0.4803, -0.082676, 0.0030302];
  const g = [-2.273, 0.459];

  const nn2 = Math.floor(n / 2);
  const a = new Array(nn2 + 1).fill(0);

  if (n === 3) {
    a[1] = 0.7071067811865475;
  } else {
    let summ2 = 0;
    const m = new Array(nn2 + 1).fill(0);
    for (let i = 1; i <= nn2; i++) {
      // Upper-tail expected normal order statistics m_i > 0 for i = n, n-1, ...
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
        (summ2 - 2 * m[1] * m[1] - 2 * m[2] * m[2]) /
          (1 - 2 * a1 * a1 - 2 * a2 * a2),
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

  // Mean and sum of squares on normalized [0, 1] scale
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
  const W = Math.min(1, Math.max(0, (sa * sa) / ss));
  const w1 = Math.max(1e-16, 1 - W);

  let pw;
  if (n === 3) {
    const pi6 = 1.909859317102744; // 6 / pi
    const stqr = 1.0471975511965976; // pi / 3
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

// Brown-Forsythe test for equality of variances (median-centered Levene 1-way ANOVA).
export function brownForsytheVariance(groups) {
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
      equalVariance: ssBetween === 0,
    };
  }
  const F = ssBetween / df1 / (ssWithin / df2);
  const p = fUpperTail(F, df1, df2);
  return { F, df1, df2, p, equalVariance: p >= 0.05 };
}

// Two-sided Grubbs' test for a single outlier (n >= 3).
export function grubbsOutlier(values, alpha = 0.05) {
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
  const tCritVal = tCritical(n - 2, alpha / n); // two-sided at alpha/(2n) per tail = alpha/n two-sided
  const Gcrit = ((n - 1) / Math.sqrt(n)) * Math.sqrt((tCritVal * tCritVal) / (n - 2 + tCritVal * tCritVal));
  const denom = (n - 1) * (n - 1) / n - G * G;
  let p = 0;
  if (denom > 0) {
    const tObs = Math.sqrt(((n - 2) * G * G) / denom);
    p = Math.min(1, n * tTwoSided(tObs, n - 2));
  }
  return {
    G,
    Gcrit,
    p,
    outlierIndex,
    value: values[outlierIndex],
    isOutlier: p < alpha,
  };
}

// 1D ROUT outlier detection (Motulsky & Brown 2006, BMC Bioinformatics 7:123):
// Lorentzian robust location + RSDR (P68.27 * N/(N-1)) + Benjamini-Hochberg over top 30%.
export function routOutliers(values, Q = 0.01) {
  const n = values.length;
  if (n < 4) return { outlierIndices: [], median: median(values), rsdr: 0, Q };
  const med = median(values);
  const absDevs = values.map((v) => Math.abs(v - med));
  const mad = median(absDevs);
  if (mad === 0) {
    // Fallback: flag values strictly unequal to median only if majority identical
    const outlierIndices = [];
    for (let i = 0; i < n; i++) if (values[i] !== med) outlierIndices.push(i);
    return { outlierIndices: outlierIndices.length <= n * 0.3 ? outlierIndices : [], median: med, rsdr: 0, Q };
  }
  const scale = mad / 0.6744897501960817;
  // Robust Lorentzian location via IRLS starting at median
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

  // Sort ascending by residual magnitude and run BH FDR on top 30%
  absRes.sort((a, b) => a.r - b.r);
  const df = n - 1;
  const start = Math.max(0, Math.floor(n * 0.7));
  let cutoff = -1;
  for (let k = start; k < n; k++) {
    const rank = k + 1;
    const t = absRes[k].r / rsdr;
    const p = tTwoSided(t, df);
    const alphaI = (Q * (n - rank + 1)) / n;
    if (p <= alphaI) {
      cutoff = k;
      break;
    }
  }
  const outlierIndices = cutoff >= 0 ? absRes.slice(cutoff).map((o) => o.i).sort((a, b) => a - b) : [];
  return { outlierIndices, median: mu, rsdr, Q };
}
