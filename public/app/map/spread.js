// Places bands that share a location, depending on the zoom k (screen px = map units * k).
// Bands go to the slots of a sunflower spiral (dotPx apart) inside their country, but only when they fit there at this
// zoom; until then they stay together near the anchor, where the clustering groups them. A country too small to ever
// hold them (even at maxK) sends the overflow to a ring outside it, once the zoom is deep enough (maxK / 2).
// The country name sits on the anchor: slots under (or too close to) it are skipped; bands that wait stay on the anchor
// (a cluster never leaves its country, so it may cover the name).
// Items: [{ id, x, y, r, labelW }] in map units (r = radius of the home country, labelW = width of its name in px).
// Returns Map id -> { x, y, ax, ay, outside, dense, ringN } (ringN = how many bands of the group sit on the outer ring).
export const DOT_PX = 84;
// groups that would need more than half of maxK to fit at DOT_PX pack tighter (and show no names)
export const DENSE_PX = 58;
const SPIRAL = 0.62;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const LABEL_HALF_H = 7, DOT_HALF = 18, NAME_BELOW = 24;

export const labelWidth = (text) => text.length * 5.4;
// the same rule decides whether the name is drawn and whether bands make room for it
export const labelShown = (r, k, w, maxK) => w > 0 && (2 * r * k >= w || k >= maxK / 2);

// spiral slots in px relative to the anchor, within limit px, skipping those that would cover the name
function slots(limit, w, dotPx) {
  const out = [];
  for (let j = 0; ; j++) {
    const rad = SPIRAL * dotPx * Math.sqrt(j);
    if (rad > limit) break;
    const dx = rad * Math.cos(j * GOLDEN), dy = rad * Math.sin(j * GOLDEN);
    if (w > 0 && Math.abs(dx) < w / 2 + DOT_HALF && dy > -(LABEL_HALF_H + DOT_HALF + NAME_BELOW) && dy < LABEL_HALF_H + DOT_HALF) continue;
    out.push({ dx, dy });
  }
  return out;
}

const slotsAt = (r, k, w, maxK, dotPx) => slots(r * 0.85 * k, labelShown(r, k, w, maxK) ? w : 0, dotPx);
export const fitCount = (r, k, w = 0, maxK = 48, dotPx = DOT_PX) => slotsAt(r, k, w, maxK, dotPx).length;
// the zoom at which n bands fit inside a country of radius r (maxK when never)
export function fitZoom(n, r, w = 0, maxK = 48, dotPx = DOT_PX) {
  for (let k = 0.5; k < maxK; k *= 1.04) if (fitCount(r, k, w, maxK, dotPx) >= n) return k;
  return maxK;
}

// spacing used for a group of n bands
export const groupPx = (n, r, w, maxK) => (slotsAt(r, maxK / 2, w, maxK, DOT_PX).length >= n ? DOT_PX : DENSE_PX);

export function spread(items, k, maxK) {
  const groups = new Map();
  for (const it of items) {
    const key = `${it.x.toFixed(1)}:${it.y.toFixed(1)}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(it);
  }
  const out = new Map();
  for (const list of groups.values()) {
    list.sort((a, b) => (a.id < b.id ? -1 : 1));
    const { x: ax, y: ay } = list[0];
    const r = Math.max(...list.map((i) => i.r ?? 0));
    const w = Math.max(...list.map((i) => i.labelW ?? 0));
    const n = list.length;
    const dotPx = groupPx(n, r, w, maxK);
    let ringN = 0;
    const at = (it, x, y, outside) => out.set(it.id, { x, y, ax, ay, outside, dense: dotPx < DOT_PX, get ringN() { return ringN; } });
    const here = slotsAt(r, k, w, maxK, dotPx);
    const wait = () => list.forEach((it) => at(it, ax, ay, false));
    let inside = 0;
    if (n <= here.length) inside = n;
    else if (slotsAt(r, maxK, w, maxK, dotPx).length >= n) { wait(); continue; }
    else if (k >= maxK / 2) inside = here.length;
    else { wait(); continue; }
    list.slice(0, inside).forEach((it, i) => at(it, ax + here[i].dx / k, ay + here[i].dy / k, false));
    const rest = list.slice(inside);
    ringN = rest.length;
    if (rest.length) {
      const spacing = dotPx / k;
      const ring = Math.max(r + spacing, (rest.length * spacing) / (2 * Math.PI));
      rest.forEach((it, i) => {
        const ang = -Math.PI / 2 + (i / rest.length) * 2 * Math.PI;
        at(it, ax + ring * Math.cos(ang), ay + ring * Math.sin(ang), true);
      });
    }
  }
  return out;
}
