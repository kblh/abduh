import { icon } from '../ui/icons.js';
import { h } from '../ui/dom.js';
import { articleRow, emptyState } from '../ui/components.js';
import { normalize } from '../text.js';

const when = (a) => a.modified ?? a.added ?? '';

export function render({ store, today }) {
  const items = [...store.byId.articles.values()].sort((a, b) => (when(a) < when(b) ? 1 : when(a) > when(b) ? -1 : normalize(a.name) < normalize(b.name) ? -1 : 1));
  const title = h('h1', { class: 'page-title' }, icon('articles'), 'Články ', h('span', { class: 'count' }, items.length));
  if (!items.length) return h('section', null, title, emptyState('Zatím tu není žádný článek.', null));
  return h('section', null, title, h('div', { class: 'article-list' }, items.map((a) => articleRow(store, a, { today }))));
}
