import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildStore } from '../public/app/store.js';
import { buildIndex, search } from '../public/app/search.js';
import { parseHash, buildHash } from '../public/app/router.js';
import { data } from './web-fixture-data.js';

const store = buildStore(data);
const idx = buildIndex(store);

test('articlesByBand groups by band', () => {
  assert.deepEqual(store.articlesByBand.get('kora-man').map((a) => a.id), ['sam-lee-clanek']);
  assert.equal(store.articlesByBand.get('ballake'), undefined);
});

test('store without data.articles still builds', () => {
  const { articles, ...rest } = data;
  const s = buildStore(rest);
  assert.equal(s.byId.articles.size, 0);
  assert.equal(s.articlesByBand.size, 0);
  assert.equal(search(buildIndex(s), 'sam').groups.articles.length, 0);
});

test('search finds an article by title, author and summary, diacritics-insensitive', () => {
  assert.deepEqual(search(idx, 'chava').groups.articles.map((h) => h.id), ['chava']);
  assert.deepEqual(search(idx, 'uni').groups.articles.map((h) => h.id), ['sam-lee-clanek']);
  assert.deepEqual(search(idx, 'pouste').groups.articles.map((h) => h.id), ['chava']);
  assert.deepEqual(search(idx, 'zpevak romy').groups.articles.map((h) => h.id), ['sam-lee-clanek']);
});

test('search does not match the encrypted text', () => {
  assert.equal(search(idx, 'v1').groups.articles.length, 0);
});

test('router parses article list and detail and buildHash round-trips', () => {
  assert.equal(parseHash('#/articles').route, 'articles');
  const d = parseHash('#/articles/sam-lee-clanek');
  assert.equal(d.route, 'article');
  assert.equal(d.id, 'sam-lee-clanek');
  assert.equal(buildHash('article', { id: 'sam-lee-clanek' }), '#/articles/sam-lee-clanek');
  assert.equal(parseHash('#/articles/x/map').route, 'notfound');
});

test('articles are grouped by country, style, instrument and tag', () => {
  for (const [map, key] of [['articlesByCountry', 'countries'], ['articlesByStyle', 'styles'], ['articlesByInstrument', 'instruments'], ['articlesByTag', 'tags']]) {
    for (const a of data.articles) for (const id of a[key] ?? []) assert.ok(store[map].get(id).some((x) => x.id === a.id), `${map} ${id}`);
  }
});
