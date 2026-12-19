# ADR-0001: Double-Precision Pure-ESM Statistical Engine

## Status
Accepted

## Context
Fieldglass must deliver GraphPad Prism–grade biostatistics (nonlinear 4PL/5PL regression, Welch/Brown-Forsythe/Kruskal-Wallis/Two-Way ANOVA, Tukey/Dunnett/Games-Howell/Dunn post-hoc, Kaplan-Meier survival with log-log CIs and log-rank test, exact 2×2 Fisher's exact test, DeLong ROC AUC, Shapiro-Wilk normality, ROUT/Grubbs outliers) while preserving Fieldglass v0.2.0's core distribution advantage: a single self-contained `Fieldglass.html` file that opens instantly offline via `file://` behind hospital and university firewalls with zero installs or servers.

We considered three options:
1. Bundle Pyodide (Python + NumPy + SciPy) via WASM (~30–45 MB payload, slow startup, CDN dependency when single-file).
2. Bundle WebR (R + stats + survival) via WASM (~50+ MB payload, heavy browser memory footprint).
3. Implement a clean, modular, pure-ESM double-precision numerical engine verified directly against NIST/textbook/exact combinatorial references and an independent Python verification script (`scripts/verify_math.py`), paired with one-click R and Python script ejection for external reproduction.

## Decision
Use Option 3: a pure-ESM double-precision statistical engine in `src/stats/`.

## Consequences
- `Fieldglass.html` remains tiny (< 350 KB), instant-opening, zero-network, and runs identically in Node tests and browsers.
- Every numerical algorithm (Lanczos `lnGamma`, Lentz incomplete beta/gamma, Acklam inverse normal, Gauss-Legendre Studentized range & Dunnett quadrature, Royston AS R94 Shapiro-Wilk, damped Levenberg-Marquardt with partial-pivoting covariance, Greenwood log-log KM CIs, exact hypergeometric Fisher, DeLong placement-value variance) must be covered by independent analytical/textbook unit tests and cross-checked in `scripts/verify_math.py`.
- We avoid unbounded spread calls (`Math.min(...arr)`) and preserve Neumaier-compensated means and Sterbenz-exact origin shifting from v0.2.0.
- Researchers who want independent confirmation in R or Python can eject runnable, ID-free scripts directly from the **Caption & Code** tab.
