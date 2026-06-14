/* ════════════════════════════════════════════════════════════════════
   Audience window — a pure follower.
   It owns nothing: it displays whatever slide index the presenter console
   broadcasts, and forwards clicker keys back so navigation works no matter
   which window has focus. No counting, no scene logic → it cannot drift.
   ════════════════════════════════════════════════════════════════════ */
const CH = 'dalilk-presenter-v2';
const bus = new BroadcastChannel(CH);

let slideFiles = [];
const aud   = document.getElementById('aud');
const img   = document.getElementById('aud-img');
const wait  = document.getElementById('wait');
const nudge = document.getElementById('fsnudge');

async function loadManifest() {
  try { slideFiles = await (await fetch('slides/manifest.json', { cache: 'no-store' })).json(); }
  catch { slideFiles = []; }
}

function show(index) {
  const file = slideFiles[index];
  if (!file) return;
  // swap with a quick crossfade by re-triggering the animation
  img.style.animation = 'none';
  img.src = `slides/${file}`;
  void img.offsetWidth;
  img.style.animation = '';
  aud.hidden = false;
  wait.style.display = 'none';
}

bus.onmessage = (e) => {
  const m = e.data || {};
  if (m.t === 'goto') show(m.index);
  else if (m.t === 'bye') window.close();
};

// Forward clicker / keyboard nav to the console (the owner).
addEventListener('keydown', (e) => {
  const k = e.key;
  if (k === 'f' || k === 'F') { toggleFullscreen(); return; }
  if (['ArrowRight','PageDown','ArrowDown',' ','Enter'].includes(k)) { bus.postMessage({ t:'nav', dir:+1 }); e.preventDefault(); }
  else if (['ArrowLeft','PageUp','ArrowUp','Backspace'].includes(k))  { bus.postMessage({ t:'nav', dir:-1 }); e.preventDefault(); }
});

function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen().catch(()=>{});
  else document.documentElement.requestFullscreen().catch(()=>{});
}

// Cursor + nudge management: hide cursor when idle, reveal briefly on move.
let cursorTimer;
addEventListener('mousemove', () => {
  document.body.classList.add('show-cursor');
  nudge.classList.remove('hide');
  clearTimeout(cursorTimer);
  cursorTimer = setTimeout(() => {
    document.body.classList.remove('show-cursor');
    nudge.classList.add('hide');
  }, 2600);
});
addEventListener('click', () => { /* user gesture lets F-key fullscreen work */ });
addEventListener('fullscreenchange', () => { if (document.fullscreenElement) nudge.classList.add('hide'); });

// Tell the console we're ready, so it pushes the current slide immediately.
(async () => {
  await loadManifest();
  bus.postMessage({ t: 'hello' });
})();

// If the console window goes away, the user just closes this one.
addEventListener('beforeunload', () => bus.postMessage({ t: 'audience-closing' }));
