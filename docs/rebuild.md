# Fieldglass 0.2 review and verification

The original build exposed a completed analysis without teaching how to enter a new one. Two independent reviews checked the [first visit](first-use-review.md) and [science](science-review.md). A separate reviewer examined the rewrite. These were agent reviews and scripted checks. No researcher usability sessions have been conducted.

## What changed

| Observed failure | Design decision | Verification |
| --- | --- | --- |
| Four rows pasted without headers produced the wrong comparison. | Require an explicit layout if ambiguous. Ask which measurements share a unit and preview the count and direction. | Parser fixtures and browser import checks. |
| Replacing a sheet could lose work. | Validate before applying. Keep undo history and allow JSON drafts. | Browser replacement, error, deletion, undo, redo and JSON reopen. |
| The plot was disconnected from the source. | Link each unit to the sheet. Reveal readings behind an average in Analysis. | Browser mark selection, focus and repeat audit. |
| Identical changes gave very small P values. | Use centered calculations, compensated sums and safeguards for near-zero variation. | Numerical tests include decimal constants, scaling, offset invariance, and exact t probabilities. |
| The reading count could be mistaken for sample size. | List counts separately by group. Report actual averaging only. | Technical repeats example and duplicate reading tests. |
| Donor IDs were embedded in SVG hover text. | Remove tooltips and ID attributes from figure downloads. Describe the contents of each export. | Browser checks six file payloads and decodes the PNG. |
| The figure overflowed on a phone. | Stack the panels vertically on narrow screens. | Browser widths of 320, 390 and 1280 CSS pixels. |

## Second review

Editing part of an example in the import dialog used to remove its synthetic label. Choosing a new file could preserve prior units or averaging. The revised importer preserves example provenance through edits and resets metadata on file changes. Whitespace around IDs is rejected consistently. Saved JSON projects can reopen even if larger than the CSV upload limit. Removing the first pair used to reverse the comparison for some shuffled long sheets. An automated browser check now exercises that sequence.

## Remaining validation

The browser checks used the generated standalone HTML in a blank Chrome tab. They inspected generated downloads in memory. They did not verify operating-system save dialogs. The local Playwright launcher could not start inside the shell sandbox. R was unavailable, so the R script was inspected but not executed. Screen-reader testing and the [proposed first-use study](first-use-review.md#suggested-first-use-study) remain open. Dense plots can hide overlapping observations, and long labels can shrink in print. Inspect the exported figure at the intended size.

Scope is limited to two conditions and a numeric outcome. The [research comparison](../notes.md) explains the priorities. Further development should evaluate independent researchers' completion rates before adding more analysis families.
