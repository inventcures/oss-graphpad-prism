#!/usr/bin/env python3
"""Independent Python stdlib verification cross-checking Fieldglass Studio JS math."""
import json
import math
import subprocess
import sys

def run_node_json(expr):
    out = subprocess.check_output(["node", "--input-type=module", "-e", expr], text=True)
    return json.loads(out)

def check(name, actual, expected, tol=1e-6):
    err = abs(actual - expected)
    ok = err <= tol
    status = "PASS" if ok else "FAIL"
    print(f"  [{status}] {name}: js={actual:.10g}, py={expected:.10g}, err={err:.3e}")
    return ok

def main():
    print("=== Fieldglass Studio Independent Python Verification ===")
    all_ok = True

    # 1. Exact paired t-test on synthetic example
    js_paired = run_node_json("""
        import { createExampleSheet, evaluateSheet } from './src/workbook/model.js';
        const ev = evaluateSheet(createExampleSheet('paired'));
        console.log(JSON.stringify({ diff: ev.analysis.difference, t: ev.analysis.t, df: ev.analysis.df, p: ev.analysis.p }));
    """)
    diffs = [65-92, 72-86, 54-95, 77-82, 62-91, 49-88, 71-96, 60-79]
    n = len(diffs)
    mean_d = sum(diffs) / n
    sd_d = math.sqrt(sum((d - mean_d) ** 2 for d in diffs) / (n - 1))
    t_py = mean_d / (sd_d / math.sqrt(n))
    all_ok &= check("Paired diff", js_paired["diff"], mean_d, 1e-12)
    all_ok &= check("Paired t-stat", js_paired["t"], t_py, 1e-12)
    all_ok &= check("Paired df", js_paired["df"], n - 1, 1e-12)

    # 2. Exact Fisher 2x2 Lady Tasting Tea (combinatorial Python math.comb)
    js_fisher = run_node_json("""
        import { analyzeContingency } from './src/stats/survival.js';
        const res = analyzeContingency({ rowLabels: ['A','B'], colLabels: ['X','Y'], matrix: [[3,1],[1,3]] });
        console.log(JSON.stringify({ p: res.fisher.p, or: res.oddsRatio.estimate }));
    """)
    p_obs = math.comb(4, 3) * math.comb(4, 1) / math.comb(8, 4)
    p_two = sum(math.comb(4, x) * math.comb(4, 4 - x) / math.comb(8, 4)
                for x in range(5)
                if math.comb(4, x) * math.comb(4, 4 - x) / math.comb(8, 4) <= p_obs + 1e-12)
    all_ok &= check("Fisher 2x2 exact p", js_fisher["p"], p_two, 1e-12)
    all_ok &= check("Fisher 2x2 OR", js_fisher["or"], 9.0, 1e-12)

    # 3. Exact ROC AUC via Mann-Whitney rank sum
    controls = [1, 3, 5, 7]
    cases = [2, 6, 8, 9]
    js_roc = run_node_json(f"""
        import {{ analyzeROC }} from './src/stats/survival.js';
        const res = analyzeROC({{ controls: {controls}, cases: {cases} }});
        console.log(JSON.stringify({{ auc: res.auc }}));
    """)
    auc_py = sum((1.0 if c > y else 0.5 if c == y else 0.0) for c in cases for y in controls) / (len(cases) * len(controls))
    all_ok &= check("ROC AUC exact", js_roc["auc"], auc_py, 1e-12)

    # 4. Balanced One-Way ANOVA F
    g1, g2, g3 = [6, 8, 4, 5, 3], [8, 12, 9, 11, 6], [13, 9, 11, 8, 12]
    all_vals = g1 + g2 + g3
    gm = sum(all_vals) / len(all_vals)
    ssb = sum(len(g) * (sum(g)/len(g) - gm)**2 for g in [g1, g2, g3])
    ssw = sum(sum((v - sum(g)/len(g))**2 for v in g) for g in [g1, g2, g3])
    f_py = (ssb / 2) / (ssw / 12)
    js_aov = run_node_json("""
        import { analyzeOneWay } from './src/stats/comparisons.js';
        const rows = [
            ...[6,8,4,5,3].map((v,i)=>['a'+i,'G1',String(v)]),
            ...[8,12,9,11,6].map((v,i)=>['b'+i,'G2',String(v)]),
            ...[13,9,11,8,12].map((v,i)=>['c'+i,'G3',String(v)]),
        ];
        const res = analyzeOneWay({ rows });
        console.log(JSON.stringify({ F: res.F, eta2: res.etaSquared }));
    """)
    all_ok &= check("One-Way ANOVA F", js_aov["F"], f_py, 1e-11)
    all_ok &= check("One-Way ANOVA eta2", js_aov["eta2"], ssb / (ssb + ssw), 1e-12)

    # 5. Exact 4PL IC50 recovery
    js_4pl = run_node_json("""
        import { analyzeXY } from './src/stats/nlreg.js';
        const xs = [-10,-9.5,-9,-8.5,-8,-7.5,-7,-6.5,-6,-5.5,-5];
        const pts = xs.map(x => ({ x, y: 5 + 95 / (1 + 10 ** ((-7.2 - x) * -1.3)) }));
        const res = analyzeXY({ series: [{ name: 'T', points: pts }], model: '4pl-inhibitor' });
        console.log(JSON.stringify({ logIC50: res.fits[0].derived.logIC50, hill: res.fits[0].derived.hillSlope }));
    """)
    all_ok &= check("4PL LogIC50 recovery", js_4pl["logIC50"], -7.2, 1e-5)
    all_ok &= check("4PL HillSlope recovery", js_4pl["hill"], -1.3, 1e-5)

    # 6. Kaplan-Meier survival step & Log-rank chi2
    js_km = run_node_json("""
        import { createExampleSheet, evaluateSheet } from './src/workbook/model.js';
        const ev = evaluateSheet(createExampleSheet('survival'));
        const okBounds = ev.analysis.groups.every(g => g.curve.every(c => c.ciLow >= 0 && c.ciHigh <= 1));
        console.log(JSON.stringify({ okBounds, p: ev.analysis.logRank.p, hr: ev.analysis.hazardRatio.hr }));
    """)
    all_ok &= check("KM CI strictly in [0,1]", 1.0 if js_km["okBounds"] else 0.0, 1.0, 0)
    print(f"  [INFO] Survival example: log-rank p={js_km['p']:.4g}, HR={js_km['hr']:.3f}")

    if not all_ok:
        sys.exit(1)
    print("ALL INDEPENDENT PYTHON CHECKS PASSED.")

if __name__ == "__main__":
    main()
