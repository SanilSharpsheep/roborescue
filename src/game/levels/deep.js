// Deep Water Rescue: it is dark, so Echo lights the way. Find the turtle and free it from the net.
import { tell, win, fail, burst, sfx, shake, scanned, near, gained, pop } from '../engine.js';
import { scenery, dial, glow } from '../paint.js';

const PLACES = [[1010, 700], [600, 710], [1200, 640]], DEEP = 500;

export function deepLevel(g) {
  const { b } = g, move = b.move, gentle = b.then === 'gentle', feels = b.sense.includes('water') && b.sense.length > 1, up = feels && b.then2 === 'up';
  const [tx, ty] = PLACES[Math.floor(g.rand() * PLACES.length) % PLACES.length];
  const turtle = { x: tx, y: ty, seen: false, free: false, k: 0 };
  const knots = [[-105, -62], [105, -62], [-105, 56], [105, 56]].map(([x, y]) => ({ x: tx + x, y: ty + y, k: 0, cut: false }));
  let depth = 'none', rest = 0, struggle = 0, tug = 0;
  const helper = () => (move === 'octo' ? 'soft arms' : 'fins');
  tell(g, 'Dive down and look for the turtle. Drag or tap to swim.');
  return {
    bot: { ...g.bot, x: 260, y: 190 }, float: 9, turtle, knots, dust: 'bubble',
    sparks: [[470, 330], [800, 260], [1150, 380], [820, 610], [380, 560]],
    keepIn(p) { p.x = Math.max(130, Math.min(1470, p.x)); p.y = Math.max(130, Math.min(765, p.y)); },
    goal() {
      if (!turtle.seen) return { x: tx, y: ty, ping: true, within: 420 };
      if (move === 'octo' && gentle) { const k = knots.filter((n) => !n.cut).sort((a, c) => Math.hypot(a.x - g.bot.x, a.y - g.bot.y) - Math.hypot(c.x - g.bot.x, c.y - g.bot.y))[0]; if (k) return { x: k.x, y: k.y }; }
      return { x: tx, y: ty };
    },
    update(dt) {
      const bot = g.bot;
      if (move === 'treads' || move === 'legs') {
        if (g.t > .7) { bot.speed = .12; bot.vy = move === 'treads' ? 230 : 120 + Math.sin(g.t * 6) * 90; bot.squash = move === 'legs' && !g.reduce ? Math.sin(g.t * 9) * .3 : 0; if (g.rand() < dt * 9) burst(g, bot.x, bot.y - 70, 'bubble', 1, 90); }
        if (g.status !== 'play') return;
        if (g.t > .8) tell(g, move === 'treads' ? 'Oh no! The treads are too heavy to swim!' : 'The springs kick, but water just moves out of the way!');
        g.progress = Math.min(.2, g.t / 22);
        if (bot.y > 750 || g.t > 7) { burst(g, bot.x, bot.y + 70, 'bubble', 14, 200); fail(g); } return;
      }
      if (g.status === 'winning' || g.status === 'over') {
        if (!turtle.free) return;
        turtle.t = (turtle.t || 0) + dt; const q = turtle.t; turtle.x = tx + Math.sin(q * 2.6) * 70; turtle.y = ty - q * 150;
        if (gentle && g.rand() < dt * 5) burst(g, turtle.x, turtle.y - 40, 'heart', 1, 90);
        if (!g.reduce) bot.drop = Math.sin(g.t * 7) * 14; return;
      }
      if (g.status !== 'play') return;
      // Rule 2: the Water sensor notices when it gets deep.
      if (depth === 'none' && bot.y > DEEP) {
        depth = 'seen';
        if (feels) { rest = up ? 1.1 : .9; g.lock = true; g.target = null; sfx(g, 'warn'); gained(g); tell(g, up ? 'IF Water says it is too deep, THEN swim up a bit. Safe!' : 'IF Water says it is too deep, THEN dive deeper. That uses more energy!', 1); }
        else if (b.sense.includes('water')) tell(g, 'Water feels that it is deep, but your bot has no rule for it.');
      }
      if (rest > 0) { rest -= dt; if (up) bot.vy = -190; else { bot.vy = 120; bot.squash = g.reduce ? 0 : Math.sin(g.t * 26) * .06; } if (rest <= 0) { g.lock = false; if (g.held) g.target = null; } }
      if (!turtle.seen && scanned(g, turtle, 'echo')) { turtle.seen = true; g.progress = .4; gained(g); sfx(g, 'found'); burst(g, tx, ty, 'star', 10, 200); tell(g, gentle ? 'IF Echo finds the trapped animal, THEN free it gently. Untie each knot!' : 'IF Echo finds the trapped animal, THEN pull it free. Swim to the net!', 0); }
      if (turtle.seen) {
        if (move === 'fins') {
          if (near(g, turtle, 170)) { struggle += dt; g.progress = Math.min(.7, .4 + struggle * .2); bot.squash = g.reduce ? 0 : Math.sin(g.t * 20) * .1; if (struggle > .3) tell(g, 'The fins flap at the net, but they have nothing to grab with!'); if (struggle > 2.2) { tell(g, 'Fins can swim, but they cannot untie a net.'); fail(g); } }
        } else if (gentle) {
          for (const k of knots) if (!k.cut && near(g, k, 78)) { if (!k.k) gained(g); k.k += dt / .55; if (k.k >= 1) { k.cut = true; gained(g); sfx(g, 'pick'); burst(g, k.x, k.y, 'heart', 5, 150); const n = knots.filter((q) => !q.cut).length; g.progress = 1 - n * .15; if (n) pop(g, k.x, k.y - 90, n === 1 ? '1 knot left' : `${n} knots left`); else free(); } }
        } else if (near(g, turtle, 150)) {
          struggle += dt; if (struggle > (tug + 1) * .5) { tug++; gained(g); sfx(g, 'bump'); shake(g, 16); bot.squash = .4; burst(g, tx, ty, 'bubble', 12, 300); g.progress = .4 + tug * .2; pop(g, tx, ty - 110, tug < 3 ? 'Tug!' : 'Snap!', '#c1352b'); if (tug >= 3) free(); }
        }
      }
      bot.squash *= 1 - Math.min(1, dt * 5);
      if (!g.pings && !g.lock && g.t > 3) tell(g, 'It is too dark to see far. Press your sensor button to search!');
      function free() { turtle.free = true; sfx(g, 'right'); tell(g, gentle ? `The ${helper()} were gentle. The turtle is happy!` : 'The turtle is free, but that was a rough pull!'); win(g, 3.2); }
    },
    back(ctx, pics) {
      scenery(ctx, pics[g.def.scene], g);
      const t = g.reduce ? 0 : g.t;
      ctx.save(); ctx.globalCompositeOperation = 'soft-light'; // slow light from above
      for (let i = 0; i < 5; i++) { const x = 360 + i * 210 + Math.sin(t * .4 + i * 2) * 60; ctx.fillStyle = `rgba(255,255,255,${.22 + .14 * Math.sin(t * .7 + i)})`; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 90, 0); ctx.lineTo(x + 10, 700); ctx.lineTo(x - 170, 700); ctx.fill(); }
      ctx.restore();
      ctx.save(); // little fish
      for (let i = 0; i < 7; i++) { const x = 1750 - ((t * (34 + (i % 3) * 9) + i * 251) % 1900), y = 300 + (i * 97) % 280 + Math.sin(t * 1.5 + i) * 12; ctx.fillStyle = i % 2 ? '#ffb13d' : '#ff7f6b'; ctx.beginPath(); ctx.ellipse(x, y, 19, 11, 0, 0, 7); ctx.moveTo(x + 15, y); ctx.lineTo(x + 34, y - 11 + Math.sin(t * 9 + i) * 3); ctx.lineTo(x + 34, y + 11 + Math.sin(t * 9 + i) * 3); ctx.fill(); ctx.fillStyle = '#0f2d55'; ctx.beginPath(); ctx.arc(x - 9, y - 3, 2.6, 0, 7); ctx.fill(); }
      ctx.restore();
      const pic = pics['emoji/turtle.svg'], wig = turtle.free ? 0 : Math.sin(t * (tug ? 14 : 3)) * 4;
      // In the dark you only see the turtle when the robot's own light is on it, or after Echo has found it.
      const seen = turtle.seen || turtle.free ? 1 : Math.max(0, Math.min(1, (300 - Math.hypot(g.bot.x - tx, g.bot.y - ty)) / 120));
      ctx.save(); ctx.globalAlpha = seen;
      if (pic) { ctx.save(); ctx.translate(turtle.x + wig, turtle.y); if (turtle.free) ctx.rotate(-.35 + Math.sin(t * 5) * .12); ctx.drawImage(pic, -75, -75, 150, 150); ctx.restore(); }
      if (!turtle.free) {
        ctx.save(); ctx.strokeStyle = '#f0e2b6'; ctx.lineWidth = 5; const j = tug * 6;
        for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(tx + i * 35, ty - 62 - j); ctx.quadraticCurveTo(tx + i * 38 + wig, ty, tx + i * 35, ty + 56 + j); ctx.stroke(); ctx.beginPath(); ctx.moveTo(tx - 105 - j, ty - 3 + i * 20); ctx.quadraticCurveTo(tx + wig, ty + i * 24, tx + 105 + j, ty - 3 + i * 20); ctx.stroke(); }
        ctx.restore();
      }
      ctx.restore();
    },
    front(ctx) {
      // Darkness with a pool of light around the robot, and light wherever an echo has just been.
      const bot = g.bot, t = g.reduce ? 0 : g.t, dark = g.status === 'winning' || g.status === 'over' ? .15 : .74;
      const lamp = 250 + Math.sin(t * 2) * 8;
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, g.w, g.h); ctx.arc(bot.x, bot.y, lamp, 0, Math.PI * 2, true);
      const ring = g.rings.find((r) => r.kind === 'echo'); // the ring lights up what is inside it
      ctx.fillStyle = `rgba(4,20,58,${dark * (ring ? .45 + .55 * ring.r / ring.max : 1)})`; ctx.fill('evenodd');
      const c = ctx.createRadialGradient(bot.x, bot.y, lamp * .45, bot.x, bot.y, lamp); c.addColorStop(0, 'rgba(4,20,58,0)'); c.addColorStop(1, `rgba(4,20,58,${dark * (ring ? .45 + .55 * ring.r / ring.max : 1)})`); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(bot.x, bot.y, lamp, 0, 7); ctx.fill(); ctx.restore();
      if (turtle.seen && !turtle.free) {
        glow(ctx, tx, ty, 190, 150, '127,227,255', .28);
        if (move === 'octo' && gentle) for (const k of knots) if (!k.cut) { ctx.save(); ctx.fillStyle = '#ffc928'; ctx.strokeStyle = '#0f3675'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(k.x, k.y, 17 + Math.sin(t * 5) * 2, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore(); dial(ctx, k.x, k.y, 34, k.k, '#ff6b8b'); }
      }
      if (depth === 'seen' && up && g.status === 'play') { ctx.save(); ctx.strokeStyle = 'rgba(160,235,255,.8)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(bot.x, bot.y, 132 + Math.sin(t * 3) * 4, 0, 7); ctx.stroke(); ctx.restore(); }
    },
  };
}
