# Fieldglass

Compare one numeric measurement across two conditions. Fieldglass plots individual values and estimates the mean difference with a 95% confidence interval. It runs locally in your browser.

## Open Fieldglass

Already have the files? Double-click **Fieldglass.html**. No installation or account is required.

1. On GitHub, open [Fieldglass.html](Fieldglass.html) and choose **Download raw file** in the file toolbar.
2. Double-click the downloaded file to open it in a browser. You can use it offline.

If you downloaded the [repository](https://github.com/inventcures/oss-graphpad-prism) as a ZIP, extract it first. Open `index.html` in the extracted folder and keep `app.js` and `style.css` beside it.

![Fieldglass with eight donor pairs, matched observations and a confidence interval](docs/workbench.png)

## Try the example

The opening table contains synthetic data for eight donors. Find D01. Cell viability was 92% in Control and 65% in Treatment, a difference of −27 percentage points. Change 65 to 75 and watch the figure update. Select **Undo** above the table to restore the original value.

Across all eight donors, Treatment averaged **24.88 percentage points lower** than Control. Open **Analysis** to see the paired test or **Caption** to copy a description of the result.

## Compare your own measurements

Choose **Start blank** to type values, or **Use my data** to paste cells with headers or open a CSV or TSV file. Choose the study design according to what you measured.

| Your experiment | Study design | Example file |
| --- | --- | --- |
| The same donors in both conditions | Same units · paired | [Paired measurements](examples/paired.csv) |
| Different donors in each group | Different units · independent | [Independent groups](examples/independent.csv) |
| The same donors before and after, each reading taken twice | Same units · paired, with Average technical repeats selected | [Technical repeats](examples/repeats.csv) |

Check the preview, enter the measurement units and choose **Use these data**. The [step-by-step guide](docs/guide.md) includes a copyable table, expected results and fixes for import errors.

**Save project** downloads a JSON file. Save before closing the tab. To resume, choose **Use my data** and open that file. For a figure, choose **Export** and select SVG or PNG. The HTML report, CSV and JSON include unit IDs. Review labels and measurements before sharing.

## Development

To rebuild from source, use Node 24 and run `npm ci`, `npm test` and `npm run build`. For browser checks, run `npx playwright install chromium` and `node verify.js`.

See the [review and verification](docs/rebuild.md), [design](DESIGN.md), [research notes](notes.md), [MIT license](LICENSE) and [third-party notice](THIRD_PARTY.txt).
