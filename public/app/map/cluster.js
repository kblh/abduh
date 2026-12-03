// Greedy grouping of points that would overlap on screen. Points: [{ id, x, y }] in map units, k = zoom, minDist in px.
// Returns [{ x, y, items }] with x, y = mean position (map units); a singleton cluster has one item.
export function cluster(points, k, minDist) {
  const limit = minDist / k;
  const out = [];
  for (const p of points) {
    const hit = out.find((c) => Math.hypot(c.x - p.x, c.y - p.y) < limit);
    if (hit) {
      hit.items.push(p);
      hit.x = hit.items.reduce((s, i) => s + i.x, 0) / hit.items.length;
      hit.y = hit.items.reduce((s, i) => s + i.y, 0) / hit.items.length;
    } else out.push({ x: p.x, y: p.y, items: [p] });
  }
  return out;
}
