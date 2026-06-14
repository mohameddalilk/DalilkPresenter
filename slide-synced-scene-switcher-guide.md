# Slide-Synced Scene Switcher — Build & Connection Guide

A web app that presents your Canva-exported slides and, every time the instructor
advances a slide, automatically tells the RØDECaster Video to cut to the scene you
assigned to that slide. Manual override stays available at all times.

---

## 0. The one-line summary

> The Logi clicker advances the slide in our web app → the app fires "recall scene N"
> to Bitfocus Companion → Companion tells the RØDECaster Video to switch. One app
> owns both the slide and the scene cue, so they can never disagree.

This replaces the earlier Hammerspoon idea entirely. Because the same app advances the
slide *and* sends the scene cue off that single event, there is no second counter to
drift out of sync. A missed click means the slide simply doesn't advance — it never
means "the camera is one slide ahead for the rest of the talk."

**Data flow (one direction only):**

```
Logi clicker  →  Web app (reveal.js)  →  Companion (HTTP)  →  RØDECaster Video
                      │                                            (scene switches)
                      └─ writes "slide → scene" to its own map
```

---

## 1. Prerequisites (one-time)

| What | Why | Notes |
|---|---|---|
| Bitfocus Companion (free) | Bridges the app to the RØDECaster | Run it on the **same Mac** as the presentation |
| RØDECaster Video on your LAN | Companion talks to it over the network | Ethernet preferred; the USB-C cable to the Mac is video only, not control |
| Your 7 scenes built on the RØDECaster | These are the cuts you'll assign | The unit has exactly **7 scene slots** — that's your whole palette |
| Slides exported from Canva as PNG | reveal.js shows them as images | One PNG per slide, named in order |
| A modern browser on the Mac | Runs the app | Chrome/Safari/Edge all fine |

A reminder on scenes: the RØDECaster Video has **seven fixed scene buttons**. You're not
fetching a dynamic list from the device — you build up to seven scenes on the hardware,
then mirror them as seven labelled buttons in the app config. The slot numbers (1–7) are
the permanent identity; the labels are just for your team's eyes.

---

## 2. Part A — Build your scenes on the RØDECaster

1. On the RØDECaster Video (or in RØDE Central / the RØDECaster App's Scene Builder),
   build each scene you want and **save it to a scene button** (press-and-hold an empty
   scene button until "Scene Saved" appears).
2. Decide what each numbered slot means and write it down. Example:

   | Slot | Meaning |
   |---|---|
   | 1 | Wide (both cameras / stage) |
   | 2 | Cam 1 close-up (presenter) |
   | 3 | Cam 2 close-up (audience / second angle) |
   | 4 | Slides full-screen |
   | 5 | Picture-in-picture (presenter + slides) |
   | 6 | Two-shot |
   | 7 | Black / holding |

3. Note the RØDECaster's **IP address** (on-device network settings, or it appears in
   RØDE Central). You'll need it for Companion.

The contract: as long as "slot 3" always holds the layout you intend, your slide→scene
map stays valid even if you later rename it or rebuild its contents.

---

## 3. Part B — Connect Companion (the connection guide)

### 3.1 Install and open Companion
1. Download Companion from bitfocus.io and install it on the presentation Mac.
2. Launch it. In the Companion launcher, click **Launch GUI** (or open
   `http://127.0.0.1:8000` in a browser). This admin page is where you configure everything.

### 3.2 Add the RØDECaster Video connection
1. Go to **Connections** → **Add connection**.
2. Search for **RODE** / **RODECaster Video**.
   - **If it appears:** add it, then enter the RØDECaster's IP address. Confirm the
     connection status turns green/OK.
   - **If it does not appear** (module distributed as a developer module): download the
     latest release ZIP of `companion-module-rode-rcv` from its Bitfocus GitHub repo,
     create a folder called `companion-plugins`, extract the ZIP into it, then in
     Companion's launcher settings set the **Developer modules path** to that folder.
     Companion reloads and the module becomes available to add.

### 3.3 Create your 7 scene-recall buttons
This is what the app actually presses.

1. Go to **Buttons**, pick a page (e.g. page 1).
2. For each scene 1–7, choose a button cell and add an **action** from the RØDECaster
   Video module → the **scene recall** action → set it to the matching scene number.
3. Give each button a clear label and colour so the page doubles as a manual control
   surface (handy for the operator).
4. **Write down each button's location** as `page / row / column`. Companion numbers
   rows and columns from **0**. So the top-left button on page 1 is `1 / 0 / 0`, the next
   to its right is `1 / 0 / 1`, and so on. You'll paste these into the app config.

   | Scene | Label | Companion location (page/row/col) |
   |---|---|---|
   | 1 | Wide | 1 / 0 / 0 |
   | 2 | Cam 1 CU | 1 / 0 / 1 |
   | 3 | Cam 2 CU | 1 / 0 / 2 |
   | 4 | Slides | 1 / 0 / 3 |
   | 5 | PiP | 1 / 0 / 4 |
   | 6 | Two-shot | 1 / 0 / 5 |
   | 7 | Black | 1 / 0 / 6 |

### 3.4 Enable HTTP control and test
1. In Companion **Settings**, make sure the **HTTP remote control / API** is enabled and
   note the port (default **8000**).
2. Test a button from the command line on the Mac:
   ```bash
   curl -X POST http://127.0.0.1:8000/api/location/1/0/0/press
   ```
   The RØDECaster should cut to scene 1. Repeat for each button. **If this works, the
   hard part is done** — the app just sends the same requests.

> Keep Companion running on the same Mac as the app. The app will call `127.0.0.1:8000`,
> which is the most reliable setup and avoids network surprises mid-show.

---

## 4. Part C — Build the web app

### 4.1 Folder structure
```
scene-switcher/
├── index.html          ← the app
├── app.js              ← logic + config
├── styles.css          ← styling
├── reveal/             ← reveal.js library (dist + plugins)
└── slides/             ← Canva exports: slide-01.png, slide-02.png, ...
```

Use **reveal.js** for the presenter itself — it's a mature, offline, open-source HTML
slide framework. You only write the thin glue that fires scenes; reveal.js handles
fullscreen, keyboard navigation (so the clicker just works), and the `slidechanged`
event that tells you the true current slide index. No counting, ever.

### 4.2 Export slides from Canva
1. In Canva: **Share → Download → PNG**, all pages.
2. Rename/save them in order as `slides/slide-01.png`, `slide-02.png`, … (Canva usually
   exports them numbered already).
3. One image = one slide = one scene cue. **Do not use reveal.js fragments** (incremental
   reveals) — that would put multiple "advances" on one slide and reintroduce the very
   ambiguity we designed out. Keep it one image per slide.

> Trade-off reminder: PNG export flattens any Canva animation or embedded video to a
> static image. If a specific slide needs motion, export that one as an MP4 and use a
> `<video>` slide instead. For typical text/graphic decks, static is perfect.

### 4.3 The config block (the only thing your team edits)
Put this at the very top of `app.js`. It's the single place to set scene labels,
colours, and the Companion button locations from Part B.

```js
// ─── EDIT ME ─────────────────────────────────────────────
const SCENES = {
  1: { label: 'Wide',     color: '#1D9E75', button: { page: 1, row: 0, column: 0 } },
  2: { label: 'Cam 1 CU', color: '#378ADD', button: { page: 1, row: 0, column: 1 } },
  3: { label: 'Cam 2 CU', color: '#D85A30', button: { page: 1, row: 0, column: 2 } },
  4: { label: 'Slides',   color: '#7F77DD', button: { page: 1, row: 0, column: 3 } },
  5: { label: 'PiP',      color: '#EF9F27', button: { page: 1, row: 0, column: 4 } },
  6: { label: 'Two-shot', color: '#D4537E', button: { page: 1, row: 0, column: 5 } },
  7: { label: 'Black',    color: '#444441', button: { page: 1, row: 0, column: 6 } },
};

// Companion address (also editable in the in-app Settings panel)
const DEFAULTS = { companionIp: '127.0.0.1', companionPort: 8000 };
// ─────────────────────────────────────────────────────────
```

### 4.4 Firing a scene to Companion (with the CORS gotcha handled)
The one trap: a browser calling Companion on a different port is a cross-origin request.
A normal `fetch` POST triggers a CORS preflight that Companion won't answer, and the
request silently fails. The fix is `mode: 'no-cors'`, which sends a fire-and-forget
request with no preflight — perfect for a button press where we don't need to read a
response.

```js
function fireScene(sceneNumber) {
  const s = SCENES[sceneNumber];
  if (!s) return;
  const { page, row, column } = s.button;
  const { companionIp, companionPort } = getSettings();
  const url = `http://${companionIp}:${companionPort}/api/location/${page}/${row}/${column}/press`;

  fetch(url, { method: 'POST', mode: 'no-cors' })
    .then(() => setConnectionOk(true))   // request left the building
    .catch(() => setConnectionOk(false)); // Companion unreachable → warn the operator
}
```

### 4.5 reveal.js wiring
```js
Reveal.initialize({
  controls: false,      // clean, full-bleed slides
  progress: false,
  hash: false,
  transition: 'none',   // instant cuts suit a live switch
  keyboard: true,       // clicker (PgUp/PgDn/arrows) works out of the box
});

let currentSlide = 0;

Reveal.on('ready',        e => onSlide(e.indexh));
Reveal.on('slidechanged', e => onSlide(e.indexh)); // indexh = true slide index

function onSlide(index) {
  currentSlide = index;
  updateHud();
  if (mode === 'present') {
    const scene = sceneMap[index];
    if (scene != null) fireScene(scene);   // unassigned slide → hold current scene
  }
}
```

Because reveal.js reports the *actual* slide index, the app and the slides are the same
source of truth. Drift is structurally impossible. Jumping to any slide (for navigation
or to recover after a pause) is just `Reveal.slide(index)`.

### 4.6 The slide→scene map + persistence
```js
let sceneMap = {};                       // { slideIndex: sceneNumber }
const MAP_KEY = 'scene_map_v1';

function loadMap()  { try { sceneMap = JSON.parse(localStorage.getItem(MAP_KEY)) || {}; }
                      catch { sceneMap = {}; } }
function saveMap()  { localStorage.setItem(MAP_KEY, JSON.stringify(sceneMap)); }

function exportMap() { downloadFile('scene-map.json', JSON.stringify(sceneMap, null, 2)); }
function importMap(jsonText) { sceneMap = JSON.parse(jsonText); saveMap(); refreshFilmstrip(); }
```

`localStorage` autosaves so nothing is lost on reload. **Export/Import to a JSON file** is
the portable source of truth — keep `scene-map.json` next to the deck so the assignments
travel with the presentation and survive moving to another machine.

### 4.7 Assigning a scene (assign mode)
This is the "teach the show" action. Clicking a scene button does exactly what pressing
the physical desk would — fires it live so you see it confirm — and remembers it.

```js
function assignSceneToCurrentSlide(sceneNumber) {
  sceneMap[currentSlide] = sceneNumber;
  saveMap();
  fireScene(sceneNumber);                              // see it on the program monitor
  toast(`Slide ${currentSlide + 1} → ${SCENES[sceneNumber].label}`);
  refreshFilmstrip();
}
```

---

## 5. UI / UX — make it feel like Canva

The goal: anyone who can use Canva should be productive in 30 seconds with zero training.
Mirror Canva's mental model of **two modes** with one obvious toggle, top-right, just
like Canva's "Present" button.

### 5.1 Two modes, one toggle
- **Assign mode** (the "edit" feeling) — set up which scene each slide gets.
- **Present mode** (the "present" feeling) — run the live show; scenes fire automatically.

A single segmented control top-right flips between them. Big, labelled, impossible to miss.

### 5.2 Assign mode layout (familiar to Canva / PowerPoint users)
```
┌───────────────────────────────────────────── top bar ─────────────┐
│  ●Connected      Slide-Synced Switcher        [ Assign | Present ]  │
├──────────────────────────────────────────────────────────────────┤
│                                                                    │
│                                                    ┌─ Scene palette ─┐
│            LARGE CURRENT SLIDE PREVIEW             │ ▌ Wide          │
│                                                    │ ▌ Cam 1 CU      │
│                                                    │ ▌ Cam 2 CU      │
│                                                    │ ▌ Slides ✓      │  ← assigned to
│                                                    │ ▌ PiP           │     this slide
│                                                    │ ▌ Two-shot      │
│                                                    │ ▌ Black         │
│                                                    └─────────────────┘
├──────────────────────────────────────────────────────────────────┤
│ [1]▌slides [2]▌wide [3]▌cam1 [4]── [5]▌pip  …   ← filmstrip (jump)  │
└──────────────────────────────────────────────────────────────────┘
```
- **Big centre preview** of the current slide (like Canva's editing canvas).
- **Scene palette** on the right — seven big colour-chipped buttons from your config.
  Click one and it (a) assigns to the current slide, (b) fires live so you see it, and
  (c) shows a ✓ on the active assignment. This is the whole assignment workflow.
- **Filmstrip** along the bottom (like Canva's pages panel) — each thumbnail shows a small
  colour chip for its assigned scene, or a dash if unassigned. Click any thumbnail to jump
  to it. At a glance you can see which slides still need a scene.
- Walk the deck: click slide → click its scene → next slide. The map writes itself.

### 5.3 Present mode layout
```
┌──────────────────────────────────────────────────────────────────┐
│                                                                    │
│                  FULL-SCREEN CURRENT SLIDE                         │
│                                                                    │
│  ╭ HUD (auto-hides) ─────────────────────────────────────────╮    │
│  │ ●Connected   Slide 7/24   Scene: ▌Slides                  │    │
│  ╰───────────────────────────────────────────────────────────╯    │
│  ╭ Manual override bar (slides up on hover / hotkeys 1–7) ────╮    │
│  │ [1 Wide] [2 Cam1] [3 Cam2] [4 Slides] [5 PiP] [6 2sh] [7 ⬛]│    │
│  ╰───────────────────────────────────────────────────────────╯    │
└──────────────────────────────────────────────────────────────────┘
```
- The slide fills the screen; the clicker advances it; the assigned scene fires automatically.
- A small **status HUD** shows connection, current slide, and which scene is on air, so the
  operator always knows it's working before and during the show. It auto-hides so it never
  distracts.
- A **manual override bar** (reveal on mouse-move, or hotkeys `1`–`7`) lets the operator
  cut to any scene instantly. This fires the scene **without changing the map** — and on
  the very next slide advance, the slide's assigned scene reasserts itself. So "override"
  naturally means "until the next slide," which is exactly what you want live.

### 5.4 Familiar touches that lower the learning curve
- **Toasts** for every assignment ("Slide 7 → Slides"), like Canva's quiet confirmations.
- **Connection dot**: green "Connected", red "Not connected — check Companion". Non-technical
  operators get an instant go/no-go signal.
- **Settings panel** (gear icon): Companion IP + port, a **Test** button per scene to
  confirm wiring, and Export/Import map. No code editing needed day-to-day.
- **Undo** the last assignment (Cmd/Ctrl+Z).
- Big rounded buttons, clear labels, generous spacing — no dense control-surface look.

---

## 6. Build roadmap (phased — each phase is demoable)

1. **Phase 0 — Prep:** Companion installed, RØDECaster module connected, 7 scenes built,
   7 Companion buttons created and `curl`-tested (Part B working end-to-end).
2. **Phase 1 — Slides:** reveal.js running with your Canva PNGs; clicker advances slides
   fullscreen. No scene logic yet.
3. **Phase 2 — Auto-switch:** wire `slidechanged` → `fireScene`. Hardcode a tiny test map
   and confirm advancing slides switches the RØDECaster.
4. **Phase 3 — Assign mode:** filmstrip + scene palette + `assignSceneToCurrentSlide` +
   localStorage persistence + JSON export/import.
5. **Phase 4 — Present polish:** HUD, connection dot, manual override bar, toasts, settings
   panel with per-scene Test.
6. **Phase 5 — Dress rehearsal:** run a full mock show; tune transition feel and HUD.

---

## 7. Showtime checklist
- [ ] RØDECaster powered, on the LAN, 7 scenes saved.
- [ ] Companion running on the presentation Mac; RØDECaster connection green.
- [ ] `curl` test (or in-app Settings → Test) switches each scene.
- [ ] App open; connection dot green.
- [ ] Correct `scene-map.json` imported for this deck; spot-check a few slides in the filmstrip.
- [ ] Clicker paired and advancing slides.
- [ ] Operator knows hotkeys `1`–`7` (or the override bar) for manual cuts.
- [ ] Do Not Disturb on; nothing else competing for the screen.

---

## 8. Guardrails & gotchas (read once, save grief later)
- **No reveal.js fragments.** One image per slide so one advance = one scene cue.
- **Unassigned slide = no change.** The app holds the current scene rather than cutting to
  black. Assign a scene to every slide that *should* change the shot; leave the rest blank.
- **Drift is gone, but navigation still helps.** Since the app owns the slide index, the
  scene can't lag the slide. The filmstrip "jump" is for moving around, not fixing drift.
- **CORS:** the `mode: 'no-cors'` in `fireScene` is load-bearing. Without it the browser
  blocks the request silently. Don't "clean it up."
- **Keep Companion local.** Run it on the same Mac; the app calls `127.0.0.1:8000`.
- **Manual override is temporary by design** — it reasserts the mapped scene on the next
  advance. That's a feature, not a bug.
- **The clicker now drives the app directly**, so the old "Canva lost focus" failure mode
  no longer applies. Just keep the app the focused, fullscreen window during the show.
```
