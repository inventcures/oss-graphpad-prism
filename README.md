# Fieldglass Studio

**An open-source, offline-first GraphPad Prism alternative and visual science communication workbench** — built for biologists, cancer researchers, pharmacologists, immunologists, and AI agents.

**Live links:**
- **Project Page &amp; 1:31 Explainer:** https://inventcures.github.io/oss-graphpad-prism/
- **Interactive Playground (2-Min Guided Tour):** https://inventcures.github.io/oss-graphpad-prism/playground.html?tour=1
- **Full-Screen Theater Explainer (Gemini Sulafat Narration):** https://inventcures.github.io/oss-graphpad-prism/explainer.html
- **YouTube Explainer (1:31, Gemini Sulafat Narration):** https://youtu.be/YT4CcO3Dlu8
- **Hosted Railway Mirror &amp; JSON API:** https://fieldglass-studio-production.up.railway.app (`/health`, `/api/verify`, `POST /api/analyze`)

Open **[Fieldglass.html](Fieldglass.html)** directly in any browser (362 KB single file — zero server, zero accounts, zero telemetry, works behind hospital and university firewalls).

![Fieldglass Studio showing paired donor viability estimation plot](docs/workbench.png)

## Why Fieldglass Studio

- **All 6 Core Prism Table Paradigms** — **Column** (Welch, Paired, Student, Mann-Whitney U, Wilcoxon signed-rank, 1-way ANOVA, Welch ANOVA, Brown-Forsythe ANOVA, Kruskal-Wallis + Tukey HSD, Dunnett, Holm-Šídák, Games-Howell, Dunn, **SuperPlots**), **XY Nonlinear Regression** (4PL/5PL IC50/EC50 with strictly positive asymmetric log-space CIs, Michaelis-Menten, Exponential decay/association, Linear regression, Bland-Altman, **Extra sum-of-squares F-test curve comparison**, unknown interpolation), **Grouped** (Type III unweighted cell-means Two-Way ANOVA), **Survival** (Kaplan-Meier with Greenwood log-log 95% CIs, censoring ticks, **Number-at-Risk table**, Log-rank Mantel-Cox, Gehan-Breslow-Wilcoxon, Mantel-Haenszel Hazard Ratio), **Contingency** (exact 2×2 Fisher's exact test, Chi-square, Odds Ratio/Relative Risk, R×C Cramér's V), and **ROC** (DeLong 95% AUC CI, Youden *J* optimal cutoff).
- **Verified Double-Precision Engine** — Pure-ESM statistics with Neumaier compensated sums, Sterbenz origin shifting, Royston AS R94 Shapiro-Wilk, Brown-Forsythe homoscedasticity, Grubbs & Motulsky-Brown ROUT outlier detection, and Gauss-Legendre Studentized range / Dunnett quadrature. Verified against independent Python calculations to machine epsilon (`scripts/verify_math.py`, 64/64 automated tests).
- **Saloni Dattani–Inspired Visual SciComm (`Peer ↔ SciComm`)** — One toggle switches the exact same statistical result between compact journal mode (`Nature` 89/183 mm, `Cell` 85/174 mm, `Science` 57/184 mm) and public/talk mode (active-claim headline, structured subtitle with units/N/CI, plain-language aliases, *"How to read"* micro-legend, transparency footer).
- **Built for Non-Computational Wet-Lab Biologists** — 6-card Visual Experiment Picker, forgiving Poka-Yoke lab paste (`BLQ`/`OVRFLW` assay flags kept non-destructively, European decimal comma toggle, Excel gene-date mangling detector `1-Mar` → `MARCHF1`), non-destructive cell exclusion (`⊘`) with live delta strip, calm Method Recommendation cards with side-by-side sensitivity checks, Machado (2009) `linearRGB` CVD simulation + 4-Up Audit, and automatic `localStorage` draft recovery.
- **Prism `.pzfx` & Lab Instrument Interop** — Pure-JS lossless GraphPad Prism `.pzfx` XML import/export plus auto-detecting importers for **96-well plate grids**, **qPCR ΔΔCt**, and **NanoDrop/Qubit** exports.
- **Multi-Panel Figure Composer & Privacy-Safe Exports** — Combine 2–4 live sheets (`1×2`, `2×1`, `2×2`, `1+2`) with synchronized panel labels (`a, b, c` / `A, B, C`). Export ID-stripped **SVG**, **High-DPI PNG**, runnable **R** & **Python** scripts, **`.pzfx`**, and standalone accessible **HTML reports**.
- **Interactive Socratic Reviewer** — Built-in Jane Street–style maieutic tutor with a 0–5 ASCII mastery skill map (`█`/`░`) generating data-grounded probing questions tailored to your active sheet.
- **AI-Native CLI & Zero-Dependency MCP Server** — 10 deep `fieldglass_*` tools, 5 `fieldglass://` resources, and 3 workflow prompts over newline-delimited JSON-RPC 2.0 stdio (`bin/fieldglass-mcp.js`) plus a composable `--json` CLI (`bin/fieldglass.js`) and [`llms.txt`](llms.txt).

## Visual Gallery

| 4PL Dose-Response & Curve Comparison | Kaplan-Meier Survival (SciComm Mode) |
| --- | --- |
| ![4PL IC50 Dose-Response](docs/dose-response.png) | ![Survival SciComm Mode](docs/survival-scicomm.png) |

| Anti-Pseudoreplication SuperPlot (Lord et al. 2020) | 6-Card Visual Experiment Picker |
| --- | --- |
| ![SuperPlot](docs/superplot.png) | ![Experiment Picker](docs/experiment-picker.png) |

| Multi-Panel Journal Figure Composer (`Nature 183 mm`) |
| --- |
| ![Multi-Panel Layout Composer](docs/layout-composer.png) |

## Quick Start

### 1. Zero-Install Browser Workbench
1. Download [`Fieldglass.html`](Fieldglass.html) (raw file) or extract [`Fieldglass.zip`](Fieldglass.zip).
2. Double-click `Fieldglass.html` — runs 100% locally offline in Chrome, Safari, Edge, or Firefox.

### 2. CLI & MCP Server (for Developers & AI Agents)
```bash
node bin/fieldglass.js verify --json
node bin/fieldglass.js analyze dose-response --json
node bin/fieldglass.js render survival --audience scicomm --out fig_survival.svg
npm run mcp   # starts stdio MCP server (see docs/AGENT_INTEGRATION.md)
```

### 3. Local Development & Verification
```bash
npm install
npm run build             # bundles ui.js -> app.js & standalone Fieldglass.html
npm test                  # 64/64 unit, .pzfx, SVG, MCP, CLI, tour, server & v0.2.0 regression tests
python3 scripts/verify_math.py   # independent Python numerical cross-check
node verify.js            # Playwright E2E + screenshot verification (1280px & 390px)
```

## Documentation
- [`GLOSSARY.md`](GLOSSARY.md) — Canonical domain vocabulary
- [`docs/HCI_DESIGN.md`](docs/HCI_DESIGN.md) — 3-tier progressive disclosure, WCAG 2.2 AA & Poka-Yoke design spec
- [`docs/AGENT_INTEGRATION.md`](docs/AGENT_INTEGRATION.md) — MCP configs (Claude, Cursor, Antigravity, Codex) & CLI guide
- [`docs/socratic-design-audit.md`](docs/socratic-design-audit.md) — Adversarial failure modes prevented by architecture
- [`docs/adr/`](docs/adr/) — Architecture Decision Records (`0001` pure-ESM stat engine, `0002` v2 workbook schema)
- [`llms.txt`](llms.txt) — Machine-readable discovery index for AI agents

## License
MIT License — see [`LICENSE`](LICENSE) and [`THIRD_PARTY.txt`](THIRD_PARTY.txt) (`d3-dsv` is the sole runtime dependency).
