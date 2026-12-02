import { h, s } from './dom.js';
import { MIN_POINTS } from '../article-crypto.js';

export function pointsFromPath(hits) {
  const out = [];
  for (const i of hits) if (Number.isInteger(i) && i >= 0 && i <= 8 && !out.includes(i)) out.push(i);
  return out;
}

// 3x3 grid; draw through dots with mouse or finger. onComplete(points) -> true/false (false = wrong, grid shakes and clears).
export function gestureGrid({ onComplete }) {
  const dots = Array.from({ length: 9 }, (_, i) => h('span', { class: 'gesture-dot', dataset: { i } }));
  const line = s('polyline', { class: 'gesture-line', points: '' });
  const lineSvg = s('svg', { class: 'gesture-svg', 'aria-hidden': 'true' }, line);
  const el = h('div', { class: 'gesture', role: 'group', 'aria-label': 'Nakreslete gesto' }, lineSvg, dots);
  let path = [];
  let drawing = false;

  const center = (i) => {
    const b = el.getBoundingClientRect();
    const d = dots[i].getBoundingClientRect();
    return [d.left + d.width / 2 - b.left, d.top + d.height / 2 - b.top];
  };
  const paint = (cursor) => {
    const pts = path.map(center);
    if (cursor) pts.push(cursor);
    line.setAttribute('points', pts.map((p) => p.join(',')).join(' '));
    dots.forEach((d, i) => d.classList.toggle('on', path.includes(i)));
  };
  const reset = () => { path = []; drawing = false; paint(); };
  const shake = () => {
    el.classList.remove('shake');
    void el.offsetWidth;
    el.classList.add('shake');
  };
  const hit = (e) => {
    const b = el.getBoundingClientRect();
    const x = e.clientX - b.left, y = e.clientY - b.top;
    return dots.findIndex((_, i) => { const [cx, cy] = center(i); return Math.hypot(cx - x, cy - y) < 30; });
  };
  const add = (e) => {
    const i = hit(e);
    if (i >= 0) path = pointsFromPath([...path, i]);
  };

  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    el.setPointerCapture?.(e.pointerId);
    reset();
    drawing = true;
    add(e);
    paint();
  });
  el.addEventListener('pointermove', (e) => {
    if (!drawing) return;
    add(e);
    const b = el.getBoundingClientRect();
    paint([e.clientX - b.left, e.clientY - b.top]);
  });
  el.addEventListener('pointerup', async () => {
    if (!drawing) return;
    drawing = false;
    const points = path;
    paint();
    if (points.length < MIN_POINTS) { shake(); reset(); return; }
    const ok = await onComplete(points);
    if (!ok) shake();
    reset();
  });
  el.addEventListener('pointercancel', reset);
  return { el, reset, shake };
}
