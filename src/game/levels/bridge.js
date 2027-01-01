// Inspect the Bridge: climb along the bridge and down its pillars, find the cracks and mark them before the flood rises.
import { tell, win, fail, burst, sfx, shake, scanned, near, gained, pop } from '../engine.js';
import { scenery, dial } from '../paint.js';
import { network } from '../network.js';

// Points on the picture: along the road, and down the two pillars.
const NODES = [[340, 150], [636, 172], [1052, 204], [1380, 226], [636, 345], [1052, 385]];
const CRACKS = [[636, 236], [622, 335], [1052, 272], [1066, 376]];

export function bridgeLevel(g) {
  const move = g.b.move, watched = g.b.sense.includes('water'), climbs = g.out.ok && g.out.warned;
  const road = [{ a: 0, b: 1, r: 3 }, { a: 1, b: 2, r: 3 }, { a: 2, b: 3, r: 3 }], legs = [{ a: 1, b: 4, r: 16, pillar: true }, { a: 2, b: 5, r: 16, pillar: true }];
  const cracks = CRACKS.map(([x, y]) => ({ x, y, seen: false, k: 0, marked: false }));
  const net = network(NODES, [...road, ...legs]);
  let flood = 0, high = 960, fall = null, tries = 0;
  const deep = () => { const n = net.nearest(g.bot); return n.e.pillar ? n.k : 0; }; // 0 on the road, 1 at the bottom of a pillar
  const left = () => cracks.filter((c) => !c.marked);
  const drop = () => { fall = { vy: move === 'legs' ? -420 : -60, vx: move === 'legs' ? 260 : 90 }; fail(g, 2.6); };
  tell(g, 'Climb along the bridge. Tap where you want to go!');
  return {
    net, cracks, zoom: 1.25, bot: { ...g.bot, x: 380, y: 154, size: 178 },
    sparks: [[500, 162], [846, 188], [1250, 217], [640, 290], [1052, 330]],
    goal() {
      if (move === 'legs' || move === 'treads') return { x: 636, y: 330 };
      if (move === 'fins') return { x: 900, y: 190 };
      const seen = left().filter((c) => c.seen).sort((a, b) => Math.abs(a.x - g.bot.x) - Math.abs(b.x - g.bot.x) || a.y - b.y)[0]; if (seen) return { x: seen.x, y: seen.y };
      const c = left().sort((a, b) => Math.abs(a.x - g.bot.x) - Math.abs(b.x - g.bot.x))[0]; return c ? { x: c.x, y: c.y, ping: true, within: 330 } : null;
    },
    update(dt) {
      const bot = g.bot;
      if (fall) { // off the pillar and into the river
        g.net = null; fall.vy += 1100 * dt; const wet = bot.y >= 470;
        if (!wet) { bot.x += fall.vx * dt; bot.y = Math.min(470, bot.y + fall.vy * dt); bot.roll = (bot.roll || 0) + (g.reduce ? 0 : dt * 2.4); if (bot.y >= 470) { sfx(g, 'splash'); burst(g, bot.x, 520, 'drop', 30, 460); shake(g, 12); bot.roll = 0; } }
        else bot.sink = Math.min(.5, bot.sink + dt * .5);
        return;
      }
      const d = deep(); bot.drop = -bot.size * .4 * (1 - Math.min(1, d * 3)); // stands on the road, clings to a pillar
      if (g.status === 'winning' || g.status === 'over') { if (climbs) bot.drop -= g.reduce ? 0 : Math.abs(Math.sin(g.t * 6)) * 34; return; }
      if (g.status !== 'play') return;
      if (move === 'fins') {
        bot.speed = .16; bot.squash = g.reduce ? 0 : Math.max(0, Math.sin(g.t * 7)) * .25; bot.roll = g.reduce ? 0 : Math.sin(g.t * 7) * .18;
        if (g.t > 1.2) tell(g, 'Flop, flop! Fins push water, but there is only stone up here.');
        g.progress = Math.min(.28, g.t / 16); if (g.t > 5) { bot.roll = 0; fail(g); } return;
      }
      if (move === 'legs') { bot.squash = g.reduce ? 0 : Math.sin(g.t * 8) * .3; bot.drop -= g.reduce ? 0 : Math.abs(Math.sin(g.t * 4)) * 60; }
      if ((move === 'legs' || move === 'treads') && d > .22) {
        if (!tries) { tries = 1; tell(g, move === 'legs' ? 'Boing! The springs bounce right off the wall!' : 'Whoa! The treads slip on the wet stone!'); }
        drop(); return;
      }
      if (move !== 'gecko') { g.progress = Math.max(g.progress, Math.min(.3, (bot.x - 380) / 900)); return; }
      if (flood > 0) { // the water comes up by itself, and the robot follows its own rule
        flood += dt; high = Math.max(climbs ? 262 : 300, 960 - Math.min(1, flood / 2.6) * 700);
        if (climbs) { const n = net.route(bot, { x: 846, y: 188 }), q = Math.hypot(n.x - bot.x, n.y - bot.y) || 1; bot.x += (n.x - bot.x) / q * Math.min(q, 300 * dt); bot.y += (n.y - bot.y) / q * Math.min(q, 300 * dt); }
        else if (high < bot.y + 40 && g.rand() < dt * 9) { burst(g, bot.x, bot.y + 40, 'drop', 5, 260); shake(g, 5); bot.squash = .25; }
        if (flood > 4) { g.lock = false; win(g, 1.6); }
        return;
      }
      for (const c of cracks) {
        if (!c.seen && scanned(g, c, 'echo')) { c.seen = true; gained(g); sfx(g, 'found'); burst(g, c.x, c.y, 'star', 6, 150); tell(g, 'IF Echo finds a crack, THEN mark it. Climb to the red cracks!', 0); }
        if (c.seen && !c.marked && near(g, c, 72)) {
          if (!c.k) gained(g); c.k += dt / .6;
          if (c.k >= 1) {
            c.marked = true; gained(g); sfx(g, 'pick'); burst(g, c.x, c.y, 'star', 10, 200); const n = left().length; g.progress = .9 * (1 - n / cracks.length);
            if (n) { pop(g, c.x + 250, c.y + 10, n === 1 ? '1 crack to go' : `${n} cracks to go`); if (!left().some((x) => x.seen)) tell(g, 'There are more cracks. Climb on and use Echo again.'); }
            else {
              flood = .01; g.lock = true; sfx(g, 'warn');
              if (climbs) tell(g, 'IF Water feels the flood rising, THEN climb higher!', 1);
              else if (watched) tell(g, 'Water feels the flood rising, but the rule says: keep working!', 1);
              else tell(g, 'The flood is rising, and no sensor warned your bot!');
            }
          }
        }
      }
      if (!g.pings && g.t > 3) tell(g, 'Cracks are too small to see. Press your sensor button to search!');
    },
    keepIn() { /* falling robots are moved by update() */ },
    back(ctx, pics) {
      scenery(ctx, pics[g.def.scene], g);
      const t = g.reduce ? 0 : g.t;
      ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineCap = 'round'; ctx.lineWidth = 5;
      for (let i = 0; i < 15; i++) { const y = 430 + (i % 7) * 55, x = 200 + ((i * 271 + t * (34 + (i % 4) * 12)) % 1150), w = 30 + (i % 3) * 20; ctx.globalAlpha = .2 + .5 * Math.abs(Math.sin(t * .8 + i)); ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + w / 2, y - 9, x + w, y); ctx.stroke(); }
      ctx.restore();
      for (const c of cracks) {
        if (!c.seen) continue;
        ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        const line = () => { ctx.beginPath(); ctx.moveTo(c.x - 8, c.y - 34); ctx.lineTo(c.x + 10, c.y - 12); ctx.lineTo(c.x - 10, c.y + 8); ctx.lineTo(c.x + 8, c.y + 32); ctx.moveTo(c.x + 10, c.y - 12); ctx.lineTo(c.x + 30, c.y - 18); ctx.moveTo(c.x - 10, c.y + 8); ctx.lineTo(c.x - 28, c.y + 16); ctx.stroke(); };
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 15; line(); ctx.strokeStyle = c.marked ? '#ff8a1f' : '#d3291c'; ctx.lineWidth = 7; line(); ctx.restore();
      }
    },
    front(ctx) {
      const t = g.reduce ? 0 : g.t;
      for (const c of cracks) {
        if (c.marked) { // an orange pin with a white check
          const x = c.x + 62, y = c.y + 14; ctx.save(); ctx.fillStyle = '#ff8a1f'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.arc(x, y - 34, 23, Math.PI * .82, Math.PI * .18); ctx.lineTo(x, y + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - 10, y - 34); ctx.lineTo(x - 3, y - 26); ctx.lineTo(x + 11, y - 43); ctx.stroke(); ctx.restore();
        } else if (c.seen) dial(ctx, c.x, c.y, 58, c.k, '#ff8a1f');
      }
      if (high < 900) {
        ctx.save(); const c = ctx.createLinearGradient(0, high, 0, 900); c.addColorStop(0, 'rgba(70,180,242,.62)'); c.addColorStop(1, 'rgba(20,80,170,.72)'); ctx.fillStyle = c; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 9;
        ctx.beginPath(); for (let x = 0; x <= 1600; x += 40) ctx.lineTo(x, high + Math.sin(x / 90 + t * 3.4) * 11); ctx.stroke(); ctx.lineTo(1600, 900); ctx.lineTo(0, 900); ctx.closePath(); ctx.fill(); ctx.restore();
      }
    },
  };
}
