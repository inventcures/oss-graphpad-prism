// 6-card Visual Experiment Picker ("Which picture looks like your experiment?")
// Recognition over recall for non-computational life-science researchers.

export const EXPERIMENT_CARDS = [
  {
    paradigm: "column",
    example: "superplot",
    question: "Compare 2+ groups or SuperPlot?",
    examples: "Paired donors, ELISA, FACS, Western blot, nested cell imaging",
    svg: `<svg viewBox="0 0 120 68" aria-hidden="true">
      <line x1="14" y1="56" x2="108" y2="56" stroke="#94a3b8" stroke-width="1.2"/>
      <line x1="14" y1="10" x2="14" y2="56" stroke="#94a3b8" stroke-width="1.2"/>
      <g fill="#0072B2" opacity="0.38"><circle cx="34" cy="40" r="2.6"/><circle cx="38" cy="44" r="2.6"/><circle cx="30" cy="34" r="2.6"/><circle cx="42" cy="38" r="2.6"/><circle cx="35" cy="48" r="2.6"/></g>
      <circle cx="36" cy="40" r="5" fill="#0072B2" stroke="#122b47" stroke-width="1.4"/>
      <g fill="#D55E00" opacity="0.38"><circle cx="66" cy="24" r="2.6"/><circle cx="72" cy="28" r="2.6"/><circle cx="62" cy="18" r="2.6"/><circle cx="70" cy="22" r="2.6"/><circle cx="68" cy="30" r="2.6"/></g>
      <circle cx="68" cy="24" r="5" fill="#D55E00" stroke="#122b47" stroke-width="1.4"/>
      <g fill="#009E73" opacity="0.38"><circle cx="94" cy="16" r="2.6"/><circle cx="99" cy="14" r="2.6"/><circle cx="90" cy="20" r="2.6"/></g>
      <circle cx="95" cy="17" r="5" fill="#009E73" stroke="#122b47" stroke-width="1.4"/>
      <path d="M36 12 L36 9 L68 9 L68 12" fill="none" stroke="#334155" stroke-width="1"/>
    </svg>`,
  },
  {
    paradigm: "xy",
    example: "dose-response",
    question: "Fit a dose–response IC50 or kinetics curve?",
    examples: "4PL/5PL drug titration, enzyme kinetics, standard curve, linear",
    svg: `<svg viewBox="0 0 120 68" aria-hidden="true">
      <line x1="14" y1="56" x2="108" y2="56" stroke="#94a3b8" stroke-width="1.2"/>
      <line x1="14" y1="10" x2="14" y2="56" stroke="#94a3b8" stroke-width="1.2"/>
      <path d="M18 18 C42 18 46 50 104 50" fill="none" stroke="#0072B2" stroke-width="2.2"/>
      <path d="M18 18 C62 18 66 50 104 50" fill="none" stroke="#D55E00" stroke-width="2" stroke-dasharray="4 3"/>
      <line x1="50" y1="34" x2="50" y2="56" stroke="#0072B2" stroke-width="1" stroke-dasharray="2 2"/>
      <g fill="#0072B2"><circle cx="24" cy="18" r="2.5"/><circle cx="38" cy="21" r="2.5"/><circle cx="50" cy="34" r="2.5"/><circle cx="64" cy="46" r="2.5"/><circle cx="88" cy="50" r="2.5"/></g>
    </svg>`,
  },
  {
    paradigm: "grouped",
    example: "grouped",
    question: "Track 2 factors or tumor growth over time?",
    examples: "Genotype × Treatment, tumor volume over days, 2-way ANOVA",
    svg: `<svg viewBox="0 0 120 68" aria-hidden="true">
      <line x1="14" y1="56" x2="108" y2="56" stroke="#94a3b8" stroke-width="1.2"/>
      <line x1="14" y1="10" x2="14" y2="56" stroke="#94a3b8" stroke-width="1.2"/>
      <polyline points="22,48 48,38 74,24 100,13" fill="none" stroke="#D55E00" stroke-width="2.2"/>
      <polyline points="22,49 48,46 74,43 100,41" fill="none" stroke="#0077BB" stroke-width="2.2" stroke-dasharray="5 3"/>
      <g fill="#D55E00"><circle cx="22" cy="48" r="3"/><circle cx="48" cy="38" r="3"/><circle cx="74" cy="24" r="3"/><circle cx="100" cy="13" r="3"/></g>
      <g fill="#0077BB"><rect x="19" y="46" width="6" height="6"/><rect x="45" y="43" width="6" height="6"/><rect x="71" y="40" width="6" height="6"/><rect x="97" y="38" width="6" height="6"/></g>
    </svg>`,
  },
  {
    paradigm: "survival",
    example: "survival",
    question: "Compare survival curves with censoring?",
    examples: "Mouse Kaplan-Meier, remission, log-rank test, risk table",
    svg: `<svg viewBox="0 0 120 68" aria-hidden="true">
      <line x1="14" y1="56" x2="108" y2="56" stroke="#94a3b8" stroke-width="1.2"/>
      <line x1="14" y1="10" x2="14" y2="56" stroke="#94a3b8" stroke-width="1.2"/>
      <polyline points="14,14 40,14 40,22 68,22 68,30 100,30" fill="none" stroke="#0072B2" stroke-width="2.2"/>
      <polyline points="14,14 28,14 28,28 48,28 48,42 74,42 74,52 96,52" fill="none" stroke="#D55E00" stroke-width="2" stroke-dasharray="5 3"/>
      <line x1="56" y1="19" x2="56" y2="25" stroke="#0072B2" stroke-width="1.6"/>
      <line x1="86" y1="27" x2="86" y2="33" stroke="#0072B2" stroke-width="1.6"/>
    </svg>`,
  },
  {
    paradigm: "contingency",
    example: "contingency",
    question: "Compare responder counts (2×2 or R×C)?",
    examples: "Responder vs non-responder, Fisher's exact, chi-square, odds ratio",
    svg: `<svg viewBox="0 0 120 68" aria-hidden="true">
      <rect x="20" y="16" width="62" height="16" rx="2" fill="#0072B2"/>
      <rect x="83" y="16" width="21" height="16" rx="2" fill="#cbd5e1"/>
      <rect x="20" y="38" width="22" height="16" rx="2" fill="#0072B2"/>
      <rect x="43" y="38" width="61" height="16" rx="2" fill="#cbd5e1"/>
      <text x="51" y="27" font-size="9" font-weight="700" fill="#fff" text-anchor="middle">75%</text>
      <text x="73" y="49" font-size="9" font-weight="700" fill="#334155" text-anchor="middle">73%</text>
    </svg>`,
  },
  {
    paradigm: "roc",
    example: "roc",
    question: "Evaluate a diagnostic biomarker ROC?",
    examples: "Sensitivity vs specificity, DeLong AUC, Youden cutoff",
    svg: `<svg viewBox="0 0 120 68" aria-hidden="true">
      <line x1="30" y1="56" x2="90" y2="56" stroke="#94a3b8" stroke-width="1.2"/>
      <line x1="30" y1="10" x2="30" y2="56" stroke="#94a3b8" stroke-width="1.2"/>
      <line x1="30" y1="56" x2="90" y2="10" stroke="#cbd5e1" stroke-width="1.2" stroke-dasharray="3 3"/>
      <path d="M30 56 L30 34 L38 22 L52 14 L90 10 L90 56 Z" fill="#0072B2" opacity="0.16"/>
      <polyline points="30,56 30,34 38,22 52,14 90,10" fill="none" stroke="#0072B2" stroke-width="2.2"/>
      <circle cx="38" cy="22" r="4" fill="#D55E00" stroke="#fff" stroke-width="1.3"/>
    </svg>`,
  },
];
