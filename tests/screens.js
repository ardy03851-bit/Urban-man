/**
 * Screenshot tour — captures the main states of the archive.
 * Requires playwright-core and a Chromium binary.
 *
 *   NODE_PATH=... CHROME=/path/to/chrome node tests/screens.js
 *
 * Expects the site at http://localhost:3100/  (see README).
 */
const { chromium } = require("playwright-core");
const OUT = process.env.OUT || "/tmp";

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || "/tmp/chromium",
    args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--disable-dev-shm-usage", "--force-color-profile=srgb"]
  });
  const errs = [];
  const ctx = await browser.newContext({ viewport: { width: 1680, height: 1000 } });
  const page = await ctx.newPage();
  page.on("pageerror", e => errs.push(e.message));
  page.on("console", m => { if (m.type() === "error") errs.push(m.text()); });

  await page.goto("http://localhost:3100/", { waitUntil: "load" });
  await page.waitForTimeout(2400);
  await page.screenshot({ path: `${OUT}/01-masthead.png` });

  for (const [i, panel] of [["02", "pinboard"], ["03", "place"], ["04", "fieldnotes"], ["05", "editor"], ["06", "colophon"]]) {
    const sel = panel === "editor" ? '.topbar-actions [data-fly="editor"]' : `.topnav [data-fly="${panel}"]`;
    await page.click(sel);
    await page.waitForTimeout(1400);
    await page.screenshot({ path: `${OUT}/${i}-${panel}.png` });
  }

  await page.click('.topnav [data-fly="pinboard"]');
  await page.waitForTimeout(1300);
  await page.click(".case-card");
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}/07-drawer.png` });
  for (const tab of ["sightings", "evidence", "notes", "facts"]) {
    await page.click(`.dw-tab[data-tab="${tab}"]`);
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${OUT}/08-${tab}.png` });
  }
  await page.click("#drawer-close", { force: true });
  await page.waitForTimeout(900);

  await page.keyboard.press("/");
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/09-palette.png` });
  await page.keyboard.press("Escape");

  const mob = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const mp = await mob.newPage();
  await mp.goto("http://localhost:3100/", { waitUntil: "load" });
  await mp.waitForTimeout(1500);
  await mp.screenshot({ path: `${OUT}/10-mobile.png` });
  await mp.evaluate(() => document.querySelector(".case-card").click());
  await mp.waitForTimeout(1500);
  await mp.screenshot({ path: `${OUT}/11-mobile-drawer.png` });

  console.log(errs.length ? "errors: " + JSON.stringify(errs) : "no console or page errors");
  await browser.close();
})();
