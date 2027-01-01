// Draws the robot the kid built, with moving parts. Each picture is one flat image, so the part is cut
// into slices that bend, flap or step. Everything is drawn around (0, 0) in a size x size box.
const RES = 420;
export function sheet(img) { // a smaller copy of the picture, so slicing it every frame stays fast
  const c = document.createElement('canvas'); c.width = c.height = RES;
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
  if (img) x.drawImage(img, 0, 0, RES, RES);
  return c;
}
// Draw one rectangle of the picture (all numbers are 0 to 1) into another rectangle.
function cut(ctx, pic, S, sx, sy, sw, sh, dx = sx, dy = sy, dw = sw, dh = sh) {
  ctx.drawImage(pic, sx * RES, sy * RES, sw * RES, sh * RES, (dx - .5) * S, (dy - .5) * S, dw * S, dh * S);
}
const strips = (n, fn) => { for (let i = 0; i < n; i++) fn(i / n, 1 / n); };

// Each one draws the robot and returns how far its head moved: [x, y] in parts of the size.
const PARTS = {
  fins(ctx, pic, S, a) {
    const f = Math.sin(a.walk * 2.2) * (.25 + .4 * a.speed);
    [[0, .27, .27, 1], [.79, .21, .79, -1]].forEach(([x, w, joint, side]) => {
      ctx.save(); ctx.translate((joint - .5) * S, .03 * S); ctx.rotate(side * f); ctx.scale(1 - Math.abs(f) * .35, 1); ctx.translate(-(joint - .5) * S, -.03 * S);
      cut(ctx, pic, S, x, 0, w, 1); ctx.restore();
    });
    const y = -f * .02; cut(ctx, pic, S, .22, 0, .6, 1, .22, y); return [0, y];
  },
  octo(ctx, pic, S, a) {
    strips(30, (x, w) => {
      const u = x + w / 2 - .5, amp = Math.max(0, Math.abs(u) - .17) * (.12 + .22 * a.speed);
      cut(ctx, pic, S, x, 0, w + .004, 1, x, amp * Math.sin(a.walk * 1.7 - Math.abs(u) * 9));
    });
    return [0, 0];
  },
  worm(ctx, pic, S, a) {
    const reach = 1 + Math.sin(a.walk * 1.5) * .07 * (.3 + a.speed), lift = -Math.abs(Math.sin(a.walk * .75)) * .025 * a.speed;
    strips(26, (x, w) => {
      const u = x + w / 2 - .5, dy = Math.sin(a.walk * 1.5 - u * 11) * .03 * (.25 + a.speed);
      cut(ctx, pic, S, x, .63, w + .004, .37, .5 + (x - .5) * reach, .63 + dy, w * reach + .004, .37);
    });
    cut(ctx, pic, S, 0, 0, 1, .635, 0, lift); return [0, lift];
  },
  legs(ctx, pic, S, a) {
    const q = Math.max(-.12, Math.min(.35, a.squash + Math.sin(a.walk * 1.6) * .05)), top = .5, foot = .98, h = (foot - top) * (1 - q), y = foot - h - top;
    cut(ctx, pic, S, 0, top, 1, foot - top, 0, foot - h, 1, h); cut(ctx, pic, S, 0, 0, 1, top + .01, 0, y); return [0, y];
  },
  gecko(ctx, pic, S, a) {
    const s = Math.sin(a.walk * 1.8) * (.1 + .9 * a.speed), y = -Math.abs(s) * .015;
    [[0, Math.max(0, s)], [.5, Math.max(0, -s)]].forEach(([x, up]) => cut(ctx, pic, S, x, .56, .5, .44, x + (x ? 1 : -1) * up * .02, .56, .5, .44 * (1 - up * .16)));
    cut(ctx, pic, S, 0, 0, 1, .565, 0, y); return [0, y];
  },
  treads(ctx, pic, S, a) {
    const y = Math.sin(a.walk * 6) * .006 * a.speed, bump = -Math.abs(Math.sin(a.walk * 2.4)) * .014 * a.speed;
    cut(ctx, pic, S, 0, .69, 1, .31, 0, .69 + y); cut(ctx, pic, S, 0, 0, 1, .695, 0, bump); return [0, bump];
  },
};
const still = (ctx, pic, S) => { cut(ctx, pic, S, 0, 0, 1, 1); return [0, 0]; };

// look: { move, pic, stuckPic, sensor, sensorId, socket } from play.js; bot: the robot in the game state.
export function drawRobot(ctx, look, bot, t, reduce) {
  const S = bot.size, speed = reduce ? 0 : Math.min(1, Math.hypot(bot.vx, bot.vy) / 320);
  const pic = bot.stuck ? look.stuckPic : look.pic;
  ctx.save();
  ctx.rotate(bot.tilt + (bot.roll || 0));
  if (look.move !== 'legs') ctx.scale(1 + bot.squash * .3, 1 - bot.squash * .5);
  const [hx, hy] = (reduce ? still : PARTS[look.move] || still)(ctx, pic, S, { walk: bot.walk, speed, squash: bot.squash, t });
  if (look.sensor) {
    const w = S * (look.sensorId === 'water' ? .2 : .3), h = w * look.sensor.height / look.sensor.width, [sx, sy] = look.socket;
    ctx.drawImage(look.sensor, (sx / 100 - .5 + hx) * S - w / 2, (sy / 100 - .5 + hy) * S - h * .92, w, h);
  }
  ctx.restore();
}
