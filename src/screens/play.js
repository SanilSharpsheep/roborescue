import { art, esc } from '../ui/util.js';
import { GEAR } from '../ui/icons.js';
import { settings } from '../state.js';
import { missionById } from '../data/missions.js';
import { MOVES, SENSORS, NEUTRAL_BOT, partById } from '../game/parts.js';
import { defOf } from '../game/registry.js';
import { session } from '../game/session.js';
import { go } from '../router.js';
import { current, finishRun, trailOf } from '../state.js';
import { topbar } from '../ui/topbar.js';
import { sayBtn } from '../ui/speak.js';
import { sounds } from '../ui/sound.js';
import { createGame, step, ping, nextStep, needsHint } from '../game/engine.js';
import { paint, camera } from '../game/paint.js';
import { sheet } from '../game/robot.js';

const load = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
const KEYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1] };

export function play({ id }) {
  const m = missionById(id); let b = session.build;
  if (!b || session.missionId !== id) return { title: 'Play', html: '<div class="screen center-screen"><a class="btn blue" href="#/missions">Pick a mission</a></div>' };
  if (session.recorded === b) session.build = b = { ...b }; // browser Back starts a new run, and a new run counts
  const def = defOf(id), out = def.evaluate(b);
  const mv = partById(MOVES, b.move);
  const rules = def.rules.filter((r) => !r.available || r.available(b)).map((r) => ({ when: r.ifText(b), then: r.fixedThen || r.options.find((o) => o.id === b[r.key]).label }));
  return {
    title: 'Test your bot',
    html: `<div class="screen playscreen">
      <div class="playmain">${topbar({ back: `#/missions/${m.world}`, backLabel: 'Leave mission', title: 'Mission: ' + m.title, h1: false, profile: false })}
        <div class="stage card"><p id="loading" class="loadmsg" role="status">Getting your mission ready&hellip;</p>
          <canvas id="cv" role="img" aria-label="${esc(m.title)}. Steer your robot with the arrow keys, or press Help me to let it drive itself."></canvas><canvas id="fx" aria-hidden="true"></canvas>
          <p id="coach" class="coach${def.lowText ? ' low' : ''}" role="status" hidden></p>
          <p id="sparks" class="sparkcount" hidden>${GEAR}<b>0</b><span class="sr"> gears collected</span></p>
          <button type="button" class="helpdrive" id="auto" aria-pressed="false" hidden>HELP ME</button>
          <button type="button" class="sensebtn" id="sense" hidden></button>
          <div id="banner" class="banner" role="status" hidden></div></div></div>
      <aside class="playside">
        <div class="card pad rulescard"><p class="eyebrow">Your bot's rules</p>
          <ol class="rulelist">${rules.map((r) => `<li><b class="kw">IF</b> ${esc(r.when)} <b class="kw">THEN</b> ${esc(r.then)}</li>`).join('')}</ol></div>
        <div class="card pad meters"><div class="meter"><span>Energy</span><div class="bar"><i id="e" style="width:100%"></i></div><b id="et">5 of 5</b></div>
          <div class="meter"><span>Safety</span><div class="bar"><i id="s" style="width:100%;background:linear-gradient(180deg,#6cb8ff,#237be5)"></i></div><b id="st">5 of 5</b></div>
          <div class="meter"><span>Mission progress</span><div class="bar"><i id="p" style="width:0;background:linear-gradient(180deg,#ffe066,#f2ae0e)"></i></div><b id="pt">0%</b></div></div>
        <div class="card pad wincard" id="wincard" hidden><p class="eyebrow">Mission complete!</p><h2>Nice work, ${esc(current().name)}!</h2>
          <p class="sm">${esc(def.quizTip)}</p>${sayBtn('data-say-sel=".wincard h2, .wincard .sm"')}<button class="btn blue" id="cont" aria-describedby="banner">CONTINUE</button></div>
        <div class="card pad hintcard" id="hintcard" hidden>
          <div class="hintguide"><img src="${art('mascot/think.webp')}" alt=""><div><p class="eyebrow">Hint</p><h2 id="hh"></h2><p id="hq" class="hq"></p></div></div>${sayBtn('data-say-sel="#hh, #hq"')}
          <p class="eyebrow" style="margin-top:.8rem">Your build</p>
          <div class="buildpics">${mv ? `<span><img src="${art(mv.img)}" alt="">${esc(mv.name)}</span>` : ''}${b.sense.map((sid) => { const s = partById(SENSORS, sid); return s ? `<span><img src="${art(s.img)}" alt="">${esc(s.name)}</span>` : `<span>${esc(sid)}</span>`; }).join('')}<span class="rulechip">${rules.length} rule${rules.length > 1 ? 's' : ''}</span></div>
          <p class="sm dim">Your choices are saved. Change one and try again.</p>
          <div class="hintbtns"><a class="btn blue small" id="change" aria-describedby="banner" href="#/build/${id}">CHANGE PARTS</a></div></div>
      </aside></div>`,
    mount(root) { run(root.firstElementChild, id, b, out, def); },
  };
}

async function run(screen, id, b, out, def) {
  const $ = (s) => screen.querySelector(s);
  const cv = $('#cv'), stage = $('.stage'), ctx = cv.getContext('2d');
  // Same robot the kid built: the picture for the chosen movement part, with the sensor on its socket.
  const mv = partById(MOVES, b.move), art3 = (mv && mv.bot ? mv.bot : NEUTRAL_BOT);
  const names = [def.scene, ...(def.images || [])].filter(Boolean);
  const loaded = Promise.all([load(art(art3.img)), load(art(art3.img.replace('.webp', '-stuck.webp'))), ...names.map((n) => load(art(n)))]);
  const reduce = settings().reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const g = createGame(def, b, out, { reduce, trail: trailOf(current()) });
  const scan = partById(SENSORS, g.scan), sensorImg = scan ? await load(art(scan.img)) : null;
  const [sprite, stuckImg, ...rest] = await loaded;
  if (!screen.isConnected) return; // the player left while the pictures were loading
  const pics = Object.fromEntries(names.map((n, i) => [n, rest[i]]));
  const look = { move: b.move, pic: sheet(sprite), stuckPic: sheet(stuckImg || sprite), sensor: sensorImg, sensorId: g.scan, socket: art3.socket };
  if (import.meta.env.DEV) window.__game = g;

  const off = new AbortController(), on = (el, type, fn, opt = {}) => el.addEventListener(type, fn, { ...opt, signal: off.signal });
  let dpr = 1, finished = false;
  const fit = () => { dpr = Math.min(2, devicePixelRatio || 1); const r = stage.getBoundingClientRect(); cv.width = Math.max(200, r.width * dpr); cv.height = Math.max(150, r.height * dpr); };
  $('#loading').remove(); fit();
  const watch = new ResizeObserver(fit); watch.observe(stage);

  // ----- steering: drag or tap the picture, or use the arrow keys (or W A S D) -----
  const paused = () => document.hidden || !!screen.querySelector('.leavewrap');
  const drive = () => { if (g.auto) setAuto(false); };
  let finger = null;
  const aim = () => { if (!finger) return; const r = cv.getBoundingClientRect(), c = camera(g, cv.width, cv.height, dpr); g.target = { x: c.x + (finger.x - r.left) * dpr / c.s, y: c.y + (finger.y - r.top) * dpr / c.s }; };
  on(cv, 'pointerdown', (e) => { if (finger || g.status !== 'play') return; finger = { id: e.pointerId, x: e.clientX, y: e.clientY }; g.held = true; try { cv.setPointerCapture(e.pointerId); } catch { /* not every device can */ } drive(); aim(); });
  on(cv, 'pointermove', (e) => { if (finger && e.pointerId === finger.id) { finger.x = e.clientX; finger.y = e.clientY; } });
  const lift = (e) => { if (finger && e.pointerId === finger.id) { finger = null; g.held = false; } };
  on(cv, 'pointerup', lift); on(cv, 'pointercancel', lift); on(cv, 'lostpointercapture', lift);
  const down = new Set();
  const turn = () => { g.dir = { x: 0, y: 0 }; down.forEach((k) => { g.dir.x += KEYS[k][0]; g.dir.y += KEYS[k][1]; }); };
  const keyOf = (e) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
  on(window, 'keydown', (e) => {
    if (finished || paused() || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = keyOf(e);
    if (KEYS[k]) { e.preventDefault(); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); /* so space scans again after a button was used */ down.add(k); drive(); turn(); }
    else if (k === ' ' && !e.target.closest('button')) { e.preventDefault(); if (!e.repeat) ping(g); }
  });
  on(window, 'keyup', (e) => { if (down.delete(keyOf(e))) turn(); });
  on(window, 'blur', () => { down.clear(); turn(); });

  const senseBtn = $('#sense'), autoBtn = $('#auto'), coach = $('#coach');
  senseBtn.innerHTML = `<img src="${art(scan.img)}" alt=""><b>${esc(scan.name.toUpperCase())}</b>`; senseBtn.setAttribute('aria-label', `Use the ${scan.name} sensor`);
  // Acts as soon as a finger lands. Waiting for a click would miss it while another finger is steering.
  const press = (el, fn) => {
    let last = -1e9; const lifted = () => { last = performance.now(); };
    on(el, 'pointerdown', (e) => { if (e.button) return; last = Infinity; fn(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => on(el, n, lifted));
    on(el, 'click', () => { if (performance.now() - last > 700) fn(); }); // keyboard and screen readers; a click that belongs to a press was already handled
  };
  press(senseBtn, () => ping(g));
  function setAuto(v) { g.auto = v; if (!v) g.patience = Math.max(g.patience, g.t + 14); g.target = null; autoBtn.setAttribute('aria-pressed', v); autoBtn.textContent = v ? "I'LL DRIVE" : 'HELP ME'; }
  press(autoBtn, () => setAuto(!g.auto));
  [senseBtn, autoBtn, coach, $('#sparks')].forEach((el) => { el.hidden = false; });

  let leaveKey = null;
  const closeLeave = () => { const w = screen.querySelector('.leavewrap'); if (w) w.remove(); leaveKey = null; [...screen.children].forEach((x) => { x.inert = false; }); };
  on(window, 'keydown', (e) => { if (leaveKey) leaveKey(e); });
  // Leaving in the middle of a run asks first, so one accidental tap does not lose it. The game waits meanwhile.
  screen.querySelectorAll('.topbar a').forEach((leave) => on(leave, 'click', (ev) => {
    if (finished) return;
    ev.preventDefault(); if (screen.querySelector('.leavewrap')) return;
    const w = document.createElement('div'); w.className = 'leavewrap';
    w.innerHTML = '<div class="leavebox" role="dialog" aria-modal="true" aria-labelledby="lvt"><h2 id="lvt">Leave the mission?</h2><p>Your bot is still testing. If you leave, the test stops.</p><div class="row"><button type="button" class="btn blue" id="stay">Stay</button><button type="button" class="btn ghost" id="lv">Leave</button></div></div>';
    [...screen.children].forEach((x) => { x.inert = true; }); // keyboard focus stays in the question
    screen.appendChild(w); down.clear(); turn();
    const stay = () => { closeLeave(); leave.focus(); };
    w.querySelector('#stay').focus(); w.querySelector('#stay').onclick = stay;
    leaveKey = (e) => { if (e.key === 'Escape') stay(); };
    w.querySelector('#lv').onclick = () => go(leave.getAttribute('href').slice(1));
  }));

  // ----- the panel beside the picture -----
  const shown = {};
  const put = (key, value, fn) => { if (shown[key] !== value) { shown[key] = value; fn(value); } };
  const lines = [...screen.querySelectorAll('.rulelist li')];
  const panel = () => {
    const p = out.ok ? g.progress : Math.min(out.progress / 100, g.progress);
    const used = (end) => 5 - (5 - end) * (g.status === 'over' ? 1 : p);
    put('p', Math.round(p * 100), (v) => { $('#p').style.width = v + '%'; $('#pt').textContent = v + '%'; });
    put('e', Math.round(used(out.energy) * 10), (v) => { $('#e').style.width = v * 2 + '%'; $('#et').textContent = `${Math.round(v / 10)} of 5`; });
    put('s', Math.round(used(out.safety) * 10), (v) => { $('#s').style.width = v * 2 + '%'; $('#st').textContent = `${Math.round(v / 10)} of 5`; });
    put('say', g.say, (v) => { coach.textContent = v; });
    put('rule', g.rule, (v) => lines.forEach((l, i) => l.classList.toggle('lit', i === v)));
    put('got', g.got, (v) => { $('#sparks b').textContent = `${v} of ${g.sparks.length}`; });
    const n = needsHint(g) && nextStep(g);
    put('nudge', !!(n && n.ping && Math.hypot(n.x - g.bot.x, n.y - g.bot.y) <= (n.within || 60)), (v) => senseBtn.classList.toggle('nudge', v));
    put('rest', g.rest > 0 || g.lock, (v) => senseBtn.classList.toggle('rest', v));
    put('helped', g.auto, (v) => { if (v) { autoBtn.setAttribute('aria-pressed', 'true'); autoBtn.textContent = "I'LL DRIVE"; } });
  };

  let last = performance.now();
  (function frame(now) {
    if (!cv.isConnected) { off.abort(); watch.disconnect(); return; }
    const dt = Math.max(0, (now - last) / 1000); last = now;
    if (!paused()) { aim(); step(g, dt); }
    g.sounds.splice(0).forEach((n) => sounds[n] && sounds[n]());
    paint(ctx, g, look, pics, dpr); panel();
    if (g.status === 'over' && !finished) { finished = true; done(); }
    requestAnimationFrame(frame);
  })(last);

  function done() {
    closeLeave();
    [senseBtn, autoBtn, coach].forEach((el) => { el.hidden = true; });
    screen.classList.add('over');
    const bn = $('#banner'); bn.hidden = false;
    finishRun(current(), id, b, { ...out, time: Math.round(g.t), sparks: g.got });
    if (out.ok) {
      bn.textContent = def.winBanner; bn.className = 'banner good'; sounds.success();
      $('#wincard').hidden = false; $('#cont').onclick = () => go('/quiz/' + id); $('#cont').focus({ preventScroll: true });
      if (!reduce) confetti(screen.querySelector('#fx'));
    } else {
      bn.textContent = out.why; bn.className = 'banner bad'; sounds.fail();
      $('#hh').textContent = out.hint; $('#hq').textContent = out.question; $('#hintcard').hidden = false;
      $('#change').onclick = () => { session.retry = true; };
      $('#change').focus({ preventScroll: true });
    }
  }
}

// A short burst of confetti on the win. Stops by itself after about 3 seconds.
function confetti(cv) {
  const r = cv.parentElement.getBoundingClientRect(), d = devicePixelRatio || 1;
  cv.width = r.width * d; cv.height = r.height * d;
  const c = cv.getContext('2d'), colors = ['#ffc928', '#f15b49', '#5ebc2e', '#237be5', '#8b5ca9', '#fff'];
  const bits = Array.from({ length: 90 }, () => ({ x: cv.width * (.2 + Math.random() * .6), y: -Math.random() * cv.height * .4, vx: (Math.random() - .5) * 4 * d, vy: (2 + Math.random() * 4) * d, s: (6 + Math.random() * 8) * d, rot: Math.random() * 6, vr: (Math.random() - .5) * .3, col: colors[(Math.random() * colors.length) | 0] }));
  const t0 = performance.now();
  (function tick(now) {
    if (!cv.isConnected) return;
    const k = (now - t0) / 3000; c.clearRect(0, 0, cv.width, cv.height);
    if (k >= 1) return;
    c.globalAlpha = Math.max(0, Math.min(1, 2.5 * (1 - k)));
    bits.forEach((b) => { b.x += b.vx; b.y += b.vy; b.rot += b.vr; c.save(); c.translate(b.x, b.y); c.rotate(b.rot); c.fillStyle = b.col; c.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2); c.restore(); });
    requestAnimationFrame(tick);
  })(t0);
}
