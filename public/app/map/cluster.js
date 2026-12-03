// Greedy grouping of points that would overlap on screen. Points: [{ id, x, y }] in map units, k = zoom, minDist in px.
// Returns [{ x, y, items }] with x, y = mean position (map units); a singleton cluster has one item.
// A point joins the first cluster whose seed (its first point) is closer than minDist; a grid keeps this near-linear.
export function cluster(points, k, minDist) {
  const limit = minDist / k;
  const cell = (v) => Math.floor(v / limit);
  const grid = new Map();
  const out = [];
  for (const p of points) {
    const cx = cell(p.x), cy = cell(p.y);
    let hit = null;
    for (let i = cx - 1; i <= cx + 1 && !hit; i++) {
      for (let j = cy - 1; j <= cy + 1 && !hit; j++) {
        for (const c of grid.get(`${i}:${j}`) ?? []) if (Math.hypot(c.sx - p.x, c.sy - p.y) < limit) { hit = c; break; }
      }
    }
    if (hit) { hit.items.push(p); hit.sumX += p.x; hit.sumY += p.y; hit.x = hit.sumX / hit.items.length; hit.y = hit.sumY / hit.items.length; }
    else {
      const c = { x: p.x, y: p.y, sx: p.x, sy: p.y, sumX: p.x, sumY: p.y, items: [p] };
      out.push(c);
      const key = `${cx}:${cy}`;
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(c);
    }
  }
  return out.map(({ x, y, items }) => ({ x, y, items }));
}
