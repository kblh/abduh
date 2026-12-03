import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validate } from '../scripts/lib/validate.js';
import { parseHash, buildHash } from '../public/app/router.js';

const country = { type: 'country', id: 'uk', fields: { name: 'UK', continent: 'europe' }, body: '' };
const band = (location) => ({ type: 'band', id: 'x', fields: { name: 'X', countries: ['uk'], ...(location === undefined ? {} : { location }) }, body: '' });

test('band location is optional and must be [lat, lng] in range', () => {
  assert.deepEqual(validate([country, band()]), []);
  assert.deepEqual(validate([country, band([53.88, -2.66])]), []);
  for (const bad of [[1], [91, 0], [0, 181], 'Praha', ['a', 'b'], [1, 2, 3]]) {
    assert.match(validate([country, band(bad)]).join('\n'), /location/, JSON.stringify(bad));
  }
});

test('#/map is its own route and does not touch the graph routes', () => {
  assert.deepEqual(parseHash('#/map'), { route: 'map', id: null, query: {} });
  assert.equal(buildHash('map'), '#/map');
  assert.equal(parseHash('#/bands/x/graph').route, 'graph');
});
