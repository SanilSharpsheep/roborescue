// Mission 3: dive into the dark, find a trapped sea turtle and free it gently.
import { MOVES, SENSORS, partById } from './parts.js';
import { sensorJobs } from './common.js';
import { deepLevel } from './levels/deep.js';

const FREE = [
  { id: 'gentle', icon: '🤲', label: 'Free it gently', note: 'Untangle the net with soft arms.' },
  { id: 'pull', icon: '💥', label: 'Pull it free', note: 'Fast, but it could hurt the animal.' },
];
const DEPTH = [
  { id: 'up', icon: '⬆️', label: 'Swim up a bit', note: 'Stay in safer water.' },
  { id: 'dive', icon: '⬇️', label: 'Dive deeper', note: 'Uses more energy.' },
];
const stall = (progress, why, hint, question, stats) => ({ ok: false, progress, why, hint, question, ...stats });
const name = (id, fallback) => (partById(SENSORS, id) || { name: fallback }).name;

function evaluate(b) {
  const water = b.sense.includes('water');
  const swimsUp = water && b.then2 === 'up';
  const diveCost = water && b.then2 === 'dive' ? 1 : 0;
  const energy = Math.max(1, 5 - (b.sense.length - 1) - diveCost);
  const safety = Math.min(5, (b.then === 'gentle' ? 3 : 1) + (swimsUp ? 2 : 0));
  const base = { energy, safety, time: 70 };
  if (b.move === 'treads') return stall(15, 'Stuck! Treads sink to the bottom', 'Treads sink in deep water.', 'Which sea animal has soft arms that can hold things?', base);
  if (b.move === 'legs') return stall(20, 'Stuck! Springs cannot push water', 'Springy legs need something solid to push on.', 'Which sea animal has eight soft arms?', base);
  if (!b.sense.includes('echo')) return stall(50, 'Lost! It is too dark to see', 'It is dark and murky down here. Which sensor uses sound to see?', 'Which sensor uses sound to find things?', { ...base, part: 'sense' });
  if (b.move === 'fins') return stall(70, 'Stuck! Fins cannot untangle the net', 'Fins are great for swimming, but they cannot hold things gently.', 'Which sea animal has eight soft arms?', base);
  return { ok: true, energy, safety, time: 70, stars: 1 + (energy >= 4 ? 1 : 0) + (safety >= 4 ? 1 : 0), progress: 100, warned: swimsUp };
}

export const deepWaterRescue = {
  id: 'deep-water-rescue',
  scene: 'scenes/deep-water-rescue.jpg',
  moves: ['treads', 'fins', 'legs', 'octo'],
  sensors: ['echo', 'heat', 'water'],
  maxSense: 2,
  defaultBuild: { move: null, sense: [], then: 'pull', then2: 'dive' },
  hint: 'It is dark and deep. One sensor uses sound to find things. Another can tell when the water gets too deep. And how would you hold a scared animal?',
  rules: [
    { key: 'then', label: 'Rule 1', ifText: (b) => `${name(sensorJobs(b.sense).find, 'A sensor')} finds the trapped animal`, options: FREE },
    {
      key: 'then2', label: 'Rule 2', available: (b) => b.sense.length > 1, lockedText: 'Pick a second sensor to open Rule 2.',
      ifText: (b) => (sensorJobs(b.sense).warn === 'water' ? 'Water says it is too deep' : `${name(sensorJobs(b.sense).warn, 'A sensor')} finds danger`), options: DEPTH,
    },
  ],
  evaluate,
  summary: (b) => `${(partById(MOVES, b.move) || { name: '' }).name.toLowerCase()}, ${b.sense.join(' + ')} and ${b.sense.length > 1 ? 2 : 1} rule${b.sense.length > 1 ? 's' : ''}`,
  winBanner: 'You freed the turtle!', winTitle: 'You freed the turtle!',
  badgeCopy: 'You freed a trapped sea turtle with an octopus-inspired robot.',
  tip: (out) => (out.stars === 3 ? 'Perfect! Gentle, safe and full of energy.' : out.safety < 4 ? 'For the third star, free it gently, and use the Water sensor with "Swim up a bit".' : 'Try to save energy for the second star.'),
  quizTip: 'Next: a quick 2-question quiz about octopuses.',
  images: ['emoji/turtle.svg'],
  level: deepLevel,
};
