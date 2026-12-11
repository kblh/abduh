import { h } from '../ui/dom.js';
import { chip, countryLinks, prose, sectionTitle } from '../ui/components.js';
import { gestureGrid } from '../ui/gesture.js';
import { renderMarkdown } from '../ui/markdown.js';
import { decrypt, gestureKey } from '../article-crypto.js';
import { articleMeta, prettyStyle } from '../text.js';

// decrypted texts stay in memory until the page is reloaded (never persisted)
const unlocked = new Map();

export function render({ store, params }) {
  const a = store.byId.articles.get(params.id);
  const meta = articleMeta(a);
  const bands = (a.bands ?? []).map((id) => chip(store.byId.bands.get(id)?.name ?? id, `#/bands/${encodeURIComponent(id)}`, 'style'));
  const styles = (a.styles ?? []).map((id) => chip(prettyStyle(store.byId.styles.get(id)?.name ?? id), `#/styles/${encodeURIComponent(id)}`, 'style'));
  const instruments = (a.instruments ?? []).map((id) => chip(store.byId.instruments.get(id)?.name ?? id, `#/instruments/${encodeURIComponent(id)}`, 'instrument'));
  const tags = (a.tags ?? []).map((id) => chip(store.byId.tags.get(id)?.name ?? id, `#/tags/${encodeURIComponent(id)}`, 'tag'));
  const chips = [...bands, ...styles, ...instruments, ...tags];

  // full text: encrypted in data.json, opened by drawing the gesture (kept in memory only)
  const box = h('div', { class: 'article-lock' });
  const status = h('p', { class: 'hand-note', role: 'status' });
  const lock = () => {
    const grid = gestureGrid({
      onComplete: async (points) => {
        status.textContent = 'dešifruji…';
        try {
          const text = await decrypt(a.text, gestureKey(points));
          unlocked.set(a.id, text);
          box.replaceChildren(renderMarkdown(text));
          return true;
        } catch {
          status.textContent = 'nesprávné gesto';
          return false;
        }
      },
    });
    box.replaceChildren(h('p', { class: 'hand-note' }, 'Plný text je zamčený. Nakreslete gesto.'), grid.el, status);
  };
  if (unlocked.has(a.id)) box.replaceChildren(renderMarkdown(unlocked.get(a.id)));
  else lock();

  return h('article', { class: 'detail article-detail' },
    h('p', { class: 'breadcrumb' }, h('a', { href: '#/articles' }, 'Články'), ` / ${a.name}`),
    h('header', { class: 'detail-head' },
      h('div', { class: 'detail-main' },
        h('p', { class: 'eyebrow' }, 'ČLÁNEK'),
        h('h1', { class: 'detail-title' }, a.name),
        meta ? h('p', { class: 'hand-note' }, meta) : null,
        countryLinks(store, a.countries ?? []),
        h('p', null, h('a', { class: 'stamp-link', href: a.source, target: '_blank', rel: 'noopener noreferrer' }, 'ZDROJ ↗')))),
    prose(a.body, store),
    chips.length ? h('div', { class: 'chips' }, chips) : null,
    h('div', null, sectionTitle('Plný text', null, 'articles'), box));
}
