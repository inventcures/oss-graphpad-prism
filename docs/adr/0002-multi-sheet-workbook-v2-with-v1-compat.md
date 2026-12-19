# ADR-0002: Multi-Sheet Workbook v2 with Lossless v1 Compatibility

## Status
Accepted

## Context
Fieldglass v0.2.0 models a single two-group comparison (`version: 1`). Real life-science projects contain multiple linked datasets (dose-response curves, cell-line SuperPlots, tumor growth time courses, survival cohorts, biomarker tables) composed into multi-panel journal figures. Existing v0.2.0 saved JSON files and unit tests (`stats.test.js`, `data.test.js`, `import.test.js`, `plot.test.js`) must continue to work seamlessly.

## Decision
Introduce a `version: 2` `Workbook` schema (`src/workbook/model.js`) containing `sheets[]`, `layouts[]`, `activeSheetId`, `audience`, and `cvdMode`, while keeping root module seams (`stats.js`, `data.js`, `plot.js`, `report.js`, `reading.js`) backward-compatible. `parseProject` continues to validate v1 JSON strictly, and `parseWorkbook` transparently upgrades v1 projects into v2 single-sheet workbooks without losing provenance (`synthetic`), contrast direction (`reverse`), or repeat-averaging settings.

## Consequences
- All 21 existing v0.2.0 unit tests pass untouched as regression guards.
- Labs can migrate old Fieldglass JSON files seamlessly and grow them into multi-sheet notebooks with Figure Layouts.
- Exporting a single two-group sheet as CSV/JSON remains straightforward, while Save Project persists the entire v2 workbook.
