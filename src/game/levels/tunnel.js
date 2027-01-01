// Burrow Rescue: squeeze through a flooded burrow, watch out for bad air, and find the beaver by its warmth.
import { tell, win, fail, burst, sfx, shake, scanned, near, gained, pop, wrongScan } from '../engine.js';
import { dial, glow, label } from '../paint.js';
import { network } from '../network.js';

const W = 2700, H = 900;
//              0 way in     1 first cave 2 squeeze    3 squeeze    4 cave       5 plug        6 fork        7 bad air    8 bad air    9 low road    10 low road   11 big cave   12 big cave
const NODES = [[130, 300], [420, 400], [640, 520], [860, 560], [1080, 470], [1270, 440], [1420, 450], [1580, 232], [1810, 240], [1580, 708], [1810, 705], [2010, 470], [2430, 480]];
const SQUEEZE = [560, 930]; // the narrow part, from x to x
const PILES = [[2090, 330], [2300, 310], [2500, 420], [2480, 640], [2270, 670], [2070, 620]];
const PLUG = { x: 1255, y: 445 }, GAS = { x: 1695, y: 238 };

export function tunnelLevel(g) {
  const { b } = g, move = b.move, soft = b.then === 'soft', smells = b.sense.includes('gas'), ruled = smells && b.sense.length > 1, around = ruled && b.then2 === 'around'; // ruled: Rule 2 is open and the kid chose it
  // r: how far the robot's middle may go; pad: how much wider the tunnel is drawn
  const low = { a: 6, b: 9, r: 52, pad: 58, on: false }, low2 = { a: 9, b: 10, r: 52, pad: 58, on: false }, low3 = { a: 10, b: 11, r: 60, pad: 58, on: false };
  const top = [{ a: 6, b: 7, r: 52, pad: 58, show: true }, { a: 7, b: 8, r: 56, pad: 58, show: true }, { a: 8, b: 11, r: 60, pad: 58, show: true }]; // show: still drawn when it is closed
  const all = [{ a: 0, b: 1, r: 105, pad: 62 }, { a: 1, b: 2, r: 40, pad: 34 }, { a: 2, b: 3, r: 30, pad: 34 }, { a: 3, b: 4, r: 40, pad: 34 }, { a: 4, b: 5, r: 104, pad: 62 }, { a: 5, b: 6, r: 92, pad: 62 }, ...top, low, low2, low3, { a: 11, b: 12, r: 215, pad: 66 }];
  const net = network(NODES, all);
  const spot = Math.floor(g.rand() * PILES.length) % PILES.length;
  const piles = PILES.map(([x, y], i) => ({ x, y, warm: i === spot, seen: false, lump: 0, k: 0, open: false }));
  const plug = { ...PLUG, k: 0, open: false }, home = piles[spot];
  let stuckT = 0, forked = false, cough = 0, coughed = false, inCave = false, beaver = 0;
  const canGo = move === 'worm';
  tell(g, 'Find the beaver! Drag or tap to crawl.');
  return {
    w: W, h: H, net, patience: 34, dust: 'dust', piles, plug, home,
    bot: { ...g.bot, x: 190, y: 330, size: 190 },
    sparks: [[420, 400], [770, 545], [1090, 470], [1420, 450], [2200, 480]],
    goal() {
      if (!canGo) return { x: 760, y: 540 };
      if (!plug.open) return { x: plug.x - 40, y: plug.y };
      if (home.seen) return { x: home.x, y: home.y };
      return { x: 2240, y: 480, ping: true, within: 120 };
    },
    onNothing() { if (inCave) wrongScan(g); else pop(g, g.bot.x, g.bot.y - 120, g.scan === 'gas' && near(g, GAS, 420) ? 'Bad air here!' : 'Nothing here. Keep going!'); },
    update(dt) {
      const bot = g.bot, thin = bot.x > SQUEEZE[0] && bot.x < SQUEEZE[1];
      if (g.status === 'winning' || g.status === 'over') { beaver = Math.min(1, beaver + dt * 1.4); if (soft && g.rand() < dt * 5) burst(g, home.x, home.y - 60, 'heart', 1, 90); if (!g.reduce) bot.drop = -Math.abs(Math.sin(g.t * 6)) * 18; return; }
      if (g.status !== 'play') return;
      if (!canGo) { // too wide, too bouncy or too floppy for a burrow
        if (move === 'fins') { bot.speed = .22; bot.roll = g.reduce ? 0 : Math.sin(g.t * 7) * .16; if (g.t > 1.2) tell(g, 'The fins flap, but there is no water to push!'); g.progress = Math.min(.15, g.t / 34); if (g.t > 5) { bot.roll = 0; fail(g); } return; }
        if (move === 'legs') { bot.squash = g.reduce ? 0 : Math.sin(g.t * 8) * .3; bot.drop = g.reduce ? 0 : -Math.abs(Math.sin(g.t * 4)) * 46; }
        g.progress = Math.min(.24, Math.max(0, (bot.x - 190) / 1500));
        if (bot.x > 505) { bot.x = 505; bot.vx = 0; }
        if (bot.x > 470) { stuckT += dt; if (stuckT < dt * 1.5) { sfx(g, 'bump'); shake(g, 10); } tell(g, move === 'treads' ? 'Bonk! The treads are wider than the tunnel!' : 'Bonk! There is no room to jump in here!'); if (g.rand() < dt * 9) burst(g, bot.x + 50, bot.y - 70, 'dust', 2, 160); if (stuckT > 2.2) fail(g); }
        return;
      }
      bot.squash += ((thin ? .62 : 0) - bot.squash) * Math.min(1, dt * 8); bot.speed = thin ? .75 : cough > 0 ? .5 : 1;
      if (thin && bot.x < 700 && !plug.open) tell(g, 'It is tight here. A worm body squeezes right through!');
      if (!plug.open) {
        if (bot.x > plug.x - 62) { bot.x = plug.x - 62; bot.vx = Math.min(0, bot.vx); }
        if (near(g, plug, 120)) { if (!plug.k) { gained(g); tell(g, 'Dirt in the way! Keep pushing to dig through it.'); } plug.k += dt / 1; if (g.rand() < dt * 12) { burst(g, plug.x - 20, plug.y, 'dust', 2, 190); } if (plug.k >= 1) { plug.open = true; gained(g); g.progress = .35; sfx(g, 'dig'); shake(g, 10); burst(g, plug.x, plug.y, 'dust', 26, 340); tell(g, 'You dug through! Crawl on.'); } }
      } else if (!forked && bot.x > 1375) {
        forked = true; gained(g);
        if (smells) {
          sfx(g, 'warn');
          if (around) { [low, low2, low3].forEach((e) => { e.on = true; }); top.forEach((e) => { e.on = false; }); g.target = null; shake(g, 10); sfx(g, 'dig'); burst(g, 1510, 580, 'dust', 26, 320); tell(g, 'IF Gas smells bad air, THEN go around. Take the low tunnel!', 1); }
          else if (ruled) tell(g, 'IF Gas smells bad air, THEN rush through. Hold your breath!', 1);
          else tell(g, 'Gas smells bad air, but your bot has no rule for it!');
        } else tell(g, 'Crawl on. The big cave is ahead.');
      }
      if (!around && near(g, GAS, 210)) { cough = .6; if (!coughed) { coughed = true; sfx(g, 'bump'); if (!smells) tell(g, 'Cough! Bad air, and no sensor warned your bot!'); } if (g.rand() < dt * 1.6) pop(g, bot.x, bot.y - 110, 'Cough!', '#3c7a12'); }
      cough = Math.max(0, cough - dt);
      if (!inCave && bot.x > 1990) { inCave = true; gained(g); g.progress = .6; g.scans = 0; tell(g, 'So many rock piles! Use your sensor to find the beaver.'); }
      for (const p of piles) {
        if (g.scan === 'echo' && scanned(g, p, 'echo')) p.lump = 2; // to Echo, every pile looks the same
        p.lump = Math.max(0, p.lump - dt);
        if (p.warm && inCave && !p.seen && scanned(g, p, 'heat')) { p.seen = true; gained(g); g.progress = .8; sfx(g, 'found'); burst(g, p.x, p.y, 'star', 8, 180); tell(g, soft ? 'IF Heat finds the lost beaver, THEN dig softly. Crawl to the warm glow!' : 'IF Heat finds the lost beaver, THEN dig fast. Crawl to the warm glow!', 0); }
        if (p.warm && p.seen && !p.open && near(g, p, 135)) {
          if (!p.k) gained(g); p.k += dt / (soft ? 1.6 : .5); if (g.rand() < dt * (soft ? 7 : 26)) burst(g, p.x, p.y, 'dust', 2, soft ? 130 : 380); if (!soft) shake(g, 8);
          if (p.k >= 1) { p.open = true; sfx(g, 'dig'); sfx(g, 'right'); burst(g, p.x, p.y, 'dust', soft ? 12 : 34, soft ? 200 : 460); tell(g, soft ? 'You found the beaver, safe and sound!' : 'You found the beaver, but the rocks went flying!'); win(g, 3); }
        }
      }
      if (inCave && !home.seen && g.rest <= 0 && !g.pings) tell(g, 'So many rock piles! Press your sensor button to search.');
    },
    back(ctx, pics) {
      const t = g.reduce ? 0 : g.t; ctx.drawImage(ground(low.on, net), 0, 0, W, H);
      // light moving over the crystals
      CRYSTALS.forEach(([x, y, s], i) => glow(ctx, x, y - s * .4, s * 1.5, s * 1.3, '178,140,255', .22 + .16 * Math.sin(t * 1.6 + i * 1.7)));
      ctx.save(); ctx.fillStyle = '#ffe9b0'; for (let i = 0; i < 26; i++) { const x = (i * 211 + t * (9 + i % 5 * 4)) % W, y = 200 + (i * 137) % 480 + Math.sin(t * .9 + i) * 22; ctx.globalAlpha = .25 + .3 * Math.abs(Math.sin(t + i)); ctx.beginPath(); ctx.arc(x, y, 2.5 + i % 3 * 1.5, 0, 7); ctx.fill(); } ctx.restore(); // dust in the light
      if (!plug.open) { ctx.save(); ctx.globalAlpha = 1; for (let i = 0; i < 9; i++) stone(ctx, plug.x + 24 + (i % 3) * 34 - 30 + plug.k * 10, plug.y - 92 + i * 22, 34 - plug.k * 10, i); ctx.restore(); dial(ctx, plug.x, plug.y, 60, plug.k, '#ffc928'); }
      for (const p of piles) {
        if (p.open) continue;
        const wob = p.warm && p.seen ? Math.sin(t * 9) * 2 : 0;
        [[-44, 18, 38], [42, 20, 40], [0, 26, 44], [-20, -14, 36], [24, -16, 33], [0, -44, 27]].forEach(([dx, dy, r], i) => stone(ctx, p.x + dx * (1 + p.k * .5) + wob, p.y + dy + p.k * 14, r * (1 - p.k * .3), i + (p.x | 0)));
        if (p.warm && p.seen) { glow(ctx, p.x, p.y, 135 + Math.sin(t * 5) * 8, 120, '255,120,40', .8); dial(ctx, p.x, p.y, 84, p.k, '#ffc928'); }
        else if (p.lump > 0) { ctx.save(); ctx.globalAlpha = Math.min(1, p.lump); ctx.strokeStyle = '#7fe3ff'; ctx.lineWidth = 7; ctx.beginPath(); ctx.ellipse(p.x, p.y, 88, 76, 0, 0, 7); ctx.stroke(); ctx.restore(); label(ctx, p.x, p.y, '?', 48); }
      }
    },
    front(ctx, pics) {
      const t = g.reduce ? 0 : g.t, bot = g.bot, known = smells ? bot.x > 1250 : coughed; // bad air cannot be seen until a sensor (or a cough) gives it away
      if (known) { ctx.save(); for (let i = 0; i < 11; i++) { const x = GAS.x - 150 + (i * 67) % 320 + Math.sin(t * .8 + i) * 18, y = GAS.y - 40 + (i * 37) % 100 + Math.cos(t * .7 + i * 2) * 12; ctx.fillStyle = `rgba(150,214,60,${.2 + (i % 3) * .06})`; ctx.beginPath(); ctx.arc(x, y, 48 + (i % 4) * 12, 0, 7); ctx.fill(); } ctx.restore(); }
      ctx.save(); const c = ctx.createRadialGradient(bot.x, bot.y, 260, bot.x, bot.y, 760); c.addColorStop(0, 'rgba(24,10,2,0)'); c.addColorStop(1, 'rgba(24,10,2,.42)'); ctx.fillStyle = c; ctx.fillRect(0, 0, W, H); ctx.restore();
      if (forked && around) label(ctx, GAS.x, GAS.y, '⚠ Bad air', 40, { line: '#c1352b', ink: '#8f1d12' });
      const pic = pics['emoji/beaver.svg'];
      if (home.open && pic) { // the beaver hops out next to the robot
        const q = beaver, side = home.x > 2350 ? -1 : 1, hop = Math.sin(q * Math.PI) * 120 + (q >= 1 ? Math.abs(Math.sin(t * 6)) * 26 : 0), s = 110 + q * 100;
        glow(ctx, home.x + side * q * 185, home.y - 10, 170, 150, '255,226,140', .7);
        ctx.save(); ctx.translate(home.x + side * q * 185, home.y - hop); ctx.drawImage(pic, -s / 2, -s / 2, s, s); ctx.restore();
      }
    },
  };
}

// ----- the burrow itself is drawn once and kept as a picture -----
const CRYSTALS = [[300, 700, 74], [980, 270, 58], [1180, 720, 82], [2010, 850, 70], [2620, 250, 66], [1400, 190, 50], [700, 760, 56]];
function stone(ctx, x, y, r, seed) {
  const n = 8; ctx.save(); ctx.beginPath(); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, q = r * (.86 + .16 * Math.sin(seed * 7.3 + i * 2.1)); ctx.lineTo(x + Math.cos(a) * q * 1.1, y + Math.sin(a) * q * .92); } ctx.closePath();
  const c = ctx.createLinearGradient(x, y - r, x, y + r); c.addColorStop(0, '#c0c2cc'); c.addColorStop(1, '#6e7180'); ctx.fillStyle = c; ctx.strokeStyle = '#2b2233'; ctx.lineWidth = Math.max(3, r * .11); ctx.lineJoin = 'round'; ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(x - r * .28, y - r * .42, r * .3, r * .14, -.4, 0, 7); ctx.fill(); ctx.restore();
}
const kept = new Map();
function ground(open, net) {
  if (kept.has(open)) return kept.get(open);
  const k = .75, cv = document.createElement('canvas'); cv.width = W * k; cv.height = H * k; const ctx = cv.getContext('2d'); ctx.scale(k, k);
  const dirt = ctx.createLinearGradient(0, 0, 0, H); dirt.addColorStop(0, '#b56a2c'); dirt.addColorStop(.45, '#8d4c1d'); dirt.addColorStop(1, '#532a10'); ctx.fillStyle = dirt; ctx.fillRect(0, 0, W, H);
  const rnd = (i) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5; return v - Math.floor(v); };
  for (let i = 0; i < 260; i++) { ctx.fillStyle = i % 2 ? 'rgba(60,28,8,.28)' : 'rgba(214,142,78,.24)'; ctx.beginPath(); ctx.ellipse(rnd(i) * W, rnd(i + 500) * H, 8 + rnd(i + 900) * 30, 6 + rnd(i + 700) * 15, rnd(i) * 3, 0, 7); ctx.fill(); }
  const paths = net.edges.filter((e) => e.on !== false || e.show), pass = (extra, style) => { ctx.strokeStyle = style; ctx.lineCap = 'round'; for (const e of paths) { ctx.lineWidth = Math.max(8, (e.r + e.pad + extra) * 2); ctx.beginPath(); ctx.moveTo(...NODES[e.a]); ctx.lineTo(...NODES[e.b]); ctx.stroke(); } };
  pass(21, '#2a1206'); pass(12, '#e59a50'); pass(0, '#3f1f0c'); pass(-9, '#5f3213'); pass(-24, '#7b4419'); pass(-46, '#965722'); pass(-72, '#ab672b');
  for (let i = 0; i < 90; i++) { const e = paths[Math.floor(rnd(i + 40) * paths.length)], q = rnd(i + 80), [ax, ay] = NODES[e.a], [bx, by] = NODES[e.b]; ctx.fillStyle = i % 3 ? 'rgba(50,22,6,.35)' : 'rgba(235,170,105,.3)'; ctx.beginPath(); ctx.ellipse(ax + (bx - ax) * q + (rnd(i + 3) - .5) * e.r, ay + (by - ay) * q + (rnd(i + 5) - .5) * e.r * 1.3, 5 + rnd(i) * 12, 4 + rnd(i + 1) * 7, 0, 0, 7); ctx.fill(); }
  // glowing mushrooms and small green sprouts along the walls
  const plant = (x, y, i) => { ctx.save(); ctx.translate(x, y); ctx.lineWidth = 5; ctx.lineJoin = 'round';
    if (i % 2) { glow(ctx, 0, -30, 74, 64, '120,235,255', .55); ctx.fillStyle = '#f3e6cf'; ctx.strokeStyle = '#2b2233'; ctx.beginPath(); ctx.roundRect(-8, -34, 16, 38, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#35c4e8'; ctx.beginPath(); ctx.arc(0, -32, 30, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#d8f8ff'; [[-13, -42, 5], [6, -48, 6], [16, -38, 4]].forEach(([a, b, q]) => { ctx.beginPath(); ctx.arc(a, b, q, 0, 7); ctx.fill(); }); }
    else { ctx.fillStyle = '#7bd23a'; ctx.strokeStyle = '#2c6b12'; [[-1, -.6], [1, .6]].forEach(([d, a]) => { ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.ellipse(0, -28, 13, 28, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore(); }); }
    ctx.restore(); };
  [[250, 505], [1010, 640], [1200, 612], [1360, 604], [1700, 806], [1990, 716], [2200, 748], [2420, 756], [1690, 340], [330, 545]].forEach(([x, y], i) => plant(x, y, i));
  // daylight and grass at the way in
  glow(ctx, 60, 230, 330, 300, '255,240,170', .95);
  ctx.fillStyle = '#5eb52c'; ctx.strokeStyle = '#2c6b12'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(-20, -20); ctx.lineTo(W + 20, -20); ctx.lineTo(W + 20, 40); for (let x = W; x >= 0; x -= 60) ctx.quadraticCurveTo(x - 15, 84 + rnd(x) * 26, x - 60, 44); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.lineCap = 'round'; // roots hanging down
  [[560, 210], [840, 330], [1180, 190], [1960, 170], [2560, 160], [1330, 230]].forEach(([x, len], i) => { for (let n = 0; n < 3; n++) { const s = (n - 1) * 34; ctx.strokeStyle = '#3b1c08'; ctx.lineWidth = 19 - n * 3; const root = () => { ctx.beginPath(); ctx.moveTo(x + s * .4, 60); ctx.bezierCurveTo(x + s, 60 + len * .3, x + s * 2 + 20 * Math.sin(i), 60 + len * .6, x + s * 1.6, 60 + len * (1 - n * .2)); ctx.stroke(); }; root(); ctx.strokeStyle = '#d79b57'; ctx.lineWidth = 9 - n * 2; root(); } });
  [[120, 640, 70], [480, 700, 48], [900, 800, 76], [1380, 860, 60], [330, 180, 40], [1900, 60, 50], [2650, 820, 80], [1650, 480, 58], [760, 330, 44], [1000, 690, 38]].forEach(([x, y, r], i) => stone(ctx, x, y, r, i));
  CRYSTALS.forEach(([x, y, s]) => [[-.45, .7, -.35], [.45, .75, .35], [0, 1.15, 0]].forEach(([dx, q, a]) => { ctx.save(); ctx.translate(x + dx * s, y); ctx.rotate(a); const h = s * q * 1.3, w = s * .3; const c = ctx.createLinearGradient(-w, 0, w, 0); c.addColorStop(0, '#d9c4ff'); c.addColorStop(.5, '#8f6bf5'); c.addColorStop(1, '#5a35c9'); ctx.fillStyle = c; ctx.strokeStyle = '#2b1466'; ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(-w, 0); ctx.lineTo(-w, -h * .7); ctx.lineTo(0, -h); ctx.lineTo(w, -h * .7); ctx.lineTo(w, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }));
  kept.set(open, cv); return cv;
}
