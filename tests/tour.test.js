import test from "node:test";
import assert from "node:assert/strict";
import { TOUR_STEPS, createTourController, TOUR_STORAGE_KEY } from "../src/ui/tour.js";

test("guided tour defines 7 cohesive mini-study steps and transitions cleanly", () => {
  assert.equal(TOUR_STEPS.length, 7);
  const log = [];
  const api = {
    openSheetByExample: (k) => log.push(`sheet:${k}`),
    setAudience: (m) => log.push(`aud:${m}`),
    toggleAudience: () => log.push("aud:toggle"),
    switchTab: (t) => log.push(`tab:${t}`),
    demoEditPaired: () => log.push("demo:edit"),
    ensureDemoExclusion: (on) => log.push(`excl:${on}`),
    toggleDemoExclusion: () => log.push("excl:toggle"),
    openCvdAudit: () => log.push("cvd"),
    openLayoutComposer: () => log.push("layout"),
    closeModals: () => log.push("close"),
  };
  const store = new Map();
  const storage = {
    getItem: (k) => store.get(k) || null,
    setItem: (k, v) => store.set(k, v),
  };
  const tour = createTourController(api, { doc: null, storage });
  assert.equal(tour.shouldShowWelcome(), true);

  tour.start(0);
  assert.equal(tour.getState().active, true);
  assert.equal(tour.getState().index, 0);
  assert.equal(store.get(TOUR_STORAGE_KEY), "1");
  assert.equal(tour.shouldShowWelcome(), false);

  for (let i = 1; i < 7; i++) {
    tour.next();
    assert.equal(tour.getState().index, i);
  }
  assert.ok(log.includes("sheet:paired"));
  assert.ok(log.includes("sheet:superplot"));
  assert.ok(log.includes("sheet:dose-response"));
  assert.ok(log.includes("sheet:survival"));
  assert.ok(log.includes("tab:socratic"));
  TOUR_STEPS[6].action(api);
  assert.ok(log.includes("layout"));

  tour.prev();
  assert.equal(tour.getState().index, 5);
  tour.stop();
  assert.equal(tour.getState().active, false);
});
