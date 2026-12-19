import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ args: ["--no-sandbox"] });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(1800);
  page.on("pageerror", console.error);
  await page.goto(new URL("index.html", import.meta.url).href);
  await page.waitForSelector("#chart svg");
  const caption = page.locator("#caption");
  const initial = await caption.innerText();
  await page.getByRole("button", { name: "Public", exact: true }).click();
  assert.notEqual(await caption.innerText(), initial);
} finally {
  await browser.close();
}
