# Socratic Design Audit

Adversarial failure modes examined prior to building Fieldglass Studio v1.0, adapted from the maieutic review method (`janestreet/agent_skills/socratic-tutor`).

## 1. Study Design & Pseudoreplication
- **Question**: *Suppose a researcher images 12 cancer cells per dish across 3 independent experiments per treatment (108 cells total). What goes wrong if they run a one-way ANOVA treating `n = 36` per group?*
- **Answer**: They commit pseudoreplication: within-experiment cell clustering inflates effective sample size and shrinks SEs falsely.
- **Architectural Guarantee**: The `column` paradigm accepts a 4th `replicate` column for **SuperPlots** (Lord et al. *JCB* 2020). All 108 cells render softly in the background, color-coded by experiment, while means, CIs, ANOVA/t-tests, and post-hoc p-values operate **strictly on biological replicate means (`N = 3`)**.

## 2. Nonlinear Potency Uncertainty
- **Question**: *If you fit IC50 directly with symmetric Wald bounds (`IC50 ± 1.96 × SE`), why can the lower confidence bound become negative?*
- **Answer**: Potency parameters are log-normally distributed across orders of magnitude; linear-scale symmetric intervals ignore curvature and positivity.
- **Architectural Guarantee**: `src/stats/nlreg.js` parameterizes sigmoidal curves in `LogIC50` / `LogEC50` space and exponentiates endpoints (`10^(logIC50 ± t*SE)`) to yield strictly positive, asymmetric confidence bounds.

## 3. Survival Confidence Bands at Extremes
- **Question**: *What happens to a naive linear Kaplan-Meier CI (`S(t) ± 1.96 × SE`) near `t = 0` or late follow-up when `S(t)` approaches 1 or 0?*
- **Answer**: Bounds leak outside `[0, 1]` (e.g., `108%` survival or `-5%` survival), which is mathematically impossible.
- **Architectural Guarantee**: `src/stats/survival.js` computes Greenwood variance on the complementary log-log scale (`ln(-ln(S))`), clamping all CI bounds strictly inside `[0, 1]`.

## 4. Zero-Variance & Incomplete Data Blanking
- **Question**: *In v0.2.0, if all readings in the control arm equal `0` (below limit of detection) or a sheet has `n = 1`, what happens to the plot?*
- **Answer**: Throwing inside `analyze()` blanked the entire chart area, preventing visual inspection of real observations.
- **Architectural Guarantee**: `comparisons.js` separates raw plot extraction (`extractPlotGroups`) from inference. When variance is indistinguishable from zero in one Welch arm with adequate variance in the other, the constant arm SE is treated cleanly as `0`; when inference is genuinely impossible, raw observations still render alongside a clear diagnostic note.

## 5. Unbalanced Two-Way ANOVA
- **Question**: *If a mouse dies in one cell of a Genotype × Treatment factorial study, why do sequential (Type I) sums of squares mislead?*
- **Answer**: Factor order changes the F-tests because sample sizes are unequal across cells.
- **Architectural Guarantee**: `analyzeTwoWay` computes Type III (unweighted cell-means) sums of squares for unbalanced designs, invariant to factor ordering, alongside clear cell-level `n` reporting.

## 6. Visual Honesty & Color Vision Accessibility
- **Question**: *If a chart looks legible in full color on a designer's monitor, how can it still mislead a reader?*
- **Answer**: Bar charts with non-zero baselines exaggerate differences; dynamite bars hide small-sample distributions; rainbow/red-green palettes collapse under deuteranopia/protanopia or grayscale printing; long labels rotated 90° slow reading.
- **Architectural Guarantee**: Default plots reveal raw observations (Estimation, Dots+CI, Raincloud, SuperPlot). Default palettes are colorblind-safe (`Fieldglass`, `Okabe-Ito`, `Tol Bright`, `Tol Vibrant`) paired with redundant shapes and dash patterns. A live Machado (2009) `linearRGB` SVG filter provides Deuteranopia/Protanopia/Tritanopia/Grayscale simulation plus a 4-Up Audit view.

## 7. Privacy Leakage in Exports
- **Question**: *A researcher hides donor IDs in the caption and sends an SVG to a collaborator. Could patient IDs still leak?*
- **Answer**: Yes, inside SVG `<title>` hover tooltips or `data-unit` attributes if not stripped.
- **Architectural Guarantee**: All figure downloads strip `<title>` tooltips, `data-unit`, and `data-group` attributes. Export UI separates **Without unit IDs** (SVG, PNG, R, Python, `.pzfx`) from **Includes unit IDs** (CSV, JSON, and optional ID-free HTML report mode).
