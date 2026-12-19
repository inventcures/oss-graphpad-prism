# Fieldglass, first release

A scientist comparing two conditions can inspect every independent unit, quantify the difference and take the same result into a paper or public talk. See notes.md for the evidence behind the workflow.

1. Read three columns, unit ID, condition and numeric outcome. Keep raw rows editable and local. Support spreadsheet paste and CSV through D3. Reject missing values, additional groups and ambiguous IDs. Require explicit confirmation to average repeats by unit within condition.
2. Use first appearance for condition order and label the second minus first contrast. Pair by ID only when complete. Otherwise require disjoint independent IDs. Use paired t or Welch with two sided 95% intervals. Reject impossible inference. Explain independence and approximate normality assumptions.
3. Link the editable sheet to a publication SVG. Show individual means, connecting lines for pairs and a separate difference axis with a zero reference and interval. Identify points by ID. Use redundant shapes and color. Give the figure the largest area.
4. Render technical and public captions from one result object. Include units, direction, counts and uncertainty. Avoid causal claims. Save a versioned input project, vector graphic and independent R reproduction script.
5. Test the analysis API against independent numerical examples and replication invariants. Test file parsing and restoration across exports. Exercise the browser at phone and desktop widths, including invalid edits and downloads. Check the bundled build offline.

## Later releases

Validate Prism and instrument readers against consented fixtures before advertising compatibility. Add XY fitting after benchmarking against NIST nonlinear datasets. Evaluate survival plots with censoring and risk tables against R survival. Require domain review before clinical use. Prioritize blind interpretation tests with scientists and public readers before adding automated narrative generation.

## Communication revision

Apply [Saloni Dattani's guidance](https://www.scientificdiscovery.dev/p/salonis-guide-to-data-visualization) on multiple perspectives, horizontal labels and direct annotation. Preserve the raw panel and show each paired change on the effect axis. Independent groups have no individual differences to plot. Render a standalone HTML report with a descriptive title, both captions, vector figure and table of the analyzed values. Keep it script-free. Test shuffled IDs, direction, label escaping and independent data at the figure and export boundaries.

Design diagnostic adapted from Jane Street's tutor. Can crossing lines hide individual differences? Yes. Can we subtract rows for independent groups? No. Can a reader audit the graph without color or a mouse? Supply the unit table and explicit contrast.

## Fieldglass Studio v1.0 Architecture

Expanded from the v0.2.0 two-condition baseline into a full multi-sheet, offline-first scientific graphing & biostatistics workbench while keeping all 21 v0.2.0 tests green and v1 JSON projects losslessly upgradable:

- **Pure-ESM Verified Engine** (`src/stats/`, [ADR-0001](docs/adr/0001-pure-js-verified-stat-engine.md)): Column/SuperPlot, XY nonlinear regression (4PL/5PL log-space asymmetric CIs, Michaelis-Menten, Exponential, Linear, Extra SS F-test), Grouped Type III Two-Way ANOVA, Kaplan-Meier survival (Greenwood log-log CI, Log-rank, Gehan-Breslow, HR), Contingency (exact 2×2 Fisher, Chi-square, OR/RR), DeLong ROC AUC, Shapiro-Wilk, Brown-Forsythe, Grubbs, and ROUT.
- **Workbook v2 & Interop** (`src/workbook/`, `src/io/`, [ADR-0002](docs/adr/0002-multi-sheet-workbook-v2-with-v1-compat.md)): Poka-Yoke lab hygiene, GraphPad Prism `.pzfx` XML parser/exporter, 96-well plate / qPCR ΔΔCt / NanoDrop auto-importers.
- **DOM-Free SVG & Dual-Audience SciComm** (`src/plot/`): Byte-identical SVG output across Browser, CLI, and MCP; Peer journal presets vs Saloni Dattani SciComm overlay; live Machado (2009) `linearRGB` CVD filters + 4-Up Audit; Multi-Panel Figure Composer.
- **HCI & Agent Ergonomics**: 3-tier progressive disclosure & WCAG 2.2 AA tokens ([HCI_DESIGN.md](docs/HCI_DESIGN.md)), interactive Socratic Reviewer (`src/socratic/tutor.js`), zero-dep stdio MCP server + composable CLI ([AGENT_INTEGRATION.md](docs/AGENT_INTEGRATION.md)), and [`llms.txt`](llms.txt).
