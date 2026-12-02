import { h } from './dom.js';

// Tiny, safe Markdown: headings, paragraphs, quotes, lists, **bold**, *italic*, [text](http…).
// Output is built from text nodes only; raw HTML is never interpreted.
const INLINE = /\*\*([^*]+)\*\*|\*([^*\s][^*]*?)\*|\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)\)/g;

function inline(src) {
  const out = [];
  let last = 0;
  const text = (t) => { if (t) out.push({ type: 'text', text: t }); };
  for (const m of src.matchAll(INLINE)) {
    text(src.slice(last, m.index));
    last = m.index + m[0].length;
    if (m[1] != null) out.push({ type: 'b', children: [{ type: 'text', text: m[1] }] });
    else if (m[2] != null) out.push({ type: 'i', children: [{ type: 'text', text: m[2] }] });
    else if (/^https?:\/\//i.test(m[4])) out.push({ type: 'a', href: m[4], children: [{ type: 'text', text: m[3] }] });
    else text(m[3]);
  }
  text(src.slice(last));
  return out;
}

export function parseMarkdown(src) {
  return String(src ?? '').split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean).map((b) => {
    const head = b.match(/^(#{1,6})\s+([\s\S]*)$/);
    if (head) return { type: 'h', level: head[1].length, inline: inline(head[2].replace(/\s*\n\s*/g, ' ')) };
    const lines = b.split('\n');
    if (lines.every((l) => /^>\s?/.test(l))) return { type: 'quote', inline: inline(lines.map((l) => l.replace(/^>\s?/, '')).join(' ')) };
    if (lines.every((l) => /^[-*]\s+/.test(l))) return { type: 'ul', items: lines.map((l) => inline(l.replace(/^[-*]\s+/, ''))) };
    return { type: 'p', inline: inline(lines.map((l) => l.trim()).join(' ')) };
  });
}

const node = (t) => {
  if (t.type === 'text') return t.text;
  const kids = t.children.map(node);
  if (t.type === 'b') return h('strong', null, kids);
  if (t.type === 'i') return h('em', null, kids);
  return h('a', { href: t.href, target: '_blank', rel: 'noopener noreferrer' }, kids);
};

export function renderMarkdown(src) {
  const blocks = parseMarkdown(src).map((b) => {
    if (b.type === 'h') return h(b.level <= 2 ? 'h2' : b.level === 3 ? 'h3' : 'h4', null, b.inline.map(node));
    if (b.type === 'quote') return h('blockquote', null, b.inline.map(node));
    if (b.type === 'ul') return h('ul', null, b.items.map((i) => h('li', null, i.map(node))));
    return h('p', null, b.inline.map(node));
  });
  return h('div', { class: 'prose article-text' }, blocks);
}
