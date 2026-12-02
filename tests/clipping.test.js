import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseClipping } from '../scripts/lib/clipping.js';

const CLIP = `---
title: "Sam Lee"
source: "https://doruzka.com/r-sam-lee/"
author:
  - "[[UNI]]"
published:
created: 2026-12-02
description: "Petr Dorůžka - World music."
tags:
  - "clippings"
---
| Rubriky: [2025](https://doruzka.com/category/clanky/uni/2025/),[Články](https://doruzka.com/category/clanky/),[UNI](https://doruzka.com/category/clanky/uni/)

### Tichá řeka

![](https://doruzka.com/wp-content/uploads/2025/11/SLee2.jpg) Před tím, než se stal zpěvákem, byl Sam Lee odborníkem.

Druhý odstavec.
`;

test('parses title and source', () => {
  const c = parseClipping(CLIP);
  assert.equal(c.title, 'Sam Lee');
  assert.equal(c.source, 'https://doruzka.com/r-sam-lee/');
});

test('author as YAML list with wikilink becomes plain text', () => {
  assert.equal(parseClipping(CLIP).author, 'UNI');
});

test('empty author and published become empty strings', () => {
  const c = parseClipping(CLIP.replace('  - "[[UNI]]"\n', '').replace('author:\n', 'author:\n'));
  assert.equal(c.author, '');
  assert.equal(c.published, '');
});

test('several authors are joined, plain string author works', () => {
  assert.equal(parseClipping(CLIP.replace('  - "[[UNI]]"', '  - "A"\n  - "[[B|Bé]]"')).author, 'A, Bé');
  assert.equal(parseClipping(CLIP.replace('author:\n  - "[[UNI]]"', 'author: Karel')).author, 'Karel');
});

test('published date is kept as text', () => {
  assert.equal(parseClipping(CLIP.replace('published:', 'published: 2008-05-01')).published, '2008-05-01');
});

test('Rubriky line is removed from text and returned in rubriky', () => {
  const c = parseClipping(CLIP);
  assert.deepEqual(c.rubriky, ['2025', 'Články', 'UNI']);
  assert.ok(!c.text.includes('Rubriky'));
});

test('images are kept as Markdown with their remote URL', () => {
  const c = parseClipping(CLIP);
  assert.match(c.text, /!\[\]\(https:\/\/doruzka\.com\/wp-content\/uploads\/2025\/11\/SLee2\.jpg\) Před tím/);
});

test('raw <img> becomes a Markdown image', () => {
  assert.match(parseClipping(CLIP.replace('Druhý odstavec.', '<img src="https://x.cz/a.jpg" alt="a">')).text, /!\[\]\(https:\/\/x\.cz\/a\.jpg\)/);
});

test('YouTube iframe, linked thumbnail and bare link all become ![](watch url)', () => {
  const W = '![](https://www.youtube.com/watch?v=dQw4w9WgXcQ)';
  const t = (x) => parseClipping(CLIP.replace('Druhý odstavec.', x)).text;
  assert.ok(t('<iframe width="560" src="https://www.youtube.com/embed/dQw4w9WgXcQ?feature=oembed" allowfullscreen></iframe>').includes(W));
  assert.ok(t('[![Video](https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg)](https://youtu.be/dQw4w9WgXcQ)').includes(W));
  assert.ok(t('https://www.youtube.com/watch?v=dQw4w9WgXcQ').includes(W));
  assert.ok(!t('<iframe src="http://www.facebook.com/plugins/like.php"></iframe>').includes('facebook'));
});

test('frontmatter is not part of text', () => {
  const c = parseClipping(CLIP);
  assert.ok(!c.text.includes('clippings'));
  assert.ok(c.text.startsWith('### Tichá řeka'));
  assert.ok(c.text.endsWith('Druhý odstavec.'));
});

test('missing source or title throws', () => {
  assert.throws(() => parseClipping(CLIP.replace(/source:.*\n/, '')), /source/);
  assert.throws(() => parseClipping('no frontmatter'), /frontmatter/);
});

test('raw HTML left by the clipper is removed (iframe whole, other tags keep their text)', () => {
  const html = CLIP.replace('Druhý odstavec.', 'Druhý odstavec.\n\n<iframe src="http://www.facebook.com/plugins/like.php?a=1&amp;b=2" frameborder="0"></iframe>\n\nNový <b>tučný</b> řádek<br>další &amp;&nbsp;konec.\n\n<script>alert(1)</script>');
  const { text } = parseClipping(html);
  assert.ok(!/<|iframe|facebook|alert/.test(text), text);
  assert.match(text, /Nový tučný řádek\ndalší & konec\./);
  assert.ok(text.endsWith('konec.'));
});

test('a lone "<" in prose is kept', () => {
  assert.match(parseClipping(CLIP.replace('Druhý odstavec.', 'a < b a 2<3')).text, /a < b a 2<3/);
});
