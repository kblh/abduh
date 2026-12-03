import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseHash, buildHash } from '../public/app/router.js';

test('parseHash recognises the graph route', () => {
  assert.deepEqual(parseHash('#/styles/rai/graph'), { route: 'graph', kind: 'style', id: 'rai', query: {} });
  assert.deepEqual(parseHash('#/bands/tinariwen/graph'), { route: 'graph', kind: 'band', id: 'tinariwen', query: {} });
  assert.deepEqual(parseHash('#/instruments/oud/graph'), { route: 'graph', kind: 'instrument', id: 'oud', query: {} });
  assert.deepEqual(parseHash('#/tags/woman/graph'), { route: 'graph', kind: 'tag', id: 'woman', query: {} });
  assert.equal(parseHash('#/bands/b%C3%A9la/graph').id, 'béla');
});

test('unsupported map paths are notfound', () => {
  for (const h of ['#/countries/mali/graph', '#/cds/x/graph', '#/shelves/x/graph', '#/bands/x/foo', '#/bands/x/graph/y'])
    assert.equal(parseHash(h).route, 'notfound', h);
});

test('buildHash builds and round-trips the graph route', () => {
  assert.equal(buildHash('graph', { kind: 'band', id: 'béla' }), '#/bands/b%C3%A9la/graph');
  const p = parseHash(buildHash('graph', { kind: 'tag', id: 'woman' }));
  assert.deepEqual([p.route, p.kind, p.id], ['graph', 'tag', 'woman']);
});

test('legacy /map links still open the graph', () => {
  assert.deepEqual(parseHash('#/bands/tinariwen/map'), { route: 'graph', kind: 'band', id: 'tinariwen', query: {} });
});
