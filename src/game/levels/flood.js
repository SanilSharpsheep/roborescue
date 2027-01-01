// Clear the Flood: swim around, find the hidden logs with Echo, and shove or nudge them away.
import { tell, win, fail, burst, sfx, shake, scanned, near, gained, pop } from '../engine.js';
import { scenery, dial, glow } from '../paint.js';

const LOGS = [[360, 500, .3], [700, 470, -.25], [1080, 520, .45], [1160, 690, -.35], [640, 690, .15]];
// The six openings in the wall of the picture: middle, half width, top and bottom of the falling water.
const PIPES = [[212, 62, 250, 372], [362, 54, 238, 360], [495, 52, 238, 356], [616, 46, 236, 352], [732, 44, 236, 346], [850, 50, 240, 346]];

export function floodLevel(g) {
  const soft = g.b.then === 'nudge', move = g.b.move;
  const logs = LOGS.map(([x, y, rot]) => ({ x, y, rot, seen: false, k: 0, gone: false, vx: 0, vy: 0, spin: 0, fade: 1 }));
  const flow = PIPES.map(() => 0);
  const left = () => logs.filter((l) => !l.gone);
  tell(g, 'Drag or tap to steer your bot through the flood.');
  return {
    bot: { ...g.bot, x: 760, y: 760 }, float: 5, logs, flow,
    sparks: [[250, 440], [520, 590], [900, 430], [980, 640], [1290, 600]],
    keepIn(p) { p.x = Math.max(190, Math.min(1330, p.x)); p.y = Math.max(410, Math.min(780, p.y)); if (p.y > 620 && p.x < 430) { if (p.y - 620 < 430 - p.x) p.y = 620; else p.x = 430; } /* the bank: leave it by the shortest way */ },
    // Next: the closest log Echo has found, or a spot near one that is still hidden.
    goal() {
      const by = (list) => list.sort((a, b) => Math.hypot(a.x - g.bot.x, a.y - g.bot.y) - Math.hypot(b.x - g.bot.x, b.y - g.bot.y))[0];
      const seen = by(left().filter((l) => l.seen)); if (seen) return { x: seen.x, y: seen.y };
      const hidden = by(left()); return hidden ? { x: hidden.x, y: hidden.y, ping: true, within: 380 } : null;
    },
    update(dt) {
      const bot = g.bot;
      flow.forEach((f, i) => { const open = g.status === 'winning' || g.status === 'over' ? g.out.ok : i < logs.filter((l) => l.gone).length; if (open) flow[i] = Math.min(1, f + dt * 1.6); });
      if (g.status === 'winning') { bot.drop = g.reduce ? 0 : -Math.abs(Math.sin(g.t * 6)) * 40; return; }
      if (g.status !== 'play') { if (g.out.part !== 'sense') bot.sink = Math.min(Math.max(.52, bot.sink), bot.sink + dt * .5); return; }
      // Parts that cannot swim sink, however well they are steered.
      if (move === 'treads' || move === 'legs') {
        if (g.t > .8) { bot.sink = Math.min(1, bot.sink + dt * (move === 'treads' ? .17 : .12)); bot.speed = Math.max(.08, 1 - bot.sink * 2.2); }
        if (move === 'legs') { bot.squash = g.reduce ? 0 : Math.sin(g.t * 9) * .3; if (g.t > 1) tell(g, 'The springs kick, but there is nothing solid to push on!'); }
        else if (g.t > 1) tell(g, 'Oh no! The heavy treads are pulling your bot down!');
        if (g.rand() < dt * 8) burst(g, bot.x, bot.y + 60, 'bubble', 1, 120);
        if (bot.sink > .48) fail(g);
        return;
      }
      for (const l of logs) {
        if (l.gone) { l.x += l.vx * dt; l.y += l.vy * dt; l.rot += l.spin * dt; l.fade = Math.max(0, l.fade - dt * (soft ? .5 : .9)); continue; }
        if (!l.seen && scanned(g, l, 'echo')) { l.seen = true; gained(g); sfx(g, 'found'); burst(g, l.x, l.y, 'star', 6, 160); tell(g, soft ? 'IF Echo finds a blockage, THEN nudge gently. Stay close to a glowing log.' : 'IF Echo finds a blockage, THEN push it out. Bump the glowing logs!', 0); }
        if (l.seen && near(g, l, 150)) {
          if (l.k === 0) gained(g);
          l.k += dt / (soft ? 1.1 : .12);
          if (l.k >= 1) {
            l.gone = true; gained(g);
            const d = Math.hypot(l.x - bot.x, l.y - bot.y) || 1, v = soft ? 130 : 760;
            l.vx = (l.x - bot.x) / d * v + (soft ? 60 : 200); l.vy = (l.y - bot.y) / d * v * .5 + 30; l.spin = soft ? .4 : 7;
            if (soft) { sfx(g, 'pick'); burst(g, l.x, l.y, 'bubble', 8, 120); } else { sfx(g, 'splash'); shake(g, 14); burst(g, l.x, l.y, 'drop', 26, 420); bot.squash = .5; }
            const n = left().length; g.progress = 1 - n / logs.length;
            if (!n) { tell(g, 'The water can flow again!'); sfx(g, 'splash'); win(g, 3); return; }
            pop(g, l.x, l.y - 80, n === 1 ? '1 log left' : `${n} logs left`);
            if (!left().some((x) => x.seen)) tell(g, 'More logs are hiding. Swim on and use Echo again.');
          }
        }
      }
      bot.squash *= 1 - Math.min(1, dt * 6);
      if (!g.pings && g.t > 2.5) tell(g, 'Logs are hiding under the water. Press your sensor button to search!');
    },
    back(ctx, pics) {
      scenery(ctx, pics[g.def.scene], g);
      const t = g.reduce ? 0 : g.t;
      // water pouring out of every opening that is clear again
      PIPES.forEach(([x, half, top, bottom], i) => {
        const f = flow[i]; if (f <= 0) return;
        const y1 = top + (bottom - top) * f; ctx.save(); ctx.globalAlpha = Math.min(1, f * 2);
        const c = ctx.createLinearGradient(0, top, 0, bottom); c.addColorStop(0, '#1d6fc4'); c.addColorStop(.35, '#46b4f2'); c.addColorStop(1, '#c9f0ff');
        ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x - half, top); ctx.lineTo(x + half, top); ctx.quadraticCurveTo(x + half + 8, (top + y1) / 2, x + half + 14, y1); ctx.lineTo(x - half - 8, y1); ctx.quadraticCurveTo(x - half - 4, (top + y1) / 2, x - half, top); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineCap = 'round';
        for (let n = 0; n < 6; n++) { const sx = x - half + 10 + n * (half * 2 - 20) / 5, run = ((t * 1.7 + n * .37) % 1) * (y1 - top - 30); ctx.lineWidth = 3 + (n % 3) * 2; ctx.beginPath(); ctx.moveTo(sx, top + run); ctx.lineTo(sx + 2, top + run + 28); ctx.stroke(); }
        ctx.fillStyle = '#fff'; for (let n = 0; n < 7; n++) { ctx.beginPath(); ctx.arc(x - half - 6 + n * (half * 2 + 18) / 6, y1 + 4 + Math.sin(t * 7 + n * 1.9) * 5, 13 + (n % 3) * 5, 0, 7); ctx.fill(); }
        ctx.restore();
      });
      // light moving on the river
      ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.38)'; ctx.lineCap = 'round'; ctx.lineWidth = 5;
      for (let i = 0; i < 16; i++) { const y = 415 + (i % 8) * 50, x = 160 + ((i * 263 + t * (40 + (i % 4) * 14)) % 1180), w = 26 + (i % 3) * 18; ctx.globalAlpha = .25 + .55 * Math.abs(Math.sin(t * .8 + i)); ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + w / 2, y - 9, x + w, y); ctx.stroke(); }
      ctx.restore();
      logs.forEach((l, i) => {
        if (l.fade <= 0) return;
        if (!l.seen) { // only bubbles give a hidden log away
          ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 3; for (let n = 0; n < 3; n++) { const k = (t * .5 + n / 3 + i * .2) % 1; ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.arc(l.x - 20 + n * 20, l.y - k * 46, 5 + n * 2, 0, 7); ctx.stroke(); } ctx.restore(); return;
        }
        ctx.save(); ctx.globalAlpha = l.fade; ctx.translate(l.x, l.y + Math.sin(t * 2 + i) * 5); ctx.rotate(l.rot);
        if (!l.gone) glow(ctx, 0, 0, 130, 66, '127,227,255');
        ctx.lineWidth = 6; ctx.strokeStyle = '#4b2f12'; ctx.fillStyle = '#9a6533'; ctx.beginPath(); ctx.roundRect(-88, -24, 176, 48, 24); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#e2b67c'; ctx.beginPath(); ctx.ellipse(70, 0, 15, 21, 0, 0, 7); ctx.fill(); ctx.lineWidth = 4; ctx.stroke(); ctx.beginPath(); ctx.ellipse(70, 0, 7, 10, 0, 0, 7); ctx.stroke();
        ctx.strokeStyle = '#7a4b22'; ctx.lineCap = 'round'; [[-60, -8, 60], [-30, 9, 70], [-70, 5, 24]].forEach(([x, y, w]) => { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.stroke(); });
        ctx.fillStyle = '#6cc13a'; ctx.strokeStyle = '#2f6d14'; ctx.beginPath(); ctx.ellipse(-22, -28, 17, 9, -.5, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore();
        if (!l.gone && soft) dial(ctx, l.x, l.y, 74, l.k);
      });
      // ripples under the robot
      const bot = g.bot; if (!bot.sink) { ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 5; for (let n = 0; n < 2; n++) { const k = g.reduce ? .4 + n * .3 : (t * .8 + n / 2) % 1; ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.ellipse(bot.x, bot.y + 62, 70 + k * 70, 16 + k * 14, 0, 0, 7); ctx.stroke(); } ctx.restore(); }
    },
  };
}
