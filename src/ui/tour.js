// Non-blocking 7-step shepherded guided tour walking researchers through a cohesive
// cancer pharmacology mini-study (AURK-47):
//   Paired donor viability -> SuperPlot DNA damage -> 4PL IC50 resistance ->
//   Non-destructive outlier exclusion -> Kaplan-Meier SciComm -> Socratic/CVD ->
//   Multi-panel Nature figure & exports.

export const TOUR_STORAGE_KEY = "fieldglass_tour_seen_v1";

export const TOUR_STEPS = [
  {
    id: "paired-live-edit",
    badge: "Step 1 of 7 · Paired Donors",
    title: "Live data ↔ publication figure",
    body: "Meet our mini cancer study (AURK-47). Each dot is one human donor before and after 48h treatment. Lines connect matched pairs; the right axis shows the mean change and 95% confidence interval.",
    highlight: "#figureCanvas",
    actionLabel: "Try live edit (D01: 65 → 75)",
    enter(api) {
      api.openSheetByExample("paired");
      api.setAudience("peer");
      api.switchTab("figure");
    },
    action(api) {
      api.demoEditPaired();
    },
  },
  {
    id: "superplot",
    badge: "Step 2 of 7 · Anti-Pseudoreplication",
    title: "Stop pseudoreplication with SuperPlots",
    body: "108 cells were imaged across 3 independent experiments. Pooling all 108 cells as N inflates significance falsely. Fieldglass shows every cell softly in the background while running ANOVA + Tukey strictly on the N = 3 biological replicates.",
    highlight: "#plotTypeSelect",
    actionLabel: null,
    enter(api) {
      api.openSheetByExample("superplot");
      api.setAudience("peer");
      api.switchTab("figure");
    },
  },
  {
    id: "dose-response",
    badge: "Step 3 of 7 · Pharmacology 4PL",
    title: "IC50 curves & resistance fold-shift",
    body: "Comparing wild-type vs. T790M resistant mutant across 11 log-spaced concentrations. Potency is fitted in log₁₀ space so IC50 confidence bounds are strictly positive and properly asymmetric, with an Extra SS F-test quantifying the 14.3× shift.",
    highlight: "#methodSelect",
    actionLabel: null,
    enter(api) {
      api.openSheetByExample("dose-response");
      api.setAudience("peer");
      api.switchTab("figure");
    },
  },
  {
    id: "exclusion",
    badge: "Step 4 of 7 · Honest Sensitivity",
    title: "Non-destructive outlier exclusion",
    body: "Never delete data silently. Click ⊘ on any row to strike it through, ghost it on the plot, and see the live delta strip track how the effect size and P value move — including an alert if P crosses 0.05.",
    highlight: "#exclusionBar",
    actionLabel: "Toggle demo exclusion",
    enter(api) {
      api.openSheetByExample("superplot");
      api.setAudience("peer");
      api.switchTab("figure");
      api.ensureDemoExclusion(true);
    },
    action(api) {
      api.toggleDemoExclusion();
    },
  },
  {
    id: "scicomm",
    badge: "Step 5 of 7 · Dual-Audience SciComm",
    title: "One math engine → Peer & lay audiences",
    body: "Here is Kaplan-Meier survival with Greenwood log-log 95% CIs (guaranteed inside [0, 1]), censoring ticks, and an aligned number-at-risk table. Flipping to SciComm adds an active-claim headline, reading guide, and plain-language footer without altering a single number.",
    highlight: "#audSciComm",
    actionLabel: "Toggle Peer ↔ SciComm",
    enter(api) {
      api.ensureDemoExclusion(false);
      api.openSheetByExample("survival");
      api.setAudience("scicomm");
      api.switchTab("figure");
    },
    action(api) {
      api.toggleAudience();
    },
  },
  {
    id: "socratic-cvd",
    badge: "Step 6 of 7 · Reviewer #2 Armor",
    title: "Socratic Reviewer & color-vision audit",
    body: "Test your statistical reasoning on your actual dataset with our Jane Street–style Socratic Reviewer (live 0–5 mastery map), or open the 4-Up Machado (2009) CVD audit to verify your chart stays legible under deuteranopia, protanopia, and grayscale.",
    highlight: "#tabSocratic",
    actionLabel: "Open 4-Up CVD Audit",
    enter(api) {
      api.setAudience("peer");
      api.switchTab("socratic");
    },
    action(api) {
      api.openCvdAudit();
    },
  },
  {
    id: "layout-export",
    badge: "Step 7 of 7 · Publication & Agents",
    title: "Multi-panel Nature figure & zero lock-in",
    body: "Combine live sheets into a Nature 183 mm multi-panel figure with synchronized labels (a, b, c). Export ID-free SVG/PNG, runnable R & Python scripts, GraphPad Prism .pzfx, standalone offline Fieldglass.html, or connect AI agents via CLI & stdio MCP.",
    highlight: "#layoutBtn",
    actionLabel: "Open Figure Composer",
    enter(api) {
      api.switchTab("figure");
    },
    action(api) {
      api.openLayoutComposer();
    },
  },
];

export function createTourController(api, { doc = globalThis.document, storage = globalThis.localStorage } = {}) {
  let index = -1;
  let active = false;
  let lastHighlighted = null;

  function clearHighlight() {
    if (lastHighlighted) {
      lastHighlighted.classList?.remove("tour-highlight");
      lastHighlighted = null;
    }
  }

  function applyHighlight(selector) {
    clearHighlight();
    if (!selector || !doc?.querySelector) return;
    const el = doc.querySelector(selector);
    if (el && !el.hidden) {
      el.classList?.add("tour-highlight");
      lastHighlighted = el;
    }
  }

  function markSeen() {
    try {
      storage?.setItem(TOUR_STORAGE_KEY, "1");
    } catch { /* ignore private mode */ }
  }

  function renderCard() {
    const card = doc?.getElementById("tourCard");
    if (!card) return;
    if (!active || index < 0 || index >= TOUR_STEPS.length) {
      card.hidden = true;
      clearHighlight();
      return;
    }
    const step = TOUR_STEPS[index];
    card.hidden = false;
    doc.getElementById("tourBadge").textContent = step.badge;
    doc.getElementById("tourTitle").textContent = step.title;
    doc.getElementById("tourBody").textContent = step.body;

    const actionBtn = doc.getElementById("tourActionBtn");
    if (step.actionLabel && step.action) {
      actionBtn.hidden = false;
      actionBtn.textContent = step.actionLabel;
      actionBtn.onclick = () => step.action(api);
    } else {
      actionBtn.hidden = true;
      actionBtn.onclick = null;
    }

    const dots = doc.getElementById("tourDots");
    dots.replaceChildren();
    TOUR_STEPS.forEach((s, i) => {
      const d = doc.createElement("button");
      d.type = "button";
      d.className = "tour-dot";
      d.setAttribute("aria-label", `Go to step ${i + 1}: ${s.title}`);
      d.setAttribute("aria-current", i === index ? "step" : "false");
      d.onclick = () => goTo(i);
      dots.append(d);
    });

    const prevBtn = doc.getElementById("tourPrevBtn");
    const nextBtn = doc.getElementById("tourNextBtn");
    prevBtn.disabled = index === 0;
    nextBtn.textContent = index === TOUR_STEPS.length - 1 ? "Finish tour" : "Next →";

    applyHighlight(step.highlight);
  }

  function goTo(nextIdx) {
    if (nextIdx < 0) return;
    if (nextIdx >= TOUR_STEPS.length) {
      stop();
      return;
    }
    active = true;
    index = nextIdx;
    const step = TOUR_STEPS[index];
    api.closeModals?.();
    step.enter?.(api);
    renderCard();
  }

  function start(startIdx = 0) {
    markSeen();
    const banner = doc?.getElementById("tourWelcome");
    if (banner) banner.hidden = true;
    goTo(startIdx);
  }

  function stop() {
    active = false;
    index = -1;
    clearHighlight();
    api.closeModals?.();
    api.ensureDemoExclusion?.(false);
    renderCard();
    markSeen();
  }

  function next() {
    if (!active) return start(0);
    goTo(index + 1);
  }

  function prev() {
    if (!active || index <= 0) return;
    goTo(index - 1);
  }

  function shouldShowWelcome() {
    try {
      return !storage?.getItem(TOUR_STORAGE_KEY);
    } catch {
      return false;
    }
  }

  return {
    start,
    stop,
    next,
    prev,
    goTo,
    shouldShowWelcome,
    getState: () => ({ active, index, total: TOUR_STEPS.length, stepId: TOUR_STEPS[index]?.id || null }),
  };
}
