// Saved progress. Everything stays in this browser (localStorage). No accounts, no network.
import { MISSIONS } from './data/missions.js';
import { session, clearSession } from './game/session.js';
import { TRAILS } from './data/trails.js';

const KEY = 'roborescue-save-v1';
const DEFAULTS = () => ({
  v: 1,
  current: null,
  explorers: [],
  settings: { sound: true, music: true, readAloud: true, textSize: 'm', reduceMotion: false, research: false },
  researchLog: [],
});

let memory = null; // used if localStorage is blocked
let state = load();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULTS();
    const data = JSON.parse(raw);
    const st = { ...DEFAULTS().settings, ...(data.settings || {}) };
    if (!st.musicTouched) st.music = true; // music was never switched by the player, so use the new default (on)
    return { ...DEFAULTS(), ...data, settings: st };
  } catch {
    return memory || DEFAULTS();
  }
}
function save() {
  memory = state;
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode: keep in memory */ }
}
const uid = () => Math.random().toString(36).slice(2, 10);

export const getState = () => state;
export const settings = () => state.settings;
export function markGuideSeen(id) { const e = explorerById(id); if (e) { e.seenGuide = true; save(); } }
export function setSetting(key, value) { state.settings[key] = value; if (key === 'music') state.settings.musicTouched = true; save(); }

export const explorers = () => state.explorers;
export const current = () => state.explorers.find((e) => e.id === state.current) || null;
export const explorerById = (id) => state.explorers.find((e) => e.id === id) || null;

export function addExplorer(name, avatar) {
  const e = { id: uid(), name: name.trim().slice(0, 12), avatar, created: Date.now(), progress: {}, badges: [], builds: {} };
  state.explorers.push(e);
  state.current = e.id;
  clearSession();
  save();
  return e;
}
export function selectExplorer(id) { if (explorerById(id)) { state.current = id; clearSession(); save(); } }
export function deleteExplorer(id) {
  state.explorers = state.explorers.filter((e) => e.id !== id);
  if (state.current === id) { state.current = null; clearSession(); }
  save();
}
export function logout() { state.current = null; clearSession(); save(); }
export function clearAllExplorers() { state.explorers = []; state.current = null; clearSession(); save(); }
export function resetProgress(id) {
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
export function recordResult(e, missionId, result) {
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
export function setTrail(e, id) { e.trail = id; save(); }

// ----- Engineer Report: tries, stuck count and quiz score per mission (kept on this device only) -----
const blank = () => ({ runs: 0, fails: 0 });
export const statsOf = (e, id) => ({ ...blank(), ...((e.stats || {})[id] || {}) });
export function recordRun(e, id, ok) {
  const s = ((e.stats ||= {})[id] ||= blank());
  s.runs = (s.runs || 0) + 1;
  if (!ok) s.fails = (s.fails || 0) + 1;
  else if (s.solvedAfter === undefined) s.solvedAfter = s.fails || 0; // how many times it got stuck before the first win
  save();
}
export function recordQuiz(e, id, score, total) {
  const s = ((e.stats ||= {})[id] ||= blank());
  s.quiz = { score, total };
  save();
}

// Called when a test run ends. A win is saved right here, so leaving before the result screen cannot lose it.
export function finishRun(e, id, build, out) {
  session.outcome = out;
  if (session.recorded === build) return; // the same run seen again (browser Back): already counted
  session.recorded = build;
  recordRun(e, id, out.ok);
  if (!out.ok) return;
  const had = totalSparks(e);
  session.newBadge = recordResult(e, id, { stars: out.stars, energy: out.energy, safety: out.safety, time: out.time, sparks: out.sparks });
  const opened = TRAILS.filter((t) => t.need > had && t.need <= totalSparks(e)).pop();
  session.newTrail = opened ? opened.id : null;
  if (opened) setTrail(e, opened.id); // a new trail is used right away, so the kid sees it on the next mission
}

export function saveBuild(e, missionId, build) { (e.builds ||= {})[missionId] = { ...build }; save(); }
export const savedBuild = (e, missionId) => (e.builds || {})[missionId] || null;
