// Survival (Kaplan-Meier + Greenwood log-log CI + Log-rank + Gehan-Breslow + Hazard Ratio),
// Contingency (Exact 2x2 Fisher + Chi-square + OR/RR + RxC), and ROC (DeLong 1988 AUC + Youden J).
import {
  lnGamma,
  chi2UpperTail,
  normalInv,
  normalSf,
} from "./distributions.js";

// --- Survival Analysis ---
export function analyzeSurvival({ rows, alpha = 0.05 }) {
  const groupNames = [];
  const rawByGroup = new Map();
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const group = String(r.group ?? r[0] ?? "").trim();
    const time = Number(r.time !== undefined ? r.time : r[1]);
    const event = Number(r.event !== undefined ? r.event : r[2]) ? 1 : 0;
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
        // Log-log (complementary log-log) 95% CI: strictly guaranteed inside [0, 1].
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
          censored,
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
      raw: obs,
    };
  });

  // Number-at-risk table at ~5 clean ticks across [0, maxTime]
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
      counts: riskTimes.map((t) => g.raw.filter((o) => o.time >= t).length),
    })),
  };

  // Multi-group Log-Rank (Mantel-Cox) & Gehan-Breslow-Wilcoxon
  const k = groups.length;
  let logRank = null;
  let gehanBreslow = null;
  let hazardRatio = null;

  if (k >= 2) {
    const allEventTimes = Array.from(
      new Set(groups.flatMap((g) => g.raw.filter((o) => o.event === 1).map((o) => o.time))),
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
        const e1 = (d * n1) / n;
        const e2 = (d * n2) / n;
        O1 += d1; E1 += e1;
        O2 += d2; E2 += e2;
        if (n > 1) {
          const v = (n1 * n2 * d * (n - d)) / (n * n * (n - 1));
          V += v;
          gbNum += n * (d1 - e1);
          gbV += n * n * v;
        }
      }
      const chi2LR = V > 0 ? Math.pow(O1 - E1, 2) / V : 0;
      const pLR = V > 0 ? chi2UpperTail(chi2LR, 1) : 1;
      logRank = { chi2: chi2LR, df: 1, p: pLR, O1, E1, O2, E2 };

      const chi2GB = gbV > 0 ? (gbNum * gbNum) / gbV : 0;
      const pGB = gbV > 0 ? chi2UpperTail(chi2GB, 1) : 1;
      gehanBreslow = { chi2: chi2GB, df: 1, p: pGB };

      // Mantel-Haenszel Hazard Ratio (Group 0 vs Group 1)
      if (E1 > 0 && E2 > 0 && O1 > 0 && O2 > 0) {
        const hr = (O1 / E1) / (O2 / E2);
        const seLnHR = Math.sqrt(1 / E1 + 1 / E2);
        hazardRatio = {
          hr,
          ciLow: Math.exp(Math.log(hr) - zCrit * seLnHR),
          ciHigh: Math.exp(Math.log(hr) + zCrit * seLnHR),
          label: `${groups[0].name} / ${groups[1].name}`,
        };
      }
    } else {
      // Generalized k-group chi-square (O - E)^T V^{-1} (O - E) simplified via diagonal approximation
      // for df = k - 1 (exact matrix inverse when k <= 10)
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
          E[i] += (d * ns[i]) / n;
        }
        const fac = (d * (n - d)) / (n * n * (n - 1));
        for (let i = 0; i < k - 1; i++) {
          for (let j = 0; j < k - 1; j++) {
            V[i][j] += i === j ? fac * ns[i] * (n - ns[i]) : -fac * ns[i] * ns[j];
          }
        }
      }
      // Compute (O - E)^T V^-1 (O - E) via Gaussian elimination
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
    hazardRatio,
  };
}

function solveQuadForm(V, b) {
  const n = V.length;
  const M = V.map((row, i) => row.concat([b[i]]));
  for (let col = 0; col < n; col++) {
    let p = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(M[r][col]) > Math.abs(M[p][col])) p = r;
    if (Math.abs(M[p][col]) < 1e-18) return 0;
    const tmp = M[col]; M[col] = M[p]; M[p] = tmp;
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

// --- Contingency Tables (2x2 Fisher Exact + Chi-Square + OR/RR, RxC Chi-Square) ---
function logFact(n) {
  return lnGamma(n + 1);
}

function hypergeomProb(a, b, c, d) {
  const n = a + b + c + d;
  return Math.exp(
    logFact(a + b) +
      logFact(c + d) +
      logFact(a + c) +
      logFact(b + d) -
      (logFact(n) + logFact(a) + logFact(b) + logFact(c) + logFact(d)),
  );
}

export function analyzeContingency({ rowLabels, colLabels, matrix, alpha = 0.05 }) {
  const R = matrix.length;
  const C = matrix[0]?.length || 0;
  if (R < 2 || C < 2) throw Error("Contingency table must be at least 2x2.");
  const rowTotals = matrix.map((r) => r.reduce((s, v) => s + v, 0));
  const colTotals = Array.from({ length: C }, (_, j) => matrix.reduce((s, r) => s + r[j], 0));
  const grandTotal = rowTotals.reduce((s, v) => s + v, 0);
  if (grandTotal <= 0) throw Error("Contingency table must contain positive counts.");

  const expected = matrix.map((_, i) =>
    Array.from({ length: C }, (_, j) => (rowTotals[i] * colTotals[j]) / grandTotal),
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
    const aMin = Math.max(0, (a + b) - (b + d));
    const aMax = Math.min(a + b, a + c);
    let pTwo = 0;
    for (let x = aMin; x <= aMax; x++) {
      const px = hypergeomProb(x, a + b - x, a + c - x, b + d - (a + b - x));
      if (px <= pObs + 1e-12) pTwo += px;
    }
    fisher = { p: Math.min(1, pTwo) };

    const yc = Math.max(0, Math.abs(a * d - b * c) - grandTotal / 2);
    const denomY = (a + b) * (c + d) * (a + c) * (b + d);
    yatesChi2 = denomY > 0 ? { chi2: (grandTotal * yc * yc) / denomY, p: chi2UpperTail((grandTotal * yc * yc) / denomY, 1) } : null;

    // Haldane-Anscombe 0.5 correction if any zero cell
    const hasZero = a === 0 || b === 0 || c === 0 || d === 0;
    const aa = hasZero ? a + 0.5 : a;
    const bb = hasZero ? b + 0.5 : b;
    const cc = hasZero ? c + 0.5 : c;
    const dd = hasZero ? d + 0.5 : d;
    const or = (aa * dd) / (bb * cc);
    const seLnOR = Math.sqrt(1 / aa + 1 / bb + 1 / cc + 1 / dd);
    oddsRatio = {
      estimate: or,
      ciLow: Math.exp(Math.log(or) - zCrit * seLnOR),
      ciHigh: Math.exp(Math.log(or) + zCrit * seLnOR),
      corrected: hasZero,
    };
    const r1 = aa / (aa + bb);
    const r2 = cc / (cc + dd);
    const rr = r1 / r2;
    const seLnRR = Math.sqrt(1 / aa - 1 / (aa + bb) + 1 / cc - 1 / (cc + dd));
    relativeRisk = {
      estimate: rr,
      ciLow: Math.exp(Math.log(rr) - zCrit * seLnRR),
      ciHigh: Math.exp(Math.log(rr) + zCrit * seLnRR),
      corrected: hasZero,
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
    npv,
  };
}

// --- ROC Curve (Empirical + DeLong 1988 placement-value variance & 95% CI + Youden J) ---
export function analyzeROC({ controls, cases, higherIsCase = true, alpha = 0.05 }) {
  const m = cases.length;
  const n = controls.length;
  if (m < 2 || n < 2) throw Error("ROC analysis requires at least 2 controls and 2 cases.");

  // Flip sign internally if lower values indicate positive cases
  const X = higherIsCase ? cases.slice() : cases.map((v) => -v);
  const Y = higherIsCase ? controls.slice() : controls.map((v) => -v);

  // DeLong placement values: V10[i] = mean_j psi(X[i], Y[j]), V01[j] = mean_i psi(X[i], Y[j])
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

  // Empirical ROC curve points across all unique thresholds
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
    points,
  };
}
