// Underground 1: squeeze through a burrow, avoid bad air, and find a trapped beaver by its warmth.
import { MOVES, SENSORS, partById } from './parts.js';
import { sensorJobs } from './common.js';
import { tunnelLevel } from './levels/tunnel.js';

const FINDER = 'heat', WARNER = ['gas', 'echo'];
const DIG = [
  { id: 'soft', icon: '🐾', label: 'Dig softly', note: 'Slower, but nothing falls on the animal.' },
  { id: 'fast', icon: '⛏️', label: 'Dig fast', note: 'Quick, but rocks fly everywhere.' },
];
const AIR = [
  { id: 'around', icon: '↪️', label: 'Go around', note: 'Take another tunnel with clean air.' },
  { id: 'rush', icon: '💨', label: 'Rush through', note: 'Shorter, but the air is bad.' },
];
const stall = (progress, why, hint, question, stats) => ({ ok: false, progress, why, hint, question, ...stats });
const name = (id, fallback) => (partById(SENSORS, id) || { name: fallback }).name;
const jobs = (b) => sensorJobs(b.sense, FINDER, WARNER);

function evaluate(b) {
  const around = b.sense.includes('gas') && b.then2 === 'around';
  const base = { energy: 5 - (b.sense.length - 1), safety: (b.then === 'soft' ? 3 : 1) + (around ? 2 : 0), time: 60 };
  if (b.move === 'treads') return stall(24, 'Stuck! The tunnel is too narrow', 'Treads are too wide for a burrow.', 'Which animal wriggles through soil without any legs?', base);
  if (b.move === 'legs') return stall(24, 'Stuck! There is no room to jump', 'Springs need space above them.', 'Which animal stretches and squeezes to move underground?', base);
  if (b.move === 'fins') return stall(15, 'Stuck! Fins cannot crawl', 'Fins push water, and this tunnel has none.', 'Which animal lives in the soil and has a bendy body?', base);
  if (!b.sense.includes(FINDER)) {
    return stall(65, b.sense.includes('echo') ? 'Lost! Every pile sounds the same' : 'Lost! The nose cannot find a beaver', 'Rocks are cold, but a living animal is warm.', 'Which sensor feels warmth?', { ...base, part: 'sense' });
  }
  return { ok: true, ...base, stars: 1 + (base.energy >= 4 ? 1 : 0) + (base.safety >= 4 ? 1 : 0), progress: 100 };
}

export const burrowRescue = {
  id: 'burrow-rescue',
  finder: FINDER, warner: WARNER,
  moves: ['treads', 'fins', 'legs', 'worm'],
  sensors: ['echo', 'heat', 'gas'],
  maxSense: 2,
  defaultBuild: { move: null, sense: [], then: 'fast', then2: 'rush' },
  hint: 'The beaver is hiding between piles of rock. Rocks are cold, but a living animal is not. And what could warn you about bad air?',
  rules: [
    { key: 'then', label: 'Rule 1', ifText: (b) => `${name(jobs(b).find, 'A sensor')} finds the lost beaver`, options: DIG },
    {
      key: 'then2', label: 'Rule 2', available: (b) => b.sense.length > 1, lockedText: 'Pick a second sensor to open Rule 2.',
      ifText: (b) => (jobs(b).warn === 'gas' ? 'Gas smells bad air' : `${name(jobs(b).warn, 'A sensor')} finds danger`), options: AIR,
    },
  ],
  evaluate,
  summary: (b) => `${(partById(MOVES, b.move) || { name: '' }).name.toLowerCase()}, ${b.sense.join(' + ')} and ${b.sense.length > 1 ? 2 : 1} rule${b.sense.length > 1 ? 's' : ''}`,
  winBanner: 'You found the beaver!', winTitle: 'You found the beaver!',
  badgeCopy: 'You found a lost beaver with an earthworm-inspired robot.',
  tip: (out) => (out.stars === 3 ? 'Perfect! Soft digging and clean air all the way.' : 'For the third star, dig softly, and use the Gas sensor with "Go around".'),
  quizTip: 'Next: a quick 2-question quiz about earthworms.',
  images: ['emoji/beaver.svg'],
  level: tunnelLevel,
};
