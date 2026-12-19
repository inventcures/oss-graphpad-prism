# HCI, UX & Human Factors Architecture — Fieldglass Studio v1.0

Fieldglass Studio is engineered for **non-computational wet-lab biologists, cancer researchers, pharmacologists, and immunologists**—turning raw lab data into publication-ready *Nature*/*Cell*/*Science* figures **and** accessible lay-audience visuals with zero coding and zero statistical anxiety.

## 1. Anti-Slop Calm Lab-Paper Design System (WCAG 2.2 AA)
- **Surfaces**: Calm archival light paper (`#EEF3F7` outer workbench, `#FFFFFF` pure paper figure/grid cards so colors render neutrally, `#F6F9FC` light chrome strip). Zero dark neon, glows, gradients, or glassmorphism.
- **Contrast**: Structural hairlines (`#DAE2EB`) separated from interactive control borders (`#7D91A8`, `>= 3.1:1` WCAG 2.2 SC 1.4.11). Primary text `#122B47` (`14.6:1`). Single `#1256C4` accent chrome so the **data figure is the sole chromatic hero**.
- **Typography**: `tabular-nums lining-nums` enforced across spreadsheet cells, SVG axes, confidence intervals, and Verdict Strip metrics so decimal points align cleanly during live edits.
- **Spatial Budget**: Compact `48px` top workbook bar + `40px` contextual strip keeps `>= 55%` figure-to-chrome ratio on `1280×800` desktop displays.
- **Accessibility & Ergonomics**: `@media (pointer: coarse)` expands interactive targets to `44px` for gloved/tablet bench use; `@media (prefers-reduced-motion: reduce)` honors vestibular preferences; `scroll-margin-top` prevents focused cells hiding under sticky headers (WCAG 2.2 SC 2.4.11).

## 2. Three-Tier Progressive Disclosure
1. **Tier 1 — Primary Canvas (Always visible)**: Compact Workbook Bar (multi-sheet tabs, `+ New`, `Layout`, `Peer | SciComm`, `Undo/Redo`, `Save`, `Export…`), paradigm-scoped editable Data Sheet with visual column-role chips, Hero SVG Figure Canvas, and bottom Verdict Strip.
2. **Tier 2 — Contextual Strip (40px, paradigm-scoped)**: Shows only valid plot types, statistical tests/models, and quick actions for the active Table Paradigm (`Swap direction`, `Log10 X`, `Hide risk table`, `Higher = Case`), plus Result View Tabs (`Figure | Analysis & Audit | Caption & Code | Socratic`) and `CVD` / `Customize` triggers.
3. **Tier 3 — On-Demand Popovers & Non-Blocking Drawers**: Customize & SciComm overlay drawer, 6-Card Visual Experiment Picker, Poka-Yoke Import Preview, 4-Up CVD Audit modal, Multi-Panel Figure Composer, and Privacy-Partitioned Export modal.

## 3. Recognition Over Recall: 6-Card Visual Experiment Picker
Instead of forcing biologists to memorize abstract table schemas before seeing a chart, `+ New` presents 6 visual cards with crisp inline `120×68` SVG schematics and plain-English biological questions:
- *Compare 2+ groups or SuperPlot?* (`column`)
- *Fit a dose–response IC50 or kinetics curve?* (`xy`)
- *Track 2 factors or tumor growth over time?* (`grouped`)
- *Compare survival curves with censoring?* (`survival`)
- *Compare responder counts (2×2 or R×C)?* (`contingency`)
- *Evaluate a diagnostic biomarker ROC?* (`roc`)

## 4. Poka-Yoke Wet-Lab Data Hygiene (`src/io/hygiene.js`)
Before replacing or adding any sheet, the Live Import Preview reports:
- **Whitespace & Excel Overshoot**: Trims BOM/NBSP/edge spaces, drops blank trailing Excel rows, and warns on **trimming collisions** (`"D01"` vs `"D01 "`).
- **Assay Sentinel Flags**: Keeps `BLQ`, `OVRFLW`, `ND`, `NA`, `Undetermined`, `<LOD`, `>ULOQ` visible as flagged missing cells—**never silently coerces them to `0`**.
- **Decimal Format Scoring**: Auto-detects European decimal commas (`42,8`) vs US dot/thousands (`1,234.5`) with an explicit preview override.
- **Excel Date-Mangled Gene Detector** (Abeysooriya/Ziemann *PLOS Comp Biol* 2021): Flags tokens such as `1-Mar` (`MARCHF1`), `2-Sep` (`SEPTIN2`), `4-Oct` (`POU5F1`) inside label columns without silently mutating dates.

## 5. Calm Method Recommendation & Non-Destructive Exclusions
- **Supportive Diagnostics**: Assumption checks (Shapiro-Wilk, Brown-Forsythe, ROUT) use calm blue/amber cards explaining *why* a test was chosen in plain English, paired with one-click side-by-side sensitivity comparison (e.g., Welch's t-test vs Mann-Whitney U) and one-click fixes.
- **Non-Destructive Exclusion (`⊘`)**: Clicking exclude applies strikethrough in the table, draws a ghosted hollow `×` on the plot, and reveals a live delta strip (`Effect X → Y · P = ...`, alerting if `P` crossed `0.05`).
- **Zero-Blanking Guarantee**: Raw observations remain plotted even when inference fails due to incomplete inputs or zero variance.

## 6. 10-Second Dual-Audience Workflow (`Peer ↔ SciComm`)
Switching `Peer` ↔ `SciComm` alters only the presentation overlay—never raw rows, contrast direction, or statistical outputs:
- **Peer Mode**: Journal column widths (`89 mm` / `183 mm` Nature, `85 mm` / `174 mm` Cell, `57 mm` / `184 mm` Science), compact typography, panel letters (`a, b, c` / `A, B, C`), exact P-values.
- **SciComm Mode** (Saloni Dattani standards): Active-claim headline, structured subtitle with units/sample size/uncertainty, plain-language group aliases (`WT → Sensitive (Wild-type)`), toggleable *"How to read"* micro-legend, and transparency footer.
