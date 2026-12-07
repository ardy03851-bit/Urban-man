const { chromium } = require("playwright-core");
const OUT = "/tmp";
let fails = 0, passes = 0;
const ok = (c, m) => { c ? passes++ : (fails++, console.log("  ✗ " + m)); };
let STEP="boot";
const step = n => { STEP = n; };

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || "/tmp/chromium",
    args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage", "--force-color-profile=srgb"]
  });
  const ctx = await browser.newContext({ viewport: { width: 1680, height: 1000 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const errs = [];
  page.on("console", m => { if (m.type() === "error") errs.push(m.text()); });
  page.on("pageerror", e => errs.push("PAGEERROR " + e.message));
  await page.goto("http://localhost:3100/", { waitUntil: "load" });
  await page.waitForTimeout(2200);

  /* ---- create three cases through the UI ---- */
  step('newCase');
  const newCase = async (title, place, status, body) => {
    if (await page.$(".drawer-root.is-open")) { await page.click("#drawer-close", { force: true }); await page.waitForTimeout(900); }
    await page.click('.topbar-actions [data-fly="editor"]');
    await page.waitForTimeout(1000);
    await page.fill("#f-title", title);
    await page.fill("#f-subtitle", "A test legend filed through the intake form.");
    await page.fill("#f-place", place);
    await page.selectOption("#f-status", status);
    await page.fill("#f-firstSeen", "1974");
    await page.fill("#f-verdict", "Disputed · two accounts");
    await page.fill("#f-summary", "Two sentences of summary for testing the card layout in a grid of four.");
    await page.fill("#f-body", body + "\n\nSecond paragraph of the account.\n\nThird paragraph, longer, so that the drawer shows a proper block of prose with a drop cap and reasonable measure at large sizes.");
    await page.fill("#f-tags", "test, lane, kildare");
    await page.press("#f-submit", "Enter");
    await page.waitForTimeout(1200);
    // creating a case auto-opens its file — close it before continuing
    if (await page.$(".drawer-root.is-open")) {
      await page.click("#drawer-close", { force: true });
      await page.waitForTimeout(900);
    }
  };
  await newCase("The Monread Headlights", "Monread", "disputed", "Headlights rise off the fields behind the estate and follow you on foot.");
  await newCase("The Sallins Tunnel Whisper", "Sallins", "cold", "A whisper in the tunnel under the canal that repeats the last thing you said.");
  await newCase("The Curragh Carriage", "The Curragh", "archive", "A carriage heard at dusk on the plains, wheels on no road.");

  await page.click('[data-fly="pinboard"]');
  await page.waitForTimeout(1200);
  const cards = await page.$$(".case-card");
  ok(cards.length === 5, "5 cards after adding 3 (" + cards.length + ")");
  await page.screenshot({ path: `${OUT}/e2e-board4.png` });

  const count = await page.textContent("#index-count");
  ok(/5 cases/.test(count), "index count updates: " + count);

  /* ---- status filter ---- */
  await page.click('#status-filter [data-status="cold"]');
  await page.waitForTimeout(400);
  ok((await page.$$(".case-card")).length === 2, "cold filter → 2 cards");
  await page.click('#status-filter [data-status="all"]');
  await page.waitForTimeout(300);
  ok((await page.$$(".case-card")).length === 5, "all filter → 5 cards");

  /* ---- search ---- */
  step('search');
  await page.fill("#index-search", "headlights");
  await page.waitForTimeout(400);
  ok(await page.evaluate(() => [...document.querySelectorAll(".case-card h3")].some(h => /Bladders/.test(h.textContent))), "search returns the Bladders Lane file");
  await page.fill("#index-search", "");
  await page.waitForTimeout(300);

  /* ---- open a case, add sighting, evidence, note ---- */
  await page.click(".case-card");
  await page.waitForTimeout(1200);
  ok(await page.$(".drawer-root.is-open"), "drawer visible");

  await page.click('.dw-tab[data-tab="sightings"]');
  await page.fill('[data-form="sighting"] [name="date"]', "Dec 2026");
  await page.fill('[data-form="sighting"] [name="title"]', "E2E sighting");
  await page.fill('[data-form="sighting"] [name="body"]', "Filed by the end-to-end test.");
  await page.fill('[data-form="sighting"] [name="tags"]', "e2e, test");
  await page.click('[data-form="sighting"] button[type="submit"]');
  await page.waitForTimeout(500);
  ok((await page.$$(".sight")).length === 1, "sighting added in drawer");

  step('evidence');
  await page.click('.dw-tab[data-tab="evidence"]');
  await page.fill('[data-form="evidence"] [name="title"]', "E2E evidence");
  await page.fill('[data-form="evidence"] [name="caption"]', "Filed by test.");
  await page.click('[data-form="evidence"] button[type="submit"]');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/e2e-evidence2.png` });
  // lightbox
  step("lightbox");
  await page.hover(".ev");
  await page.click(".ev");
  await page.waitForTimeout(600);
  ok(await page.isVisible(".lightbox.is-open"), "lightbox opens");
  await page.screenshot({ path: `${OUT}/e2e-lightbox.png` });
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);
  ok(!(await page.isVisible(".lightbox.is-open")), "lightbox closes on escape");

  await page.click('.dw-tab[data-tab="notes"]');
  await page.fill('[data-form="note"] [name="body"]', "A note from the e2e test.");
  await page.click('[data-form="note"] button[type="submit"]');
  await page.waitForTimeout(500);
  ok((await page.$$(".note")).length === 1, "note added");

  await page.click('.dw-tab[data-tab="facts"]');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/e2e-facts.png` });

  /* ---- status cycle ---- */
  const stBefore = await page.getAttribute(".dw-tab", "data-tab");
  await page.click("[data-toggle-status]");
  await page.waitForTimeout(700);
  const pill = await page.textContent(".dw-hero .status-pill");
  ok(/cold|disputed|archiv|open/i.test(pill), "status cycled: " + pill);

  /* ---- edit flow ---- */
  step("edit");
  await page.click("[data-edit]", { force: true });
  await page.waitForTimeout(1300);
  const titleVal = await page.inputValue("#f-title");
  ok(titleVal.length > 0, "edit prefills the form (" + titleVal + ")");
  await page.fill("#f-title", titleVal + " (revised)");
  await page.click("#f-submit");
  await page.waitForTimeout(1300);
  ok(await page.$(".drawer-root.is-open"), "drawer reopens after save");

  /* ---- delete a sighting ---- */
  await page.click('.dw-tab[data-tab="sightings"]');
  await page.hover(".sight");
  await page.click("[data-del-sight]");
  await page.waitForTimeout(500);
  ok((await page.$$(".sight")).length === 0, "sighting removed");

  await page.click("#drawer-close");
  await page.waitForTimeout(900);

  /* ---- keyboard nav + hud ---- */
  step("keys");
  await page.keyboard.press("3");
  await page.waitForTimeout(1300);
  ok((await page.textContent("#hud-panel")).toLowerCase().includes("place"), "number key jumps to place");

  /* ---- drag the board ---- */
  const before = await page.evaluate(() => getComputedStyle(document.querySelector("#cam-world")).getPropertyValue("--tx"));
  await page.mouse.move(840, 620);
  await page.mouse.down();
  await page.mouse.move(700, 600, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(700);
  const after = await page.evaluate(() => getComputedStyle(document.querySelector("#cam-world")).getPropertyValue("--tx"));
  ok(before !== after, "mouse drag pans the board (" + before + " → " + after + ")");

  /* ---- wheel zoom ---- */
  const sBefore = await page.evaluate(() => getComputedStyle(document.querySelector("#cam-world")).getPropertyValue("--s"));
  await page.mouse.move(840, 500);
  await page.mouse.wheel(0, -400);
  await page.waitForTimeout(500);
  const sAfter = await page.evaluate(() => getComputedStyle(document.querySelector("#cam-world")).getPropertyValue("--s"));
  ok(parseFloat(sAfter) > parseFloat(sBefore), "wheel zooms in (" + sBefore + " → " + sAfter + ")");

  /* ---- export ---- */
  await page.click('[data-fly="colophon"]');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/e2e-colophon.png` });
  const dl = page.waitForEvent("download", { timeout: 8000 });
  step("export");
  await page.click("#btn-export");
  const download = await dl;
  const fs = require("fs");
  const p = await download.path();
  const json = JSON.parse(fs.readFileSync(p, "utf8"));
  ok(json.cases.length === 5, "export contains 5 cases");
  ok(download.suggestedFilename().endsWith(".json"), "export filename ok");

  /* ---- persistence across reload ---- */
  await page.reload({ waitUntil: "load" });
  await page.waitForTimeout(1800);
  await page.click('[data-fly="pinboard"]');
  await page.waitForTimeout(1100);
  ok((await page.$$(".case-card")).length === 5, "cases persist after reload");

  /* ---- reset (dialog confirm) ---- */
  page.on("dialog", d => d.accept());
  await page.click('[data-fly="colophon"]');
  await page.waitForTimeout(1100);
  step("reset");
  await page.click("#btn-reset");
  await page.waitForTimeout(900);
  await page.click('[data-fly="pinboard"]');
  await page.waitForTimeout(1100);
  ok((await page.$$(".case-card")).length === 2, "reset restores the two original cases");

  /* ---- responsive: tablet 1180 ---- */
  await page.setViewportSize({ width: 1180, height: 820 });
  await page.waitForTimeout(1300);
  await page.screenshot({ path: `${OUT}/e2e-tablet.png` });

  /* ---- responsive: wide 2560 ---- */
  await page.setViewportSize({ width: 2560, height: 1400 });
  await page.waitForTimeout(1600);
  await page.click('[data-fly="pinboard"]');
  await page.waitForTimeout(1300);
  await page.screenshot({ path: `${OUT}/e2e-wide.png` });

  console.log(`\n  ${passes} passed, ${fails} failed`);
  if (errs.length) console.log("  errors: " + JSON.stringify(errs.slice(0, 6), null, 1));
  await browser.close();
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error("FAIL at step [" + STEP + "]: " + e.message.split("\n")[0]); process.exit(1); });
