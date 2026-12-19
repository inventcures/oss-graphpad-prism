# Compare two conditions in Fieldglass

[Open Fieldglass](../README.md#open-fieldglass) · [Choose a layout](#choose-a-layout) · [Check the examples](#check-the-examples) · [Save and share](#save-and-share) · [Troubleshooting](#troubleshooting)

Fieldglass compares two conditions using individual numeric readings. Use it when you have at least two complete pairs or at least two independent units in each group. Group averages alone cannot reconstruct the individual readings. This analysis does not account for additional clustering or multiple time points. Fieldglass has no regulatory audit trail or clinical validation.

## Try a comparison

Suppose you measured the same three donors before and after an intervention. These readings are synthetic.

1. Choose **Use my data**. Paste the entire block below, including the header.

   ```csv
   ID,Before,After
   D01,9,6
   D02,8,7
   D03,7,8
   ```

2. Choose **Same units · paired**. Leave **Average technical repeats** off. Each donor has one reading per condition.
3. Set **Figure title** to `Concentration by donor` and **Units** to `mg/L`. The preview should say "After minus Before" and show three pairs across six readings. Choose **Use these data**. This replaces the current sheet. **Undo** restores it.
4. Check the direction. After minus Before gives changes of −3, −1 and +1 mg/L. Their mean is −1 mg/L. The 95% confidence interval runs from about −5.97 to +3.97 mg/L. It includes zero, so these data are compatible with decreases, no mean change and increases.
5. Select **Swap direction**. Before minus After now gives +1 mg/L. The interval runs from about −3.97 to +5.97 mg/L. Swap back before continuing.

![Preview of the three donors before accepting the import](import.png)

To type your own measurements, choose **Start blank**, choose the design, name both conditions and select **Create table**. Use **Add row** for more observations. Use **Edit labels and units** to correct a label across the comparison.

Press Enter to move down one cell. For complete pairs, use **Long format** to see each reading separately and **Paired columns** to place each donor on one row. In paired columns, deleting a row removes both readings. Pasting multiple cells opens the import preview for a replacement sheet.

## Choose a layout

First identify the experimental unit. If you measured each donor twice, each donor contributes one pair. If you measured different donors in each group, the groups are independent. Two rows labeled `1` in separate spreadsheets might refer to different donors. Check the source records before pairing them.

| Layout | What to paste | What Fieldglass does |
| --- | --- | --- |
| Wide, paired | `ID,Before,After` with one complete row per donor | Matches the two values on each row. Without the ID column, Fieldglass assigns a pair ID per row. |
| Wide, independent | `Control,Treatment` with one column per group | Assigns separate IDs to the two groups. Unequal group sizes are fine. Leave unused cells empty. |
| Long, either design | `id,condition,value` with one reading per row | Matches pairs by ID, even if the rows are shuffled. Independent groups require distinct IDs across the sheet. |

Copy the cells directly from a spreadsheet or save them as comma-separated CSV or tab-separated text. Include column names. For a headerless long table, choose **Long** under **Table format**. Use a decimal point and put units in **Units**. For 92%, type `92` in the table and `%` in the units field. A difference between percentages is expressed in percentage points.

### Technical repeats

Use the same ID and condition for repeat readings of the same quantity on one unit. In [repeats.csv](../examples/repeats.csv), D01 has Before readings of 8 and 10 and After readings of 5 and 7. Selecting **Average technical repeats** gives Before = 9 and After = 6. D01 contributes a single change of −3. Keep separate donors under distinct IDs even if their readings happen to match.

## Check the examples

Under **Examples**, select a dataset, or download one of the synthetic CSV files below and open it with **Use my data**. CSV files contain only measurements. Set the design and units yourself when importing them.

| File | Settings | Expected result |
| --- | --- | --- |
| [paired.csv](../examples/paired.csv) | Paired, units `%` | Eight pairs. Treatment minus Control averages −24.88 percentage points. The 95% interval is −35.01 to −14.74. |
| [independent.csv](../examples/independent.csv) | Independent | Three controls average 12. Four treated units average 16. Treatment minus Control is +4, with a 95% interval of about −0.46 to +8.46. |
| [repeats.csv](../examples/repeats.csv) | Paired, average technical repeats | Twelve readings give three pairs. After minus Before averages −1, with a 95% interval of about −5.97 to +3.97. |

## Read the result

**Figure** shows the unit values on the left. Short horizontal marks show the group means. Lines connect paired values. On the right, each open circle represents a paired difference. The diamond marks the mean difference and the vertical bar shows its 95% confidence interval. Independent groups have no individual paired changes.

Check the subtraction printed beside the result. By default, Fieldglass subtracts the first condition from the second. In long format, the first condition is the one that appears first in the data.

**Analysis** reports a two-sided paired t test on the differences, or Welch's two-sided t test for independent groups. Each experimental unit must be independent of the others. With small samples, check whether paired differences or values within each independent group are roughly normally distributed. Inspect unusual values before interpreting the mean.

**Caption** offers plain language and technical wording. Review the direction, units and counts, then choose **Copy caption**.

## Save and share

Choose **Save project** before closing or reloading the tab. In a new session, choose **Use my data**, select the downloaded JSON file and choose **Use these data**. Check that the labels, design and direction match your saved comparison.

| In Export | Contents | Unit IDs |
| --- | --- | --- |
| SVG or PNG | A vector figure for editing or an image for slides | Omitted |
| R | A script containing the raw readings, grouped by unit, to repeat the test | Omitted |
| HTML | A report with the figure, both captions and analyzed values | Included |
| CSV | Original readings in long format, without the study settings | Included |
| JSON | The editable project with readings and study settings | Included |

Check the figure at its final size. Inspect titles, condition labels and numeric data for sensitive information even when an export omits the ID column. Keep the original data and project alongside the R script.

## Troubleshooting

| Problem | What to check |
| --- | --- |
| GitHub shows source code | Choose **Download raw file** on [Fieldglass.html](../Fieldglass.html). Open the local file in a browser. |
| The app cannot detect the layout | Choose Wide or Long explicitly. Check the headers and column count. Remove blank lines and extra spaces at the edges of cells. |
| A value is rejected | Check for units, decimal commas, formulas or missing values. Paste the numeric result. A missing value and a measured zero mean different things. |
| Two conditions are required | Check spelling and capitalization in long rows. Use one consistent name per condition. |
| An ID is missing or repeated | Check for a missing partner, an accidental duplicate or a reused donor number. Only average verified technical repeats. |
| The figure disappears while typing | Complete the unfinished row or remove it. Check the message above the table. |
| Fieldglass cannot estimate uncertainty | Check for identical paired changes, no variation in either group or excessive rounding. Consult the original measurements. Never add artificial variation. |
| The file is too large | The table limit is 10,000 readings. A complete paired row contributes two. |

### Trace a point back to the sheet

Select a point in Figure to focus its reading. For averaged units, this selects the first contributing reading. Analysis lists all the repeats and their mean. When editing a cell, follow the highlighted marks to see which pair or unit it belongs to. The measurement and difference panels use separate scales. On phones they appear one above the other.

### Recover from a mistake

A rejected import leaves the sheet intact. In the editor, choose **Go to row** when an error identifies a reading. **Undo** can restore a deleted pair, a replaced dataset or a prior edit within the current session. Save a JSON project before leaving the page. It can also store unfinished rows. A CSV alone cannot preserve the design, synthetic example flag or comparison direction.
