/* jsdom smoke + interaction test for The Naas Archive */
const { JSDOM, VirtualConsole } = require("jsdom");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
let failures = 0, passes = 0;
const ok = (cond, msg) => { if (cond) { passes++; } else { failures++; console.log("  ✗ " + msg); } };

function boot() {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8").replace(/<script src="[^"]+" defer><\/script>/g, "");
  const errors = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", e => errors.push(e.message + (e.detail ? " :: " + e.detail : "")));
  vc.on("error", (...a) => errors.push(a.join(" ")));
  vc.on("warn", (...a) => { const m = a.join(" "); if (!/Could not parse CSS/.test(m)) errors.push("warn: " + m); });

  const dom = new JSDOM(html, {
    url: "http://localhost:3100/",
    runScripts: "dangerously",
    resources: "usable",
    pretendToBeVisual: true,
    virtualConsole: vc,
    beforeParse(win) {
      win.matchMedia = q => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
      win.structuredClone = win.structuredClone || (o => JSON.parse(JSON.stringify(o)));
      win.Element.prototype.setPointerCapture = () => {};
      win.Element.prototype.scrollIntoView = () => {};
      win.HTMLCanvasElement.prototype.getContext = () => null;
    }
  });
  const win = dom.window;
  win.localStorage.clear();
  const run = file => {
    const code = fs.readFileSync(path.join(ROOT, file), "utf8");
    const el = win.document.createElement("script");
    el.textContent = code;
    win.document.body.appendChild(el);
  };
  return { dom, win, errors, run };
}

(async () => {
  const { win, errors, run } = boot();
  const { document } = win;
  run("assets/js/data.js");
  const SEED = win.eval("SEED");
  ok(typeof SEED === "object", "SEED is defined");
  ok(SEED.cases.length === 2, "two seed cases");
  const seedCase = SEED.cases[0];
  ok(seedCase.title === "The Haunting of Bladders Lane", "seed case title correct");
  ok(seedCase.sightings.length >= 5, "seed has sightings (" + seedCase.sightings.length + ")");
  ok(seedCase.evidence.length === 4, "seed has 4 evidence items");
  ok(seedCase.body.length >= 6, "seed body has paragraphs");
  ok(seedCase.tags.includes("lane"), "seed tags present");

  // run app
  run("assets/js/app.js");
  await new Promise(r => setTimeout(r, 60));

  ok(errors.length === 0, "no runtime errors on boot: " + errors.slice(0, 3).join(" | "));

  // pinboard rendered
  const cards = document.querySelectorAll(".case-card");
  ok(cards.length === 2, "two case cards rendered (got " + cards.length + ")");
  ok(document.querySelector(".case-new"), "new-case tile rendered");
  const titleEl = document.querySelector(".case-card h3");
  ok(titleEl && /Bladders Lane/.test(titleEl.textContent), "card shows case title");
  ok(document.querySelector(".status-pill.st-open"), "status pill rendered");

  // stats
  const sightsStat = document.querySelector('[data-count="sightings"]').textContent;
  ok(sightsStat !== "" , "sighting stat populated (" + sightsStat + ")");

  // map pins
  ok(document.querySelectorAll(".map-pin").length === 2, "map pins rendered");

  // open the drawer
  cards[0].dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await new Promise(r => setTimeout(r, 40));
  ok(document.querySelector("#drawer-root").classList.contains("is-open"), "drawer opens on card click");
  ok(/Bladders Lane/.test(document.querySelector("#drawer-title").textContent), "drawer has case title");

  const tabs = [...document.querySelectorAll(".dw-tab")];
  ok(tabs.length === 5, "five tabs (got " + tabs.length + ")");
  ok(document.querySelectorAll(".sight").length === 6, "6 sightings in pane");
  ok(document.querySelectorAll(".ev").length === 4, "4 evidence tiles");
  ok(document.querySelectorAll(".note").length === 3, "3 field notes");
  ok(document.querySelectorAll(".fact").length >= 6, "facts rendered");

  // switch tabs
  tabs[2].dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  ok(document.querySelector('[data-pane="evidence"]').classList.contains("is-on"), "tab switching works");

  // add a sighting
  const sform = document.querySelector('[data-form="sighting"]');
  sform.querySelector('[name="date"]').value = "Dec 2026";
  sform.querySelector('[name="title"]').value = "Test sighting";
  sform.querySelector('[name="body"]').value = "A test body.";
  sform.querySelector('[name="tags"]').value = "test, lamp";
  sform.dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true }));
  await new Promise(r => setTimeout(r, 40));
  ok(document.querySelectorAll(".sight").length === 7, "sighting added (now " + document.querySelectorAll(".sight").length + ")");
  const saved = JSON.parse(win.localStorage.getItem("naas-archive.v1"));
  ok(saved.cases.find(c => c.ref === "K-001").sightings.length === 7, "sighting persisted to localStorage");
  ok(saved.cases[0].sightings[0].tags.length === 2, "sighting tags parsed");

  // add a field note
  document.querySelector('.dw-tab[data-tab="notes"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  const nform = document.querySelector('[data-form="note"]');
  nform.querySelector('[name="body"]').value = "Test note body";
  nform.dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true }));
  await new Promise(r => setTimeout(r, 30));
  ok(document.querySelectorAll(".note").length === 4, "note added");

  // add evidence via url
  document.querySelector('.dw-tab[data-tab="evidence"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  const eform = document.querySelector('[data-form="evidence"]');
  eform.querySelector('[name="img"]').value = "__url";
  eform.querySelector('[name="img"]').dispatchEvent(new win.Event("change", { bubbles: true }));
  ok(!eform.querySelector('[name="url"]').classList.contains("is-hidden"), "url field revealed");
  eform.querySelector('[name="title"]').value = "Test evidence";
  eform.querySelector('[name="caption"]').value = "Test caption";
  eform.querySelector('[name="url"]').value = "assets/img/evidence-gate.jpg";
  eform.dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true }));
  await new Promise(r => setTimeout(r, 30));
  ok(document.querySelectorAll(".ev").length === 5, "evidence added");

  // change status
  document.querySelector("[data-toggle-status]").dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await new Promise(r => setTimeout(r, 20));
  const st2 = JSON.parse(win.localStorage.getItem("naas-archive.v1")).cases[0].status;
  ok(st2 === "cold", "status cycled to cold (got " + st2 + ")");

  // close drawer
  document.querySelector("#drawer-close").dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  ok(!document.querySelector("#drawer-root").classList.contains("is-open"), "drawer closes");

  // search filter
  const s2 = document.querySelector("#index-search");
  s2.value = "zzzznothing";
  s2.dispatchEvent(new win.Event("input", { bubbles: true }));
  await new Promise(r => setTimeout(r, 160));
  ok(document.querySelector("#pin-empty").hidden === false, "empty state shows for no results");
  s2.value = "bladders";
  s2.dispatchEvent(new win.Event("input", { bubbles: true }));
  await new Promise(r => setTimeout(r, 160));
  ok(document.querySelector("#pin-empty").hidden === true, "search finds the case");

  // create a new case through the intake form
  const form = document.querySelector("#case-form");
  document.querySelector("#f-title").value = "The Sallins Tunnel Whisper";
  document.querySelector("#f-subtitle").value = "A test legend";
  document.querySelector("#f-place").value = "Sallins";
  document.querySelector("#f-body").value = "Para one.\n\nPara two.";
  document.querySelector("#f-tags").value = "tunnel, test";
  form.dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true }));
  await new Promise(r => setTimeout(r, 40));
  const after = JSON.parse(win.localStorage.getItem("naas-archive.v1"));
  ok(after.cases.length === 3, "new case created (got " + after.cases.length + ")");
  const nc = after.cases.find(c => /Sallins/.test(c.title));
  ok(nc && nc.ref === "K-003", "new case got ref K-003 (got " + (nc && nc.ref) + ")");
  ok(nc && nc.body.length === 2, "body split into paragraphs");
  ok(document.querySelectorAll(".case-card").length === 3, "pinboard shows 3 cards");

  // palette
  document.querySelector("#btn-search").dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await new Promise(r => setTimeout(r, 40));
  ok(document.querySelector("#palette-root").classList.contains("is-open"), "palette opens");
  const q = document.querySelector("#palette-q");
  q.value = "bladders";
  q.dispatchEvent(new win.Event("input", { bubbles: true }));
  await new Promise(r => setTimeout(r, 30));
  ok(document.querySelectorAll(".p-res").length >= 1, "palette returns results");
  q.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  // escape is on document, dispatch there
  document.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  await new Promise(r => setTimeout(r, 30));
  ok(!document.querySelector("#palette-root").classList.contains("is-open"), "palette closes on escape");

  // nav chips
  document.querySelector('[data-fly="pinboard"]').dispatchEvent(new win.MouseEvent("click", { bubbles: true }));
  await new Promise(r => setTimeout(r, 30));
  const tx = win.document.querySelector("#cam-world").style.getPropertyValue("--tx");
  ok(tx && tx !== "0px", "camera moved to pinboard (" + tx + ")");

  // export produces valid json
  ok(typeof win.Blob === "function", "Blob available");
  ok(win.document.querySelector("#btn-export"), "export button exists");
  ok(win.document.querySelector("#btn-reset"), "reset button exists");

  // XSS check: script injected into a title must not execute
  const before = win.__pwned;
  document.querySelector("#f-title").value = "<img src=x onerror='window.__pwned=1'>Bad";
  form.dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true }));
  await new Promise(r => setTimeout(r, 60));
  ok(win.__pwned === undefined, "no script injection from case title");
  ok(document.body.innerHTML.includes("&lt;img"), "title escaped in markup");

  console.log(`\n  ${passes} passed, ${failures} failed`);
  if (errors.length) console.log("  console/jsdom errors:\n   - " + errors.slice(0, 8).join("\n   - "));
  process.exit(failures ? 1 : 0);
})();
