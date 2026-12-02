import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseMarkdown } from '../public/app/ui/markdown.js';

const types = (src) => parseMarkdown(src).map((b) => b.type);
const flat = (inline) => inline.map((t) => t.text ?? flat(t.children)).join('');

test('empty string gives no blocks', () => {
  assert.deepEqual(parseMarkdown(''), []);
  assert.deepEqual(parseMarkdown('  \n\n '), []);
});

test('heading, paragraph, quote, list', () => {
  const blocks = parseMarkdown('### Nadpis\n\nOdstavec\ns zalomením.\n\n> citace\n\n- jedna\n- dvě');
  assert.deepEqual(blocks.map((b) => b.type), ['h', 'p', 'quote', 'ul']);
  assert.equal(blocks[0].level, 3);
  assert.equal(flat(blocks[1].inline), 'Odstavec s zalomením.');
  assert.equal(blocks[3].items.length, 2);
});

test('bold and italic become nested inline tokens', () => {
  const [p] = parseMarkdown('a **tučné** b *kurzíva* c');
  assert.deepEqual(p.inline.map((t) => t.type), ['text', 'b', 'text', 'i', 'text']);
  assert.equal(flat(p.inline), 'a tučné b kurzíva c');
});

test('http(s) link becomes a link token', () => {
  const [p] = parseMarkdown('viz [web](https://example.com/a?b=1) tady');
  const a = p.inline.find((t) => t.type === 'a');
  assert.equal(a.href, 'https://example.com/a?b=1');
  assert.equal(flat(a.children), 'web');
});

test('javascript: and data: links render as plain text', () => {
  for (const url of ['javascript:alert(1)', 'data:text/html,x', 'JavaScript:alert(1)']) {
    const [p] = parseMarkdown(`[klik](${url})`);
    assert.ok(p.inline.every((t) => t.type !== 'a'), url);
    assert.equal(flat(p.inline), 'klik');
  }
});

test('raw HTML stays literal text', () => {
  const [p] = parseMarkdown('<script>alert(1)</script> a <img src=x onerror=y>');
  assert.equal(p.inline.every((t) => t.type === 'text'), true);
  assert.equal(flat(p.inline), '<script>alert(1)</script> a <img src=x onerror=y>');
});

test('unclosed emphasis markers stay as text', () => {
  assert.equal(flat(parseMarkdown('2 * 3 a **bez konce')[0].inline), '2 * 3 a **bez konce');
  assert.deepEqual(types('x'), ['p']);
});

test('image in a paragraph becomes its own block with https src and caption', () => {
  const blocks = parseMarkdown('![foto](http://x.cz/a.jpg "(c) Autor") Text za obrázkem.');
  assert.deepEqual(blocks.map((b) => b.type), ['img', 'p']);
  assert.equal(blocks[0].src, 'https://x.cz/a.jpg');
  assert.equal(blocks[0].caption, '(c) Autor');
  assert.equal(flat(blocks[1].inline), 'Text za obrázkem.');
});

test('YouTube image URL becomes a video block, any watch/short form', () => {
  for (const u of ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://youtu.be/dQw4w9WgXcQ', 'https://www.youtube.com/embed/dQw4w9WgXcQ']) {
    assert.deepEqual(parseMarkdown(`![](${u})`).map((b) => [b.type, b.id]), [['video', 'dQw4w9WgXcQ']], u);
  }
});

test('image with a non-http URL is not rendered as an image', () => {
  for (const u of ['javascript:alert(1)', 'data:image/svg+xml,x']) {
    assert.ok(parseMarkdown(`![x](${u})`).every((b) => b.type === 'p'), u);
  }
});
