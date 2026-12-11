import { icon } from './icons.js';
import { h } from './dom.js';
import { prettyStyle, articleMeta } from '../text.js';
import { isNew } from '../store.js';
import { buildHash } from '../router.js';

const LINK_LABELS = { spotify: 'SPOTIFY', bandcamp: 'BANDCAMP', 'apple-music': 'APPLE MUSIC', youtube: 'YOUTUBE', website: 'WEB', wikipedia: 'WIKIPEDIE', discogs: 'DISCOGS', other: 'ODKAZ' };

export const initials = (name) =>
  String(name ?? '').split(/\s+/).filter((w) => /^[\p{L}\p{N}]/u.test(w)).slice(0, 2).map((w) => [...w][0].toUpperCase()).join('') || '?';

export function placeholderCard(text, flag) {
  return h('span', { class: 'ph', 'aria-hidden': 'true' }, h('span', { class: 'ph-text' }, text), flag ? h('span', { class: 'ph-flag' }, flag) : null);
}

export function flagList(store, countryIds = [], max = 3) {
  const flags = countryIds.map((c) => store.byId.countries.get(c)?.flag).filter(Boolean);
  return h('span', { class: 'flags', title: countryIds.map((c) => store.byId.countries.get(c)?.name ?? c).join(', ') },
    flags.slice(0, max).join(' '), flags.length > max ? h('span', { class: 'more' }, ` +${flags.length - max}`) : null);
}

export function chip(label, href, kind = 'tag') {
  return h(href ? 'a' : 'span', { class: `chip chip-${kind}`, href }, label);
}

export function stampLink(label, url) {
  return h('a', { class: 'stamp-link', href: url, target: '_blank', rel: 'noopener noreferrer' }, `${label} ↗`);
}

export const linkButtons = (links = []) =>
  h('div', { class: 'stamp-links' }, links.map((l) => stampLink(LINK_LABELS[l.type] ?? 'ODKAZ', l.url)));

export function sectionTitle(text, count, iconKey) {
  return h('h2', { class: 'section-title' }, h('span', null, iconKey ? icon(iconKey) : null, text), count != null ? h('small', null, count) : null);
}

export function articleRow(store, a, { today = new Date() } = {}) {
  const meta = articleMeta(a);
  return h('a', { class: 'article-row', href: `#/articles/${encodeURIComponent(a.id)}` },
    h('span', { class: 'row-title' }, a.name, isNew(a, today) ? h('span', { class: 'stamp-new' }, 'NOVÉ') : null),
    meta ? h('small', null, meta) : null);
}

// "Články" section (title + list) or null when there are none
export function articlesSection(store, articles, { today } = {}) {
  if (!articles?.length) return null;
  return h('div', null, sectionTitle('Články', articles.length, 'articles'), h('div', { class: 'article-list' }, articles.map((a) => articleRow(store, a, { today }))));
}

export function emptyState(title, text, cta) {
  return h('div', { class: 'empty-state' },
    h('span', { class: 'empty-art', 'aria-hidden': 'true' }, '✎'),
    h('p', { class: 'empty-title' }, title),
    text ? h('p', { class: 'empty-text' }, text) : null,
    cta ? h('a', { class: 'stamp-link', href: cta.href }, cta.label) : null);
}

export function bandRow(store, band, { today = new Date(), showNew = true } = {}) {
  const flag = store.byId.countries.get(band.countries?.[0])?.flag;
  const thumb = band.image
    ? h('img', { class: 'thumb round', src: band.image, alt: '', loading: 'lazy', width: 50, height: 50 })
    : h('span', { class: 'thumb thumb-ph round' }, placeholderCard(initials(band.name), flag));
  const styles = (band.styles ?? []).map((s) => prettyStyle(store.byId.styles.get(s)?.name ?? s));
  const instruments = (band.instruments ?? []).map((i) => {
    const ins = store.byId.instruments.get(i);
    return ins?.name ?? i;
  });
  return h('a', { class: 'band-row', href: `#/bands/${encodeURIComponent(band.id)}` },
    thumb,
    h('span', { class: 'row-body' },
      h('span', { class: 'row-name' },
        h('span', { class: 'row-title' }, band.name),
        (band.tags ?? []).includes('woman') ? h('span', { class: 'label-black' }, 'ŽENA') : null,
        showNew && isNew(band, today) ? h('span', { class: 'stamp-new' }, 'NOVÉ') : null),
      h('span', { class: 'row-meta' }, flagList(store, band.countries ?? []), ' ', [...styles, ...instruments].join(' · '))));
}

export function cdCard(store, cd) {
  const names = (cd.bands ?? []).map((b) => store.byId.bands.get(b)?.name).filter(Boolean).join(' & ');
  const cover = cd.image
    ? h('img', { class: 'cover', src: cd.image, alt: '', loading: 'lazy' })
    : h('span', { class: 'cover cover-ph' }, h('span', { class: 'cover-ph-title' }, cd.name), h('span', { class: 'cover-ph-note' }, `bez obalu${cd.year ? ` · ${cd.year}` : ''}`));
  return h('a', { class: 'cd-card', href: `#/cds/${encodeURIComponent(cd.id)}` },
    cover, h('span', { class: 'cd-title' }, cd.name), h('span', { class: 'cd-meta' }, [names, cd.year].filter(Boolean).join(' · ')));
}

// Text with Obsidian wikilinks "[[id]]" / "[[id|text]]" -> text nodes and links to the entity page.
const WIKILINK = /\[\[([^\]|#]+)(?:\|([^\]]*))?\]\]/g;
const GROUPS = ['bands', 'cds', 'countries', 'styles', 'instruments', 'tags', 'shelves'];

export function linkify(text, store) {
  const out = [];
  let last = 0;
  for (const m of text.matchAll(WIKILINK)) {
    out.push(text.slice(last, m.index));
    last = m.index + m[0].length;
    const id = m[1].trim().split('/').pop();
    const group = store ? GROUPS.find((g) => store.byId[g]?.has(id)) : null;
    const label = (m[2] ?? (group ? store.byId[group].get(id).name : id)).trim();
    out.push(group ? h('a', { class: 'inline-link', href: `#/${group}/${encodeURIComponent(id)}` }, label) : label);
  }
  out.push(text.slice(last));
  return out;
}

const BULLET = /^\s*[-*]\s+/;

// Blank-line separated blocks; lines starting with "- " form a bulleted list, other lines a paragraph.
export function prose(body, store) {
  const blocks = String(body ?? '').split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean).flatMap((b) => {
    const out = [];
    let cur = null;
    for (const line of b.split('\n')) {
      const bullet = BULLET.test(line);
      if (bullet) {
        if (cur?.type !== 'ul') out.push((cur = { type: 'ul', items: [] }));
        cur.items.push(line.replace(BULLET, '').trim());
      } else if (cur?.type === 'p') cur.text += ` ${line.trim()}`;
      else out.push((cur = { type: 'p', text: line.trim() }));
    }
    return out;
  });
  return blocks.length
    ? h('div', { class: 'prose' }, blocks.map((b) => (b.type === 'ul'
      ? h('ul', null, b.items.map((i) => h('li', null, linkify(i, store))))
      : h('p', null, linkify(b.text, store)))))
    : null;
}

export function countryLinks(store, ids = []) {
  return h('span', { class: 'country-links' }, ids.map((id) => {
    const c = store.byId.countries.get(id);
    return h('a', { href: `#/countries/${encodeURIComponent(id)}` }, c?.flag ? `${c.flag} ` : '', c?.name ?? id);
  }));
}

export function mapLink(id) {
  return h('a', { class: 'stamp-link map-link-btn', href: buildHash('map', { query: { band: id } }), 'aria-label': 'Poloha na mapě' }, 'MAPA');
}

export function graphLink(kind, id) {
  return h('a', { class: 'stamp-link graph-link', href: buildHash('graph', { kind, id }), 'aria-label': 'Graf souvislostí' }, 'GRAF');
}
