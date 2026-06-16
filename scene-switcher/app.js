/* ════════════════════════════════════════════════════════════════════
   Dalilk Presenter — operator window
   One window, two views: EDIT (build the show) and CONSOLE (run it live).
   A single slide index owns both the slide shown and the scene cue fired,
   so slide and camera can never drift. The audience window is a pure
   follower synced over BroadcastChannel.
   ════════════════════════════════════════════════════════════════════ */

// ─── EDIT ME ─────────────────────────────────────────────
// Mirror your RØDECaster looks. `button` is the Companion button
// location (page / row / column) from Part B. Companion counts from 0.
// Slot numbers below are the app's own keys + the hotkey hint (1–9);
// they map to a button cell, so they need not match any RØDECaster scene #.
const SCENES = {
  1:  { label: 'Intro',                 color: '#08756d', button: { page: 1, row: 0, column: 0 } },
  2:  { label: 'Wide + Screen',         color: '#2bd9c4', button: { page: 1, row: 0, column: 1 } },
  3:  { label: 'Close + Screen',        color: '#4f9bff', button: { page: 1, row: 0, column: 2 } },
  4:  { label: 'Wide + Link',           color: '#9a6cff', button: { page: 1, row: 0, column: 3 } },
  5:  { label: 'Close + Link',          color: '#ff9f1c', button: { page: 1, row: 0, column: 4 } },
  6:  { label: 'Screen + Close + Link', color: '#f25c9a', button: { page: 1, row: 0, column: 5 } },
  7:  { label: 'Break',                 color: '#5a6b67', button: { page: 1, row: 0, column: 6 } },
  // Slots 8–10 are NOT RØDECaster scenes (the unit has only 7). Their Companion
  // buttons switch the program video input directly — wide cam / slides / close
  // cam fullscreen. To the app it's the same: it just presses the button cell.
  8:  { label: 'Wide',                  color: '#1d9e75', button: { page: 1, row: 0, column: 7 } },
  9:  { label: 'Screen',                color: '#e0b341', button: { page: 1, row: 1, column: 0 } },
  10: { label: 'Close',                 color: '#d4537e', button: { page: 1, row: 1, column: 1 } },
};
const DEFAULTS = { companionIp: '127.0.0.1', companionPort: 8000 };
// ─────────────────────────────────────────────────────────

const SCENE_NUMS = Object.keys(SCENES).map(Number).sort((a, b) => a - b);
const CH = 'dalilk-presenter-v2';
const STORE_KEY = 'dalilk_show_v2';
const SET_KEY = 'dalilk_companion_v2';

const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

// ─── State ────────────────────────────────────────────────
let view = 'edit';                 // 'edit' | 'present'
let cur = 0;                       // the one slide index
let slideFiles = [];
let scenes = {};                   // { index: sceneNumber }
let notes = {};                    // { index: 'text' }
let liveScene = null;              // last fired (for HUD)
let hold = false;                  // Hold = pause auto-switching (emergency latch)
let undoStack = [];
let audienceWin = null;
let showStart = null, timerInt = null;
const bus = new BroadcastChannel(CH);

// ════════════════════════════════════════════════════════════
//  Settings + Companion link
// ════════════════════════════════════════════════════════════
function getSettings() {
  try { const s = JSON.parse(localStorage.getItem(SET_KEY)); if (s?.companionIp) return s; } catch {}
  return { ...DEFAULTS };
}
function saveSettings(s) { localStorage.setItem(SET_KEY, JSON.stringify(s)); }

function setConn(state) {           // 'idle' | 'ok' | 'bad'
  document.body.dataset.conn = state;
  const txt = state === 'ok' ? 'Reachable' : state === 'bad' ? 'Not connected' : 'Not tested';
  $('#conn-text').textContent = txt;
}

// no-cors = fire-and-forget. Resolves once the request leaves this machine,
// rejects on a refused connection. It does NOT confirm the RØDECaster cut —
// the per-scene Test (you, watching the program monitor) is the real proof.
function fireScene(n) {
  const s = SCENES[n];
  if (!s) return;
  const { page, row, column } = s.button;
  const { companionIp, companionPort } = getSettings();
  const url = `http://${companionIp}:${companionPort}/api/location/${page}/${row}/${column}/press`;
  liveScene = n;
  paintOnAir();
  fetch(url, { method: 'POST', mode: 'no-cors' })
    .then(() => setConn('ok'))
    .catch(() => setConn('bad'));
}

// ════════════════════════════════════════════════════════════
//  Persistence — one show file: { version, scenes, notes }
// ════════════════════════════════════════════════════════════
function saveShow({ broadcast = true } = {}) {
  localStorage.setItem(STORE_KEY, JSON.stringify({ version: 2, scenes, notes }));
  // Push to any other operator window (edit on the laptop, console on the
  // second screen) so notes + assignments stay identical everywhere, live.
  if (broadcast) bus.postMessage({ t: 'show', scenes, notes });
}
async function loadShow() {
  let data = null, fromStore = false;
  try { data = JSON.parse(localStorage.getItem(STORE_KEY)); fromStore = !!data; } catch {}
  if (!data) {
    // First run: seed from a show.json shipped beside the slides, if present.
    try { data = await (await fetch('slides/show.json', { cache: 'no-store' })).json(); } catch {}
  }
  applyShow(data || {});
  if (!fromStore) saveShow({ broadcast: false });  // persist the seed for other windows
}
function applyShow(data) {
  // Accept new {scenes,notes} and legacy flat { index: sceneNumber } maps.
  if (data.scenes || data.notes) { scenes = data.scenes || {}; notes = data.notes || {}; }
  else { scenes = data || {}; notes = {}; }
}
function exportShow() {
  const blob = new Blob([JSON.stringify({ version: 2, scenes, notes }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'show.json'; a.click();
  URL.revokeObjectURL(a.href);
}
function importShow(text) {
  try {
    const data = JSON.parse(text);
    if (typeof data !== 'object' || data === null) throw 0;
    applyShow(data); saveShow(); renderAll(); toast('Show imported');
  } catch { toast('Import failed — not a valid show file', 'error'); }
}

// ════════════════════════════════════════════════════════════
//  Slides
// ════════════════════════════════════════════════════════════
async function loadSlides() {
  try { slideFiles = await (await fetch('slides/manifest.json', { cache: 'no-store' })).json(); }
  catch { slideFiles = []; }
}
const slideSrc = i => slideFiles[i] ? `slides/${slideFiles[i]}` : '';

// ════════════════════════════════════════════════════════════
//  Navigation core — the single owner of the index
// ════════════════════════════════════════════════════════════
function goto(index, { fire = true } = {}) {
  const next = Math.max(0, Math.min(index, slideFiles.length - 1));
  cur = next;
  if (view === 'present') {
    bus.postMessage({ t: 'goto', index: cur });
    const sc = scenes[cur];
    // Hold pauses auto-switching: the slide advances but the scene stays put.
    if (fire && !hold && sc != null) fireScene(sc);   // unassigned → hold current scene
  }
  renderCurrent();
}
function step(dir) { goto(cur + dir); }

// ════════════════════════════════════════════════════════════
//  Assigning + notes (edit)
// ════════════════════════════════════════════════════════════
function assignScene(n) {
  undoStack.push({ i: cur, prev: scenes[cur] });
  scenes[cur] = n; saveShow();
  fireScene(n);                              // see it confirm on the program monitor
  toast(`Slide ${cur + 1} → ${SCENES[n].label}`);
  renderCurrent(); renderStrips();
}
function unassignScene() {
  if (scenes[cur] == null) return;
  undoStack.push({ i: cur, prev: scenes[cur] });
  delete scenes[cur]; saveShow();
  toast(`Slide ${cur + 1} cleared`);
  renderCurrent(); renderStrips();
}
function undo() {
  const last = undoStack.pop(); if (!last) return;
  if (last.prev == null) delete scenes[last.i]; else scenes[last.i] = last.prev;
  saveShow(); renderCurrent(); renderStrips(); toast('Undone');
}
let notesTimer;
function onNotesInput(e) {
  notes[cur] = e.target.value;
  clearTimeout(notesTimer);
  $('#notes-saved').textContent = 'Saving…';
  notesTimer = setTimeout(() => { saveShow(); $('#notes-saved').textContent = 'Saved'; renderStrips(); }, 400);
}

// ════════════════════════════════════════════════════════════
//  Rendering
// ════════════════════════════════════════════════════════════
function chip(el, n, emptyLabel = 'No scene') {
  if (n != null && SCENES[n]) {
    el.textContent = SCENES[n].label;
    el.dataset.empty = 'false';
    el.style.setProperty('--c', SCENES[n].color);
  } else {
    el.textContent = emptyLabel;
    el.dataset.empty = 'true';
    el.style.removeProperty('--c');
  }
}

function renderCurrent() {
  const total = slideFiles.length || 1;
  // EDIT
  $('#edit-preview').src = slideSrc(cur);
  $('#edit-slideno').textContent = `Slide ${cur + 1} / ${total}`;
  $('#palette-slideno').textContent = `slide ${cur + 1}`;
  chip($('#edit-scenechip'), scenes[cur]);
  const ni = $('#notes-input');
  if (document.activeElement !== ni) ni.value = notes[cur] || '';  // don't clobber active typing
  $('#notes-saved').textContent = 'Saved automatically';
  $$('#palette-list .scene').forEach(b =>
    b.classList.toggle('is-on', Number(b.dataset.n) === scenes[cur]));

  // CONSOLE
  $('#cc-img').src = slideSrc(cur);
  $('#cc-counter').textContent = `${cur + 1} / ${total}`;
  chip($('#cc-scene'), liveScene, '— none —');
  const nextI = cur + 1;
  const hasNext = nextI < slideFiles.length;
  $('#cc-next').style.visibility = hasNext ? 'visible' : 'hidden';
  $('#cc-next-end').hidden = hasNext;
  if (hasNext) { $('#cc-next').src = slideSrc(nextI); chip($('#cc-next-scene'), scenes[nextI], '—'); }
  const note = notes[cur];
  const body = $('#cc-notes');
  body.textContent = note || '';
  body.classList.toggle('empty', !note);
  if (!note) body.textContent = 'No notes for this slide.';

  highlightStrips();
}
function paintOnAir() { chip($('#cc-scene'), liveScene, '— none —'); }

function buildPalette() {
  const list = $('#palette-list');
  const ov = $('#override');
  const tg = $('#test-grid');
  list.innerHTML = ov.innerHTML = tg.innerHTML = '';
  for (const n of SCENE_NUMS) {
    const s = SCENES[n];
    const hotkey = n <= 9 ? n : null;          // slots 1–9 have a keyboard shortcut; higher are click-only
    const kbd = hotkey != null ? `<span class="kbd">${hotkey}</span>` : '';
    // palette (edit)
    const b = document.createElement('button');
    b.className = 'scene'; b.dataset.n = n; b.style.setProperty('--c', s.color);
    b.innerHTML = `<span class="sw"></span><span class="nm">${s.label}</span>
      <span class="on">●&nbsp;assigned</span>${kbd}`;
    b.onclick = () => { assignScene(n); b.blur(); };  // drop focus so the ring doesn't linger after you advance
    list.appendChild(b);
    // override (console)
    const o = document.createElement('button');
    o.className = 'ov-btn'; o.style.setProperty('--c', s.color);
    o.innerHTML = `${kbd}<span class="sw"></span>${s.label}`;
    o.title = hotkey != null
      ? `Cut to ${s.label} now (key ${hotkey}). The mapped scene returns on the next slide.`
      : `Cut to ${s.label} now. The mapped scene returns on the next slide.`;
    o.onclick = () => { fireScene(n); o.blur(); };
    ov.appendChild(o);
    // test (settings)
    const t = document.createElement('button');
    t.className = 'btn test'; t.style.setProperty('--c', s.color);
    t.innerHTML = `<span class="sw"></span>Test ${n} · ${s.label}`;
    t.onclick = () => fireScene(n);
    tg.appendChild(t);
  }
}

function renderStrips() {
  for (const id of ['#filmstrip', '#console-strip']) {
    const strip = $(id);
    strip.innerHTML = '';
    slideFiles.forEach((f, i) => {
      const cell = document.createElement('button');
      cell.className = 'thumb'; cell.dataset.i = i;
      const sc = scenes[i];
      const c = sc != null && SCENES[sc] ? SCENES[sc].color : '';
      const hasNote = !!(notes[i] && notes[i].trim());
      cell.innerHTML = `
        <span class="thumb-img"><img src="slides/${f}" alt="" loading="lazy"></span>
        <span class="thumb-bar" style="${c ? `background:${c}` : ''}"></span>
        <span class="thumb-no">${i + 1}</span>
        ${hasNote ? '<span class="thumb-note" title="Has notes">✎</span>' : ''}`;
      cell.onclick = () => { goto(i); cell.blur(); };
      strip.appendChild(cell);
    });
  }
  highlightStrips();
}
function highlightStrips() {
  $$('.thumb').forEach(t => {
    const on = Number(t.dataset.i) === cur;
    t.classList.toggle('is-cur', on);
    if (on) t.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  });
}
function renderAll() { buildPaletteOnce(); renderStrips(); renderCurrent(); }
let _paletteBuilt = false;
function buildPaletteOnce() { if (!_paletteBuilt) { buildPalette(); _paletteBuilt = true; } }

// ════════════════════════════════════════════════════════════
//  Live show: views, audience window, timer
// ════════════════════════════════════════════════════════════
function setView(v) {
  view = v;
  document.body.classList.toggle('view-edit', v === 'edit');
  document.body.classList.toggle('view-present', v === 'present');
  $('#edit-view').hidden = v !== 'edit';
  $('#console-view').hidden = v !== 'present';
  $('#tab-edit').classList.toggle('is-active', v === 'edit');
  $('#tab-present').classList.toggle('is-active', v === 'present');
  $('#btn-golive').hidden = v === 'present';
  $('#btn-end').hidden = v !== 'present';
  $('#topclock').hidden = v !== 'present';
}

function goLive() {
  setView('present');
  audienceWin = window.open('audience.html', 'dalilk_audience',
    'width=1280,height=720');
  if (!audienceWin) toast('Audience window was blocked — allow pop-ups for this page', 'error');
  startTimer();
  // push current slide + fire its scene
  goto(cur);
  toast('Live — drag the audience window to your output screen');
}
function endShow() {
  bus.postMessage({ t: 'bye' });
  try { audienceWin?.close(); } catch {}
  audienceWin = null;
  stopTimer();
  liveScene = null;
  hold = false;
  document.body.classList.remove('is-hold');
  $('#btn-hold').classList.remove('is-on');
  $('#btn-hold').setAttribute('aria-pressed', 'false');
  $('.hold-txt', $('#btn-hold')).textContent = 'Hold';
  setView('edit');
  renderCurrent();
}

function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else document.documentElement.requestFullscreen().catch(() => {});
}

function setHold(on) {
  if (view !== 'present') return;
  hold = on;
  document.body.classList.toggle('is-hold', hold);
  const b = $('#btn-hold');
  b.classList.toggle('is-on', hold);
  b.setAttribute('aria-pressed', String(hold));
  $('.hold-txt', b).textContent = hold ? 'Holding' : 'Hold';
  if (hold) {
    toast('Hold on — auto-switch paused. Cut manually with 1–7.');
  } else {
    const sc = scenes[cur];
    if (sc != null) fireScene(sc);   // rejoin the deck: fire this slide's scene
    toast('Auto-switch resumed');
  }
}
function toggleHold() { setHold(!hold); }

function fmt(ms) {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
  const p = n => String(n).padStart(2, '0');
  return h ? `${h}:${p(m)}:${p(ss)}` : `${p(m)}:${p(ss)}`;
}
function tick() {
  const t = fmt(Date.now() - showStart);
  $('#cc-clock').textContent = t;
  $('#topclock').textContent = t;
}
function startTimer() { showStart = Date.now(); tick(); clearInterval(timerInt); timerInt = setInterval(tick, 500); }
function stopTimer() { clearInterval(timerInt); }
function resetTimer() { showStart = Date.now(); tick(); toast('Timer reset'); }

// ════════════════════════════════════════════════════════════
//  Bus: messages from the audience window
// ════════════════════════════════════════════════════════════
bus.onmessage = (e) => {
  const m = e.data || {};
  if (m.t === 'nav' && view === 'present') step(m.dir);          // clicker forwarded
  else if (m.t === 'hello' && view === 'present') bus.postMessage({ t: 'goto', index: cur });
  else if (m.t === 'show') {                                     // another operator window edited
    applyShow({ scenes: m.scenes, notes: m.notes });
    renderAll();
  }
};

// ════════════════════════════════════════════════════════════
//  Toasts
// ════════════════════════════════════════════════════════════
function toast(msg, kind = '') {
  const t = document.createElement('div');
  t.className = 'toast' + (kind ? ' ' + kind : '');
  t.textContent = msg;
  $('#toasts').appendChild(t);
  requestAnimationFrame(() => t.classList.add('in'));
  setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 260); }, 2400);
}

// ════════════════════════════════════════════════════════════
//  Settings sheet
// ════════════════════════════════════════════════════════════
function openSettings() {
  const s = getSettings();
  $('#set-ip').value = s.companionIp;
  $('#set-port').value = s.companionPort;
  $('#settings').hidden = false;
}
function closeSettings() { $('#settings').hidden = true; }
function commitSettings() {
  saveSettings({
    companionIp: $('#set-ip').value.trim() || DEFAULTS.companionIp,
    companionPort: Number($('#set-port').value) || DEFAULTS.companionPort,
  });
}

// ════════════════════════════════════════════════════════════
//  Keyboard
// ════════════════════════════════════════════════════════════
function onKey(e) {
  if (e.target.matches('input, textarea')) {
    if (e.key === 'Escape') e.target.blur();
    return;
  }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
    if (view === 'edit') { e.preventDefault(); undo(); } return;
  }
  if (e.key === 'Escape' && !$('#settings').hidden) { closeSettings(); return; }
  if (e.key === 'f' || e.key === 'F') { toggleFullscreen(); return; }
  if ((e.key === 'h' || e.key === 'H') && view === 'present') { toggleHold(); return; }

  if (['ArrowRight','PageDown','ArrowDown',' '].includes(e.key)) { e.preventDefault(); step(1); return; }
  if (['ArrowLeft','PageUp','ArrowUp','Backspace'].includes(e.key)) { e.preventDefault(); step(-1); return; }

  const n = Number(e.key);
  // Keys 1–9 map to those scene slots; slot 10 (and up) is click-only.
  if (n >= 1 && n <= 9 && SCENES[n]) {
    if (view === 'present') fireScene(n);     // manual override
    else assignScene(n);                       // quick-assign while teaching
  }
}

// ════════════════════════════════════════════════════════════
//  Boot
// ════════════════════════════════════════════════════════════
async function boot() {
  await loadSlides();
  await loadShow();
  renderAll();
  setConn('idle');

  $('#tab-edit').onclick     = () => { if (view === 'present') endShow(); };
  $('#tab-present').onclick  = () => { if (view === 'edit') goLive(); };
  $('#btn-golive').onclick   = goLive;
  $('#btn-end').onclick      = endShow;
  $('#btn-hold').onclick     = () => { toggleHold(); $('#btn-hold').blur(); };
  $('#btn-unassign').onclick = unassignScene;
  $('#notes-input').oninput  = onNotesInput;
  $('#timer-block').onclick  = resetTimer;

  $('#btn-fs').onclick = toggleFullscreen;
  document.addEventListener('fullscreenchange',
    () => document.body.classList.toggle('is-fs', !!document.fullscreenElement));
  $('#btn-settings').onclick   = openSettings;
  $('#settings-close').onclick = closeSettings;
  $('#settings').onclick = e => { if (e.target.id === 'settings') closeSettings(); };
  $('#set-ip').onchange   = commitSettings;
  $('#set-port').onchange = commitSettings;
  $('#btn-export').onclick = exportShow;
  $('#btn-clear').onclick  = () => {
    if (confirm('Clear all scene assignments and notes?')) {
      scenes = {}; notes = {}; saveShow(); renderAll(); toast('Cleared');
    }
  };
  $('#import-file').onchange = e => {
    const f = e.target.files[0]; if (!f) return;
    const r = new FileReader(); r.onload = () => importShow(r.result);
    r.readAsText(f); e.target.value = '';
  };

  document.addEventListener('keydown', onKey);
  window.addEventListener('beforeunload', () => { try { audienceWin?.close(); } catch {} });

  // Preview the console layout without going live (no audience window, no
  // scene fired): open index.html?preview=console
  const pv = new URLSearchParams(location.search);
  if (pv.get('preview') === 'console') {
    setView('present'); liveScene = scenes[cur] ?? null; startTimer(); renderCurrent();
    if (pv.get('hold')) setHold(true);
  }
}
boot();
