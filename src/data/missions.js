// All missions, world by world. Each one gives one badge. The first mission of every open world can be played right away.
// scene: the picture on mission cards (inside public/art).
export const MISSIONS = [
  { world: 'water', id: 'clear-the-flood', order: 1, title: 'Clear the Flood', blurb: 'Help water flow again!', level: 'Level 1', badge: 'manta', scene: 'scenes/clear-the-flood.jpg', animal: { name: 'Manta ray', move: 'fins', img: 'bots/manta-front.webp', fact: 'Wide fins push water, so it glides without sinking.' } },
  { world: 'water', id: 'inspect-the-bridge', order: 2, title: 'Inspect the Bridge', blurb: 'Check for cracks!', level: 'Level 2', badge: 'gecko', scene: 'scenes/inspect-the-bridge.jpg', animal: { name: 'Gecko', move: 'gecko', img: 'bots/gecko-front.webp', fact: 'Tiny hairs on its toes help it stick to walls.' } },
  { world: 'water', id: 'deep-water-rescue', order: 3, title: 'Deep Water Rescue', blurb: 'Help an animal in trouble!', level: 'Level 3', badge: 'octopus', scene: 'scenes/deep-water-rescue.jpg', animal: { name: 'Octopus', move: 'octo', img: 'bots/octopus-front.webp', fact: 'Soft arms can hold things gently and squeeze through tiny gaps.' } },
  { world: 'underground', id: 'burrow-rescue', order: 1, title: 'Burrow Rescue', blurb: 'Find a lost beaver!', level: 'Level 1', badge: 'beaver', scene: 'worlds/underground.jpg', animal: { name: 'Earthworm', move: 'worm', img: 'bots/worm-front.webp', fact: 'It stretches thin, then squeezes short, to pull itself through soil.' } },
];
export const missionById = (id) => MISSIONS.find((m) => m.id === id);
export const missionsOf = (world) => MISSIONS.filter((m) => m.world === world);
export const missionAfter = (m) => MISSIONS.find((x) => x.world === m.world && x.order === m.order + 1) || null;
