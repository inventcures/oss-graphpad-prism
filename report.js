import { analyze } from "./stats.js";
const fmt = (x) => String(Number(x.toPrecision(4)));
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
  const { paired, repeats, unit, rows } = project;
  const count = paired
    ? a.points.length + " pairs"
    : a.points.length +
      " units in " +
      a.name +
      " and " +
      b.points.length +
      " in " +
      b.name;
  const units = unit.trim() === "%" ? "percentage points" : unit.trim();
  const interval =
    "95% confidence interval " + fmt(low) + " to " + fmt(high) + " " + units;
  const sample = count + " across " + rows.length + " measurements.";
  const method = repeats
    ? " Repeated readings were averaged within each unit and condition."
    : "";
  const technical = `${b.name} minus ${a.name}, mean difference ${fmt(difference)} ${units} (${interval}). Two-sided ${paired ? "paired" : "Welch"} t test, df = ${fmt(df)}, P ${p === 0 ? "< 1e-300" : "= " + fmt(p)}. Analysis included ${sample}${method}`;
  const publicText = `The average for ${b.name} was ${difference === 0 ? "the same as" : fmt(Math.abs(difference)) + " " + units + (difference > 0 ? " higher than" : " lower than")} the average for ${a.name}. The estimate is based on ${sample} The ${interval} describes uncertainty in the difference (${b.name} minus ${a.name}).${method}`;
  const vector = (g) =>
    "c(" + g.points.map((point) => point.value).join(", ") + ")";
  const script = `# Unit means in condition order. Paired vectors are aligned by ID.
a <- ${vector(a)}
b <- ${vector(b)}
print(t.test(b, a, paired = ${paired ? "TRUE" : "FALSE"}, conf.level = 0.95))
`;
  return { result, technical, publicText, script };
}
