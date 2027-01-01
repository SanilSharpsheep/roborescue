// Mission 1: swim to the blocked culvert and clear the logs.
// `evaluate` is a pure function: build in, outcome out. No screens in here.

const THEN = [
  { id: 'push', icon: '💪', label: 'Push it out', note: 'Fast, but a hard push can be risky.' },
  { id: 'nudge', icon: '🤏', label: 'Nudge gently', note: 'A little slower, but much safer.' },
];
const SENSE_STALL = {
  heat: ['Heat sensor cannot see cold logs', 'Logs are not warm, so a heat sensor cannot spot them.'],
  water: ['Water sensor tells depth, not blockages', 'This sensor measures how deep the water is. It cannot spot a log.'],
  gas: ['Gas sensor cannot find logs', 'Gas sensors smell the air. They do not see things in the water.'],
};
const stall = (progress, why, hint, question, stats) => ({ ok: false, progress, why, hint, question, ...stats });

function evaluate(b) {
  const base = { energy: 4, safety: 5, time: 42 };
  const s = b.sense[0];
  if (b.move === 'treads') return stall(20, 'Stuck! Treads are sinking', 'Treads sink in deep water.', 'Which animal swims without wheels?', base);
  if (b.move === 'legs') return stall(30, 'Stuck! Springs cannot push water', 'Springy legs need something solid to push on.', 'Which animal glides through water with wide fins?', { ...base, energy: 2 });
  if (s !== 'echo') {
    const [why, hint] = SENSE_STALL[s] || SENSE_STALL.gas;
    return stall(60, `Lost! ${why}`, hint, 'Which sensor uses sound to find things?', { ...base, part: 'sense' });
  }
  const energy = b.move === 'fins' ? 4 : 3;
  const safety = b.then === 'nudge' ? 5 : 3;
  const time = (b.then === 'nudge' ? 58 : 42) + (b.move === 'worm' ? 20 : 0);
  return { ok: true, energy, safety, time, stars: 1 + (energy >= 4 ? 1 : 0) + (safety >= 4 ? 1 : 0), progress: 100 };
}

export const clearTheFlood = {
  id: 'clear-the-flood',
  scene: 'scenes/clear-the-flood.jpg',
  moves: ['treads', 'fins', 'legs', 'worm'],
  sensors: ['echo', 'heat', 'water'],
  maxSense: 1,
  defaultBuild: { move: null, sense: [], then: 'push' },
  hint: 'Blockages hide under murky water where you cannot see them. Which sensor uses sound to "see"?',
  rules: [{
    key: 'then', label: 'Rule 1',
    ifText: (b) => `${name(sensorJobs(b.sense).find, 'A sensor')} finds a blockage`,
    options: THEN, note: 'Rule 2 opens in Mission 2.',
  }],
  evaluate,
  summary: (b) => `${label(b.move)}, ${b.sense.join(' + ')} and 1 rule`,
  winBanner: 'You cleared the flood!', winTitle: 'You cleared the flood!',
  badgeCopy: 'You cleared a flooded culvert with your Rescue Bot.',
  tip: (out) => (out.stars === 3 ? 'Perfect! Energy and safety are both great.' : out.energy < 4 ? `Try a part that saves more energy for the ${out.stars === 2 ? 'third' : 'second'} star.` : 'Get safety to 4 for the third star. Try a gentler action.'),
  quizTip: 'Next: a quick 2-question quiz about your robot.',
  level: floodLevel,
};
import { MOVES, SENSORS, partById } from './parts.js';
import { sensorJobs } from './common.js';
import { floodLevel } from './levels/flood.js';
const name = (id, fallback) => (partById(SENSORS, id) || { name: fallback }).name;
const label = (id) => (partById(MOVES, id) || { name: '' }).name.toLowerCase();

