// The playable part of a mission. No screens and no drawing in here, so tests can play every robot.
// The build decides what happens (see each mission's `evaluate`): steering well cannot save a wrong part,
// and steering badly cannot spoil a right one. The kid drives, scans and explores; the IF/THEN rules act.
import { dist } from './network.js';
import { sensorJobs } from './common.js';

export const VIEW = { w: 1600, h: 900 }; // one screen of a mission, in world units
const SPEED = { fins: 480, octo: 400, gecko: 340, worm: 330, treads: 320, legs: 300 };
const GRIP = { fins: 3.2, octo: 3.4, gecko: 10, worm: 7, treads: 8, legs: 5 }; // low = glides, high = stops quickly
const PING_SPEED = 780, PING_RANGE = 620, PING_REST = 1;

// out = what evaluate() says about this robot. rand can be replaced to make a run repeatable.
export function createGame(def, b, out, { reduce = false, rand = Math.random, trail = 'bubbles' } = {}) {
  const jobs = sensorJobs(b.sense, def.finder, def.warner);
  const g = {
    def, b, out, reduce, rand, trail, jobs,
    scan: jobs.find || b.sense.find((s) => s !== jobs.warn) || b.sense[0], // the sensor the big button uses
    w: VIEW.w, h: VIEW.h, t: 0, status: 'play', timer: 0, progress: 0, patience: 14,
    bot: { x: 0, y: 0, vx: 0, vy: 0, size: 210, sink: 0, tilt: 0, squash: 0, drop: 0, walk: 0, speed: 1, stuck: false },
    dir: { x: 0, y: 0 }, target: null, auto: false, lock: false,
    say: '', rule: -1, sparks: [], got: 0,
    rings: [], bits: [], pops: [], sounds: [], shake: 0, rest: 0, pings: 0, gain: 0, trailT: 0,
  };
  Object.assign(g, def.level(g));
  g.sparks = g.sparks.map(([x, y]) => ({ x, y, got: false }));
  return g;
}

// ----- things a level can do -----
export const sfx = (g, name) => g.sounds.push(name);
export const tell = (g, text, rule = -1) => { g.say = text; g.rule = rule; };
export const gained = (g) => { g.gain = g.t; }; // something good happened, so no hint is needed yet
export const pop = (g, x, y, text, color = '#0f3675') => g.pops.push({ x, y, text, color, t: 0 });
export function burst(g, x, y, kind, n, power = 260) {
  const many = g.reduce ? Math.ceil(n / 4) : n;
  for (let i = 0; i < many; i++) {
    const a = g.rand() * Math.PI * 2, v = power * (.3 + g.rand() * .7);
    g.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (kind === 'drop' ? power * .6 : 0), kind, r: 5 + g.rand() * 9, t: 0, life: .6 + g.rand() * .7, hue: g.rand() * 360 });
  }
  if (g.bits.length > 170) g.bits.splice(0, g.bits.length - 170);
}
export const shake = (g, n) => { if (!g.reduce) g.shake = Math.max(g.shake, n); };
export const near = (g, p, r) => dist(g.bot, p) < r;
// Has a ring from this sensor passed over the point?
export const scanned = (g, p, sensor) => g.rings.some((r) => r.kind === sensor && r.r < PING_RANGE && Math.hypot(r.x - p.x, r.y - p.y) < r.r);
export function win(g, seconds = 2.6) { if (g.status !== 'play') return; g.status = 'winning'; g.timer = seconds; g.progress = 1; g.target = null; g.auto = false; g.rule = -1; }
export function fail(g, seconds = 2) { if (g.status !== 'play') return; g.status = 'failing'; g.timer = seconds; g.bot.stuck = true; g.target = null; g.auto = false; g.rule = -1; sfx(g, 'bump'); }

// ----- things the player can do -----
export function ping(g) {
  if (g.status !== 'play' || g.lock || g.rest > 0) return false;
  g.rest = PING_REST; g.pings++; g.rings.push({ x: g.bot.x, y: g.bot.y, r: 40, kind: g.scan, max: PING_RANGE });
  sfx(g, 'ping');
  if (g.onPing) g.onPing();
  return true;
}
// Where the pointer arrow should lead, and what Auto does next: { x, y } to go there, plus ping: true to scan from there.
export const nextStep = (g) => (g.status === 'play' && !g.lock ? g.goal() : null);
export const needsHint = (g) => g.status === 'play' && !g.lock && !g.auto && g.t - g.gain > 6;

function steer(g, dt) {
  const bot = g.bot, max = (SPEED[g.b.move] || 300) * bot.speed;
  let wx = g.dir.x, wy = g.dir.y; const len = Math.hypot(wx, wy);
  if (len) {
    wx /= len; wy /= len; g.target = null;
    if (g.net) { // look a little ahead, so the arrow keys slide the robot into an opening instead of against the wall next to it
      const p = { x: bot.x + wx * 130, y: bot.y + wy * 130 }; g.net.clamp(p);
      const q = g.net.route(bot, p);
      if ((q.x - bot.x) * wx + (q.y - bot.y) * wy >= -20) { p.x = q.x; p.y = q.y; } // around a corner, but never backwards
      const d = dist(bot, p);
      wx = d > 8 ? (p.x - bot.x) / d : 0; wy = d > 8 ? (p.y - bot.y) / d : 0;
    }
    wx *= max; wy *= max;
  }
  else if (g.target) {
    if (g.net) g.net.clamp(g.target); // a tap beside a path means the closest point on it
    const p = g.net ? g.net.route(bot, g.target) : g.target, d = dist(bot, p), last = p === g.target, v = Math.min(max, last ? d * 5 : max);
    if (d > 6) { wx = (p.x - bot.x) / d * v; wy = (p.y - bot.y) / d * v; }
    if (last && d < 12 && !g.held) g.target = null;
  }
  if (g.lock || g.status !== 'play') { wx = 0; wy = 0; }
  const k = 1 - Math.exp(-(GRIP[g.b.move] || 6) * dt);
  bot.vx += (wx - bot.vx) * k; bot.vy += (wy - bot.vy) * k;
  const ox = bot.x, oy = bot.y;
  bot.x += bot.vx * dt; bot.y += bot.vy * dt;
  if (g.net) g.net.clamp(bot); else g.keepIn(bot);
  // Walls take the speed away, so the robot does not keep pushing.
  if (dt > 0) { bot.vx = (bot.x - ox) / dt; bot.vy = (bot.y - oy) / dt; }
  const speed = Math.hypot(bot.vx, bot.vy);
  bot.walk += dt * (2 + speed / 45);
  bot.tilt += ((g.reduce ? 0 : bot.vx / 1500) - bot.tilt) * Math.min(1, dt * 7);
  g.trailT -= dt;
  if (speed > 90 && g.trailT <= 0 && !g.reduce) {
    g.trailT = .07;
    g.bits.push({ x: bot.x - bot.vx * .16 + (g.rand() - .5) * 50, y: bot.y - bot.vy * .16 + bot.size * .2 + (g.rand() - .5) * 40, vx: -bot.vx * .1, vy: -40 * g.rand(), kind: g.trail === 'bubbles' ? g.dust || 'bubble' : g.trail, r: 6 + g.rand() * 8, t: 0, life: .9, hue: (g.t * 220) % 360 });
  }
}

function tick(g, dt) {
  g.t += dt; g.rest = Math.max(0, g.rest - dt); g.shake = Math.max(0, g.shake - dt * 40);
  if (g.status === 'play') {
    // A robot that cannot do this mission carries on by itself after a while, so nobody waits for a run that cannot end.
    // It never takes over from a player who is steering.
    if (g.held || g.dir.x || g.dir.y) g.patience = Math.max(g.patience, g.t + 8);
    if (!g.out.ok && g.t > g.patience) g.auto = true;
    if (g.auto && !g.lock) {
      const n = g.goal();
      if (n) { if (n.ping && dist(g.bot, n) < (n.within || 60)) { g.target = null; ping(g); } else g.target = { x: n.x, y: n.y }; }
    }
  } else if (g.status !== 'over') { g.timer -= dt; if (g.timer <= 0) g.status = 'over'; }
  steer(g, dt);
  g.update(dt);
  for (const s of g.sparks) if (!s.got && g.status === 'play' && near(g, s, 95)) { s.got = true; g.got++; gained(g); sfx(g, 'spark'); burst(g, s.x, s.y, 'star', 10, 220); }
  g.rings.forEach((r) => {
    r.r += PING_SPEED * dt;
    if (r.r >= r.max && g.status === 'play' && r.kind !== (g.def.finder || 'echo')) (g.onNothing || wrongScan)(g);
  });
  g.rings = g.rings.filter((r) => r.r < r.max);
  g.bits.forEach((p) => { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - 1.6 * dt; p.vy = p.vy * (1 - 1.6 * dt) + (p.kind === 'drop' || p.kind === 'dust' ? 700 : p.kind === 'bubble' ? -120 : 0) * dt; });
  g.bits = g.bits.filter((p) => p.t < p.life);
  g.pops.forEach((p) => { p.t += dt; }); g.pops = g.pops.filter((p) => p.t < 1.8);
}
// Moves the game forward. Long gaps (a slow device, a hidden tab) are cut short instead of jumping ahead.
export function step(g, dt) {
  let left = Math.min(dt, .1);
  while (left > 0 && g.status !== 'over') { const d = Math.min(left, 1 / 60); tick(g, d); left -= d; }
}

// Shared by every mission: a robot whose sensor cannot find the target looks around twice, then is lost.
const NOTHING = { heat: 'Nothing warm here', water: 'It only feels how deep it is', gas: 'The air smells fine', echo: 'Everything sounds like a rock' };
export function wrongScan(g) {
  pop(g, g.bot.x, g.bot.y - 130, NOTHING[g.scan] || 'Nothing found');
  if (g.scans === undefined) g.scans = 0;
  g.scans++;
  if (g.scans >= 2) fail(g, 2.4);
}
