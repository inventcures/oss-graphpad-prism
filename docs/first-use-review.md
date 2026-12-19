# First visit to Fieldglass 0.1.0

I approached this as a scientist with a spreadsheet of donor measurements. The first thing I need to know is whether my rows represent donors, technical readings, or matched pairs. Fieldglass opens with a completed analysis and emphasizes Export SVG. I can see what a finished plot looks like. I cannot see how to get there with my data.

This review traces the original index.html, ui.js and analysis modules. I ran the examples below through the actual parser and report functions in Node. I checked the bundle for the import and validation paths. I did not observe live users, run a browser, or measure task times. The ranks reflect potential harm and barriers to completing a first comparison.

## 1. A plausible result can come from the wrong comparison

The import dialog requests three columns. The table says "Unit ID" while the parser recognizes an optional header only if it says "id,condition,value" after trimming and case normalization. Copy the visible headings and the header becomes row 1. The app asks for a numeric outcome there. A wide sheet with Unit ID, Before, After fails the same way. A headerless wide sheet can fare worse. I pasted these four rows into the parser, treating the last two columns as before and after measurements.

```csv
p1,0,23
p2,1,42
p3,1,55
p4,0,28
```

Fieldglass returned a Welch comparison of groups "1" and "0" with mean difference 23. The intended four paired changes average 36.5. Both interpretations are possible from the numbers alone. Users must be able to check the meaning of each column, the inferred groups and the study design before accepting the analysis. See index.html lines 58 to 68 and 120 to 145, data.js lines 2 to 28, ui.js lines 123 to 144.

Acceptance test. Import this fixture with and without headings. A preview names each column and shows the number of groups and units. The user can choose paired columns, or see a worked conversion to one row per reading if only that format is supported. A valid long sheet using the app's exact visible headings works. Numeric condition names remain valid when intentional.

## 2. The paired example fails on the path that teaches import

The opening example uses eight matched donors. Importing its own CSV or the six rows from README.md lines 9 to 17 resets pairing to false. Both produced "Independent groups cannot share unit IDs. Check IDs or choose paired analysis." The documentation tells readers to select pairing, but anyone who selects it before importing loses that choice. The app focuses the title after import. The actual decision sits below the sheet. See data.js lines 30 to 51, ui.js lines 128 to 141, stats.js lines 99 to 109.

For different mice numbered 1 and 2 in each cage, selecting pairing to clear the error would invent matches. A prompt should ask whether the same individuals were measured twice. Show examples of D01 measured under both conditions and four different mice A1, A2, B1, B2. Flag partially shared IDs by name. Give an explicit way to identify technical readings and show how many will be combined.

Acceptance test. Import the README example, confirm same donors, and see three pairs, six readings and After minus Before of −1 with a 95% interval of −5.968 to 3.968. Repeat with disjoint IDs and confirm Welch's test. For two groups with reused mouse numbers, help the user assign distinct IDs. Never infer biological matching solely from the spelling of an ID.

## 3. A first edit can mix real observations with synthetic donors

The header marks the example as synthetic. Add row appends to all 16 rows, and there is no blank sheet or reset control. Adding one row first removes the plot and triggers a missing ID alert. Even replacing every value leaves the original title, unit, pairing and source until the user changes them or imports a file. The synthetic label lives outside the project and disappears from downloads. See index.html lines 20 to 52, ui.js lines 6 to 25, 46 to 49, 84 to 88 and 138, reading.js lines 21 to 30.

Acceptance test. Open offline and locate a clear choice to enter a new comparison, paste or open a file, or explore a labeled example. The initial screen states that the app compares two conditions and updates as data change. Starting fresh clears synthetic rows and metadata together. It tells the user the minimum data needed before showing errors. After entering four independent units, no synthetic IDs, title or units remain. The sample remains easy to reopen. Sample exports identify themselves as examples.

## 4. Replacement and deletion have no recovery path

The import dialog does warn that Apply replaces the sheet. Parsing checks the shape but leaves analysis errors to render, which catches them after assignment. A three-column file with an invalid value therefore replaces a working comparison and closes the dialog. A malformed two-column file leaves the original intact. Pasting a column of numbers into a cell also opens the whole-sheet replacement dialog. A single click on a row's × deletes it. There is no undo for these operations. The only persistence advice sits below Study design. See ui.js lines 10 to 25, 54 to 73 and 123 to 144, index.html lines 98 and 121 to 125, data.js lines 14 to 29.

Acceptance test. Edit a title, reverse the contrast, then attempt to import a malformed table. Fix or cancel without losing the original project. Offer a deliberate way to open an incomplete sheet for correction. Undo row deletion and verify the row position, pairing, contrast and title. Distinguish replacing a sheet from pasting into selected cells. Warn about unsaved changes before discarding them. Verify that an unfinished project can be saved and reopened. The current Add row can exceed the 10,000-row project limit, which then prevents JSON saving.

## 5. Error recovery requires hunting through rows

The sheet refreshes analysis on each keystroke. All analysis errors appear in the figure area. At narrow widths this is below the full editor. The first invalid field hides the figure, clears the caption and disables results exports. Hiding stale results is sensible. The problem is locating the offending data. "Enter exactly two conditions" gives no clue which condition was misspelled. An incomplete pair names neither the donor nor the missing condition. Files with ragged rows get a combined shape and row limit message. See ui.js lines 10 to 25 and 46 to 49, stats.js lines 79 to 109, style.css lines 316 to 363.

Acceptance test. Import a 100-row sheet with a mistyped condition in row 83, a missing reading and an unmatched donor. Show affected rows and observed group names. A keyboard action takes the user to the first error in the scrolling sheet. Correcting it advances to the next issue. Ensure the screen reader can associate each affected field with its message. A new blank row should invite entry without repeatedly announcing an error. Keep invalid results unavailable and restore the plot after correction.

## 6. Public caption mode offers no protection for shared files

Public changes the displayed paragraph. The export function never receives the selected audience. The report includes both captions and a table of IDs. Even the exported SVG contains IDs in point and line titles. The README warns about identifying labels but the download controls do not. A scientist could send a chart with donor identifiers hidden in hover text. See ui.js lines 89 to 103, main.js lines 10 to 22, plot.js lines 171 to 190 and 216 to 220, reading.js lines 25 to 30.

Acceptance test. Put a distinctive ID into a valid sheet. At export, list which files include IDs, which include raw readings, and whether Public affects the result. Offer an ID-free sharing option, or warn before downloading identifiable material. Inspect every byte of the ID-free SVG and HTML for the test ID, including tooltips. The private JSON should retain the original ID. Explain that users still need to review titles and free text.

## 7. Reading the figure requires knowledge hidden in the README

The plot already includes the direction of subtraction, per-group means, individual paired changes and an interval. The meaning of the open circles and diamond lives in an SVG description. Horizontal mean markers rely on hover titles. The default caption gives technical statistics first. The Public caption repeats the interval without explaining what its sign means. For the README data the interval includes zero and extends in both directions. A reader may miss that fact. With 390 CSS pixels of screen width, the 550-pixel minimum plot requires horizontal scrolling to see the full comparison. Long labels shrink without a lower bound. See plot.js lines 66 to 91, 109 to 121 and 192 to 252, report.js lines 24 to 31, style.css lines 357 to 362.

Acceptance test. Without hovering, identify what a connecting line, an open circle, a diamond and its whiskers represent. Show the direction and uncertainty in readable text beside the figure. For the README fixture explain that the interval includes decreases, no change and increases. Reverse the contrast and verify the estimate and bounds reverse while the P value stays the same. At 390 pixels and at 200% zoom, the user can read the main result without horizontal scrolling. Check a long condition name in both export sizes.

## 8. The caption can claim averaging that never occurred

Enable averaging on a sheet with four distinct IDs. I got "Repeated readings were averaged within each unit and condition." The flag alone controls the sentence. Scientists need to distinguish a setting from an action performed on observations. The report shows only analyzed values, and the R script contains anonymous vectors of those values. See report.js lines 26 to 37, reading.js lines 13 to 20.

Acceptance test. With no duplicates, omit the claim. Add a verified technical repeat and show which unit and condition changed, both readings, the resulting mean and the unchanged count of independent units. Describe the R script as a check of the test on analyzed values. Retain the raw rows in the saved project.

## 9. The help ends before the user can check their work

The README contains useful assumptions, a paired dataset and warnings. The app only embeds the assumptions. It offers no example for independent data, no worked explanation of technical repeats and no expected result after import. "CSV" downloads data, while "Import" opens both data and saved projects. All downloads share the stem fieldglass. The browser smoke test checks only for an SVG and a change in caption text. See README.md lines 3 to 33, main.js lines 47 to 52, verify.js lines 1 to 16.

Acceptance test. Ship an offline quick start with copyable paired and independent fixtures, expected counts and results, an explanation of title versus measurement unit, and a small guide to opening, resuming and sharing. Explain which settings CSV omits. Test the actual bundled file offline at laptop and phone widths. Exercise import, correction, a change in comparison direction, JSON reopening and inspection of downloads. Verify that the shipped archive matches the tested build.

## Suggested first-use study

Give a scientist the README measurements as two spreadsheet columns plus donor IDs. Ask them to make a figure, explain the difference and uncertainty to a colleague, save their work and send an ID-free result. Repeat with different animals numbered independently within groups. Give no instructions on button names. Record the first wrong turn, any mistaken study design, any data left from the example and whether the recipient can identify a donor. Passing requires correct design and counts, a recoverable project and a shareable result in both cases.
