// Checks that progress is saved safely: old saves, damaged saves, and the game open in two tabs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MISSIONS } from '../src/data/missions.js';
import { defOf } from '../src/game/registry.js';
import { clearSession } from '../src/game/session.js';

const KEY = 'roborescue-save-v1';
let store = {}, blocked = false;
const check = () => { if (blocked) throw new Error('blocked'); };
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
  getItem: (k) => { check(); return k in store ? store[k] : null; },
  setItem: (k, v) => { check(); store[k] = String(v); },
} });
let n = 0;
const tab = () => import(`../src/state.js?tab=${++n}`); // every import is a new tab with its own memory
const begin = (save) => { store = save === undefined ? {} : { [KEY]: typeof save === 'string' ? save : JSON.stringify(save) }; blocked = false; clearSession(); };
const saved = () => JSON.parse(store[KEY]);
const [flood, bridge] = MISSIONS, out = (id) => defOf(id).evaluate({ ...defOf(id).defaultBuild });
const win = (t, e, id, sparks = 1) => t.finishRun(e, id, {}, { ...out(id), ok: true, stars: 2, sparks });

test('two tabs: wins from both are kept', async () => {
  begin(); const a = await tab(), ea = a.addExplorer('Ana', 2);
  const b = await tab(), eb = b.current();
  win(a, ea, flood.id); win(b, eb, bridge.id); // b still holds the rescuer it read before a's win
  const e = saved().explorers[0];
  assert.deepEqual(Object.keys(e.progress).sort(), [flood.id, bridge.id].sort());
  assert.equal(e.badges.length, 2);
  a.sync(); assert.equal(a.totalStars(a.current()), 4);
});

test('two tabs: a deleted rescuer or a fresh start does not come back', async () => {
  begin(); const a = await tab(), ea = a.addExplorer('Ana', 1); win(a, ea, flood.id);
  const b = await tab(), eb = b.current();
  a.resetProgress(ea.id); b.setSetting('textSize', 'l');
  assert.deepEqual(saved().explorers[0].progress, {});
  a.deleteExplorer(ea.id);
  win(b, eb, bridge.id); b.recordQuiz(eb, bridge.id, 2, 2); b.recordQuiz(null, bridge.id, 2, 2); b.setTrail(eb, 'star'); b.saveBuild(eb, bridge.id, {});
  assert.deepEqual(saved().explorers, []);
  assert.equal(b.current(), null);
});

test('two tabs: each one keeps its own player', async () => {
  begin(); const a = await tab(), ea = a.addExplorer('Ana', 1);
  const b = await tab(); b.addExplorer('Bo', 3); a.sync();
  assert.equal(a.current().name, 'Ana'); assert.equal(b.current().name, 'Bo');
  win(a, ea, flood.id); b.sync();
  assert.equal(b.current().name, 'Bo'); assert.equal(b.explorers().length, 2); assert.equal(b.totalStars(b.current()), 0);
});

test('a save from an older version keeps everything', async () => {
  begin({ v: 1, current: 'x', explorers: [{ id: 'x', name: 'Ana', avatar: 3, seenGuide: true, created: 5, progress: { [flood.id]: { stars: 3, done: true, energy: 4 } }, badges: ['manta'], builds: {} }], settings: { sound: false, textSize: 'l' } });
  const a = await tab(), e = a.current();
  assert.equal(e.name, 'Ana'); assert.equal(e.avatar, 3); assert.equal(e.seenGuide, true); assert.equal(a.totalStars(e), 3);
  assert.equal(e.progress[flood.id].energy, 4); assert.deepEqual(e.badges, ['manta']); assert.equal(a.isDone(e, flood.id), true);
  assert.equal(a.settings().sound, false); assert.equal(a.settings().textSize, 'l');
});

test('damaged saves are repaired', async () => {
  const bad = ['not json', '{"explorers":[{"id"', 'null', '5', '[]', '{}', { explorers: null }, { explorers: {} }, { explorers: [null, 4, {}, { id: 7 }] }, { settings: null, explorers: 'x' },
    { current: 'x', settings: 3, explorers: [{ id: 'x' }] },
    { current: 'x', explorers: [null, { id: 'x', name: 9, avatar: 'zz', progress: { [flood.id]: null, [bridge.id]: { stars: 'many', sparks: null } }, badges: 'manta', builds: 2, stats: { [flood.id]: null, [bridge.id]: { runs: 'a', quiz: 5 } } }] }];
  for (const save of bad) {
    begin(save); const a = await tab(), e = a.current() || a.addExplorer('Ana', 1);
    assert.equal(typeof e.name, 'string'); assert.ok([1, 2, 3, 4].includes(e.avatar));
    assert.equal(a.totalStars(e), 0); assert.equal(a.totalSparks(e), 0); assert.ok(a.nextMission(e)); assert.equal(a.statsOf(e, bridge.id).runs, 0);
    win(a, e, flood.id, 5);
    assert.equal(a.totalStars(a.current()), 2, JSON.stringify(save)); assert.equal(a.trailOf(a.current()), 'star');
    assert.equal(saved().explorers.find((x) => x.id === e.id).progress[flood.id].stars, 2);
  }
});

test('with storage blocked, the game still plays from memory', async () => {
  begin(); blocked = true; const a = await tab(), e = a.addExplorer('Ana', 1);
  win(a, e, flood.id); a.sync();
  assert.equal(a.totalStars(a.current()), 2);
});

test('the best quiz score is kept', async () => {
  begin(); const a = await tab(), e = a.addExplorer('Ana', 1), quiz = () => a.statsOf(a.current(), flood.id).quiz.score;
  a.recordQuiz(e, flood.id, 1, 2); assert.equal(quiz(), 1);
  a.recordQuiz(e, flood.id, 2, 2); a.recordQuiz(e, flood.id, 0, 2); assert.equal(quiz(), 2);
});
