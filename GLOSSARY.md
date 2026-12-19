# Glossary

Canonical domain language for Fieldglass Studio. Implementation details live in architecture decision records and source files.

**Workbook**: A self-contained research project holding one or more linked Sheets, optional multi-panel Figure Layouts, and shared presentation settings (Audience Mode and color-vision audit view).

**Sheet**: A single experimental dataset bound to one Table Paradigm, its analysis configuration, visual styling, non-destructive exclusions, and provenance (synthetic example, user entry, Prism file, or lab instrument import).

**Table Paradigm**: The experimental structure that determines valid analyses and plots:
- **Column**: One numeric outcome measured across two or more groups, optionally paired or clustered by Biological Replicate.
- **XY**: Continuous independent variable (such as log concentration or time) paired with one or more series of replicate Y responses.
- **Grouped**: One numeric outcome organized by two crossing factors (row factor and column factor) with replicates per cell.
- **Survival**: Time-to-event observations with censoring status (`1` = event observed, `0` = censored).
- **Contingency**: Non-negative counts arranged in a 2×2 or R×C table of categorical outcomes.
- **ROC**: Binary outcome groups (`Control` vs `Case`) with a continuous biomarker or classifier score.

**Experimental Unit**: The smallest entity to which a treatment or condition is independently assigned (for example, a donor, mouse, patient, or independent culture batch). Statistical inference counts Experimental Units, never raw Technical Replicates.

**Biological Replicate**: An independent experimental run or organism (such as `Exp 1`, `Exp 2`, `Exp 3`) that groups multiple lower-level readings (such as individual cells or microscope fields) so a SuperPlot can display every reading while testing only replicate-level means.

**Technical Replicate**: A repeated measurement of the same Experimental Unit under the same condition. Averaging Technical Replicates produces one value per Experimental Unit.

**Excluded Reading**: A measurement temporarily omitted from statistical inference and curve fitting while remaining visible and reversible in the Sheet (non-destructive strikethrough).

**Contrast**: An explicit directional difference between two conditions (second minus first). Reversing a Contrast flips the sign of the difference and interval bounds without altering raw rows or the P value.

**Estimation Plot**: A two-panel visualization pairing individual observations with a linked floating axis showing the Contrast effect size and its confidence interval (Gardner-Altman for two groups; Cumming shared-control for three or more groups).

**SuperPlot**: A nested-design plot overlaying translucent Technical Replicates (colored by Biological Replicate) beneath bold, dark-outlined Biological Replicate means, with summary bars and P values computed strictly from Biological Replicates.

**Profile-Like Asymmetric CI**: A confidence interval transformed from a symmetric interval in log space (for example, `10^(logIC50 ± w)`), guaranteeing strictly positive, asymmetric bounds for potency parameters such as IC50 and EC50.

**Audience Mode**: Either **Peer** (compact journal typography, exact test statistics, panel letters, p-value brackets) or **SciComm** (active-claim headline, structured subtitle with units and sample size, plain-language aliases, optional "How to read" micro-legend, and transparency footer).

**Figure Layout**: A multi-panel composition combining two to four live Sheets at journal column dimensions with synchronized panel labels (`a, b, c` or `A, B, C`).

**Diagnostic Finding**: An automated statistical or visual-communication guardrail alert (for example, non-normality, heteroscedasticity, outlier flag, pseudoreplication risk, missing units, or low color contrast) paired with a plain-language explanation and, where appropriate, a one-click fix.

**Socratic Check**: A single probing question derived from the researcher's active Sheet data and Diagnostics, designed to verify comprehension of study design, assumptions, uncertainty, modeling, and visual honesty before elevating mastery on a 0–5 skill map.
