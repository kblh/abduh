import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { addArticle } from '../scripts/lib/add-article.js';
import { parseEntity } from '../scripts/lib/entity-file.js';
import { decrypt } from '../public/app/article-crypto.js';

const G = '0-1-2-5-8';
const SENTENCE = 'Před tím, než se stal zpěvákem, byl Sam Lee odborníkem ve velmi odlišné disciplíně.';
const clip = (title = 'Sam Lee', source = 'https://doruzka.com/r-sam-lee/') => `---
title: "${title}"
source: "${source}"
author:
  - "[[UNI]]"
published:
created: 2026-12-02
tags:
  - "clippings"
---
| Rubriky: [Články](https://x/)

![](https://x/a.jpg) ${SENTENCE}
`;

function setup() {
  const d = mkdtempSync(join(tmpdir(), 'abduh-art-'));
  for (const s of ['bands', 'countries', 'styles', 'Clippings']) mkdirSync(join(d, s));
  writeFileSync(join(d, 'countries', 'uk.md'), '---\nname: UK\ncontinent: europe\n---\n');
  writeFileSync(join(d, 'bands', 'sam-lee.md'), '---\nname: Sam Lee\ncountries:\n  - uk\n---\n');
  writeFileSync(join(d, 'Clippings', 'Sam Lee.md'), clip());
  return d;
}
const args = (d, extra = {}) => ({ clippingPath: 'Sam Lee.md', summary: 'Rozhovor o folku.', bands: ['sam-lee'], countries: ['uk'], dataDir: d, gesture: G, ...extra });

test('writes an article with encrypted text and the summary as body, with no plain text in the file', async () => {
  const d = setup();
  const r = await addArticle(args(d));
  assert.equal(r.id, 'sam-lee-clanek', 'id gets a suffix when a band has the same id');
  const raw = readFileSync(join(d, 'articles', `${r.id}.md`), 'utf8');
  assert.ok(!raw.includes('Před tím'));
  assert.ok(!raw.includes('odborníkem'));
  const e = parseEntity('article', r.id, raw);
  assert.equal(e.body.trim(), 'Rozhovor o folku.');
  assert.equal(e.fields.author, 'UNI');
  assert.deepEqual(e.fields.bands, ['sam-lee']);
  assert.equal(await decrypt(e.fields.text, G), `![](https://x/a.jpg) ${SENTENCE}`);
});

test('moves the clipping to articles-text without the clippings tag', async () => {
  const d = setup();
  const r = await addArticle(args(d));
  assert.ok(!existsSync(join(d, 'Clippings', 'Sam Lee.md')));
  const kept = readFileSync(join(d, 'articles-text', `${r.id}.md`), 'utf8');
  assert.ok(kept.includes(SENTENCE));
  assert.ok(!kept.includes('clippings'));
});

test('a clipping with the same source regenerates the existing article, keeping links and summary', async () => {
  const d = setup();
  const first = await addArticle(args(d));
  const before = readFileSync(join(d, 'articles', `${first.id}.md`), 'utf8');
  writeFileSync(join(d, 'Clippings', 'Again.md'), clip('Sam Lee (nová verze)').replace(SENTENCE, `${SENTENCE} Nová věta.`));
  const r = await addArticle({ clippingPath: 'Again.md', dataDir: d, gesture: G });
  assert.deepEqual(r, { id: first.id, created: false, regenerated: true });
  assert.equal(readdirSync(join(d, 'articles')).length, 1);
  assert.ok(!existsSync(join(d, 'Clippings', 'Again.md')));
  const e = parseEntity('article', first.id, readFileSync(join(d, 'articles', `${first.id}.md`), 'utf8'));
  assert.equal(e.fields.name, 'Sam Lee (nová verze)');
  assert.deepEqual(e.fields.bands, ['sam-lee']);
  assert.equal(e.body.trim(), 'Rozhovor o folku.');
  assert.match(await decrypt(e.fields.text, G), /Nová věta\./);
  assert.notEqual(readFileSync(join(d, 'articles', `${first.id}.md`), 'utf8'), before);
  assert.match(readFileSync(join(d, 'articles-text', `${first.id}.md`), 'utf8'), /Nová věta\./);
});

test('regenerating with new bands or summary replaces them, an unknown band rejects and keeps the clipping', async () => {
  const d = setup();
  const first = await addArticle(args(d));
  writeFileSync(join(d, 'Clippings', 'Again.md'), clip());
  await assert.rejects(addArticle({ clippingPath: 'Again.md', bands: ['nobody'], dataDir: d, gesture: G }), /nobody/);
  assert.ok(existsSync(join(d, 'Clippings', 'Again.md')));
  await addArticle({ clippingPath: 'Again.md', summary: 'Nové shrnutí.', dataDir: d, gesture: G });
  const e = parseEntity('article', first.id, readFileSync(join(d, 'articles', `${first.id}.md`), 'utf8'));
  assert.equal(e.body.trim(), 'Nové shrnutí.');
});

test('missing or invalid gesture rejects before writing anything', async () => {
  const d = setup();
  await assert.rejects(addArticle(args(d, { gesture: '' })), /gesture|ABDUH_ARTICLE_KEY/);
  await assert.rejects(addArticle(args(d, { gesture: '0-1' })));
  assert.ok(!existsSync(join(d, 'articles')));
  assert.ok(existsSync(join(d, 'Clippings', 'Sam Lee.md')));
});

test('unknown band rejects and leaves the clipping in place', async () => {
  const d = setup();
  await assert.rejects(addArticle(args(d, { bands: ['nobody'] })), /nobody/);
  assert.ok(existsSync(join(d, 'Clippings', 'Sam Lee.md')));
  assert.ok(!existsSync(join(d, 'articles-text')));
});

test('summary is required', async () => {
  const d = setup();
  await assert.rejects(addArticle(args(d, { summary: '  ' })), /summary/);
});

test('clipping with tags as a plain string is still filed and moved', async () => {
  const d = setup();
  writeFileSync(join(d, 'Clippings', 'Sam Lee.md'), clip().replace('tags:\n  - "clippings"', 'tags: clippings'));
  const r = await addArticle(args(d));
  assert.ok(!existsSync(join(d, 'Clippings', 'Sam Lee.md')));
  assert.ok(!readFileSync(join(d, 'articles-text', `${r.id}.md`), 'utf8').includes('clippings'));
});

test('two articles with the same title get different ids', async () => {
  const d = setup();
  writeFileSync(join(d, 'Clippings', 'A.md'), clip('Rozhovor', 'https://x/a'));
  writeFileSync(join(d, 'Clippings', 'B.md'), clip('Rozhovor', 'https://x/b'));
  const a = await addArticle(args(d, { clippingPath: 'A.md', bands: [] }));
  const b = await addArticle(args(d, { clippingPath: 'B.md', bands: [] }));
  assert.notEqual(a.id, b.id);
  assert.equal(b.id, 'rozhovor-2');
});

test('reencryptArticles rebuilds the encrypted text from articles-text with current cleaning rules', async () => {
  const { reencryptArticles } = await import('../scripts/lib/add-article.js');
  const d = setup();
  const r = await addArticle(args(d));
  const f = join(d, 'articles-text', `${r.id}.md`);
  writeFileSync(f, readFileSync(f, 'utf8') + '\n<iframe src="x"></iframe>\n');
  const done = await reencryptArticles({ dataDir: d, gesture: G });
  assert.deepEqual(done, [r.id]);
  const e = parseEntity('article', r.id, readFileSync(join(d, 'articles', `${r.id}.md`), 'utf8'));
  const text = await decrypt(e.fields.text, G);
  assert.ok(text.includes(SENTENCE));
  assert.ok(!text.includes('iframe'));
  assert.equal(e.body.trim(), 'Rozhovor o folku.');
});
