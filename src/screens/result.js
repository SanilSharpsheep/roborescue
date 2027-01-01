import { topbar } from '../ui/topbar.js';
import { shell } from '../ui/shell.js';
import { esc, art, emoji } from '../ui/util.js';
import { current, isDone } from '../state.js';
import { TRAILS } from '../data/trails.js';
import { WORLDS, worldById } from '../data/worlds.js';
import { MISSIONS, missionById, missionAfter, missionsOf } from '../data/missions.js';
import { BADGES } from '../data/badges.js';
import { session } from '../game/session.js';
import { sounds } from '../ui/sound.js';
import { fmtTime } from '../game/common.js';
import { defOf } from '../game/registry.js';

export function result({ id }) {
  const e = current(), m = missionById(id), out = session.outcome, def = defOf(id);
  if (!m || !out || !out.ok) return { title: 'Result', html: '<div class="screen center-screen"><a class="btn blue" href="#/missions">Pick a mission</a></div>' };
  const first = session.newBadge; session.newBadge = false; // the win itself was saved when the test run ended (see finishRun)
  const badge = BADGES.find((x) => x.id === m.badge), next = missionAfter(m);
  const trail = TRAILS.find((t) => t.id === session.newTrail); session.newTrail = null;
  const world = worldById(m.world), finished = missionsOf(m.world).every((x) => isDone(e, x.id));
  const other = WORLDS.find((w) => w.open && w !== world && !missionsOf(w.id).every((x) => isDone(e, x.id)));
  const news = next ? `${next.title} is now open` : finished ? `You finished ${world.title}!` : '';
  const stars = [1, 2, 3].map((i) => `<span class="rs ${i <= out.stars ? 'on' : ''}">${emoji('star', '4rem')}</span>`).join('');
  const tip = def.tip(out);
  const animal = MISSIONS.map((x) => x.animal).find((a) => a.move === session.build.move); // the animal behind the body this robot really had
  setTimeout(() => { for (let i = 0; i < out.stars; i++) setTimeout(() => sounds.star(i), i * 250 + 200); }, 50);
  return {
    title: 'Great job!',
    html: shell('/missions', `${topbar({ back: `#/missions/${m.world}`, backLabel: 'Back to missions', title: m.title, h1: false })}<div class="resultgrid">
      <section class="card pad resmain"><img class="mascot" src="${art('mascot/cheer.webp')}" alt="">
        <h1>Great job, ${esc(e.name)}!</h1><p class="lead">${esc(def.winTitle)}</p><div class="rstars" aria-label="${out.stars} of 3 stars">${stars}</div><p class="sm">${esc(tip)}</p>
        <div class="stats"><div><span class="eyebrow">Energy</span><b>${out.energy} of 5</b></div><div><span class="eyebrow">Safety</span><b>${out.safety} of 5</b></div><div><span class="eyebrow">Time</span><b>${fmtTime(out.time)}</b></div>${out.sparks === undefined ? '' : `<div><span class="eyebrow">Gears</span><b>${out.sparks} of 5</b></div>`}</div>
        <p class="sm dim">Time is just for fun. It does not change your stars.</p>
        ${animal ? `<div class="animalnote"><img src="${art(animal.img)}" alt=""><p class="sm"><b>Inspired by the ${esc(animal.name.toLowerCase())}.</b> ${esc(animal.fact)}</p></div>` : ''}</section>
      <section class="card pad resside">
        ${first ? '<p class="eyebrow">New badge!</p>' : '<p class="eyebrow">Your badge</p>'}<span class="bframe big"><img src="${art(badge.img)}" alt=""></span><h2>${esc(badge.name)} Badge</h2>
        <p class="sm">${esc(def.badgeCopy)}</p>
        ${news ? `<p class="pill open">${esc(news)}</p>` : ''}
        ${trail ? `<p class="newtrail">${trail.icon} <b>New robot trail: ${esc(trail.name)}!</b></p>` : ''}
        <a class="btn blue" href="#/missions/${!next && other ? other.id : m.world}">CONTINUE</a><a class="link" href="#/build/${id}">${out.stars < 3 ? 'Replay for 3 stars' : 'Replay'}</a></section></div>`),
  };
}
