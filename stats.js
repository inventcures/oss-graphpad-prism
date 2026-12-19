// Backward-compatible facade for Fieldglass v0.2.0 analyze() seam.
import { analyzeTwoGroup } from "./src/stats/comparisons.js";

export function analyze({
  rows,
  paired = false,
  repeats = false,
  reverse = false,
}) {
  const res = analyzeTwoGroup({
    rows,
    paired,
    repeats,
    reverse,
    method: paired ? "paired" : "welch",
    strict: true,
  });
  return {
    groups: res.groups.map((g) => ({
      name: g.name,
      points: g.points.map((p) => ({ id: p.id, value: p.value })),
      mean: g.mean,
    })),
    difference: res.difference,
    low: res.low,
    high: res.high,
    p: res.p,
    df: res.df,
    // Additional rich metadata preserved as optional fields for v1 callers
    t: res.t,
    se: res.se,
    cohensD: res.cohensD,
    hedgesG: res.hedgesG,
    varianceTest: res.varianceTest,
    diffNormality: res.diffNormality,
  };
}
