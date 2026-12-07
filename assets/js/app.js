/* ═══════════════════════════════════════════════════════════
   THE NAAS ARCHIVE — app
   Camera · board · index · case drawer · intake · persistence
   ═══════════════════════════════════════════════════════════ */
(() => {
  "use strict";

  const $  = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const esc = (s = "") => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uid = p => p + "-" + Math.random().toString(36).slice(2, 8);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const FLAT_Q = "(max-width: 760px)";
  const isFlat = () => window.matchMedia(FLAT_Q).matches;

  function syncMode() {
    document.body.classList.toggle("is-flat", isFlat());
    document.documentElement.classList.toggle("is-flat", isFlat());
  }

  /* ═════════ state ═════════ */
  const store = {
    data: null,
    load() {
      try {
        const raw = localStorage.getItem(STORE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && Array.isArray(parsed.cases)) { this.data = parsed; return; }
        }
      } catch (e) { console.warn("Archive read failed", e); }
      this.data = structuredClone(SEED);
    },
    save() {
      this.data.updatedAt = new Date().toISOString();
      try {
        localStorage.setItem(STORE_KEY, JSON.stringify(this.data));
        return true;
      } catch (e) {
        toast("Could not save — browser storage is full or blocked.", "warn");
        return false;
      }
    },
    reset() { this.data = structuredClone(SEED); this.save(); },
    cases() {
      return [...this.data.cases].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    },
    case(id) { return this.data.cases.find(c => c.id === id); }
  };

  /* ═════════ toast ═════════ */
  function toast(msg, kind = "ok") {
    const wrap = $("#toast-wrap");
    const el = document.createElement("div");
    el.className = "toast";
    el.innerHTML = `<span class="t-dot" style="${kind === "warn" ? "background:var(--rust);box-shadow:0 0 8px var(--rust)" : ""}"></span><span>${esc(msg)}</span>`;
    wrap.appendChild(el);
    setTimeout(() => { el.classList.add("is-out"); setTimeout(() => el.remove(), 420); }, 3000);
  }

  /* ═══════════════════════════════════════════
     THE CAMERA
     Pan + zoom a large board to panels.
     ═══════════════════════════════════════════ */
  const cam = {
    world: $("#cam-world"),
    board: $("#cam-board"),
    stage: $(".cam-stage"),
    x: 0, y: 0, s: 0.6,
    tx: 0, ty: 0, ts: 0.6,
    raf: null,
    current: null,
    started: false,

    measure() {
      const r = this.world.getBoundingClientRect();
      return { w: r.width, h: r.height };
    },

    /* compute transform to frame a board-space rect */
    frame(el, opts = {}) {
      const pad = opts.pad ?? 46;
      const vw = this.stage.clientWidth;
      const vh = this.stage.clientHeight;
      const topSafe = opts.top ?? 96;      // below top bar
      const botSafe = opts.bottom ?? 74;    // above HUD
      const usableH = vh - topSafe - botSafe;
      const usableW = vw - pad * 2;

      let s = Math.min(usableW / el.width, usableH / el.height);
      s = clamp(s, opts.min ?? 0.74, opts.max ?? 1.1);

      const cx = el.left + el.width / 2;
      const cy = el.top + el.height / 2;
      const px = vw / 2;
      /* bias the framing slightly upward: panels sit a touch high so the
         docked HUD never crowds them */
      const py = topSafe + usableH / 2 - Math.min(18, usableH * 0.03);
      return { s, tx: px - cx * s, ty: py - cy * s };
    },

    /* keep the board legible but never overwhelming: the camera stops
       enlarging past a comfortable reading scale for the viewport */
    cap() { return clamp(this.stage.clientWidth / 1680, 0.8, 1.5); },
    maxFor(key) {
      const c = this.cap();
      const extra = { masthead: 0.06, pinboard: 0, place: 0.04, fieldnotes: 0.04, editor: 0, colophon: 0.02 }[key] ?? 0;
      return Math.min(1.0 * c + extra, key === "editor" ? 1.2 * c : 1.63);
    },

    goto(key, opts = {}) {
      const panel = document.querySelector(`[data-panel="${key}"]`);
      if (!panel) return;
      if (isFlat()) {
        this.current = key;
        highlight(key);
        panel.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
        history.replaceState(null, "", key === "masthead" ? location.pathname : "#" + key);
        return;
      }
      const rect = {
        left: panel.offsetLeft, top: panel.offsetTop,
        width: panel.offsetWidth, height: panel.offsetHeight
      };
      const t = this.frame(rect, { max: this.maxFor(key), min: 0.74, ...opts });
      this.tx = t.tx; this.ty = t.ty; this.ts = t.s;
      this.current = key;
      this.write();
      highlight(key);
      history.replaceState(null, "", key === "masthead" ? location.pathname : "#" + key);
    },

    write() {
      this.world.style.setProperty("--tx", this.tx.toFixed(2) + "px");
      this.world.style.setProperty("--ty", this.ty.toFixed(2) + "px");
      this.world.style.setProperty("--s", this.ts.toFixed(4));
      this.x = this.tx; this.y = this.ty; this.s = this.ts;
      updateHud();
    },

    /* free pan with momentum */
    dragBy(dx, dy) {
      this.tx += dx; this.ty += dy;
      this.world.classList.add("is-dragging");
      clearTimeout(this._dragEnd);
      this._dragEnd = setTimeout(() => this.world.classList.remove("is-dragging"), 120);
      this.write();
    },

    zoom(factor, cx, cy) {
      const stage = this.stage.getBoundingClientRect();
      const px = (cx ?? stage.left + stage.width / 2) - stage.left;
      const py = (cy ?? stage.top + stage.height / 2) - stage.top;
      const ns = clamp(this.ts * factor, 0.22, 1.6);
      const k = ns / this.ts;
      this.tx = px - (px - this.tx) * k;
      this.ty = py - (py - this.ty) * k;
      this.ts = ns;
      this.write();
      this._nearest();
    },

    _nearest() {
      // after an arbitrary zoom, figure out which panel is most central
      const vw = this.stage.clientWidth, vh = this.stage.clientHeight;
      const cx = (vw / 2 - this.tx) / this.ts;
      const cy = (vh / 2 - this.ty) / this.ts;
      let best = null, bestd = Infinity;
      $$(".panel").forEach(p => {
        const p2 = { x: p.offsetLeft + p.offsetWidth / 2, y: p.offsetTop + p.offsetHeight / 2 };
        const d = Math.hypot(p2.x - cx, p2.y - cy);
        if (d < bestd) { bestd = d; best = p.dataset.panel; }
      });
      if (best && bestd < 700) { this.current = best; highlight(best); }
    }
  };

  /* HUD */
  const hud = {
    coords: $("#hud-coords"), panel: $("#hud-panel"),
    view: $("#hm-view"),
    dots: $("#hm-dots"),
    built: false
  };

  function updateHud() {
    if (!cam.started) return;
    hud.coords.textContent = `x ${String(Math.round(cam.x)).padStart(4, " ")} · y ${String(Math.round(cam.y)).padStart(4, " ")}`;
    if (hud.view) {
      const vw = cam.stage.clientWidth, vh = cam.stage.clientHeight;
      hud.view.setAttribute("x", -cam.x / cam.s);
      hud.view.setAttribute("y", -cam.y / cam.s);
      hud.view.setAttribute("width", vw / cam.s);
      hud.view.setAttribute("height", vh / cam.s);
    }
    if (cam.current) {
      const p = document.querySelector(`[data-panel="${cam.current}"]`);
      const tab = p?.querySelector(".panel-tab")?.textContent || cam.current;
      hud.panel.textContent = tab.replace(/^\d+\s*\/\s*/, "");
    }
  }

  function buildHudDots() {
    const g = hud.dots;
    const svg = g.ownerSVGElement;
    svg.setAttribute("viewBox", `0 0 ${cam.board.offsetWidth} ${cam.board.offsetHeight}`);
    const frame = svg.querySelector(".hm-frame");
    frame.setAttribute("width", cam.board.offsetWidth);
    frame.setAttribute("height", cam.board.offsetHeight);
    g.innerHTML = "";
    $$(".panel").forEach(p => {
      const r = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      r.setAttribute("x", p.offsetLeft + 8); r.setAttribute("y", p.offsetTop + 8);
      r.setAttribute("width", p.offsetWidth - 16); r.setAttribute("height", p.offsetHeight - 16);
      r.setAttribute("rx", 24); r.dataset.panel = p.dataset.panel;
      g.appendChild(r);
    });
    hud.built = true;
  }

  function highlight(key) {
    $$(".nav-chip").forEach(b => b.classList.toggle("is-active", b.dataset.fly === key));
    if (!hud.built) return;
    $$("#hm-dots rect").forEach(r => r.classList.toggle("is-hot", r.dataset.panel === key));
    updateHud();
  }

  /* ═════════ thread ═════════ */
  function drawThread() {
    const svg = $("#thread");
    if (!svg) return;
    const W = cam.board.offsetWidth, H = cam.board.offsetHeight;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const pts = $$(".panel").map(p => ({
      x: p.offsetLeft + p.offsetWidth / 2,
      y: p.offsetTop + (p.dataset.panel === "pinboard" ? p.offsetHeight : 0)
    }));
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    let d = "";
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2 + (i % 2 ? 40 : -40);
      d += `M${a.x} ${a.y} Q${mx} ${my} ${b.x} ${b.y} `;
    }
    path.setAttribute("d", d);
    svg.innerHTML = "";
    svg.appendChild(path);
    pts.forEach(p => {
      const c = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      c.setAttribute("cx", p.x); c.setAttribute("cy", p.y); c.setAttribute("r", 4);
      svg.appendChild(c);
    });
  }

  /* ═══════════════════════════════════════════
     RENDER: pinboard
     ═══════════════════════════════════════════ */
  function statusLabel(s) {
    return { open: "Open", cold: "Cold", archive: "Archived", disputed: "Disputed" }[s] || "Open";
  }

  function renderIndex(filter = { q: "", status: "all" }) {
    const grid = $("#pin-grid");
    const all = store.cases();
    const q = filter.q.trim().toLowerCase();
    const list = all.filter(c => {
      if (filter.status !== "all" && c.status !== filter.status) return false;
      if (!q) return true;
      const hay = [c.title, c.subtitle, c.place, c.summary, (c.tags || []).join(" "),
        (c.body || []).join(" "), (c.sightings || []).map(s => s.title + " " + s.body).join(" ")
      ].join(" ").toLowerCase();
      return hay.includes(q);
    });

    grid.innerHTML = "";
    list.forEach((c, i) => {
      const b = document.createElement("button");
      b.className = "case-card";
      b.dataset.case = c.id;
      b.style.animationDelay = (i * 55) + "ms";
      b.setAttribute("aria-label", `Open case file: ${c.title}`);
      const lastSeen = c.sightings?.[0]?.date || "—";
      b.innerHTML = `
        <div class="case-card-media">
          <img src="${esc(c.cover || "assets/img/lane-night.jpg")}" alt="" loading="lazy" onerror="this.style.display='none'">
          <div class="case-card-top">
            <span class="case-ref">${esc(c.ref || "K-000")}</span>
            <span class="status-pill st-${esc(c.status)}">${statusLabel(c.status)}</span>
          </div>
        </div>
        <div class="case-card-body">
          <span class="case-card-place">${esc(c.place || "Co. Kildare")}</span>
          <h3>${esc(c.title)}</h3>
          <p class="case-card-sub">${esc(c.subtitle || c.summary || "")}</p>
          <div class="case-card-foot">
            <span><b>${(c.sightings || []).length}</b> sightings · last <b>${esc(lastSeen)}</b></span>
            <span class="case-open-hint">Open file
              <svg viewBox="0 0 16 16" fill="none"><path d="M3 8h9M8.5 4.5L12 8l-3.5 3.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </span>
          </div>
        </div>`;
      grid.appendChild(b);
    });

    // dashed intake tile, always last
    const nb = document.createElement("button");
    nb.className = "case-new";
    nb.dataset.fly = "editor";
    nb.style.animation = "cardIn .7s var(--ease) backwards";
    nb.style.animationDelay = (list.length * 55) + "ms";
    nb.innerHTML = `<span class="cn-plus">+</span><b>File a new legend</b>
      <span>A lane, an estate, a rumour</span>`;
    grid.appendChild(nb);

    $("#pin-empty").hidden = list.length !== 0;
    renderRecent();
    const pInner = grid.parentElement;
    pInner.classList.toggle("has-overflow", !isFlat() && grid.scrollHeight > grid.clientHeight + 8);
    const open = all.filter(c => c.status === "open").length;
    $("#index-count").textContent = `${all.length} case${all.length === 1 ? "" : "s"} · ${open} open`;

    // map pins
    renderMapPins();
    updateStats();
  }

  function renderRecent() {
    const wrap = $("#recent");
    const ul = $("#recent-list");
    if (!wrap || !ul) return;
    // sightings are stored newest-first per case, so take the newest few as authored
    const pick = [];
    store.cases().forEach(c => {
      (c.sightings || []).slice(0, 2).forEach(sg => pick.push({ c, sg }));
    });
    pick.splice(3);
    if (!pick.length) { wrap.hidden = true; return; }
    ul.innerHTML = pick.map(({ c, sg }) => `
      <li>
        <button class="recent-row" data-case="${esc(c.id)}">
          <span class="rr-when">${esc(sg.date)}</span>
          <span class="rr-title">${esc(sg.title)}</span>
          <span class="rr-case">${esc(c.ref)} · ${esc(c.place)}</span>
          <svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 8h9M8.5 4.5L12 8l-3.5 3.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
      </li>`).join("");
    wrap.hidden = false;
  }

  function renderMapPins() {
    const wrap = $("#map-pins");
    wrap.innerHTML = "";
    store.cases().forEach(c => {
      const pin = document.createElement("button");
      pin.className = "map-pin";
      pin.style.left = (c.coords?.x ?? 30 + Math.random() * 40) + "%";
      pin.style.top = (c.coords?.y ?? 30 + Math.random() * 40) + "%";
      pin.style.color = `var(--st-${c.status})`;
      pin.dataset.case = c.id;
      pin.innerHTML = `<i></i><b>${esc(c.title)}</b>`;
      pin.setAttribute("aria-label", `Open ${c.title}`);
      wrap.appendChild(pin);
    });
  }

  function updateStats() {
    const cs = store.data.cases;
    const sightings = cs.reduce((n, c) => n + (c.sightings || []).length, 0);
    const evidence = cs.reduce((n, c) => n + (c.evidence || []).length, 0);
    const towns = new Set(cs.map(c => (c.place || "").trim()).filter(Boolean)).size;
    const days = Math.max(1, Math.round((Date.now() - new Date(store.data.meta.openedAt || "2026-01-01")) / 864e5));

    const p2 = n => String(n).padStart(2, "0");
    const set = (sel, v) => $$(sel).forEach(el => el.textContent = typeof v === "number" ? p2(v) : v);
    set('[data-stat="cases"]', cs.length);
    set('[data-stat="sightings"]', sightings);
    set('[data-stat="towns"]', towns);

    $$("#stat-strip [data-count]").forEach(el => {
      const key = el.dataset.count;
      const val = key === "cases" ? cs.length : key === "sightings" ? sightings : key === "evidence" ? evidence : days;
      countTo(el, val);
    });
  }

  let countedOnce = new WeakSet();
  function countTo(el, target) {
    if (countedOnce.has(el) && el.dataset.v === String(target)) return;
    countedOnce.add(el);
    el.dataset.v = target;
    const from = parseInt(el.textContent, 10) || 0;
    if (reduced) { el.textContent = String(target).padStart(2, "0"); return; }
    const t0 = performance.now(), dur = 900;
    const step = now => {
      const k = clamp((now - t0) / dur, 0, 1);
      const e = 1 - Math.pow(1 - k, 3);
      el.textContent = String(Math.round(lerp(from, target, e))).padStart(2, "0");
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /* ═══════════════════════════════════════════
     RENDER: case drawer
     ═══════════════════════════════════════════ */
  const drawer = {
    root: $("#drawer-root"),
    el: $("#drawer"),
    scroll: $("#drawer-scroll"),
    content: $("#drawer-content"),
    openId: null,
    tab: "account"
  };

  function paragraphs(body) {
    const arr = Array.isArray(body) ? body : String(body || "").split(/\n{2,}/);
    return arr.map(p => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
  }

  function renderDrawer(c) {
    const sights = c.sightings || [];
    const ev = c.evidence || [];
    const notes = c.notes || [];

    drawer.content.innerHTML = `
      <div class="dw">
        <div class="dw-hero">
          <img class="dw-hero-img" src="${esc(c.cover || "assets/img/lane-night.jpg")}" alt="" onerror="this.style.display='none'">
          <div class="dw-hero-in">
            <div class="dw-crumbs">
              <span class="ref">${esc(c.ref || "K-000")}</span>
              <span class="sep">/</span>
              <span>${esc(c.place || "Co. Kildare")}</span>
              <span class="sep">/</span>
              <span class="status-pill st-${esc(c.status)}">${statusLabel(c.status)}</span>
              <span class="sep">/</span>
              <span>First reported ${esc(c.firstSeen || "unknown")}</span>
            </div>
            <h2 id="drawer-title">${esc(c.title)}</h2>
            <p class="dw-hero-sub">${esc(c.subtitle || "")}</p>
            <dl class="dw-meta">
              <div class="dw-meta-item"><dt>Sightings</dt><dd class="mono">${String(sights.length).padStart(2, "0")}</dd></div>
              <div class="dw-meta-item"><dt>Evidence</dt><dd class="mono">${String(ev.length).padStart(2, "0")}</dd></div>
              <div class="dw-meta-item"><dt>Field notes</dt><dd class="mono">${String(notes.length).padStart(2, "0")}</dd></div>
              <div class="dw-meta-item"><dt>Verdict</dt><dd>${esc(c.verdict || "—")}</dd></div>
            </dl>
          </div>
        </div>

        <div class="dw-tabs" role="tablist" aria-label="Case sections">
          <button class="dw-tab is-on" data-tab="account" role="tab" aria-selected="true">The account</button>
          <button class="dw-tab" data-tab="sightings" role="tab" aria-selected="false">Sightings <b>${sights.length}</b></button>
          <button class="dw-tab" data-tab="evidence" role="tab" aria-selected="false">Evidence <b>${ev.length}</b></button>
          <button class="dw-tab" data-tab="notes" role="tab" aria-selected="false">Field notes <b>${notes.length}</b></button>
          <button class="dw-tab" data-tab="facts" role="tab" aria-selected="false">Facts &amp; verdict</button>
        </div>

        <div class="dw-panes">
          <section class="dw-pane is-on" data-pane="account" role="tabpanel">
            <div class="dw-prose">${paragraphs(c.body)}</div>
            ${c.quote ? `<blockquote class="dw-quote"><p>“${esc(c.quote.text)}”</p><cite>${esc(c.quote.cite)}</cite></blockquote>` : ""}
            ${(c.tags || []).length ? `<div class="sight-tags" style="margin-top:26px">${c.tags.map(t => `<span class="tag">${esc(t)}</span>`).join("")}</div>` : ""}
          </section>

          <section class="dw-pane" data-pane="sightings" role="tabpanel">
            ${sights.length ? `<div class="sights">${sights.map(s => `
              <article class="sight">
                <div class="sight-when">
                  <span class="sight-date">${esc(s.date)}</span>
                  <span class="sight-time">${esc(s.time || "")}</span>
                </div>
                <div class="sight-body">
                  <h4>${esc(s.title)}</h4>
                  <p>${esc(s.body)}</p>
                  ${(s.tags || []).length ? `<div class="sight-tags">${s.tags.map(t => `<span class="tag">${esc(t)}</span>`).join("")}</div>` : ""}
                  <div class="sight-rel">Witness <b>${esc(s.witness || "anonymous")}</b> · ${esc(s.location || c.place || "")}</div>
                </div>
                <button class="sight-del" data-del-sight="${esc(s.id)}" title="Remove this sighting">remove</button>
              </article>`).join("")}</div>` : `<div class="dw-empty">No sightings logged yet. Add the first one below.</div>`}

            <form class="dw-add" data-form="sighting">
              <h4>＋ Log a sighting</h4>
              <div class="add-grid">
                <input name="date" placeholder="When — e.g. Nov 2024" required />
                <input name="time" placeholder="Time — e.g. 23:10" />
                <input name="title" placeholder="One-line headline" required />
              </div>
              <textarea name="body" rows="3" placeholder="What happened, in your own words." required></textarea>
              <div class="add-grid two" style="margin-top:10px">
                <input name="witness" placeholder="Witness — optional" />
                <input name="location" placeholder="Where on the lane / exact spot" />
              </div>
              <div class="row"><input name="tags" placeholder="tags, comma, separated" style="max-width:280px" />
                <button class="btn btn-solid btn-sm" type="submit">Add sighting</button>
              </div>
            </form>
          </section>

          <section class="dw-pane" data-pane="evidence" role="tabpanel">
            ${ev.length ? `<div class="ev-grid">${ev.map((e, i) => `
              <figure class="ev" data-lightbox="${esc(e.img)}" data-cap="${esc(e.title)} — ${esc(e.caption)}">
                <div class="ev-img">
                  <img src="${esc(e.img)}" alt="${esc(e.title)}" loading="lazy" onerror="this.style.opacity=.15">
                  <span class="ev-num">EV-${String(i + 1).padStart(2, "0")}</span>
                </div>
                <figcaption class="ev-cap"><h5>${esc(e.title)}</h5><p>${esc(e.caption)}</p></figcaption>
              </figure>`).join("")}</div>` : `<div class="dw-empty">No evidence filed yet.</div>`}

            <form class="dw-add" data-form="evidence">
              <h4>＋ File evidence</h4>
              <div class="add-grid two">
                <input name="title" placeholder="Title — e.g. Frame 4, roll 2" required />
                <select name="img">
                  <option value="assets/img/evidence-lights.jpg">Three lamps in fog</option>
                  <option value="assets/img/evidence-figure.jpg">Figure in fog (mono)</option>
                  <option value="assets/img/evidence-hedge.jpg">Hedge bank</option>
                  <option value="assets/img/evidence-gate.jpg">Chained gate</option>
                  <option value="assets/img/lane-night.jpg">Lane at night</option>
                  <option value="__url">Use my own image URL…</option>
                </select>
              </div>
              <input name="url" class="is-hidden" placeholder="https://… or assets/img/your-file.jpg" style="margin-top:10px" />
              <textarea name="caption" rows="2" placeholder="What is this, and what is it not claiming to be?" style="margin-top:10px" required></textarea>
              <div class="row"><button class="btn btn-solid btn-sm" type="submit">Add evidence</button></div>
            </form>
          </section>

          <section class="dw-pane" data-pane="notes" role="tabpanel">
            ${notes.length ? notes.map(n => `
              <article class="note">
                <div class="note-ico">${esc(n.icon || "i")}</div>
                <div class="note-body">
                  <p>${esc(n.body)}</p>
                  <div class="meta"><span>${esc(n.author || "The archivist")}</span><span>${esc(n.date || "")}</span>
                  <button class="sight-del" style="position:static;opacity:.6;padding:0" data-del-note="${esc(n.id)}">remove</button></div>
                </div>
              </article>`).join("") : `<div class="dw-empty">No field notes yet.</div>`}

            <form class="dw-add" data-form="note">
              <h4>＋ Add a field note</h4>
              <textarea name="body" rows="3" placeholder="An observation, a doubt, a correction, a cross-reference…" required></textarea>
              <div class="add-grid two" style="margin-top:10px">
                <input name="author" placeholder="Signed — optional" />
                <input name="date" placeholder="Date — e.g. Nov 2026" />
              </div>
              <div class="row"><button class="btn btn-solid btn-sm" type="submit">Add note</button></div>
            </form>
          </section>

          <section class="dw-pane" data-pane="facts" role="tabpanel">
            <dl class="facts">
              ${(c.facts || []).map(f => `<div class="fact"><dt>${esc(f.k)}</dt><dd>${esc(f.v)}</dd></div>`).join("")}
              <div class="fact"><dt>Summary</dt><dd>${esc(c.summary || "—")}</dd></div>
            </dl>
            <div class="verdict">
              <span class="verdict-ico">§</span>
              <div><h4>Archive verdict</h4><p>${esc(c.verdict || "Unresolved.")}</p></div>
            </div>
          </section>
        </div>

        <div class="dw-foot">
          <button class="btn btn-line btn-sm" data-edit="${esc(c.id)}">Edit this file</button>
          <button class="btn btn-line btn-sm" data-toggle-status="${esc(c.id)}">Change status</button>
          <button class="btn btn-danger btn-sm" data-del-case="${esc(c.id)}">Delete file</button>
          <span class="spacer"></span>
          <span class="dw-foot-note">${esc(c.ref || "")} · last updated ${new Date(c.updatedAt).toLocaleDateString("en-IE", { day: "numeric", month: "short", year: "numeric" })}</span>
        </div>
      </div>`;

    if (drawer.tab && drawer.tab !== "account") switchTab(drawer.tab);
  }

  let lastFocusEl = null;
  function openCase(id, opts = {}) {
    const c = store.case(id);
    if (!c) return;
    if (document.activeElement instanceof HTMLElement) lastFocusEl = document.activeElement;
    const switching = drawer.openId !== id;
    drawer.openId = id;
    if (switching) drawer.tab = "account";
    if (opts.tab) drawer.tab = opts.tab;
    renderDrawer(c);
    drawer.root.classList.add("is-open");
    drawer.root.setAttribute("aria-hidden", "false");
    drawer.root.inert = false;
    document.body.classList.add("has-drawer");
    requestAnimationFrame(() => { drawer.scroll.scrollTop = 0; });
    const closeBtn = $("#drawer-close");
    setTimeout(() => closeBtn.focus({ preventScroll: true }), reduced ? 0 : 620);
    history.replaceState(null, "", "#" + id.replace(/^case-/, "case/"));
  }

  function closeCase() {
    drawer.root.classList.remove("is-open");
    drawer.root.inert = true;
    if (lastFocusEl && document.contains(lastFocusEl) && lastFocusEl !== document.body) {
      try { lastFocusEl.focus({ preventScroll: true }); } catch (e) {}
    }
    drawer.root.setAttribute("aria-hidden", "true");
    document.body.classList.remove("has-drawer");
    drawer.openId = null;
    if (cam.current) history.replaceState(null, "", cam.current === "masthead" ? location.pathname : "#" + cam.current);
  }

  function switchTab(name) {
    drawer.tab = name;
    $$(".dw-tab").forEach(t => {
      const on = t.dataset.tab === name;
      t.classList.toggle("is-on", on);
      t.setAttribute("aria-selected", on ? "true" : "false");
    });
    $$(".dw-pane").forEach(p => p.classList.toggle("is-on", p.dataset.pane === name));
  }

  /* drawer interactions (delegated) */
  document.addEventListener("click", e => {
    const tab = e.target instanceof Element && e.target.closest(".dw-tab");
    if (tab) { switchTab(tab.dataset.tab); return; }

    const editBtn = e.target.closest("[data-edit]");
    if (editBtn) { startEdit(editBtn.dataset.edit); closeCase(); cam.goto("editor"); toast("Editing case — change anything, then save."); return; }

    const stBtn = e.target.closest("[data-toggle-status]");
    if (stBtn) {
      const c = store.case(stBtn.dataset.toggleStatus);
      const order = ["open", "cold", "disputed", "archive"];
      c.status = order[(order.indexOf(c.status) + 1) % order.length];
      c.updatedAt = new Date().toISOString();
      store.save(); renderIndex(currentFilter); openCase(c.id);
      toast(`Status set to ${statusLabel(c.status).toLowerCase()}.`);
      return;
    }

    const delCase = e.target.closest("[data-del-case]");
    if (delCase) {
      const c = store.case(delCase.dataset.delCase);
      if (!c) return;
      if (confirm(`Delete "${c.title}" and everything in it? This cannot be undone.\n\nTip: export the archive first from the Colophon panel.`)) {
        store.data.cases = store.data.cases.filter(x => x.id !== c.id);
        store.save(); closeCase(); renderIndex(currentFilter);
        toast("Case file deleted.");
      }
      return;
    }

    const delSight = e.target.closest("[data-del-sight]");
    if (delSight) {
      const c = store.case(drawer.openId);
      c.sightings = c.sightings.filter(s => s.id !== delSight.dataset.delSight);
      c.updatedAt = new Date().toISOString();
      store.save(); renderDrawer(c); renderIndex(currentFilter);
      toast("Sighting removed.");
      return;
    }

    const delNote = e.target.closest("[data-del-note]");
    if (delNote) {
      const c = store.case(drawer.openId);
      c.notes = c.notes.filter(n => n.id !== delNote.dataset.delNote);
      c.updatedAt = new Date().toISOString();
      store.save(); renderDrawer(c);
      toast("Note removed.");
      return;
    }

    const lb = e.target.closest("[data-lightbox]");
    if (lb) { openLightbox(lb.dataset.lightbox, lb.dataset.cap); return; }

    const row = e.target.closest(".recent-row");
    if (row) { openCase(row.dataset.case); return; }

    const card = e.target.closest(".case-card");
    if (card) { openCase(card.dataset.case); return; }

    const pin = e.target.closest(".map-pin");
    if (pin) { openCase(pin.dataset.case); return; }
  });

  /* evidence form: URL toggle */
  document.addEventListener("change", e => {
    if (e.target.matches('[data-form="evidence"] select[name="img"]')) {
      const url = e.target.closest("form").querySelector('input[name="url"]');
      url.classList.toggle("is-hidden", e.target.value !== "__url");
    }
  });

  /* add child records */
  document.addEventListener("submit", e => {
    const form = e.target.closest(".dw-add");
    if (!form) return;
    e.preventDefault();
    const c = store.case(drawer.openId);
    if (!c) return;
    const fd = Object.fromEntries(new FormData(form).entries());
    const kind = form.dataset.form;

    if (kind === "sighting") {
      if (!fd.date?.trim() || !fd.title?.trim() || !fd.body?.trim()) { toast("Date, headline and description are needed.", "warn"); return; }
      c.sightings.unshift({
        id: uid("s"), date: fd.date.trim(), time: (fd.time || "").trim(),
        title: fd.title.trim(), body: fd.body.trim(),
        witness: (fd.witness || "").trim() || "anonymous",
        location: (fd.location || "").trim() || c.place,
        tags: (fd.tags || "").split(",").map(t => t.trim()).filter(Boolean)
      });
      toast("Sighting logged.");
    } else if (kind === "evidence") {
      const img = fd.img === "__url" ? (fd.url || "").trim() : fd.img;
      if (!img) { toast("Add an image URL or pick one from the list.", "warn"); return; }
      if (!fd.title?.trim() || !fd.caption?.trim()) { toast("A title and caption are needed.", "warn"); return; }
      c.evidence.unshift({ id: uid("e"), img, title: fd.title.trim(), caption: fd.caption.trim() });
      toast("Evidence filed.");
    } else if (kind === "note") {
      if (!fd.body?.trim()) { toast("The note needs some words in it.", "warn"); return; }
      c.notes.unshift({
        id: uid("n"), icon: "＋", body: fd.body.trim(),
        author: (fd.author || "").trim() || "Unsigned",
        date: (fd.date || "").trim() || new Date().toLocaleDateString("en-IE", { month: "short", year: "numeric" })
      });
      toast("Field note added.");
    }
    c.updatedAt = new Date().toISOString();
    store.save(); renderDrawer(c); renderIndex(currentFilter);
  });

  /* ═════════ lightbox ═════════ */
  let lightbox;
  function openLightbox(src, cap) {
    if (!lightbox) {
      lightbox = document.createElement("div");
      lightbox.className = "lightbox";
      lightbox.innerHTML = `<figure><img alt=""><figcaption></figcaption></figure>`;
      lightbox.addEventListener("click", () => lightbox.classList.remove("is-open"));
      document.body.appendChild(lightbox);
    }
    lightbox.querySelector("img").src = src;
    lightbox.querySelector("figcaption").textContent = cap || "";
    lightbox.classList.add("is-open");
  }

  /* ═══════════════════════════════════════════
     INDEX FILTERS
     ═══════════════════════════════════════════ */
  let currentFilter = { q: "", status: "all" };
  function applyFilter() { renderIndex(currentFilter); }
  function clearIndexFilter() {
    currentFilter = { q: "", status: "all" };
    const si = $("#index-search"); if (si) si.value = "";
    $$("#status-filter .seg-btn").forEach(x => x.classList.toggle("is-on", x.dataset.status === "all"));
  }

  $("#index-search")?.addEventListener("input", e => {
    currentFilter.q = e.target.value;
    clearTimeout(window.__searchT);
    window.__searchT = setTimeout(applyFilter, 90);
  });
  $("#status-filter")?.addEventListener("click", e => {
    const b = e.target.closest(".seg-btn");
    if (!b) return;
    $$("#status-filter .seg-btn").forEach(x => x.classList.toggle("is-on", x === b));
    currentFilter.status = b.dataset.status;
    applyFilter();
  });
  $("#pin-empty-reset")?.addEventListener("click", () => {
    currentFilter = { q: "", status: "all" };
    $("#index-search").value = "";
    $$("#status-filter .seg-btn").forEach(x => x.classList.toggle("is-on", x.dataset.status === "all"));
    applyFilter();
  });

  /* ═══════════════════════════════════════════
     THE INTAKE FORM
     ═══════════════════════════════════════════ */
  const form = $("#case-form");
  let editingId = null;

  function nextRef() {
    const nums = store.data.cases.map(c => parseInt(String(c.ref || "K-0").replace(/\D/g, ""), 10) || 0);
    return "K-" + String((Math.max(0, ...nums) + 1)).padStart(3, "0");
  }

  function startEdit(id) {
    const c = store.case(id);
    if (!c) return;
    editingId = id;
    $("#f-id").value = id;
    $("#f-title").value = c.title || "";
    $("#f-subtitle").value = c.subtitle || "";
    $("#f-place").value = c.place || "";
    $("#f-status").value = c.status || "open";
    $("#f-firstSeen").value = c.firstSeen || "";
    $("#f-verdict").value = c.verdict || "";
    $("#f-summary").value = c.summary || "";
    $("#f-body").value = Array.isArray(c.body) ? c.body.join("\n\n") : (c.body || "");
    $("#f-tags").value = (c.tags || []).join(", ");
    const known = $$("#f-cover option").map(o => o.value);
    if (known.includes(c.cover)) { $("#f-cover").value = c.cover; $("#f-cover-custom").classList.add("is-hidden"); }
    else { $("#f-cover").value = "__custom"; $("#f-cover-custom").value = c.cover || ""; $("#f-cover-custom").classList.remove("is-hidden"); }
    $("#f-submit").textContent = "Save changes";
    $("#f-cancel").hidden = false;
    $("#form-status").textContent = `Editing ${c.ref}`;
    $("#form-status").className = "form-status";
  }

  function clearForm() {
    editingId = null;
    form.reset();
    $("#f-id").value = "";
    $("#f-submit").textContent = "Pin it to the board";
    $("#f-cancel").hidden = true;
    $("#form-status").textContent = "";
    $("#f-cover-custom").classList.add("is-hidden");
  }

  $("#f-cancel")?.addEventListener("click", () => { clearForm(); toast("Edit cancelled."); });

  $("#f-cover")?.addEventListener("change", e => {
    $("#f-cover-custom").classList.toggle("is-hidden", e.target.value !== "__custom");
  });

  form?.addEventListener("submit", e => {
    e.preventDefault();
    const title = $("#f-title").value.trim();
    if (!title) {
      $("#form-status").textContent = "A title is required.";
      $("#form-status").className = "form-status is-err";
      $("#f-title").focus();
      return;
    }
    const coverSel = $("#f-cover").value;
    const cover = coverSel === "__custom" ? ($("#f-cover-custom").value.trim() || "assets/img/lane-night.jpg") : coverSel;
    const payload = {
      title,
      subtitle: $("#f-subtitle").value.trim(),
      place: $("#f-place").value.trim() || "Co. Kildare",
      status: $("#f-status").value,
      firstSeen: $("#f-firstSeen").value.trim() || "date unknown",
      verdict: $("#f-verdict").value.trim() || "Unresolved · new file",
      summary: $("#f-summary").value.trim(),
      body: $("#f-body").value.split(/\n{2,}/).map(p => p.trim()).filter(Boolean),
      tags: $("#f-tags").value.split(",").map(t => t.trim()).filter(Boolean),
      cover,
      updatedAt: new Date().toISOString()
    };

    if (editingId) {
      const c = store.case(editingId);
      Object.assign(c, payload);
      store.save(); renderIndex(currentFilter); clearForm();
      toast("Case file updated.");
      openCase(c.id);
    } else {
      const c = {
        id: uid("case"),
        ref: nextRef(),
        ...payload,
        coords: { x: 16 + Math.random() * 68, y: 22 + Math.random() * 56 },
        facts: [
          { k: "Location", v: payload.place },
          { k: "Type", v: "New file · awaiting classification" },
          { k: "Attestation", v: "Not yet cross-checked" },
          { k: "Access", v: "Public road · respect residents" }
        ],
        sightings: [], evidence: [], notes: [],
        createdAt: new Date().toISOString()
      };
      store.data.cases.push(c);
      store.save();
      clearForm();
      clearIndexFilter();
      renderIndex(currentFilter);
      cam.goto("pinboard");
      openCase(c.id);
      toast(`Pinned as ${c.ref}. Add sightings from inside the file.`);
    }
  });

  /* ═══════════════════════════════════════════
     COMMAND PALETTE
     ═══════════════════════════════════════════ */
  const palette = { root: $("#palette-root"), q: $("#palette-q"), res: $("#palette-results"), sel: 0, items: [] };

  function buildPalette(query = "") {
    const q = query.trim().toLowerCase();
    const items = [];
    const push = (type, label, sub, run) => items.push({ type, label, sub, run });

    store.cases().forEach(c => {
      if (!q || (c.title + " " + c.place + " " + (c.tags || []).join(" ")).toLowerCase().includes(q))
        push("case", c.title, `${c.ref} · ${c.place} · ${statusLabel(c.status)}`, () => openCase(c.id));
    });
    store.cases().forEach(c => (c.sightings || []).forEach(s => {
      if (q && (s.title + " " + s.body + " " + s.date).toLowerCase().includes(q))
        push("sighting", s.title, `${c.title} · ${s.date}`, () => openCase(c.id, { tab: "sightings" }));
    }));
    [["masthead", "Masthead"], ["pinboard", "Case files"], ["place", "The place"], ["fieldnotes", "Field notes"], ["editor", "File a legend"], ["colophon", "The archive"]]
      .forEach(([k, label]) => {
        if (!q || label.toLowerCase().includes(q)) push("panel", label, "Jump to panel", () => { cam.goto(k); });
      });
    if (q && "export archive json download".includes(q)) push("action", "Export archive", "Download a .json copy", doExport);
    if (q && "new legend case file create".includes(q)) push("action", "File a new legend", "Open the intake form", () => cam.goto("editor"));

    palette.items = items.slice(0, 9);
    palette.sel = 0;
    if (!palette.items.length) {
      palette.res.innerHTML = `<div class="p-empty">No match for “${esc(query)}”. Try a place, a date or a tag.</div>`;
      return;
    }
    palette.res.innerHTML = palette.items.map((it, i) => `
      <button class="p-res ${i === 0 ? "is-sel" : ""}" data-i="${i}">
        <span class="p-res-ico">${{ case: "K", sighting: "◎", panel: "▤", action: "⌘" }[it.type]}</span>
        <span class="p-res-txt"><b>${esc(it.label)}</b><span>${esc(it.sub)}</span></span>
        <span class="p-res-type">${it.type}</span>
      </button>`).join("");
  }

  function openPalette() {
    palette.root.classList.add("is-open");
    palette.root.setAttribute("aria-hidden", "false");
    palette.root.inert = false;
    palette.q.value = "";
    buildPalette("");
    setTimeout(() => palette.q.focus(), 60);
  }
  function closePalette() {
    palette.root.classList.remove("is-open");
    palette.root.setAttribute("aria-hidden", "true");
    palette.root.inert = true;
  }

  function moveSel(d) {
    if (!palette.items.length) return;
    palette.sel = (palette.sel + d + palette.items.length) % palette.items.length;
    $$(".p-res", palette.res).forEach((b, i) => b.classList.toggle("is-sel", i === palette.sel));
    $$(".p-res", palette.res)[palette.sel]?.scrollIntoView({ block: "nearest" });
  }

  $("#btn-search")?.addEventListener("click", openPalette);
  $("#palette-scrim")?.addEventListener("click", closePalette);
  palette.q?.addEventListener("input", e => buildPalette(e.target.value));
  palette.q?.addEventListener("keydown", e => {
    if (e.key === "ArrowDown") { e.preventDefault(); moveSel(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); moveSel(-1); }
    else if (e.key === "Enter") { e.preventDefault(); palette.items[palette.sel]?.run(); closePalette(); }
  });
  palette.res?.addEventListener("click", e => {
    const b = e.target.closest(".p-res");
    if (!b) return;
    palette.items[+b.dataset.i]?.run(); closePalette();
  });

  /* ═══════════════════════════════════════════
     IMPORT / EXPORT / RESET
     ═══════════════════════════════════════════ */
  document.addEventListener("click", e => {
    if (e.target instanceof Element && e.target.closest("[data-export-quick]")) doExport();
  });

  function doExport() {
    const blob = new Blob([JSON.stringify(store.data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `naas-archive-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    toast("Archive exported.");
  }
  $("#btn-export")?.addEventListener("click", doExport);
  $("#btn-import")?.addEventListener("click", () => $("#file-import").click());
  $("#file-import")?.addEventListener("change", e => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const parsed = JSON.parse(r.result);
        if (!parsed || !Array.isArray(parsed.cases)) throw new Error("bad shape");
        store.data = parsed;
        store.data.meta = store.data.meta || SEED.meta;
        store.save(); renderIndex(currentFilter); clearForm();
        toast(`Imported ${parsed.cases.length} case${parsed.cases.length === 1 ? "" : "s"}.`);
      } catch (err) { toast("That file isn't a valid archive export.", "warn"); }
    };
    r.readAsText(f);
    e.target.value = "";
  });
  $("#btn-reset")?.addEventListener("click", () => {
    if (!confirm("Reset the archive back to the original Bladders Lane file?\n\nAnything you added in this browser will be lost. Export first if you want a copy.")) return;
    store.reset(); closeCase(); clearForm();
    clearIndexFilter();
    renderIndex(currentFilter);
    toast("Archive reset to the original case.");
  });

  /* ═══════════════════════════════════════════
     CAMERA INPUT — drag, wheel, keyboard
     ═══════════════════════════════════════════ */
  function bindCamera() {
    const stage = cam.stage;
    let down = false, sx = 0, sy = 0, lx = 0, ly = 0, vx = 0, vy = 0, lt = 0, moved = 0;
    let suppressClick = false;

    stage.addEventListener("pointerdown", e => {
      if (isFlat()) return;
      if (e.button !== 0) return;
      if (e.target.closest("input, textarea, select, button, a, .pin-grid, .form-grid, .colo, .drawer, .hud, .topbar")) return;
      down = true; moved = 0;
      sx = lx = e.clientX; sy = ly = e.clientY; lt = performance.now(); vx = vy = 0;
      cam.world.classList.add("is-dragging");
      stage.setPointerCapture?.(e.pointerId);
      stage.style.cursor = "grabbing";
    });
    stage.addEventListener("pointermove", e => {
      if (!down) return;
      const now = performance.now();
      const dt = Math.max(1, now - lt);
      const dx = e.clientX - lx, dy = e.clientY - ly;
      moved += Math.abs(dx) + Math.abs(dy);
      vx = dx / dt * 16; vy = dy / dt * 16;
      lx = e.clientX; ly = e.clientY; lt = now;
      cam.dragBy(dx, dy);
    });
    const end = () => {
      if (!down) return;
      down = false;
      cam.world.classList.remove("is-dragging");
      stage.style.cursor = "";
      if (moved > 6) {
        suppressClick = true;
        setTimeout(() => suppressClick = false, 60);
        // still allow momentum, but only if it isn't a click
        let mx = clamp(vx, -34, 34), my = clamp(vy, -34, 34);
        const glide = () => {
          if (Math.abs(mx) < .4 && Math.abs(my) < .4) return;
          mx *= .93; my *= .93;
          cam.dragBy(mx, my);
          requestAnimationFrame(glide);
        };
        if (!reduced) requestAnimationFrame(glide);
        cam._nearest();
      }
    };
    stage.addEventListener("pointerup", end);
    stage.addEventListener("pointercancel", end);
    stage.addEventListener("click", e => {
      if (suppressClick) { e.stopPropagation(); e.preventDefault(); suppressClick = false; }
    }, true);

    stage.addEventListener("wheel", e => {
      if (isFlat()) return;
      if (e.target.closest(".pin-grid, .form-grid, .colo, .drawer-scroll, .dw-tab")) return;
      e.preventDefault();
      if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > Math.abs(e.deltaX) * 1.4) {
        cam.zoom(e.deltaY > 0 ? 0.94 : 1.064, e.clientX, e.clientY);
      } else {
        cam.dragBy(-e.deltaX, 0);
      }
    }, { passive: false });

    stage.addEventListener("pointermove", e => {
      if (down || e.pointerType === "touch") return;
      // parallax light follow
      const x = (e.clientX / window.innerWidth - .5);
      const y = (e.clientY / window.innerHeight - .5);
      stage.style.setProperty("--lx", x.toFixed(3));
      stage.style.setProperty("--ly", y.toFixed(3));
    });
  }

  /* nav chips + any [data-fly] */
  document.addEventListener("click", e => {
    const f = e.target instanceof Element && e.target.closest("[data-fly]");
    if (!f) return;
    e.preventDefault();
    const key = f.dataset.fly;
    cam.goto(key);
    $("#topnav")?.classList.remove("is-open");
    document.querySelector(".topnav")?.classList.remove("is-open");
    $("#btn-menu")?.setAttribute("aria-expanded", "false");
  });

  /* zoom buttons */
  $("#zoom-in")?.addEventListener("click", () => cam.zoom(1.18));
  $("#zoom-out")?.addEventListener("click", () => cam.zoom(0.85));
  $("#zoom-reset")?.addEventListener("click", () => cam.goto(cam.current || "masthead"));

  /* mobile menu */
  $("#btn-menu")?.addEventListener("click", () => {
    const nav = document.querySelector(".topnav");
    const open = nav.classList.toggle("is-open");
    $("#btn-menu").setAttribute("aria-expanded", String(open));
  });

  /* drawer close */
  $("#drawer-close")?.addEventListener("click", closeCase);
  $("#drawer-scrim")?.addEventListener("click", closeCase);

  /* keep tab focus inside an open dialog */
  function trapFocus(e, root) {
    if (e.key !== "Tab" || !root) return;
    const f = [...root.querySelectorAll('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])')]
      .filter(el => el.offsetParent !== null || el === document.activeElement);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    const inside = root.contains(document.activeElement);
    if (!inside) { e.preventDefault(); first.focus(); return; }
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  /* keyboard */
  document.addEventListener("keydown", e => {
    if (palette.root.classList.contains("is-open")) trapFocus(e, palette.root.querySelector(".palette"));
    else if (drawer.root.classList.contains("is-open")) trapFocus(e, drawer.root);
    const typing = e.target instanceof Element && e.target.closest("input, textarea, select, [contenteditable]");
    if (e.key === "Escape") {
      if (palette.root.classList.contains("is-open")) { closePalette(); return; }
      if (lightbox?.classList.contains("is-open")) { lightbox.classList.remove("is-open"); return; }
      if (drawer.root.classList.contains("is-open")) { closeCase(); return; }
    }
    if (typing) return;
    if (e.key === "/") { e.preventDefault(); openPalette(); return; }
    if (e.key === "k" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); openPalette(); return; }
    const map = { "1": "masthead", "2": "pinboard", "3": "place", "4": "fieldnotes", "5": "editor", "6": "colophon" };
    if (map[e.key]) { cam.goto(map[e.key]); return; }
    if (isFlat()) return;
    if (e.key === "ArrowRight") { cam.dragBy(-140, 0); cam._nearest(); }
    if (e.key === "ArrowLeft") { cam.dragBy(140, 0); cam._nearest(); }
    if (e.key === "ArrowDown") { cam.dragBy(0, -140); cam._nearest(); }
    if (e.key === "ArrowUp") { cam.dragBy(0, 140); cam._nearest(); }
    if (e.key === "+" || e.key === "=") cam.zoom(1.14);
    if (e.key === "-") cam.zoom(.88);
  });

  /* topbar solid on scroll/drag */
  stageScrollWatch();

  /* mobile drawer swipe-down */
  (function drawerSwipe() {
    const grip = $(".drawer-grip"), d = drawer.el;
    if (!grip) return;
    let sy = 0, active = false, dy = 0;
    grip.addEventListener("pointerdown", e => { active = true; sy = e.clientY; dy = 0; d.style.transition = "none"; });
    grip.addEventListener("pointermove", e => {
      if (!active) return;
      dy = Math.max(0, e.clientY - sy);
      d.style.transform = `translate(-50%, ${dy}px)`;
    });
    grip.addEventListener("pointerup", () => {
      if (!active) return;
      active = false;
      d.style.transition = "";
      d.style.transform = "";
      if (dy > 110) closeCase();
    });
  })();

  /* ═══════════════════════════════════════════
     BOOT
     ═══════════════════════════════════════════ */
  syncMode();
  drawer.root.inert = true;
  palette.root.inert = true;

  store.load();
  renderIndex(currentFilter);
  buildHudDots();
  drawThread();
  bindCamera();
  updateStats();

  function bootCamera() {
    const key = (location.hash || "").replace(/^#\/?/, "");
    if (key.startsWith("case")) {
      const id = "case-" + key.split("/")[1];
      cam.started = true;
      cam.goto("pinboard");
      setTimeout(() => openCase(id), 150);
      return;
    }
    const target = $$(".panel").some(p => p.dataset.panel === key) ? key : "masthead";
    cam.started = true;
    cam.goto(target);
  }

  /* start with a slow pull-in for the first impression */
  window.addEventListener("load", () => {
    syncMode();
    if (reduced || isFlat()) { bootCamera(); return; }
    const m = $('[data-panel="masthead"]');
    const target = cam.frame({ left: m.offsetLeft, top: m.offsetTop, width: m.offsetWidth, height: m.offsetHeight });
    cam.world.classList.remove("is-animating");
    cam.world.style.transition = "none";
    cam.tx = target.tx; cam.ty = target.ty + 40; cam.ts = target.s * .82;
    cam.started = true;
    cam.write();
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        cam.world.style.transition = "";
        bootCamera();
      });
    });
  });

  let rzT;
  window.addEventListener("resize", () => {
    clearTimeout(rzT);
    rzT = setTimeout(() => {
      syncMode();
      drawThread();
      if (!isFlat()) cam.goto(cam.current || "masthead");
    }, 180);
  });

  function stageScrollWatch() {
    const top = $("#topbar");
    let last = null;
    const loop = () => {
      const scrolled = Math.abs(cam.ty) > 2 || Math.abs(cam.tx) > 2;
      if (scrolled !== last) { top.classList.toggle("is-solid", scrolled); last = scrolled; }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  updateHud();
})();
