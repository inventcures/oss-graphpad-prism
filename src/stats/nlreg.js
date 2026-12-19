// Nonlinear & linear regression, curve comparison (Extra SS F-test + AICc),
// unknown interpolation, correlation (Pearson + Spearman), and Bland-Altman analysis.
import {
  arrayMin,
  arrayMax,
  tTwoSided,
  tCritical,
  fUpperTail,
  normalSf,
} from "./distributions.js";
import { neumaierMean, safeSD } from "./comparisons.js";

// Gauss-Jordan matrix inversion with partial pivoting.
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

// Solve linear system A * x = b via Gaussian elimination with partial pivoting.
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

// Damped Levenberg-Marquardt nonlinear least squares with box constraints & fixed masks.
export function levenbergMarquardt(fn, xs, ys, p0, options = {}) {
  const {
    maxIter = 250,
    tol = 1e-10,
    bounds = null,
    fixed = null,
    alpha = 0.05,
  } = options;
  const n = xs.length;
  const k = p0.length;
  const freeIdx = [];
  for (let j = 0; j < k; j++) if (!fixed || fixed[j] === null || fixed[j] === undefined) freeIdx.push(j);
  const m = freeIdx.length;
  const params = p0.slice();
  if (fixed) {
    for (let j = 0; j < k; j++) if (fixed[j] !== null && fixed[j] !== undefined) params[j] = fixed[j];
  }

  const clamp = (arr) => {
    if (!bounds) return arr;
    return arr.map((v, j) => {
      const b = bounds[j];
      if (!b) return v;
      let out = v;
      if (b[0] !== null && b[0] !== undefined && out < b[0]) out = b[0];
      if (b[1] !== null && b[1] !== undefined && out > b[1]) out = b[1];
      return out;
    });
  };
  const evalResiduals = (p) => {
    const r = new Array(n);
    let rss = 0;
    for (let i = 0; i < n; i++) {
      const pred = fn(xs[i], p);
      if (!Number.isFinite(pred)) return { r: null, rss: Infinity };
      const ri = ys[i] - pred;
      r[i] = ri;
      rss += ri * ri;
    }
    return { r, rss };
  };

  let current = clamp(params);
  let { r: res, rss } = evalResiduals(current);
  let lambda = 1e-3;
  let converged = false;

  const yMean = neumaierMean(ys);
  let sst = 0;
  for (let i = 0; i < n; i++) sst += Math.pow(ys[i] - yMean, 2);

  for (let iter = 0; iter < maxIter && m > 0; iter++) {
    // Central-difference Jacobian wrt free parameters (model sensitivity d(pred)/d(p))
    const J = Array.from({ length: n }, () => new Array(m).fill(0));
    for (let c = 0; c < m; c++) {
      const j = freeIdx[c];
      const h = Math.max(1e-7, 1e-6 * Math.abs(current[j]));
      const pPlus = current.slice();
      const pMinus = current.slice();
      pPlus[j] += h;
      pMinus[j] -= h;
      for (let i = 0; i < n; i++) {
        const yP = fn(xs[i], pPlus);
        const yM = fn(xs[i], pMinus);
        J[i][c] = Number.isFinite(yP) && Number.isFinite(yM) ? (yP - yM) / (2 * h) : 0;
      }
    }
    // Normal equations: (J^T J + lambda * diag(J^T J)) * delta = J^T r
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
      const A = JTJ.map((row, r) =>
        row.map((val, c) => (r === c ? val + lambda * Math.max(1e-8, Math.abs(val)) : val)),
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
    if (converged || (!accepted && lambda >= 1e11)) break;
  }

  // Final Jacobian & covariance matrix (J^T J)^-1 * s^2 for SEs and delta-method CI bands
  const df = Math.max(1, n - m);
  const s2 = rss / df;
  const rmse = Math.sqrt(s2);
  const ses = new Array(k).fill(0);
  let covFull = Array.from({ length: k }, () => new Array(k).fill(0));
  if (m > 0 && n > m) {
    const J = Array.from({ length: n }, () => new Array(m).fill(0));
    for (let c = 0; c < m; c++) {
      const j = freeIdx[c];
      const h = Math.max(1e-7, 1e-6 * Math.abs(current[j]));
      const pPlus = current.slice();
      const pMinus = current.slice();
      pPlus[j] += h;
      pMinus[j] -= h;
      for (let i = 0; i < n; i++) {
        const yP = fn(xs[i], pPlus);
        const yM = fn(xs[i], pMinus);
        J[i][c] = Number.isFinite(yP) && Number.isFinite(yM) ? (yP - yM) / (2 * h) : 0;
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
  const adjR2 = n > m + 1 ? 1 - ((1 - r2) * (n - 1)) / (n - m - 1) : r2;
  // Corrected AICc (Motulsky & Christopoulos): K = m + 1 (variance param)
  const K = m + 1;
  const aic = n * Math.log(Math.max(1e-300, rss / n)) + 2 * K;
  const aicc = n - K - 1 > 0 ? aic + (2 * K * (K + 1)) / (n - K - 1) : Infinity;

  // Wald-Wolfowitz runs test on residual signs ordered by X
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
    residuals: res,
  };
}

function computeRunsTest(xs, res) {
  const paired = xs.map((x, i) => ({ x, r: res[i] })).sort((a, b) => a.x - b.x);
  const signs = paired.map((o) => (o.r > 0 ? 1 : o.r < 0 ? -1 : 0)).filter((s) => s !== 0);
  const nPos = signs.filter((s) => s > 0).length;
  const nNeg = signs.length - nPos;
  if (nPos < 2 || nNeg < 2) return NaN;
  let runs = 1;
  for (let i = 1; i < signs.length; i++) if (signs[i] !== signs[i - 1]) runs++;
  const mu = 1 + (2 * nPos * nNeg) / (nPos + nNeg);
  const varR =
    (2 * nPos * nNeg * (2 * nPos * nNeg - nPos - nNeg)) /
    ((nPos + nNeg) * (nPos + nNeg) * (nPos + nNeg - 1));
  if (varR <= 0) return NaN;
  const z = (Math.abs(runs - mu) - 0.5) / Math.sqrt(varR);
  return z <= 0 ? 1 : Math.min(1, 2 * normalSf(z));
}

// Model registry (4PL parameterized in logIC50 space for strictly positive asymmetric CIs).
export const XY_MODELS = {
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
        [yMin, yMax, mid, -1.0],
        [yMin, yMax, xMin + 0.3 * (xMax - xMin), -1.0],
        [yMin, yMax, xMin + 0.7 * (xMax - xMin), -1.0],
        [yMin, yMax, mid, -2.0],
        [yMin, yMax, mid, -0.6],
      ];
    },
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
        [yMin, yMax, mid, 1.0],
        [yMin, yMax, xMin + 0.3 * (xMax - xMin), 1.0],
        [yMin, yMax, xMin + 0.7 * (xMax - xMin), 1.0],
        [yMin, yMax, mid, 2.0],
        [yMin, yMax, mid, 0.6],
      ];
    },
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
        [yMin, yMax, mid, -1.0, 1.0],
        [yMin, yMax, mid, 1.0, 1.0],
      ];
    },
    bounds: [null, null, null, null, [0.05, 20]],
  },
  "michaelis-menten": {
    id: "michaelis-menten",
    label: "Michaelis-Menten Enzyme Kinetics",
    paramNames: ["Vmax", "Km"],
    equation: "Y = Vmax * X / (Km + X)",
    fn: (x, p) => (p[0] * x) / (p[1] + x),
    starts: (xs, ys) => {
      const yMax = Math.max(1e-6, arrayMax(ys));
      const xMed = 0.5 * (arrayMin(xs) + arrayMax(xs));
      return [
        [yMax * 1.1, Math.max(1e-6, xMed * 0.5)],
        [yMax * 1.3, Math.max(1e-6, xMed)],
      ];
    },
    bounds: [[0, null], [1e-12, null]],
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
        [yMax, yMin, 0.5 / spanX],
      ];
    },
    bounds: [null, null, [1e-12, null]],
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
        [yMin, yMax, 0.5 / spanX],
      ];
    },
    bounds: [null, null, [1e-12, null]],
  },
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
      alpha: options.alpha || 0.05,
    });
    if (!best || res.rss < best.rss) best = res;
  }
  // Build smooth curve with delta-method 95% pointwise CI band
  const xMin = arrayMin(xs);
  const xMax = arrayMax(xs);
  const nPts = 80;
  const tCrit = tCritical(best.df, options.alpha || 0.05);
  const curve = [];
  for (let i = 0; i <= nPts; i++) {
    const x = xMin + (i / nPts) * (xMax - xMin);
    const y = spec.fn(x, best.params);
    // Gradient wrt params for delta-method band
    const grad = best.params.map((_, j) => {
      const h = Math.max(1e-7, 1e-6 * Math.abs(best.params[j]));
      const pP = best.params.slice();
      const pM = best.params.slice();
      pP[j] += h;
      pM[j] -= h;
      return (spec.fn(x, pP) - spec.fn(x, pM)) / (2 * h);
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
      ciHigh: y + tCrit * seY,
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
    // Strictly positive asymmetric 95% CI via log-space back-transform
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
    curve,
  };
}

function spearmanRho(xs, ys) {
  const rank = (arr) => {
    const idx = arr.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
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
  const seIntercept = Math.sqrt(s2 * (1 / n + (mx * mx) / sxx));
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
    const x = xMin + (i / 60) * (xMax - xMin);
    const y = intercept + slope * x;
    const seY = Math.sqrt(s2 * (1 / n + Math.pow(x - mx, 2) / sxx));
    const sePred = Math.sqrt(s2 * (1 + 1 / n + Math.pow(x - mx, 2) / sxx));
    curve.push({
      x,
      y,
      ciLow: y - tCrit * seY,
      ciHigh: y + tCrit * seY,
      predLow: y - tCrit * sePred,
      predHigh: y + tCrit * sePred,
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
      [slope - tCrit * seSlope, slope + tCrit * seSlope],
    ],
    rss,
    sst: syy,
    r2,
    adjR2: n > 2 ? 1 - ((1 - r2) * (n - 1)) / (n - 2) : r2,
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
      p,
    },
    curve,
  };
}

// Compute aggregated XY points (mean, sd, sem per unique X) for plotting error bars.
function summarizeSeriesByX(points) {
  const byX = new Map();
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

export function analyzeXY({
  series,
  model = "4pl-inhibitor",
  alpha = 0.05,
  fixed = null,
  blandAltman = false,
}) {
  const fits = series.map((s) => {
    const valid = s.points.filter((pt) => !pt.excluded && Number.isFinite(pt.x) && Number.isFinite(pt.y));
    const xs = valid.map((p) => p.x);
    const ys = valid.map((p) => p.y);
    const summary = summarizeSeriesByX(valid);
    if (valid.length < 3) {
      return { name: s.name, points: valid, summary, insufficient: true, modelId: model };
    }
    const fit =
      model === "linear"
        ? fitLinear(xs, ys, alpha)
        : fitSingleNonlinear(xs, ys, model, { alpha, fixed });
    return { name: s.name, points: valid, summary, ...fit };
  });

  let curveComparison = null;
  if (
    series.length >= 2 &&
    (model === "4pl-inhibitor" || model === "4pl-agonist") &&
    !fits[0].insufficient &&
    !fits[1].insufficient
  ) {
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
        points: pts.map((p, i) => ({ x: avgs[i], y: diffs[i], id: p.id })),
      };
    }
  }

  return {
    paradigm: "xy",
    model,
    alpha,
    fits,
    curveComparison,
    blandAltman: ba,
  };
}

// Extra Sum-of-Squares F-test comparing separate curves vs shared LogIC50 parameter.
export function compareCurvesFTest(seriesA, seriesB, modelId = "4pl-inhibitor", alpha = 0.05) {
  const ptsA = seriesA.points.filter((p) => !p.excluded && Number.isFinite(p.x) && Number.isFinite(p.y));
  const ptsB = seriesB.points.filter((p) => !p.excluded && Number.isFinite(p.x) && Number.isFinite(p.y));
  const fitA = fitSingleNonlinear(ptsA.map((p) => p.x), ptsA.map((p) => p.y), modelId, { alpha });
  const fitB = fitSingleNonlinear(ptsB.map((p) => p.x), ptsB.map((p) => p.y), modelId, { alpha });

  const rssSep = fitA.rss + fitB.rss;
  const dfSep = fitA.n + fitB.n - 8;

  // Global null model: shared LogIC50 (7 free params: B1, T1, H1, B2, T2, H2, LogIC50_shared)
  const spec = XY_MODELS[modelId];
  const combinedX = ptsA.map((p) => p.x).concat(ptsB.map((p) => p.x));
  const combinedY = ptsA.map((p) => p.y).concat(ptsB.map((p) => p.y));
  const isB = ptsA.map(() => 0).concat(ptsB.map(() => 1));
  const idx = combinedX.map((_, i) => i);
  const sharedFn = (i, p) => {
    const x = combinedX[i];
    if (isB[i] === 0) return spec.fn(x, [p[0], p[1], p[6], p[2]]);
    return spec.fn(x, [p[3], p[4], p[6], p[5]]);
  };
  const p0Shared = [
    fitA.params[0],
    fitA.params[1],
    fitA.params[3],
    fitB.params[0],
    fitB.params[1],
    fitB.params[3],
    0.5 * (fitA.params[2] + fitB.params[2]),
  ];
  const nullFit = levenbergMarquardt(sharedFn, idx, combinedY, p0Shared, { alpha });
  const dfNull = combinedY.length - 7;
  const df1 = dfNull - dfSep; // 1
  const df2 = dfSep;
  const num = Math.max(0, (nullFit.rss - rssSep) / df1);
  const den = rssSep / Math.max(1, df2);
  const F = den > 0 ? num / den : 0;
  const p = df2 > 0 ? fUpperTail(F, df1, df2) : 1;

  const nTot = combinedY.length;
  const aiccSep =
    nTot * Math.log(Math.max(1e-300, rssSep / nTot)) +
    2 * 9 +
    (2 * 9 * 10) / Math.max(1, nTot - 10);
  const aiccShared =
    nTot * Math.log(Math.max(1e-300, nullFit.rss / nTot)) +
    2 * 8 +
    (2 * 8 * 9) / Math.max(1, nTot - 9);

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
    deltaAICc: aiccShared - aiccSep, // positive favors separate IC50s
    preferSeparate: p < alpha,
  };
}

// Analytically invert fitted curve to interpolate unknown X concentrations from measured Y.
export function interpolateUnknowns(fit, unknownYs) {
  return unknownYs.map((y) => {
    if (!Number.isFinite(y)) return { y, x: NaN, outOfRange: true, reason: "Non-numeric Y" };
    if (fit.modelId === "linear") {
      const [b, m] = fit.params;
      if (m === 0) return { y, x: NaN, outOfRange: true, reason: "Zero slope" };
      return { y, x: (y - b) / m, outOfRange: false };
    }
    if (fit.modelId === "4pl-inhibitor" || fit.modelId === "4pl-agonist") {
      const [bottom, top, logMid, hill] = fit.params;
      const ratio = (top - bottom) / (y - bottom) - 1;
      if (ratio <= 0 || !Number.isFinite(ratio)) {
        return { y, x: NaN, outOfRange: true, reason: "Outside fitted asymptotes" };
      }
      const logX = logMid - Math.log10(ratio) / hill;
      return { y, x: logX, concentration: Math.pow(10, logX), outOfRange: false };
    }
    if (fit.modelId === "michaelis-menten") {
      const [vmax, km] = fit.params;
      if (y <= 0 || y >= vmax) return { y, x: NaN, outOfRange: true, reason: "Outside (0, Vmax)" };
      return { y, x: (km * y) / (vmax - y), outOfRange: false };
    }
    if (fit.modelId === "exp-decay") {
      const [y0, plateau, k] = fit.params;
      const r = (y - plateau) / (y0 - plateau);
      if (r <= 0) return { y, x: NaN, outOfRange: true, reason: "Outside decay range" };
      return { y, x: -Math.log(r) / k, outOfRange: false };
    }
    return { y, x: NaN, outOfRange: true, reason: "Inversion unsupported" };
  });
}
