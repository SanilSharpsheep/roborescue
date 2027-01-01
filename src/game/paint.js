// Draws one frame of a mission: background, robot, effects and hints. Uses world units, then fits them to the stage.
import { drawRobot } from './robot.js';
import { nextStep, needsHint } from './engine.js';

const COLORS = { echo: '#7fe3ff', heat: '#ffab5e', water: '#8fd0ff', gas: '#b6f36b' };
const FONT = (px) => `800 ${px}px "Baloo 2", sans-serif`;

// Which part of the world is on screen. It always fills the stage and follows the robot, so nothing is cut off for good.
export function camera(g, cw, ch, dpr = 1) {
  const close = Math.max(g.zoom || 1, Math.min(1.3, 330 / (ch / dpr))); // move in a little on small screens
  const s = Math.max(cw / 1600, ch / 900) * close, vw = cw / s, vh = ch / s;
  const fit = (v, view, world) => (view >= world ? (world - view) / 2 : Math.max(0, Math.min(world - view, v - view / 2)));
  return { s, x: fit(g.bot.x, vw, g.w), y: fit(g.bot.y, vh, g.h), vw, vh, u: dpr / s }; // u = world units in one CSS pixel
}

export function label(ctx, x, y, text, px, { fill = '#fff', ink = '#0f3675', line = '#237be5' } = {}) {
  ctx.save(); ctx.font = FONT(px); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const w = ctx.measureText(text).width + px * 1.2, h = px * 1.6;
  ctx.fillStyle = fill; ctx.strokeStyle = line; ctx.lineWidth = px * .14; ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = ink; ctx.fillText(text, x, y + px * .08); ctx.restore();
}
// A ring that fills up while the robot works on something.
export function dial(ctx, x, y, r, k, color = '#5ebc2e') {
  if (k <= 0 || k >= 1) return;
  ctx.save(); ctx.lineCap = 'round'; ctx.lineWidth = r * .22; ctx.strokeStyle = 'rgba(15,54,117,.45)'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
  ctx.strokeStyle = color; ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); ctx.stroke(); ctx.restore();
}
// A soft light behind something. rgb is written like '127,227,255'.
export function glow(ctx, x, y, rx, ry, rgb, strength = .85) {
  ctx.save(); ctx.translate(x, y); ctx.scale(1, ry / rx);
  const c = ctx.createRadialGradient(0, 0, rx * .3, 0, 0, rx); c.addColorStop(0, `rgba(${rgb},${strength})`); c.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0, 0, rx, 0, 7); ctx.fill(); ctx.restore();
}
export function star(ctx, x, y, r, spin = 0) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = spin - Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .48 : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  ctx.closePath();
}
// A golden gear with eight teeth and a hole in the middle.
function gear(ctx, x, y, r, spin) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) for (const [a, q] of [[-.24, .76], [-.15, 1], [.15, 1], [.24, .76]]) { const w = spin + i * Math.PI / 4 + a; ctx.lineTo(x + Math.cos(w) * r * q, y + Math.sin(w) * r * q); }
  ctx.closePath(); ctx.moveTo(x + r * .32, y); ctx.arc(x, y, r * .32, 0, Math.PI * 2, true); ctx.closePath();
}
function heart(ctx, x, y, r) { ctx.beginPath(); ctx.moveTo(x, y + r); ctx.bezierCurveTo(x - r * 1.6, y - r * .2, x - r * .8, y - r * 1.2, x, y - r * .4); ctx.bezierCurveTo(x + r * .8, y - r * 1.2, x + r * 1.6, y - r * .2, x, y + r); }

function bit(ctx, p) {
  const k = p.t / p.life; ctx.globalAlpha = Math.max(0, 1 - k * k);
  if (p.kind === 'bubble') { ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (.7 + k * .6), 0, 7); ctx.fill(); ctx.stroke(); }
  else if (p.kind === 'drop') { ctx.fillStyle = '#e9f8ff'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 - k * .5), 0, 7); ctx.fill(); }
  else if (p.kind === 'dust') { ctx.fillStyle = '#9b6a3c'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 - k * .4), 0, 7); ctx.fill(); }
  else if (p.kind === 'heart') { ctx.fillStyle = '#ff6b8b'; heart(ctx, p.x, p.y, p.r * 1.3); ctx.fill(); }
  else { ctx.fillStyle = p.kind === 'rainbow' ? `hsl(${p.hue} 95% 62%)` : '#ffd23e'; if (p.kind === 'rainbow') { ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 1.2, 0, 7); } else star(ctx, p.x, p.y, p.r * 1.4, p.t * 4); ctx.fill(); }
}

export function paint(ctx, g, look, pics, dpr) {
  const cw = ctx.canvas.width, ch = ctx.canvas.height, cam = camera(g, cw, ch, dpr), t = g.t, still = g.reduce;
  const jolt = g.shake > 0 && !still ? [Math.sin(t * 90) * g.shake * .5, Math.cos(t * 77) * g.shake * .5] : [0, 0];
  ctx.setTransform(cam.s, 0, 0, cam.s, (-cam.x + jolt[0]) * cam.s, (-cam.y + jolt[1]) * cam.s);
  g.back(ctx, pics, cam);
  // sparks to collect
  for (const s of g.sparks) if (!s.got) {
    const y = s.y + (still ? 0 : Math.sin(t * 2.4 + s.x) * 8);
    ctx.save(); ctx.fillStyle = 'rgba(255,226,102,.35)'; ctx.beginPath(); ctx.arc(s.x, y, 36, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd23e'; ctx.strokeStyle = '#b97a00'; ctx.lineWidth = 4; ctx.lineJoin = 'round'; gear(ctx, s.x, y, 26, still ? 0 : t * .9 + s.x); ctx.fill('evenodd'); ctx.stroke(); ctx.restore();
  }
  // sensor rings
  for (const r of g.rings) {
    ctx.save(); ctx.strokeStyle = COLORS[r.kind] || '#fff';
    for (let i = 0; i < 3; i++) { const q = r.r - i * 34; if (q <= 0) continue; ctx.globalAlpha = Math.max(0, 1 - r.r / r.max) * (1 - i * .28); ctx.lineWidth = 11 - i * 3; ctx.beginPath(); ctx.arc(r.x, r.y, q, 0, 7); ctx.stroke(); }
    ctx.restore();
  }
  ctx.save(); g.bits.forEach((p) => bit(ctx, p)); ctx.restore();
  // the robot; sinking robots are hidden below the water line
  const bot = g.bot; ctx.save();
  if (g.standOn) g.standOn(ctx, pics);
  if (bot.sink > 0) { ctx.beginPath(); ctx.rect(bot.x - bot.size, bot.y - bot.size * 2, bot.size * 2, bot.size * 2.32); ctx.clip(); }
  ctx.translate(bot.x, bot.y + bot.drop + bot.sink * bot.size * .75 + (still || bot.stuck ? 0 : Math.sin(t * 2.6) * (g.float || 0)));
  drawRobot(ctx, look, bot, t, still); ctx.restore();
  if (bot.sink > 0) { ctx.save(); ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); ctx.ellipse(bot.x, bot.y + bot.size * .32, bot.size * (.42 + (still ? 0 : Math.sin(t * 5) * .03)), bot.size * .07, 0, 0, 7); ctx.fill(); ctx.restore(); }
  if (g.front) g.front(ctx, pics, cam);
  // where to go next, when the player seems unsure
  if (needsHint(g)) {
    const n = nextStep(g);
    if (n && Math.hypot(n.x - bot.x, n.y - bot.y) > (n.within || 60)) {
      const pad = 60 * cam.u, x = Math.max(cam.x + pad, Math.min(cam.x + cam.vw - pad, n.x)), y = Math.max(cam.y + pad * 2, Math.min(cam.y + cam.vh - pad, n.y)), a = Math.atan2(y - bot.y, x - bot.x), q = 34 * Math.max(1, cam.u), hop = still ? 0 : Math.sin(t * 6) * q * .3;
      ctx.save(); ctx.translate(x - Math.cos(a) * (q * 1.6 + hop), y - Math.sin(a) * (q * 1.6 + hop)); ctx.rotate(a); ctx.fillStyle = '#ffc928'; ctx.strokeStyle = '#0f3675'; ctx.lineWidth = q * .16; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(q, 0); ctx.lineTo(0, -q * .8); ctx.lineTo(0, -q * .35); ctx.lineTo(-q, -q * .35); ctx.lineTo(-q, q * .35); ctx.lineTo(0, q * .35); ctx.lineTo(0, q * .8); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    }
  }
  for (const p of g.pops) { const px = Math.max(30, 16 * cam.u); ctx.save(); ctx.globalAlpha = Math.min(1, (1.8 - p.t) * 2); ctx.font = FONT(px); const half = ctx.measureText(p.text).width / 2 + px; label(ctx, Math.max(cam.x + half, Math.min(cam.x + cam.vw - half, p.x)), Math.max(cam.y + px * (g.def.lowText ? 1.2 : 5), p.y - (still ? 0 : p.t * 30)), p.text, px, { ink: p.color }); ctx.restore(); }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
// Fills the whole world with the mission picture.
export const scenery = (ctx, img, g) => { if (img) ctx.drawImage(img, 0, 0, g.w, g.h); else { ctx.fillStyle = '#7ccbf0'; ctx.fillRect(0, 0, g.w, g.h); } };
