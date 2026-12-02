import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validate } from '../scripts/lib/validate.js';
import { buildData } from '../scripts/lib/build-data.js';
import { serializeEntity, parseEntity } from '../scripts/lib/entity-file.js';
import { encrypt } from '../public/app/article-crypto.js';

const country = { type: 'country', id: 'uk', fields: { name: 'UK', continent: 'europe' }, body: '' };
const band = { type: 'band', id: 'sam-lee', fields: { name: 'Sam Lee', countries: ['uk'] }, body: '' };
const BLOB = await encrypt('tajný text', '0-1-2-5-8');
const art = (fields = {}, id = 'sam-lee-clanek') => ({ type: 'article', id, fields: { name: 'Sam Lee', source: 'https://example.com/x', text: BLOB, bands: ['sam-lee'], ...fields }, body: 'Shrnutí.' });

test('valid article passes validate', () => {
  assert.deepEqual(validate([country, band, art()]), []);
});

test('article without source, with non-http source, or with plain-text "text" is rejected', () => {
  assert.match(validate([country, band, art({ source: undefined })]).join('\n'), /source/);
  assert.match(validate([country, band, art({ source: 'ftp://x' })]).join('\n'), /source/);
  assert.match(validate([country, band, art({ text: 'plain text of the article' })]).join('\n'), /text/);
  assert.match(validate([country, band, art({ text: undefined })]).join('\n'), /text/);
});

test('article refers to unknown band is rejected', () => {
  assert.match(validate([country, band, art({ bands: ['nobody'] })]).join('\n'), /nobody/);
});

test('article id colliding with a band id is rejected', () => {
  assert.match(validate([country, band, art({}, 'sam-lee')]).join('\n'), /both band and article/);
});

test('buildData puts articles in data.articles with encrypted text only', () => {
  const data = buildData([country, band, art()]);
  assert.equal(data.articles.length, 1);
  assert.equal(data.articles[0].text, BLOB);
  assert.ok(!JSON.stringify(data).includes('tajný text'));
});

test('serialize/parse round-trip keeps text and writes refs as wikilinks', () => {
  const e = art();
  const file = serializeEntity(e);
  assert.match(file, /\[\[sam-lee\]\]/);
  const back = parseEntity('article', e.id, file);
  assert.equal(back.fields.text, BLOB);
  assert.deepEqual(back.fields.bands, ['sam-lee']);
  assert.equal(back.fields.source, 'https://example.com/x');
});
