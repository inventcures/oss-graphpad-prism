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

## Workbench rebuild

The [first-use review](docs/first-use-review.md) and [scientific review](docs/science-review.md) describe the old build. The new entry points are a blank experiment, worked examples and a preview of a user's own file. Never replace the sheet on failed validation. Require an explicit design for new imports. Show the names of both groups before committing and make replacements reversible.

The editing model stays long so repeated readings remain inspectable. A paired projection displays one ID per row and writes to the original records. Enable it only for complete one-to-one matches. Show method, unit counts, observed effect and uncertainty together. Changing the audience cannot change the calculation. A standalone download should work without npm. Validate each task with sample data and a second browser pass before packaging.
