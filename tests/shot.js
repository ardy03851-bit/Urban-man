const { chromium } = require("playwright-core");

(async () => {
  const browser = await chromium.launch({
    executablePath: "/tmp/chromium",
    args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--disable-dev-shm-usage", "--force-color-profile=srgb"]
  });
  const ctx = await browser.newContext({ viewport: { width: 1680, height: 1000 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errs = [];
  page.on("console", m => { if (m.type() === "error") errs.push(m.text()); });
  page.on("pageerror", e => errs.push("PAGEERROR " + e.message));
  await page.goto("http://localhost:3100/", { waitUntil: "load", timeout: 30000 });
  await page.waitForTimeout(2600);
  await page.screenshot({ path: "/tmp/shot-1.png" });
  console.log("errors:", JSON.stringify(errs, null, 1));
  await browser.close();
})().catch(e => { console.error("FAIL", e.message); process.exit(1); });
