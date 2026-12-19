import { chromium } from "playwright";
import { checkWorkbench } from "./browser-check.js";
import assert from "node:assert/strict";
const browser = await chromium.launch();
try {
  for (const width of [1280, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 820 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(new URL("Fieldglass.html", import.meta.url).href);
    console.log(await page.evaluate(checkWorkbench));
    assert.equal(
      await page.evaluate(() => document.body.scrollWidth <= innerWidth),
      true,
    );
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
