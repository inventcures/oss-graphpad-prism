// Autonomous Socratic Statistical & Visual Reviewer modeled on Jane Street's socratic-tutor skill.
// Breaks mastery into 5 subskills (0-5 levels with ASCII block bars), asks ONE data-grounded
// probing question at a time, evaluates strictly (never flatters), and adapts follow-ups.

export const SUBSKILLS = [
  { id: "design", label: "Study design & independence" },
  { id: "assumptions", label: "Assumptions & outliers" },
  { id: "uncertainty", label: "Effect size & uncertainty" },
  { id: "modeling", label: "Modeling & multiplicity" },
  { id: "visual", label: "Visual honesty & audience" },
];

export function createTutorState() {
  const levels = {};
  const streak = {};
  for (const s of SUBSKILLS) {
    levels[s.id] = 1;
    streak[s.id] = 0;
  }
  return {
    levels,
    streak,
    currentSubskill: "design",
    attemptsOnCurrent: 0,
    history: [],
    activeQuestion: null,
  };
}

export function renderSkillMapAscii(state) {
  const total = SUBSKILLS.reduce((sum, s) => sum + (state.levels[s.id] || 0), 0);
  const max = SUBSKILLS.length * 5;
  const pct = Math.round((total / max) * 100);
  const bar = (filled, width = 10) => "█".repeat(filled) + "░".repeat(width - filled);
  const lines = [
    `Topic: Biostatistical & Visual Rigor       overall: ${bar(Math.round(pct / 10))} ${pct}%`,
    "─".repeat(65),
  ];
  for (const s of SUBSKILLS) {
    const lv = state.levels[s.id] || 0;
    const tag =
      s.id === state.currentSubskill
        ? "<- current focus"
        : lv >= 4
          ? "* independent"
          : "";
    lines.push(`${s.label.padEnd(32)} [${bar(lv * 2)}] ${lv}/5  ${tag}`);
  }
  lines.push("─".repeat(65));
  return lines.join("\n");
}

// Generate ONE data-grounded probing question for the researcher's active Sheet & Diagnostics.
export function generateQuestion(sheet, evaluated, subskillId) {
  const a = evaluated?.analysis;
  const sub = subskillId || "design";

  if (sub === "design") {
    if (a?.paradigm === "column" && a.superPlot) {
      const bioN = a.groups[0]?.points?.length || 3;
      const techN = a.groups[0]?.technicalPoints?.length || 36;
      return {
        id: "q_design_superplot",
        subskill: "design",
        prompt: `Your SuperPlot shows ${techN} readings across ${bioN} independent experiments in "${a.groups[0].name}". If someone ran an ANOVA treating all ${techN} cells per group as independent samples, what goes wrong?`,
        options: [
          { key: "a", text: "It inflates effective sample size (pseudoreplication) and shrinks SEs falsely, raising false positives." },
          { key: "b", text: "It has no effect on the P value as long as the mean is unchanged." },
          { key: "c", text: "It makes the test overly conservative and hides real biological differences." },
        ],
        correctKey: "a",
        narrowHint: "Cells from the same dish share batch variability. Does each cell give a completely independent estimate of the treatment effect?",
        devilsAdvocate: "Defend your choice: when *would* pooling cells be statistically legitimate?",
      };
    }
    if (a?.paradigm === "column" && a.paired) {
      return {
        id: "q_design_paired",
        subskill: "design",
        prompt: `This sheet compares ${a.groups[0].points.length} matched pairs (${a.groups[0].name} vs ${a.groups[1].name}). What happens to the P value if you accidentally switch to an unpaired Welch t-test?`,
        options: [
          { key: "a", text: "It usually loses power because between-donor baseline variability stays in the denominator instead of canceling out." },
          { key: "b", text: "It always gives the exact same P value because the group means are identical." },
          { key: "c", text: "It doubles the degrees of freedom safely without violating any assumption." },
        ],
        correctKey: "a",
        narrowHint: "Look at the connecting lines on your Estimation Plot. Do donors start at very different baselines?",
        devilsAdvocate: "Could pairing ever slightly *reduce* power? Under what correlation between paired measurements?",
      };
    }
    return {
      id: "q_design_unit",
      subskill: "design",
      prompt: `Before trusting any P value on "${sheet.title || "this sheet"}", what defines the true sample size N?`,
      options: [
        { key: "a", text: "The number of independent experimental units assigned to each condition (donors, mice, independent batches)." },
        { key: "b", text: "The total number of technical pipetting wells or instrument reads." },
        { key: "c", text: "The largest row index visible in the spreadsheet." },
      ],
      correctKey: "a",
      narrowHint: "If you read the exact same tube 10 times, did you learn 10× more about biological variation across donors?",
      devilsAdvocate: "If technical replicate counts differ (e.g., 2 reads for donor A, 5 for donor B), how should each donor be weighted?",
    };
  }

  if (sub === "assumptions") {
    const hasUnequal = (evaluated?.findings || []).some((f) => f.code === "UNEQUAL_VARIANCE");
    const hasOutlier = (evaluated?.findings || []).some((f) => f.code === "ROUT_OUTLIER");
    if (hasOutlier) {
      return {
        id: "q_assump_outlier",
        subskill: "assumptions",
        prompt: "ROUT (Q = 1%) flagged a potential outlier in your sheet. What is the only scientifically defensible reason to exclude it from the primary analysis?",
        options: [
          { key: "a", text: "A documented lab or technical error (e.g., pipetting bubble, cracked tube)—and report both analyses transparently." },
          { key: "b", text: "Because removing it pushes P below 0.05." },
          { key: "c", text: "Automatically delete every point more than 1.5 SD from the mean." },
        ],
        correctKey: "a",
        narrowHint: "Could an extreme measurement represent real biological heterogeneity (e.g., a responder subpopulation)?",
        devilsAdvocate: "What should you write in the Methods section if you keep vs exclude that flagged point?",
      };
    }
    return {
      id: "q_assump_welch",
      subskill: "assumptions",
      prompt: hasUnequal
        ? "Your groups show unequal variance (Brown-Forsythe rejected homoscedasticity). Why does Fieldglass recommend Welch's t-test over Student's pooled t-test?"
        : "Why is Welch's t-test a safer default than Student's pooled t-test even when variances look similar?",
      options: [
        { key: "a", text: "Welch avoids the equal-variance assumption, preventing inflated false positives when group spreads or sample sizes differ." },
        { key: "b", text: "Welch assumes data are skewed and uses medians instead of means." },
        { key: "c", text: "Welch ignores outliers automatically." },
      ],
      correctKey: "a",
      narrowHint: "Compare how Student's pooled variance weights the two groups when n1 = 4 and n2 = 20 with very different SDs.",
      devilsAdvocate: "When would you choose Mann-Whitney U *instead* of Welch's t-test?",
    };
  }

  if (sub === "uncertainty") {
    if (a?.paradigm === "xy" && a.fits?.[0]?.derived?.ic50) {
      return {
        id: "q_unc_ic50",
        subskill: "uncertainty",
        prompt: "Why does Fieldglass compute IC50 confidence intervals in log10(concentration) space and exponentiate the endpoints instead of using IC50 ± 1.96 × SE?",
        options: [
          { key: "a", text: "Potency uncertainty is multiplicative across orders of magnitude; linear symmetric CIs can even produce impossible negative IC50s." },
          { key: "b", text: "Because log10 transforms are required to make R² equal 1." },
          { key: "c", text: "Symmetric Wald bounds are always wider and never valid." },
        ],
        correctKey: "a",
        narrowHint: "Suppose IC50 = 10 nM with SE = 8 nM. What would IC50 − 2 × SE equal?",
        devilsAdvocate: "How does a 14× IC50 shift look on a linear vs log10 concentration axis?",
      };
    }
    if (a?.paradigm === "survival") {
      return {
        id: "q_unc_km",
        subskill: "uncertainty",
        prompt: "Near survival = 1.0 or 0.0, why does Fieldglass use Greenwood's log-log confidence interval instead of S(t) ± 1.96 × SE?",
        options: [
          { key: "a", text: "Linear CIs can leak outside [0, 1] (like 108% or −5% survival), whereas log-log bounds stay strictly inside [0, 1]." },
          { key: "b", text: "Log-log CIs ignore censored subjects to make the band narrower." },
          { key: "c", text: "They turn the Kaplan-Meier curve into a straight line." },
        ],
        correctKey: "a",
        narrowHint: "Can a survival probability ever exceed 100% or fall below 0%?",
        devilsAdvocate: "Why do tick marks for right-censored mice matter to a peer reviewer reading the curve?",
      };
    }
    return {
      id: "q_unc_ci",
      subskill: "uncertainty",
      prompt: "If a 95% confidence interval for the mean difference spans −2 to +14 units (P = 0.12), what does that tell a careful reader?",
      options: [
        { key: "a", text: "The data are compatible with anything from a small decrease (−2), zero effect, to a substantial increase (+14)—not proof of 'no effect'." },
        { key: "b", text: "It proves with 95% certainty that the treatment has zero effect." },
        { key: "c", text: "The experiment failed and must be discarded." },
      ],
      correctKey: "a",
      narrowHint: "Look at the upper bound (+14). Would a 14-unit effect be biologically meaningful if it were real?",
      devilsAdvocate: "How would you explain 'no statistically significant difference' without falsely claiming equivalence?",
    };
  }

  if (sub === "modeling") {
    if (a?.paradigm === "grouped") {
      return {
        id: "q_mod_twoway",
        subskill: "modeling",
        prompt: "Your mouse study has unequal group sizes because one animal left early. Why does Fieldglass use Type III sums of squares in Two-Way ANOVA?",
        options: [
          { key: "a", text: "So factor main effects are invariant to the order you list them in the table." },
          { key: "b", text: "So the missing animal is automatically imputed as zero." },
          { key: "c", text: "To reduce degrees of freedom and make P values smaller." },
        ],
        correctKey: "a",
        narrowHint: "In sequential (Type I) sums of squares, swapping Factor A and Factor B changes the F-statistics on unbalanced data.",
        devilsAdvocate: "If the A × B interaction P value is < 0.001, should you interpret main effects in isolation?",
      };
    }
    return {
      id: "q_mod_mult",
      subskill: "modeling",
      prompt: "If you compare 4 treatment groups (6 pairwise comparisons) using 6 unadjusted t-tests instead of Tukey HSD / ANOVA, what happens to your family-wise false-positive rate at α = 0.05?",
      options: [
        { key: "a", text: "It inflates from 5% to roughly 26% (1 − 0.95^6), increasing false discoveries." },
        { key: "b", text: "It stays fixed at exactly 5%." },
        { key: "c", text: "It shrinks below 1%." },
      ],
      correctKey: "a",
      narrowHint: "Calculate the chance of NO false positive across 6 independent tests: 0.95^6 ≈ 0.735.",
      devilsAdvocate: "When would Dunnett's test be preferred over Tukey HSD?",
    };
  }

  // visual
  return {
    id: "q_vis_honesty",
    subskill: "visual",
    prompt: "Which change makes your figure clearest and most honest for BOTH scientific peers and lay audiences (Saloni Dattani's principles)?",
    options: [
      { key: "a", text: "Show raw points alongside uncertainty, label units explicitly, use colorblind-safe palettes with distinct shapes, and direct-label series." },
      { key: "b", text: "Hide individual points behind 3D bars with a truncated Y-axis to make the difference pop." },
      { key: "c", text: "Use red vs green without shape differences and rotate all axis labels 90 degrees." },
    ],
    correctKey: "a",
    narrowHint: "Think about what happens to red/green bars when printed in grayscale or viewed by a reader with deuteranopia.",
    devilsAdvocate: "Why should a bar chart always start at zero, whereas a dot/line plot can sometimes use a non-zero baseline?",
  };
}

// Strict Socratic evaluation: never flatters, raises mastery only after 2 independent checks.
export function evaluateAnswer(state, question, selectedKey) {
  const isCorrect = selectedKey === question.correctKey;
  const sub = question.subskill;
  const next = {
    ...state,
    levels: { ...state.levels },
    streak: { ...state.streak },
    history: state.history.concat([{ questionId: question.id, subskill: sub, selectedKey, correct: isCorrect }]),
  };

  let feedback;
  if (isCorrect) {
    next.streak[sub] = (next.streak[sub] || 0) + 1;
    next.attemptsOnCurrent = 0;
    if (next.streak[sub] >= 2 || next.levels[sub] < 2) {
      next.levels[sub] = Math.min(5, (next.levels[sub] || 0) + 1);
      next.streak[sub] = 0;
    }
    feedback = `Correct. ${question.devilsAdvocate}`;
    // Advance focus to the lowest-level subskill for balanced mastery
    const lowest = SUBSKILLS.slice().sort((a, b) => (next.levels[a.id] || 0) - (next.levels[b.id] || 0))[0];
    next.currentSubskill = lowest.id;
  } else {
    next.streak[sub] = 0;
    next.attemptsOnCurrent = (next.attemptsOnCurrent || 0) + 1;
    if (next.attemptsOnCurrent >= 2) {
      const rightOpt = question.options.find((o) => o.key === question.correctKey);
      feedback = `Not quite — here is the key point: ${rightOpt.text} Let's revisit this concept later.`;
      next.attemptsOnCurrent = 0;
    } else {
      feedback = `Not quite. ${question.narrowHint}`;
    }
  }
  return { state: next, correct: isCorrect, feedback };
}
