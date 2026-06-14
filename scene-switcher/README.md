# Dalilk Presenter — Slide-Synced Scene Switcher (the app)

Presents your Canva slides and, on every slide advance, tells Bitfocus
Companion to recall the scene you assigned to that slide on the RØDECaster
Video. A single slide index owns both the slide shown **and** the scene cue
fired, so the slide and the camera can never drift.

Two windows during a show, **Canva-style**:
- **Audience window** (`audience.html`) — the current slide, fullscreen, nothing else. Drag to your projector / stream output.
- **Presenter console** (the main window) — current slide, **next** slide, presenter notes, elapsed timer, slide counter, the live (ON AIR) scene, and a manual override bar.

> Before the app switches anything, finish **Parts A & B** in
> `../slide-synced-scene-switcher-guide.md` (build 7 scenes, wire Companion,
> `curl`-test each button). The app just sends those same button presses.

## Run it

```bash
./serve.command          # serves at http://localhost:5500 and opens the browser
# or:
python3 -m http.server 5500
```

> **Serve over `http://localhost` — not `file://`, not `https://`.**
> - `file://` makes `localStorage` (your saved show) unreliable.
> - `https://` makes the browser block the plain-`http` call to Companion as
>   mixed content, so scenes silently never fire.
> - Port **5500** (≠ Companion's 8000). Allow **pop-ups** for this page — the
>   audience window opens with `window.open`.

No build step, no internet at showtime: the brand font (IBM Plex Sans Arabic)
is vendored in `fonts/`, and there are **no JS dependencies** (the slide engine
is a tiny custom nav core, not a framework).

## Configure

1. In `app.js`, edit the `SCENES` block: each scene's label, colour, and
   **Companion button location** (`page / row / column`, 0-indexed) from Part B.
2. Set the Companion IP/port (defaults `127.0.0.1:8000`) in `DEFAULTS` or the
   in-app **⚙ Settings**.
3. Settings → **Test 1–7**, watch the program monitor. That's the only true
   confirmation the wiring works — the status dot only knows the request *left
   this machine* (`no-cors` is fire-and-forget; see below).

## Slides

Drop Canva PNG exports in `slides/` and list them, in order, in
`slides/manifest.json`:

```json
["slide-01.png", "slide-02.png", "slide-03.png"]
```

One image per slide. **No incremental builds / vertical stacks** — one advance =
one scene cue, one unique index per slide. (Placeholder slides ship so you can
try it immediately; replace them.)

## Use it

**Edit view** — walk the deck, click a scene in the palette (or press `1`–`7`)
to assign it to the current slide; it fires live so you see it. Type
**presenter notes** for each slide (they show on the console, never on the
audience screen). The filmstrip shows a scene-colour bar + a ✎ where notes
exist. `Cmd/Ctrl+Z` undoes the last assignment.

**Go Live** — opens the audience window and switches this window to the
console. Drag the audience window to your output display, click it, press `F`
for fullscreen. Make the **console** fullscreen too with the ⛶ button (or `F`)
on your laptop. The clicker advances slides from **either** window; the assigned
scene fires automatically on each advance. Press `1`–`7` (or the override bar)
to cut manually — an override lasts only until the next advance, when the
mapped scene reasserts itself. **End show** closes the audience window.

**Multiple operator windows stay in sync.** You can keep the editor open on one
screen and the console on another — scene assignments and notes edited in one
window appear in the other **live** (over the same BroadcastChannel), and a
freshly opened window loads the latest from `localStorage`.

Tip: preview the console layout without going live at
`index.html?preview=console`.

## Show file

**Settings → Export** writes `show.json` (scene assignments **and** notes).
Keep it next to your slides so it travels with the deck; on first run the app
auto-loads `slides/show.json` if present. Import accepts the new format and the
old flat scene-map.

## How it talks to Companion

`fireScene()` sends `POST http://<ip>:<port>/api/location/<page>/<row>/<column>/press`
with `mode: 'no-cors'` — fire-and-forget, no CORS preflight. The `no-cors` is
**load-bearing**; without it the browser blocks the call. Don't "clean it up."

## How the two windows stay in sync

`BroadcastChannel('dalilk-presenter-v2')`, same origin:
- console → audience: `{t:'goto', index}` (audience displays that slide)
- audience → console: `{t:'nav', dir}` (clicker forwarded so it works from either window)
- audience → console: `{t:'hello'}` on open → console replies with the current `goto`
- console → audience: `{t:'bye'}` on End show → audience closes

The console is the sole owner of the index and the only thing that fires scenes,
so the audience window can never drift.

## Showtime checklist
- [ ] RØDECaster powered, on the LAN, 7 scenes saved.
- [ ] Companion running on this Mac; RØDECaster connection green.
- [ ] Settings → Test switches each scene on the program monitor.
- [ ] Correct `show.json` imported; spot-check a few slides in the filmstrip.
- [ ] Clicker paired; advancing slides works from the console.
- [ ] Audience window on the output display, fullscreen (`F`).
- [ ] Operator knows `1`–`7` for manual cuts.
