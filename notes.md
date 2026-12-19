# Research notes
[Lee](https://x.com/JamesLeegit/status/2134006192040989159) describes instrument imports, live plots, SVG and R export. These are author claims. [Shah](https://x.com/dr_alphalyrae/status/2133674709766283475) asks for a credible Prism competitor. The replies raise auditability. Project files alone cannot establish regulatory compliance.

[Prism](https://graphpad.com/guides/prism/latest/user-guide/how_to_begin.htm) links analyses to tables. [Dioptra](https://github.com/ZahakJ/dioptra) sets a useful precedent for numerical benchmarking. [DABEST](https://github.com/ACCLAB/DABEST-python) places differences beside observations. Our intervals will use t distributions, so bootstrap limits are not a reference for numerical equality.

[SuperPlots](https://pmc.ncbi.nlm.nih.gov/articles/PMC7265319/) motivates displaying independent units and repeated measurements. [Weissgerber et al.](https://doi.org/10.1371/journal.pbio.1002128) show why paired observations need connecting lines.

Autonomous design exercise adapted from [Jane Street](https://github.com/janestreet/agent_skills/tree/master/socratic-tutor). What changes if a technician reads every well twice? Reading counts double. The sample size and interval must stay fixed. What if one animal has more readings? Its mean should still receive one vote. What if identifiers overlap across independent arms? Require distinct IDs so accidental pairing is visible.

The supplied SigCurveWeb path returned 404. The [public repository](https://github.com/jameshyojaelee/SigCurve) and [demo](https://jameshyojaelee.github.io/SigCurve/) informed the physical sizing options. [Dattani's guide](https://www.scientificdiscovery.dev/p/salonis-guide-to-data-visualization) informed the second perspective on matched measurements. [Matt Pocock's skills](https://github.com/mattpocock/skills) informed the test-first workflow.

## What existing tools teach about first use

These are design hypotheses from documented workflows. We did not interview scientists or test competitors with a user panel.

| Documented pattern | Problem to test in Fieldglass | Decision in this build |
| --- | --- | --- |
| [Prism's tour](https://www.graphpad.com/guides/prism/latest/user-guide/a_brief_tour_of_prism.htm) separates guided examples and empty tables. [Its entry guide](https://www.graphpad.com/guides/prism/latest/statistics/stat_entering_t_test_data.htm) uses condition columns. | Will a person starting with a tidy long sheet know what goes in each column? | Offer named examples, a clean table and a preview that accepts both shapes. Require the researcher to say whether units match. |
| [jamovi](https://www.jamovi.org/getting-started.html) demonstrates live results. [Its templates](https://docs.jamovi.org/usermanual/um_5_updating_data.html) reuse analysis settings. | Can sample metadata survive replacement with a real experiment? | Start each new file with a clean design choice. Only a saved project restores metadata automatically. |
| [Prism's nested example](https://www.graphpad.com/guides/prism/latest/statistics/stat_overview-of-nested-t-tests.htm) illustrates the consequence of counting readings as independent samples. | Can a reviewer reconstruct what each point represents? | Show counts at both levels, link marks to source rows, and list repeated readings and their means in Analysis. This supports mean aggregation, not a nested model. |
| [DABEST](https://acclab.github.io/DABEST-python/tutorials/01-basics.html) states the comparison order and bootstrap interval. [Prism](https://www.graphpad.com/guides/prism/latest/statistics/stat_estimation_plots.htm) shows a paired change distribution. | Can a reader tell which group was subtracted and how the interval was obtained? | Name the subtraction before import and below the chart. Use two-sided t intervals. Keep the chosen direction when a pair is removed. |
| [Flourish](https://helpcenter.flourish.studio/hc/en-us/articles/8761537418383-How-to-add-a-screen-reader-description) encourages an accessible description of the important result. | Can someone understand the graph without hovering? | Generate a description from the estimate and provide an HTML report with a table. Confirm with assistive technology users in further testing. |
