import { test } from 'node:test';
import assert from 'node:assert/strict';
import { project, unproject, WIDTH, HEIGHT } from '../public/app/map/project.js';
import { spread, fitCount, fitZoom, DOT_PX } from '../public/app/map/spread.js';
import { cluster } from '../public/app/map/cluster.js';

test('project/unproject round-trip and map corners', () => {
  assert.deepEqual(project(84, -180), { x: 0, y: 0 });
  const p = project(-58, 180);
  assert.equal(p.x, WIDTH); assert.equal(p.y, HEIGHT);
  const u = unproject(project(50.08, 14.42).x, project(50.08, 14.42).y);
  assert.ok(Math.abs(u.lat - 50.08) < 1e-9 && Math.abs(u.lng - 14.42) < 1e-9);
});

const MAXK = 16;

test('bands spread inside a big country once they fit at this zoom, none on the same spot', () => {
  const items = Array.from({ length: 12 }, (_, i) => ({ id: `b${i}`, x: 500, y: 200, r: 60 }));
  const pos = [...spread(items, 8, MAXK).values()];
  assert.equal(pos.length, 12);
  assert.ok(pos.every((p) => !p.outside && Math.hypot(p.x - 500, p.y - 200) <= 60));
  for (let i = 0; i < pos.length; i++) for (let j = i + 1; j < pos.length; j++) assert.ok(Math.hypot(pos[i].x - pos[j].x, pos[i].y - pos[j].y) * 8 > DOT_PX * 0.5);
});

test('while they do not fit yet, bands stay on the anchor (the clustering groups them), never on a dashed line', () => {
  const items = [{ id: 'a', x: 700, y: 120, r: 7 }, { id: 'b', x: 700, y: 120, r: 7 }];
  assert.equal(fitCount(7, 2) < 2, true);
  for (const p of spread(items, 2, MAXK).values()) assert.deepEqual([p.x, p.y, p.outside], [700, 120, false]);
  const deep = [...spread(items, fitZoom(2, 7) + 0.1, MAXK).values()];
  assert.ok(deep.some((p) => p.x !== 700 || p.y !== 120));
  assert.ok(deep.every((p) => !p.outside));
});

test('a country that can never hold them sends the overflow to a ring outside, only at deep zoom', () => {
  const items = Array.from({ length: 30 }, (_, i) => ({ id: `b${i}`, x: 700, y: 120, r: 2 }));
  assert.ok([...spread(items, 4, MAXK).values()].every((p) => !p.outside && p.x === 700));
  const pos = [...spread(items, MAXK, MAXK).values()];
  const out = pos.filter((p) => p.outside);
  assert.equal(out.length, 30 - fitCount(2, MAXK));
  assert.ok(out.every((p) => Math.hypot(p.x - 700, p.y - 120) >= 2 + DOT_PX / MAXK - 1e-9 && p.ax === 700));
});

test('bands never cover the country name: slots around it are skipped; waiting bands stay on the anchor, inside their country', () => {
  const labelW = 90, k = 16;
  const items = Array.from({ length: 6 }, (_, i) => ({ id: `b${i}`, x: 500, y: 200, r: 60, labelW }));
  const pos = [...spread(items, k, MAXK).values()];
  assert.equal(pos.length, 6);
  for (const p of pos) {
    const dx = (p.x - 500) * k, dy = (p.y - 200) * k;
    assert.ok(!(Math.abs(dx) < labelW / 2 + 18 && dy > -49 && dy < 25), `dot at ${dx.toFixed(0)},${dy.toFixed(0)} covers the name`);
  }
  const lone = spread([{ id: 'a', x: 500, y: 200, r: 20, labelW }], 3, MAXK).get('a');
  assert.deepEqual([lone.x, lone.y, lone.outside], [500, 200, false]);
});

test('a lone band stays on its anchor', () => {
  const pos = spread([{ id: 'a', x: 10, y: 10, r: 5 }, { id: 'b', x: 300, y: 90, r: 5 }], 3, MAXK);
  assert.deepEqual([pos.get('a').x, pos.get('a').y, pos.get('a').outside], [10, 10, false]);
  assert.deepEqual([pos.get('b').x, pos.get('b').y], [300, 90]);
});

test('placement is deterministic regardless of input order', () => {
  const a = { id: 'a', x: 1, y: 1, r: 30 }, b = { id: 'b', x: 1, y: 1, r: 30 }, c = { id: 'c', x: 1, y: 1, r: 30 };
  assert.deepEqual([...spread([a, b, c], 6, MAXK)].sort((p, q) => (p[0] < q[0] ? -1 : 1)), [...spread([c, a, b], 6, MAXK)].sort((p, q) => (p[0] < q[0] ? -1 : 1)));
});

test('cluster merges close points when zoomed out and separates them when zoomed in', () => {
  const pts = [{ id: 'a', x: 100, y: 100 }, { id: 'b', x: 110, y: 100 }, { id: 'c', x: 400, y: 100 }];
  const far = cluster(pts, 1, 30);
  assert.deepEqual(far.map((c) => c.items.length), [2, 1]);
  assert.equal(far[0].x, 105);
  assert.equal(cluster(pts, 4, 30).length, 3);
});
