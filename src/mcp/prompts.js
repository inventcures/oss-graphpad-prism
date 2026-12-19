// Reusable MCP Workflow Prompts for scientific analysis, Reviewer #2 audits, and dual-audience figures.

export const PROMPTS = [
  {
    name: "analyze-experiment",
    description: "Inspect a dataset, run pre-flight lint checks, execute the verified biostatistics engine, and report exact estimates/CIs without pseudoreplication.",
    arguments: [
      { name: "path", description: "Path to .csv, .tsv, .pzfx, or Fieldglass .json file.", required: true },
      { name: "design_notes", description: "Optional study design notes (paired vs independent, biological vs technical replicates).", required: false },
    ],
  },
  {
    name: "reviewer2-audit",
    description: "Adversarial peer-review audit stressing assumptions, sample-size unit definitions, outliers, potency CIs, and visual honesty.",
    arguments: [
      { name: "path", description: "Path to dataset or workbook.", required: true },
      { name: "claims", description: "Manuscript claims to stress-test.", required: false },
    ],
  },
  {
    name: "dual-audience-figure",
    description: "Produce synchronized Peer (Nature/Cell) and SciComm (lay/press) SVGs plus runnable R/Python reproduction scripts.",
    arguments: [
      { name: "path", description: "Path to dataset or workbook.", required: true },
      { name: "journal_preset", description: "e.g. nature-1col, nature-2col, cell-2col.", required: false },
    ],
  },
];

export function getPrompt(name, args = {}) {
  const path = args.path || "data.csv";
  if (name === "analyze-experiment") {
    return {
      description: "Full reproducible experiment analysis workflow",
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: `Analyze "${path}" using Fieldglass Studio MCP tools:\n1. Call fieldglass_inspect on { path: "${path}" } to verify paradigm, counts, and hygiene warnings.\n2. Call fieldglass_lint to check assumptions (normality, variance, outliers, pseudoreplication).\n3. Call fieldglass_analyze to compute exact test statistics, effect sizes, and 95% CIs.\n4. Report results with explicit experimental units, test rationale, and caveats.${args.design_notes ? `\nStudy notes: ${args.design_notes}` : ""}`,
          },
        },
      ],
    };
  }
  if (name === "reviewer2-audit") {
    return {
      description: "Adversarial Reviewer #2 audit",
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: `Act as a rigorous biostatistics Reviewer #2 for "${path}":\n1. Run fieldglass_lint and fieldglass_analyze.\n2. Run fieldglass_socratic_audit(mode="generate") to surface high-risk methodological questions.\n3. List concrete threats to validity (pseudoreplication, unequal variance, outliers, unadjusted multiplicity, asymmetric CIs, misleading baselines) and actionable fixes.${args.claims ? `\nClaims to test: ${args.claims}` : ""}`,
          },
        },
      ],
    };
  }
  if (name === "dual-audience-figure") {
    const preset = args.journal_preset || "nature-2col";
    return {
      description: "Dual-audience Peer + SciComm figure generation",
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: `Produce dual-audience figures for "${path}":\n1. Call fieldglass_render_svg with audience="peer", journalPreset="${preset}", stripUnitIds=true.\n2. Call fieldglass_render_svg with audience="scicomm", stripUnitIds=true.\n3. Call fieldglass_eject_code with language="both" to generate ID-free R & Python reproduction scripts plus captions.`,
          },
        },
      ],
    };
  }
  throw Error(`Unknown prompt: ${name}`);
}
