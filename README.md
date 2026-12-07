# The Naas Archive

A field registry of urban legends from Naas, County Kildare — starting with
**The Haunting of Bladders Lane**. Case files, sightings, evidence and field
notes, presented as a large corkboard you fly a camera across.

No build step, no dependencies, no server: open `index.html` and it runs.

```
index.html
assets/css/tokens.css        design tokens, fonts, base elements
assets/css/board.css         the camera world + the six panels
assets/css/components.css    cards, drawer, forms, palette, responsive
assets/js/data.js            seed content + the storage key
assets/js/app.js             camera, rendering, intake, persistence
assets/fonts/                self-hosted Instrument Serif/Sans, IBM Plex Mono
assets/img/                  generated atmosphere photography
tests/                       jsdom smoke test + Playwright end-to-end test
```

## Adding a legend

Either use **File a legend** on the board (recommended — it saves to your
browser, and you can add sightings, evidence and notes from inside the file),
or copy a case object in `assets/js/data.js` and edit it. A case looks like:

```js
{
  id: "case-bladders-lane",
  ref: "K-001",
  title: "The Haunting of Bladders Lane",
  subtitle: "One line that makes a stranger read on.",
  place: "Naas", status: "open",              // open | cold | archive | disputed
  firstSeen: "c. 1968",
  verdict: "Unresolved · still reported",
  coords: { x: 31, y: 58 },                   // pin position on the map, %
  cover: "assets/img/evidence-lights.jpg",
  tags: ["lane", "figure"],
  summary: "Two or three sentences.",
  body: ["First paragraph.", "Second paragraph."],
  quote: { text: "…", cite: "Witness, K-001/S-04" },
  facts: [{ k: "Location", v: "…" }],
  sightings: [{ id: "s1", date: "Nov 2024", time: "23:10", title: "…", body: "…",
                witness: "…", location: "…", tags: ["lamps"] }],
  evidence: [{ id: "e1", img: "assets/img/x.jpg", title: "…", caption: "…" }],
  notes: [{ id: "n1", icon: "i", body: "…", author: "…", date: "…" }],
  createdAt: "2026-01-14T09:00:00.000Z",
  updatedAt: "2026-11-02T20:00:00.000Z"
}
```

Storage lives in `localStorage` under `naas-archive.v1`. The Colophon panel can
export/import a `.json` copy and reset back to the seeded cases.

## Shortcuts

| Key | Action |
| --- | --- |
| `/` or `⌘K` | Search the archive |
| `1`–`6` | Fly to a panel |
| arrows | Pan the board |
| `+` / `−` | Zoom |
| `esc` | Close drawer / palette |

Drag the board to pan, scroll to zoom. Below 760 px wide the board becomes a
normal stacked page, and the case file opens as a bottom sheet.

## Tests

The smoke test needs `jsdom`; the end-to-end test needs `playwright-core` and a
Chromium binary (`CHROME=/path/to/chrome`).

```bash
node tests/smoke.js                       # 45 assertions, no browser needed
node tests/e2e.js                         # 21 assertions, real browser
```

Both expect the site served at `http://localhost:3100/`.
