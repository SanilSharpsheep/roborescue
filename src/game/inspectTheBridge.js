// Mission 2: crawl down the bridge pillars, find cracks, and stay safe when the flood rises.
import { MOVES, SENSORS, partById } from './parts.js';
import { sensorJobs } from './common.js';
import { bridgeLevel } from './levels/bridge.js';

const RULE2 = [
  { id: 'climb', icon: '🧗', label: 'Climb higher', note: 'Get out of the rising water.' },
  { id: 'work', icon: '🔧', label: 'Keep working', note: 'Stay put and finish the job.' },
];
const stall = (progress, why, hint, question, stats) => ({ ok: false, progress, why, hint, question, ...stats });
const name = (id, fallback) => (partById(SENSORS, id) || { name: fallback }).name;

function evaluate(b) {
  const two = b.sense.length > 1, base = { energy: two ? 4 : 5, safety: 2, time: 55 };
  if (b.move === 'treads') return stall(35, 'Stuck! Treads slip on wet stone', 'Wet stone is slippery for treads.', 'Which animal sticks to walls with tiny hairs on its toes?', base);
  if (b.move === 'fins') return stall(28, 'Stuck! Fins cannot climb', 'Fins are for swimming, not climbing.', 'Which animal climbs walls with sticky feet?', base);
  if (b.move === 'legs') return stall(32, 'Stuck! Springs bounce off the wall', 'Springs need flat ground to push on.', 'Which animal grips walls instead of bouncing?', base);
  if (!b.sense.includes('echo')) return stall(60, 'Lost! Cracks are too small to see', 'Cracks can be tiny. Which sensor uses sound to find them?', 'Which sensor uses sound to find things?', { ...base, part: 'sense' });
  const water = b.sense.includes('water');
  const safety = water ? (b.then2 === 'climb' ? 5 : 3) : 2;
  const stars = 1 + (base.energy >= 4 ? 1 : 0) + (safety >= 4 ? 1 : 0);
  return { ok: true, energy: base.energy, safety, time: 55, stars, progress: 100, warned: water && b.then2 === 'climb' };
}

export const inspectTheBridge = {
  id: 'inspect-the-bridge',
  scene: 'scenes/inspect-the-bridge.jpg',
  moves: ['treads', 'fins', 'legs', 'gecko'],
  sensors: ['echo', 'heat', 'water'],
  maxSense: 2,
  defaultBuild: { move: null, sense: [], then2: 'work' },
  hint: 'Cracks can be tiny. Which sensor uses sound to find them? And which one warns you if the water rises?',
  rules: [
    { key: 'rule1', label: 'Rule 1', ifText: (b) => `${name(sensorJobs(b.sense).find, 'A sensor')} finds a crack`, fixedThen: 'Mark it' },
    {
      key: 'then2', label: 'Rule 2', available: (b) => b.sense.length > 1,
      lockedText: 'Pick a second sensor to open Rule 2.',
      ifText: (b) => (sensorJobs(b.sense).warn === 'water' ? 'Water feels the flood rising' : `${name(sensorJobs(b.sense).warn, 'A sensor')} finds danger`),
      options: RULE2, note: 'Tip: which sensor can tell the water is rising?',
    },
  ],
  evaluate,
  summary: (b) => `${(partById(MOVES, b.move) || { name: '' }).name.toLowerCase()}, ${b.sense.join(' + ')} and ${b.sense.length > 1 ? 2 : 1} rule${b.sense.length > 1 ? 's' : ''}`,
  winBanner: 'You inspected the bridge!', winTitle: 'You inspected the bridge!',
  badgeCopy: 'You found cracks in a bridge with a gecko-inspired robot.',
  tip: (out) => (out.stars === 3 ? 'Perfect! Your robot got out before the flood rose.' : out.safety < 4 ? 'Use the Water sensor and "Climb higher" for the third star.' : 'Try a different build for more stars.'),
  quizTip: 'Next: a quick 2-question quiz about geckos.',
  lowText: true, // the robot walks along the top of this picture, so the text goes below it
  level: bridgeLevel,
};
