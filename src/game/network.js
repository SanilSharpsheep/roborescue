// Paths a robot can follow: points joined by tunnels (or bridge beams). r = how far it may wander from the middle line.
const clamp01 = (n) => Math.max(0, Math.min(1, n));
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function network(nodes, edges) {
  const at = (i) => ({ x: nodes[i][0], y: nodes[i][1] });
  const onEdge = (p, e) => {
    const a = at(e.a), b = at(e.b), dx = b.x - a.x, dy = b.y - a.y;
    const k = clamp01(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)), x = a.x + dx * k, y = a.y + dy * k;
    return { e, k, x, y, d: Math.hypot(p.x - x, p.y - y) };
  };
  const nearest = (p) => edges.filter((e) => e.on !== false).map((e) => onEdge(p, e)).sort((m, n) => (m.d - m.e.r) - (n.d - n.e.r))[0];
  return {
    nodes, edges, nearest,
    // Keep a point inside the paths.
    clamp(p) {
      const n = nearest(p);
      if (n.d > n.e.r) { const f = n.e.r / n.d; p.x = n.x + (p.x - n.x) * f; p.y = n.y + (p.y - n.y) * f; }
      return n;
    },
    // The next point to head for when walking from one place to another without leaving the paths.
    route(from, to) {
      const open = edges.filter((e) => e.on !== false), t = nearest(to);
      // Where paths meet, a robot stands in more than one of them; it may leave through any of those.
      let here = open.filter((e) => { const p = onEdge(from, e); return p.d <= e.r + 2; }); if (!here.length) here = [nearest(from).e];
      if (here.includes(t.e)) return to;
      const cost = new Map(), prev = new Map(), todo = new Set();
      for (const e of here) for (const i of [e.a, e.b]) { cost.set(i, dist(from, at(i))); todo.add(i); }
      while (todo.size) {
        const i = [...todo].sort((m, n) => cost.get(m) - cost.get(n))[0]; todo.delete(i);
        for (const e of open) {
          if (e.a !== i && e.b !== i) continue;
          const j = e.a === i ? e.b : e.a, c = cost.get(i) + dist(at(i), at(j));
          if (c < (cost.has(j) ? cost.get(j) : Infinity)) { cost.set(j, c); prev.set(j, i); todo.add(j); }
        }
      }
      const total = (i) => (cost.has(i) ? cost.get(i) + dist(at(i), t) : Infinity);
      let i = total(t.e.a) < total(t.e.b) ? t.e.a : t.e.b;
      if (!cost.has(i)) return to;
      const path = []; while (i !== undefined) { path.unshift(i); i = prev.get(i); }
      // Skip a corner once the robot is already in the path behind it.
      while (path.length > 1 && here.some((e) => (e.a === path[0] && e.b === path[1]) || (e.b === path[0] && e.a === path[1]))) path.shift();
      return dist(from, at(path[0])) < 8 && path.length === 1 ? to : at(path[0]);
    },
  };
}
