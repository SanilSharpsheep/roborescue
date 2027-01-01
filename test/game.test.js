// Runs every robot a kid can build. Start with: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { MISSIONS } from '../src/data/missions.js';
import { MOVE_HELP, SENSE_HELP, EXPLAIN } from '../src/data/help.js';
import { defOf } from '../src/game/registry.js';
import { createGame, step, ping, nextStep } from '../src/game/engine.js';
import { TRAILS } from '../src/data/trails.js';
import { BADGES } from '../src/data/badges.js';
import { QUIZZES } from '../src/game/quizzes.js';
import { MOVE_CLUES } from '../src/data/help.js';
import { session, clearSession, openBuilder, sameBuild } from '../src/game/session.js';
import { addExplorer, selectExplorer, resetProgress, finishRun, statsOf, missionState, totalSparks, trailOf } from '../src/state.js';

function allBuilds(def) {
  const senses = def.sensors.flatMap((a) => [[a], ...(def.maxSense > 1 ? def.sensors.filter((b) => b !== a).map((b) => [a, b]) : [])]);
  return def.moves.flatMap((move) => senses.flatMap((sense) => {
    let builds = [{ ...def.defaultBuild, move, sense }];
    for (const r of def.rules) if (r.options && (!r.available || r.available({ sense }))) builds = builds.flatMap((b) => r.options.map((o) => ({ ...b, [r.key]: o.id })));
    return builds;
  }));
}
const ruleText = (def, b) => def.rules.filter((r) => !r.available || r.available(b)).map((r) => r.ifText(b));

for (const m of MISSIONS) {
  const def = defOf(m.id), builds = allBuilds(def);
  test(`${m.title}: results are complete and 3 stars are possible`, () => {
    for (const b of builds) {
      const out = def.evaluate(b);
      if (out.ok) assert.ok(out.stars >= 1 && out.stars <= 3);
      else assert.ok(out.why && out.hint && out.question && out.progress < 100);
    }
    assert.ok(builds.some((b) => def.evaluate(b).stars === 3));
  });
  if (def.maxSense > 1) test(`${m.title}: the order sensors are tapped in changes nothing`, () => {
    for (const b of builds) {
      const swapped = { ...b, sense: [...b.sense].reverse() };
      assert.deepEqual(ruleText(def, b), ruleText(def, swapped));
      assert.deepEqual(def.evaluate(b), def.evaluate(swapped));
    }
  });
  test(`${m.title}: the rule never claims a sensor found something it cannot find`, () => {
    for (const b of builds) assert.match(ruleText(def, b)[0], b.sense.includes(def.finder || 'echo') ? new RegExp(`^${def.finder || 'echo'} finds `, 'i') : /^A sensor finds /);
  });
  test(`${m.title}: a stuck bot is marked with the part that must change`, () => {
    for (const b of builds) {
      const out = def.evaluate(b); if (out.ok) continue;
      const fixes = builds.filter((x) => def.evaluate(x).ok);
      if (out.part === 'sense') assert.ok(!b.sense.includes(def.finder || 'echo'));
      else assert.ok(!fixes.some((x) => x.move === b.move));
    }
  });
}

test('every part and sensor on offer has a help card', () => {
  for (const m of MISSIONS) {
    for (const id of defOf(m.id).moves) assert.ok(MOVE_HELP.some((h) => h.id === id), id);
    for (const id of defOf(m.id).sensors) assert.ok(SENSE_HELP.some((h) => h.id === id), id);
  }
});

test('help does not recommend a part for a job it always fails at', () => {
  const card = (list, id) => { const h = list.find((x) => x.id === id); return h.description + ' ' + h.bestFor; };
  assert.doesNotMatch(card(MOVE_HELP, 'treads') + EXPLAIN.treads, /debris/i);
  assert.doesNotMatch(card(MOVE_HELP, 'legs'), /bridge|debris|mud/i);
  assert.doesNotMatch(card(MOVE_HELP, 'fins'), /underwater missions/i);
  assert.doesNotMatch(card(SENSE_HELP, 'heat'), /animal rescue/i);
});

// ----- playing: what is saved, and which bot the builder opens with -----
const flood = defOf('clear-the-flood'), bridge = defOf('inspect-the-bridge');
const start = (def, build) => Object.assign(session, { missionId: def.id, build, outcome: null }); // TEST MY BOT
const finish = (e, def, build) => { start(def, build); finishRun(e, def.id, build, def.evaluate(build)); };
const STUCK = { move: 'treads', sense: ['echo'], then: 'push' }, WIN = { move: 'fins', sense: ['echo'], then: 'push' };

test('a win is saved when the run ends, counts once and opens the next mission', () => {
  const e = addExplorer('Tester', 1);
  assert.equal(missionState(e, MISSIONS[1]), 'locked');
  finish(e, flood, WIN);
  assert.equal(missionState(e, MISSIONS[1]), 'open');
  assert.deepEqual(e.badges, ['manta']);
  assert.equal(session.newBadge, true);
  finishRun(e, flood.id, WIN, flood.evaluate(WIN)); // browser Back shows the same run again
  assert.equal(statsOf(e, flood.id).runs, 1);
  finish(e, flood, { ...WIN }); // a second win
  assert.equal(session.newBadge, false);
  assert.equal(statsOf(e, flood.id).runs, 2);
});

test('CHANGE PARTS brings the stuck bot back once; other visits start empty', () => {
  const e = addExplorer('Tester', 1);
  finish(e, flood, STUCK);
  assert.equal(openBuilder(flood).b.move, null);
  session.retry = true;
  const r = openBuilder(flood);
  assert.deepEqual([r.b, r.touched], [STUCK, { then: 'push' }]);
  assert.notEqual(r.b.sense, STUCK.sense);
  assert.equal(openBuilder(flood).stuck, null);
  session.retry = true;
  assert.equal(openBuilder(bridge).stuck, null);
});

test('a run that was stopped early is not a stuck bot', () => {
  addExplorer('Tester', 1);
  start(flood, STUCK); session.retry = true;
  assert.equal(openBuilder(flood).stuck, null);
});

test('a rule nobody can see does not make a stuck bot look changed', () => {
  const a = { move: 'gecko', sense: ['heat'], then2: 'work' };
  assert.ok(sameBuild(bridge, a, { ...a, then2: 'climb' }));
  assert.ok(sameBuild(bridge, { ...a, sense: ['echo', 'water'] }, { ...a, sense: ['water', 'echo'] }));
  assert.ok(!sameBuild(bridge, { ...a, sense: ['heat', 'water'] }, { ...a, sense: ['heat', 'water'], then2: 'climb' }));
  assert.ok(!sameBuild(bridge, a, { ...a, move: 'fins' }));
});

test('a run never carries over to another rescuer or past Start over', () => {
  const a = addExplorer('A', 1); finish(a, flood, WIN);
  resetProgress(a.id);
  assert.equal(session.build, null);
  finish(a, flood, WIN);
  assert.equal(missionState(a, MISSIONS[1]), 'open');
  const b = addExplorer('B', 2);
  assert.equal(session.outcome, null);
  finish(b, flood, STUCK); selectExplorer(a.id);
  assert.equal(session.build, null);
  clearSession();
});

// ----- playing the missions: a pretend player drives every robot -----
const random = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
function playThrough(def, b, { seed = 7, player = () => {}, limit = 120, reduce = false } = {}) {
  const out = def.evaluate(b), g = createGame(def, b, out, { rand: random(seed), reduce });
  let t = 0; const heard = new Set();
  while (g.status !== 'over' && t < limit) { player(g, t); step(g, 1 / 30); t += 1 / 30; heard.add(g.say); assert.ok(Number.isFinite(g.bot.x + g.bot.y), 'the robot is somewhere'); }
  return { g, out, t, heard };
}
const auto = (g) => { if (g.status === 'play') g.auto = true; };
// Steers and scans only the way a kid can: with a target and the sensor button.
const kid = (g) => { const n = nextStep(g); if (!n) return; if (n.ping && Math.hypot(n.x - g.bot.x, n.y - g.bot.y) < (n.within || 60)) ping(g); else g.target = { x: n.x, y: n.y }; };
const endsAs = (r, b) => { assert.equal(r.g.status, 'over', `never ended: ${JSON.stringify(b)} said "${r.g.say}" at ${Math.round(r.g.bot.x)},${Math.round(r.g.bot.y)}`); assert.equal(r.g.bot.stuck, !r.out.ok, JSON.stringify(b)); };

for (const m of MISSIONS) {
  const def = defOf(m.id), builds = allBuilds(def);
  test(`${m.title}: every robot can be played to the end that its parts deserve`, () => {
    for (const b of builds) for (const seed of [3, 7, 11, 42]) { const r = playThrough(def, b, { player: kid, seed }); endsAs(r, b); if (r.out.ok) assert.equal(r.g.progress, 1); }
  });
  test(`${m.title}: "Help me" finishes every robot by itself, also with less motion`, () => {
    for (const b of builds) for (const reduce of [false, true]) endsAs(playThrough(def, b, { player: auto, reduce }), b);
  });
  test(`${m.title}: random steering never breaks the game, and Help me can still finish it`, () => {
    for (const b of builds) {
      const r = random(b.move.length * 31 + b.sense.length);
      endsAs(playThrough(def, b, { limit: 160, player: (g, t) => { if (t > 25) { g.dir = { x: 0, y: 0 }; auto(g); } else if (r() < .1) { g.dir = { x: Math.round(r() * 2 - 1), y: Math.round(r() * 2 - 1) }; if (r() < .3) g.target = { x: r() * g.w, y: r() * g.h }; if (r() < .3) ping(g); } } }), b);
    }
  });
  test(`${m.title}: a wrong robot ends by itself when nobody touches it; a right one waits`, () => {
    for (const b of builds) { const r = playThrough(def, b, { limit: 70 }); if (r.out.ok) assert.equal(r.g.status, 'play'); else endsAs(r, b); }
  });
  test(`${m.title}: all stars can be reached`, () => {
    const b = builds.find((x) => def.evaluate(x).stars === 3);
    const r = playThrough(def, b, { player: (g) => { const left = g.sparks.filter((s) => !s.got && !(g.skip || []).includes(s)); const s = left[0]; if (!s || (def.id === 'burrow-rescue' && s.x > g.bot.x + 500)) return kid(g); g.chase = g.chase === s ? s : (g.chaseT = g.t, s); if (g.t - g.chaseT > 6) { (g.skip ||= []).push(s); return; } g.target = { x: s.x, y: s.y }; } });
    assert.equal(r.g.got, r.g.sparks.length); assert.equal(r.g.sparks.length, 5);
  });
  test(`${m.title}: badge, quiz and clues are ready`, () => {
    assert.ok(BADGES.some((x) => x.id === m.badge)); assert.ok(QUIZZES[m.id].questions.every((q) => q.a[q.right])); assert.ok(MOVE_CLUES[m.id].length);
  });
}

test('rules speak up while the robot acts on them', () => {
  const said = (id, b) => [...playThrough(defOf(id), b, { player: kid }).heard].join(' | ');
  assert.match(said('clear-the-flood', { move: 'fins', sense: ['echo'], then: 'nudge' }), /IF Echo finds a blockage, THEN nudge/);
  assert.match(said('inspect-the-bridge', { move: 'gecko', sense: ['water', 'echo'], then2: 'climb' }), /IF Water feels the flood rising, THEN climb higher/);
  assert.match(said('deep-water-rescue', { move: 'octo', sense: ['echo', 'water'], then: 'gentle', then2: 'up' }), /IF Water says it is too deep, THEN swim up/);
  assert.match(said('burrow-rescue', { move: 'worm', sense: ['heat', 'gas'], then: 'soft', then2: 'around' }), /IF Gas smells bad air, THEN go around/);
});

test('each world opens its own first mission', () => {
  const e = addExplorer('Tester', 1), burrow = MISSIONS.find((m) => m.id === 'burrow-rescue');
  assert.equal(missionState(e, burrow), 'open');
  assert.equal(missionState(e, MISSIONS[2]), 'locked');
});

test('stars found on missions open new trails, and the best try counts', () => {
  const e = addExplorer('Tester', 1), run = (sparks) => { const b = { ...WIN }; start(flood, b); finishRun(e, flood.id, b, { ...flood.evaluate(b), sparks }); };
  run(3); assert.equal(totalSparks(e), 3); assert.equal(trailOf(e), 'bubbles'); assert.equal(session.newTrail, null);
  run(5); assert.equal(trailOf(e), 'star'); assert.equal(session.newTrail, 'star');
  run(1); assert.equal(totalSparks(e), 5); assert.equal(session.newTrail, null);
  assert.ok(TRAILS.every((t) => t.need <= MISSIONS.length * 5));
});

// ----- problems found while playing -----
const play1 = (id, b, seed = 7) => { const def = defOf(id); return createGame(def, b, def.evaluate(b), { rand: random(seed) }); };
const run = (g, s, each = () => {}) => { for (let t = 0; t < s && g.status === 'play'; t += 1 / 30) { each(g); step(g, 1 / 30); } };

test('tapping beside the road still moves the robot along the bridge', () => {
  for (const y of [80, 120, 150, 200, 230]) for (const x of [720, 800, 900]) {
    const g = play1('inspect-the-bridge', { move: 'gecko', sense: ['echo'], then2: 'climb' }); Object.assign(g.bot, { x: 636, y: 172 });
    g.target = { x, y }; run(g, 3); assert.ok(Math.abs(g.bot.x - x) < 30, `tap ${x},${y} ended at ${Math.round(g.bot.x)}`);
  }
});
test('the river bank never throws the robot across the picture', () => {
  const g = play1('clear-the-flood', { move: 'fins', sense: ['echo'], then: 'nudge' }); Object.assign(g.bot, { x: 250, y: 560 }); g.dir = { x: 0, y: 1 };
  run(g, 3, () => assert.ok(Math.hypot(g.bot.vx, g.bot.vy) < 900)); assert.ok(g.bot.x < 460);
});
test('a robot with one sensor never follows a second rule', () => {
  for (const [id, b] of [['burrow-rescue', { move: 'worm', sense: ['gas'], then: 'soft', then2: 'around' }], ['deep-water-rescue', { move: 'octo', sense: ['water'], then: 'gentle', then2: 'dive' }]]) {
    const r = playThrough(defOf(id), b, { player: auto }); for (const s of r.heard) assert.doesNotMatch(s, /^IF (Gas|Water)/);
  }
});
test('the deep water rule is told even if the sensor button was never used', () => {
  const g = play1('deep-water-rescue', { move: 'octo', sense: ['echo', 'water'], then: 'gentle', then2: 'up' }), heard = new Set();
  run(g, 4); g.dir = { x: 0, y: 1 }; run(g, 3, () => heard.add(g.say)); assert.ok([...heard].some((s) => /^IF Water/.test(s)));
});
test('the game does not take the controls from a player who is steering', () => {
  const g = play1('burrow-rescue', { move: 'worm', sense: ['echo'], then: 'soft' }); g.patience = 2; g.dir = { x: -1, y: 0 };
  run(g, 6); assert.equal(g.auto, false); g.dir = { x: 0, y: 0 }; run(g, 12); assert.equal(g.auto, true);
});
test('holding one arrow key follows the tunnel through its narrow part', () => {
  for (const y of [260, 330, 400]) {
    const g = play1('burrow-rescue', { move: 'worm', sense: ['heat'], then: 'soft' }); g.bot.y = y; g.dir = { x: 1, y: 0 };
    run(g, 9); assert.ok(g.bot.x > 1200, `stopped at ${Math.round(g.bot.x)},${Math.round(g.bot.y)}`);
  }
});
test('the down key finds the pillar from the road', () => {
  const g = play1('inspect-the-bridge', { move: 'gecko', sense: ['echo'], then2: 'climb' }); Object.assign(g.bot, { x: 680, y: 175 }); g.dir = { x: 0, y: 1 };
  run(g, 3); assert.ok(g.bot.y > 320, `at ${Math.round(g.bot.y)}`);
});
