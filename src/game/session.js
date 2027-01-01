// What just happened in the current mission run (kept in memory only).
//   outcome  – set when a test run ends, never while it is still running
//   recorded – the build whose run is already saved, so seeing the same run again does not count twice
//   newBadge – true until the result screen has shown "New badge!" once
//   retry    – true only between tapping CHANGE PARTS and the builder opening
const EMPTY = { missionId: null, build: null, outcome: null, quizScore: null, recorded: null, newBadge: false, newTrail: null, retry: false };
export const session = { ...EMPTY };
// A run belongs to one rescuer: forget it when the rescuer changes or starts over.
export const clearSession = () => Object.assign(session, EMPTY);

const openRules = (def, b) => def.rules.filter((r) => r.options && (!r.available || r.available(b)));
// Same parts and rules? The order the sensors were tapped in and rules that are closed do not matter.
export function sameBuild(def, a, b) {
  const inUse = (x) => JSON.stringify([x.move, [...x.sense].sort(), openRules(def, x).map((r) => x[r.key])]);
  return inUse(a) === inUse(b);
}

// The bot the builder opens with. Normally it is empty: nothing is preselected (rule values are only fallbacks until the kid picks).
// After CHANGE PARTS it is the bot that just got stuck, so the kid can change one part. touched = rule keys the kid has chosen.
export function openBuilder(def) {
  const b = { ...def.defaultBuild, move: null, sense: [] }, touched = {};
  const back = session.retry && session.missionId === def.id && session.outcome && !session.outcome.ok;
  session.retry = false;
  if (!back) return { b, touched, stuck: null, stuckOut: null };
  const stuck = { ...session.build, sense: [...session.build.sense] };
  openRules(def, stuck).forEach((r) => { touched[r.key] = stuck[r.key]; });
  return { b: { ...stuck, sense: [...stuck.sense] }, touched, stuck, stuckOut: session.outcome };
}
