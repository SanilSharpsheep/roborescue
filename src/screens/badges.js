import { shell, pageHead } from '../ui/shell.js';
import { art, esc } from '../ui/util.js';
import { current, totalSparks, trailOpen, trailOf, setTrail } from '../state.js';
import { TRAILS } from '../data/trails.js';
import { icon } from '../ui/icons.js';
import { BADGES } from '../data/badges.js';

export function badges() {
  const e = current();
  const cells = BADGES.map((b) => {
    const got = e.badges.includes(b.id);
    return `<li class="card bcell ${got ? 'got' : ''}"><span class="bframe ${got ? '' : 'locked'}"><img src="${art(got ? b.img : 'emoji/locked.svg')}" alt=""></span><b>${got ? esc(b.name) : '???'}</b><small>${esc(b.from)}</small></li>`;
  }).join('');
  const found = totalSparks(e), trails = TRAILS.map((t) => (trailOpen(e, t)
    ? `<button type="button" class="chip" data-trail="${t.id}" aria-pressed="${trailOf(e) === t.id}">${t.icon} ${esc(t.name)}</button>`
    : `<span class="chip shut">${icon.lock} ${esc(t.name)}: find ${t.need} gears</span>`)).join('');
  return {
    title: 'Badges',
    html: shell('/badges', `${pageHead(`${e.name}'s badges`, `${e.badges.length} of ${BADGES.length} collected`)}<section class="card pad trails" aria-labelledby="trailh"><h2 id="trailh">Robot trails</h2><p class="sm">You found ${found} golden ${found === 1 ? 'gear' : 'gears'} on missions. Pick what your bot leaves behind it.</p><div class="chips">${trails}</div></section><ul class="badgewall">${cells}</ul>`),
    mount(root) {
      const all = root.querySelectorAll('[data-trail]');
      all.forEach((b) => { b.onclick = () => { setTrail(e, b.dataset.trail); all.forEach((x) => x.setAttribute('aria-pressed', x === b)); }; });
    },
  };
}
