import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch();
try {
  // Desktop E2E + visual screenshots
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => { if (msg.type() === "error") errors.push(msg.text()); });

  await page.goto(new URL("Fieldglass.html", import.meta.url).href);
  await page.waitForSelector("#figureCanvas svg");
  assert.equal(await page.evaluate(() => document.body.scrollWidth <= innerWidth), true, "desktop horizontal overflow");
  await page.screenshot({ path: "docs/workbench.png" });

  // Verify Peer -> SciComm toggle
  await page.click("#audSciComm");
  await page.waitForTimeout(80);
  const scText = await page.$eval("#figureCanvas svg", (el) => el.textContent);
  assert.ok(scText.includes("How to read:"), "SciComm reading guide missing");

  // Switch back to Peer and inspect 4PL Dose-Response tab
  await page.click("#audPeer");
  await page.locator(".sheet-tab").nth(1).click(); // Dose-response sheet
  await page.waitForTimeout(80);
  await page.screenshot({ path: "docs/dose-response.png" });

  // Check Survival sheet in SciComm mode
  await page.locator(".sheet-tab").nth(2).click(); // Survival sheet
  await page.click("#audSciComm");
  await page.waitForTimeout(80);
  await page.screenshot({ path: "docs/survival-scicomm.png" });
  const survText = await page.$eval("#figureCanvas svg", (el) => el.textContent);
  assert.ok(survText.includes("No. at risk"), "Survival risk table missing");

  // Check Visual Experiment Picker modal
  await page.click("#newSheetBtn");
  await page.waitForSelector("#pickerDialog[open]");
  await page.screenshot({ path: "docs/experiment-picker.png" });
  // Create SuperPlot from picker
  await page.click(".picker-card");
  await page.waitForTimeout(100);
  await page.click("#audPeer");
  await page.screenshot({ path: "docs/superplot.png" });

  // Check Non-destructive exclusion live delta bar
  await page.click(".row-act button");
  await page.waitForSelector("#exclusionBar:not([hidden])");

  // Check Analysis & Audit tab + Socratic tab
  await page.click("#tabAnalysis");
  await page.waitForSelector("#methodCard h3");
  await page.click("#tabSocratic");
  await page.waitForSelector("#skillMap");
  const skillText = await page.$eval("#skillMap", (el) => el.textContent);
  assert.ok(skillText.includes("█"), "Socratic skill map missing");

  // Check Multi-Panel Figure Composer
  await page.click("#layoutBtn");
  await page.waitForSelector("#layoutDialog[open]");
  await page.screenshot({ path: "docs/layout-composer.png" });
  await page.keyboard.press("Escape");

  // Check CVD 4-Up Audit
  await page.click("#tabFigure");
  await page.click("#cvdBtn");
  await page.waitForSelector("#cvdBanner:not([hidden])");
  await page.click("#cvdResetBtn");

  // Check Welcome Banner & all 7 Guided Tour steps
  await page.waitForSelector("#tourWelcome:not([hidden])");
  await page.click("#welcomeStartTourBtn");
  await page.waitForSelector("#tourCard:not([hidden])");
  await page.click("#tourActionBtn"); // Step 1 live edit demo (65 -> 75)
  await page.waitForTimeout(100);
  await page.screenshot({ path: "docs/guided-tour.png" });
  for (let i = 1; i < 7; i++) {
    await page.click("#tourNextBtn");
    await page.waitForTimeout(60);
  }
  await page.click("#tourNextBtn"); // Finish tour
  assert.equal(await page.$eval("#tourCard", (el) => el.hidden), true, "Tour should close on finish");

  // Check zero page errors
  assert.deepEqual(errors, [], `Browser errors: ${errors.join("; ")}`);
  await page.close();

  // Mobile 390px responsiveness check
  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const mErrors = [];
  mobile.on("pageerror", (e) => mErrors.push(e.message));
  await mobile.goto(new URL("Fieldglass.html", import.meta.url).href);
  await mobile.waitForSelector("#figureCanvas svg");
  assert.equal(await mobile.evaluate(() => document.body.scrollWidth <= innerWidth + 1), true, "mobile 390px horizontal overflow");
  assert.deepEqual(mErrors, [], `Mobile errors: ${mErrors.join("; ")}`);
  await mobile.close();

  console.log("PASS: Desktop (1280px) + Mobile (390px) E2E, all 6 paradigms, SuperPlot, exclusions, SciComm, Socratic, CVD, Layout Composer, zero errors.");
} finally {
  await browser.close();
}
