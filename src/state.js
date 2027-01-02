// Saved progress. Everything stays in this browser (localStorage). No accounts, no network.
import { MISSIONS } from './data/missions.js';
import { session, clearSession } from './game/session.js';
import { TRAILS } from './data/trails.js';

const KEY = 'roborescue-save-v1';
export const AVATARS = [1, 2, 3, 4];
const DEFAULTS = () => ({
  v: 1,
  current: null,
  explorers: [],
  settings: { sound: true, music: true, readAloud: true, textSize: 'm', reduceMotion: false, research: false },
  researchLog: [],
});

let lastRaw = null; // the saved text this tab last read or wrote
let state = DEFAULTS(); // the save is read at the end of this file

const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const obj = (x) => (isObj(x) ? x : {});
const num = (x) => (Number.isFinite(x) && x > 0 ? x : 0);
const objectsIn = (x, fix = (v) => v) => Object.fromEntries(Object.entries(obj(x)).filter(([, v]) => isObj(v)).map(([k, v]) => [k, fix(v)]));

// A save can be damaged (a half-written file, a browser clean-up tool). Repair what we can, so one bad part never stops the game.
function cleanExplorer(e) {
  return {
    ...e,
    name: typeof e.name === 'string' && e.name.trim() ? e.name : 'Rescuer',
    avatar: AVATARS.includes(e.avatar) ? e.avatar : AVATARS[0],
    progress: objectsIn(e.progress, (p) => ({ ...p, stars: Math.min(3, num(p.stars)), sparks: num(p.sparks) })),
    badges: Array.isArray(e.badges) ? e.badges.filter((b) => typeof b === 'string') : [],
    builds: objectsIn(e.builds),
    stats: objectsIn(e.stats, (s) => {
      const { quiz, ...rest } = s;
      return { ...rest, runs: num(s.runs), fails: num(s.fails), ...(isObj(quiz) && num(quiz.total) ? { quiz: { score: num(quiz.score), total: num(quiz.total) } } : {}) };
    }),
  };
}
function clean(data) {
  const d = obj(data), base = DEFAULTS(), st = { ...base.settings, ...obj(d.settings) };
  if (!st.musicTouched) st.music = true; // music was never switched by the player, so use the new default (on)
  if (!['s', 'm', 'l'].includes(st.textSize)) st.textSize = base.settings.textSize;
  const list = (Array.isArray(d.explorers) ? d.explorers : []).filter((e) => isObj(e) && typeof e.id === 'string' && e.id);
  return { ...base, ...d, settings: st, explorers: list.map(cleanExplorer) };
}

// The game can be open in two tabs. Each tab reads the newest save before it changes anything, so neither one undoes the other.
// Who is playing stays separate for each tab.
export function sync() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch { /* storage is blocked: keep what is in memory */ }
  if (!raw || raw === lastRaw) return;
  const first = lastRaw === null && !state.explorers.length, mine = state.current;
  lastRaw = raw;
  let data; try { data = JSON.parse(raw); } catch { return; }
  state = clean(data);
  if (!first) state.current = mine;
  if (!current()) state.current = null;
}
function save() {
  const raw = JSON.stringify(state);
  try { localStorage.setItem(KEY, raw); lastRaw = raw; } catch { /* private mode: keep in memory */ }
}
// The newest copy of a rescuer a screen is holding, or null if they were deleted in another tab.
const fresh = (e) => { sync(); return e ? explorerById(e.id) : null; };
const uid = () => Math.random().toString(36).slice(2, 10);

export const getState = () => state;
export const settings = () => state.settings;
export function markGuideSeen(id) { sync(); const e = explorerById(id); if (e) { e.seenGuide = true; save(); } }
export function setSetting(key, value) { sync(); state.settings[key] = value; if (key === 'music') state.settings.musicTouched = true; save(); }

export const explorers = () => state.explorers;
export const current = () => state.explorers.find((e) => e.id === state.current) || null;
export const explorerById = (id) => state.explorers.find((e) => e.id === id) || null;

export function addExplorer(name, avatar) {
  const e = { id: uid(), name: name.trim().slice(0, 12), avatar, created: Date.now(), progress: {}, badges: [], builds: {} };
  sync();
  state.explorers.push(e);
  state.current = e.id;
  clearSession();
  save();
  return e;
}
export function selectExplorer(id) { sync(); if (explorerById(id)) { state.current = id; clearSession(); save(); } }
export function deleteExplorer(id) {
  sync();
  state.explorers = state.explorers.filter((e) => e.id !== id);
  if (state.current === id) { state.current = null; clearSession(); }
  save();
}
export function logout() { sync(); state.current = null; clearSession(); save(); }
export function clearAllExplorers() { sync(); state.explorers = []; state.current = null; clearSession(); save(); }
export function resetProgress(id) {
  sync();
  const e = explorerById(id);
  if (e) { e.progress = {}; e.badges = []; e.stats = {}; clearSession(); save(); }
}

// ----- progress helpers -----
export const totalStars = (e) => Object.values(e.progress).reduce((n, p) => n + (p.stars || 0), 0);
export const levelOf = (e) => 1 + Math.floor(totalStars(e) / 10);
export const starsToNext = (e) => 10 - (totalStars(e) % 10);
export const isDone = (e, id) => !!(e.progress[id] && e.progress[id].done);
export function missionState(e, m) {
  if (isDone(e, m.id)) return 'done';
  const prev = MISSIONS.find((x) => x.world === m.world && x.order === m.order - 1);
  return !prev || isDone(e, prev.id) ? 'open' : 'locked';
}
export const nextMission = (e) => MISSIONS.find((m) => !isDone(e, m.id)) || null;
// Saves a win. Returns true if it earned a new badge.
export function recordResult(who, missionId, result) {
  const e = fresh(who); if (!e) return false;
  const old = e.progress[missionId] || { stars: 0 };
  e.progress[missionId] = { ...old, ...result, done: true, stars: Math.max(old.stars || 0, result.stars), sparks: Math.max(old.sparks || 0, result.sparks || 0) };
  const m = MISSIONS.find((x) => x.id === missionId);
  const newBadge = !!m && !e.badges.includes(m.badge);
  if (newBadge) e.badges.push(m.badge);
  save();
  return newBadge;
}

// ----- robot trails, opened by the golden gears collected on missions -----
export const totalSparks = (e) => Object.values(e.progress).reduce((n, p) => n + (p.sparks || 0), 0);
export const trailOpen = (e, t) => totalSparks(e) >= t.need;
export const trailOf = (e) => { const t = TRAILS.find((x) => x.id === e.trail); return t && trailOpen(e, t) ? t.id : 'bubbles'; };
export function setTrail(who, id) { const e = fresh(who); if (!e) return; e.trail = id; save(); }

// ----- Engineer Report: tries, stuck count and quiz score per mission (kept on this device only) -----
const blank = () => ({ runs: 0, fails: 0 });
export const statsOf = (e, id) => ({ ...blank(), ...((e.stats || {})[id] || {}) });
export function recordRun(who, id, ok) {
  const e = fresh(who); if (!e) return;
  const s = ((e.stats ||= {})[id] ||= blank());
  s.runs = (s.runs || 0) + 1;
  if (!ok) s.fails = (s.fails || 0) + 1;
  else if (s.solvedAfter === undefined) s.solvedAfter = s.fails || 0; // how many times it got stuck before the first win
  save();
}
// Keeps the best score, so playing a quiz again can only help.
export function recordQuiz(who, id, score, total) {
  const e = fresh(who); if (!e) return;
  const s = ((e.stats ||= {})[id] ||= blank());
  if (!s.quiz || score / total >= s.quiz.score / s.quiz.total) s.quiz = { score, total };
  save();
}

// Called when a test run ends. A win is saved right here, so leaving before the result screen cannot lose it.
export function finishRun(who, id, build, out) {
  session.outcome = out;
  if (session.recorded === build) return; // the same run seen again (browser Back): already counted
  session.recorded = build;
  recordRun(who, id, out.ok);
  const e = fresh(who);
  if (!out.ok || !e) return; // no rescuer: deleted in another tab, so there is nothing to save to
  const had = totalSparks(e);
  session.newBadge = recordResult(e, id, { stars: out.stars, energy: out.energy, safety: out.safety, time: out.time, sparks: out.sparks });
  const opened = TRAILS.filter((t) => t.need > had && t.need <= totalSparks(fresh(e))).pop();
  session.newTrail = opened ? opened.id : null;
  if (opened) setTrail(e, opened.id); // a new trail is used right away, so the kid sees it on the next mission
}

export function saveBuild(who, missionId, build) { const e = fresh(who); if (!e) return; (e.builds ||= {})[missionId] = { ...build }; save(); }
export const savedBuild = (e, missionId) => (e.builds || {})[missionId] || null;

sync();
