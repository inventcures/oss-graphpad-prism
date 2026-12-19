# Fieldglass

Open [index.html](index.html) directly. The bundled app runs locally without a server. The opening example uses synthetic measurements. Save a JSON project before closing the tab. Files and exports may contain identifying labels.

## Compare two conditions

Choose Import and paste three columns, separated by commas or tabs. This example has three paired experimental units.

```csv
id,condition,value
01,Before,9
01,After,6
02,Before,8
02,After,7
03,Before,7
03,After,8
```

Select pairing for this example. For independent groups, give each unit a distinct ID across the entire sheet. If a unit has multiple technical readings under the same condition, explicitly enable averaging. Each unit then contributes one mean per condition. Missing measurements must be resolved before analysis.

The contrast is the second condition encountered minus the first. Reordering the conditions reverses its sign. The plot shows unit values, short horizontal marks for group means and a separate axis for the mean difference with its 95% t interval. The two-sided test uses paired differences or Welch's unequal variance method. Check independence and approximate normality, especially with small samples. This workflow does not model additional clustering or repeated time points.

The R script contains the analyzed vectors after averaging and matching. Keep the original data and JSON alongside it. Verify captions and labels before publication. This early release has no regulatory audit trail or clinical validation.

## Development

Use Node 24 and run `npm ci`, `npm test` and `npm run build`. Run `npx playwright install chromium` and `node verify.js` for the browser smoke test. See [design](DESIGN.md) and [research notes](notes.md). The MIT license covers Fieldglass. The bundled D3 parser has its own [notice](THIRD_PARTY.txt).

## Sharing a comparison

Use Reverse comparison to swap the direction of subtraction without moving any rows. Saving a project preserves this choice. For paired data, the open circles on the right show individual changes. The interval describes uncertainty about the mean change.

Choose 175 mm or 89 mm for SVG export. Check the text at final print size. Save report produces a standalone HTML file containing the chart, both captions and the analyzed values. It includes unit IDs. Review them before sharing.
