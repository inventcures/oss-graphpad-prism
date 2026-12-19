import { analyze } from "./stats.js";
export const fmt = (x) => String(Number(x.toPrecision(4)));
export function report(project) {
  const result = analyze(project);
  const {
    groups: [a, b],
    difference,
    low,
    high,
    p,
    df,
  } = result;
  const { paired, unit, rows, synthetic } = project;
  const n = a.points.length,
    m = b.points.length;
  const count = paired
    ? n + " pairs"
    : n + " units in " + a.name + " and " + m + " in " + b.name;
  const units = unit.trim() === "%" ? "percentage points" : unit.trim();
  const suffix = units ? " " + units : "";
  const contrast = b.name + " minus " + a.name;
  const repeatCount = rows.length - n - m;
  const method = repeatCount
    ? " Technical readings were averaged within each unit and condition before analysis."
    : "";
  const sample = count + " across " + rows.length + " measurements.";
  const pValue = p === 0 ? "< 1e-300" : "= " + fmt(p);
  const lead = synthetic ? "Synthetic example. " : "";
  const interval = fmt(low) + " to " + fmt(high) + suffix;
  const technical =
    lead +
    contrast +
    ", mean difference " +
    fmt(difference) +
    suffix +
    " (95% confidence interval " +
    interval +
    "). Two-sided " +
    (paired ? "paired" : "Welch") +
    " t test, df = " +
    fmt(df) +
    ", P " +
    pValue +
    ". Analysis included " +
    sample +
    method;
  const observation =
    "The average for " +
    b.name +
    " was " +
    (difference === 0
      ? "the same as"
      : fmt(Math.abs(difference)) +
        suffix +
        (difference > 0 ? " higher than" : " lower than")) +
    " the average for " +
    a.name +
    ".";
  const interpretation =
    low <= 0 && high >= 0
      ? "The interval includes zero, so the data are also compatible with no mean difference."
      : paired
        ? b.points.filter((point, i) =>
            difference > 0
              ? point.value > a.points[i].value
              : point.value < a.points[i].value,
          ).length +
          " of " +
          n +
          " pairs had a " +
          (difference > 0 ? "higher" : "lower") +
          " value in " +
          b.name +
          "."
        : "The interval excludes zero. The design determines whether a causal interpretation is justified.";
  const publicText =
    lead +
    observation +
    " The comparison uses " +
    sample +
    " The 95% confidence interval for the difference (" +
    contrast +
    ") is " +
    interval +
    ". " +
    interpretation +
    method;
  // Export per-unit raw vectors, in matching order, without embedding identifiers or executable labels.
  function vector(g) {
    const values = new Map(g.points.map((point) => [point.id, []]));
    for (const [id, name, raw] of rows)
      if (name.trim() === g.name) values.get(id.trim()).push(Number(raw));
    return (
      "vapply(list(" +
      [...values.values()].map((v) => "c(" + v.join(", ") + ")").join(",\n  ") +
      "), mean, numeric(1))"
    );
  }
  const script =
    "# " +
    lead +
    "Each list element holds readings for one unit. IDs omitted.\n# " +
    (paired ? "List positions are matched by ID." : "Independent groups.") +
    "\n# b minus a: " +
    contrast.replace(/[\r\n\u2028\u2029]/g, " ") +
    "\na <- " +
    vector(a) +
    "\nb <- " +
    vector(b) +
    "\nprint(t.test(b, a, paired = " +
    (paired ? "TRUE" : "FALSE") +
    ", conf.level = 0.95))\n";
  return {
    result,
    technical,
    publicText,
    script,
    units,
    contrast,
    count,
    interval,
    observation,
    interpretation,
    pValue,
    repeatCount,
  };
}
