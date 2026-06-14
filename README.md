# Dalilk Presenter

Live-stage automation for Dalilk Academy: a web app that presents your Canva
slides and, on every slide advance, tells the **RØDECaster Video** (via Bitfocus
Companion) to cut to the scene you assigned to that slide. A single slide index
owns both the slide shown and the camera cue, so they can never drift. Includes a
Canva-style **dual-screen presenter view** (clean audience output + an operator
console with notes, next-slide, timer, on-air scene, manual override, and Hold).

## Deploy & run (on the live-stream Mac)

```bash
git clone https://github.com/mohameddalilk/DalilkPresenter.git
cd DalilkPresenter/scene-switcher
python3 -m http.server 5500          # or: ./serve.command
```

Then open **http://localhost:5500/index.html** in Chrome/Safari/Edge.

> Serve over **http://localhost** — not `file://` (breaks saved data) and not
> `https://` (browser blocks the plain-http call to Companion). No build step,
> no internet needed: the app has zero JS dependencies and the brand font is
> vendored locally.

## What's here

- **`scene-switcher/`** — the app. See [`scene-switcher/README.md`](scene-switcher/README.md)
  for configuring scenes, slides, the show file, and the live controls.
- **`slide-synced-scene-switcher-guide.md`** — the full build/connection guide,
  including **Parts A & B** (build 7 scenes on the RØDECaster + wire Companion).
  Do those before the app can switch anything.
- **`.impeccable.md`** — design context / brand notes.

## The short version of getting it live

1. Build your 7 scenes on the RØDECaster; note its IP.
2. Install Bitfocus Companion on the **same Mac**, add the RØDECaster Video
   connection, create 7 **scene-recall** buttons, enable the **HTTP API** (port 8000).
3. `curl -X POST http://127.0.0.1:8000/api/location/1/0/0/press` to confirm a button works.
4. In `scene-switcher/app.js`, set the `SCENES` block to your button locations.
5. Put your Canva PNGs in `scene-switcher/slides/` and list them in `manifest.json`.
6. Open the app, assign a scene to each slide, **Go Live**, drag the audience
   window to your output display, fullscreen both.
