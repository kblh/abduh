import { h, svg } from './ui/dom.js';
import { TAB_ICONS } from './ui/icons.js';
import { initTheme, toggleTheme, effectiveTheme } from './ui/theme.js';
import { parseHash, buildHash } from './router.js';
import { loadData, buildStore } from './store.js';
import { buildIndex } from './search.js';

// order matches the tiles on the home page; the logo leads home
const NAV = [['bands', 'Kapely', '#/bands'], ['countries', 'Země', '#/countries'], ['styles', 'Styly', '#/styles'], ['instruments', 'Nástroje', '#/instruments'], ['cds', 'CD', '#/cds'], ['shelves', 'Poličky', '#/shelves'], ['tags', 'Tagy', '#/tags'], ['articles', 'Články', '#/articles'], ['map', 'Mapa', '#/map']];
const SECTION = { band: 'bands', cd: 'cds', style: 'styles', instrument: 'instruments', country: 'countries', shelf: 'shelves', tag: 'tags', article: 'articles', search: 'search' };
const GRAPH_GROUP = { band: 'bands', style: 'styles', instrument: 'instruments', tag: 'tags' };
const DETAIL_GROUP = { band: 'bands', cd: 'cds', style: 'styles', instrument: 'instruments', country: 'countries', shelf: 'shelves', tag: 'tags', article: 'articles' };
const SEARCH_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg>';

let ctx = null;
let headerInput = null;
const TAB_ORDER = ['bands', 'countries', 'styles', 'instruments', 'shelves', 'tags', 'articles'];
let navLinks = [];
let tabLinks = [];
const mount = h('main', { id: 'app', class: 'paper' });

export function setQuery(q, { rerender = true } = {}) {
  const { route } = parseHash(location.hash);
  const url = buildHash('search', { query: { q } });
  if (route === 'search') history.replaceState(null, '', url);
  else history.pushState(null, '', url);
  if (rerender) render();
}

function buildShell() {
  headerInput = h('input', { type: 'search', placeholder: 'hledat všude…', 'aria-label': 'Hledat', autocomplete: 'off', onInput: (e) => setQuery(e.target.value) });
  navLinks = NAV.map(([key, label, href]) => h('a', { href, dataset: { key } }, label));
  tabLinks = TAB_ORDER.map((k) => NAV.find(([key]) => key === k)).map(([key, label, href]) => h('a', { href, dataset: { key }, 'aria-label': label, title: label }, svg(TAB_ICONS[key])));
  const themeBtn = h('button', { class: 'theme-toggle', type: 'button', 'aria-label': 'Přepnout světlý/tmavý motiv', onClick: () => { toggleTheme(); themeBtn.textContent = effectiveTheme() === 'dark' ? 'noc' : 'den'; } }, effectiveTheme() === 'dark' ? 'noc' : 'den');
  const shell = h('div', { class: 'shell' },
    h('header', { class: 'header' },
      h('a', { class: 'logo', href: '#/' }, h('img', { class: 'logo-img', src: 'logo.svg', alt: '', width: 32, height: 32 }), 'Abduh'),
      h('nav', { class: 'nav', 'aria-label': 'Hlavní' }, navLinks),
      h('div', { class: 'header-tools' },
        h('label', { class: 'search-field header-search' }, svg(SEARCH_ICON), headerInput, h('kbd', { title: '/ nebo ⌘K' }, '/')),
        h('a', { class: 'search-link', href: '#/search', 'aria-label': 'Hledat' }, svg(SEARCH_ICON)),
        themeBtn)),
    mount,
    h('nav', { class: 'tabbar', 'aria-label': 'Sekce' }, tabLinks));
  document.getElementById('shell').replaceWith(shell);
  const focusSearch = () => {
    const input = document.querySelector('.big-search input') ?? (headerInput.offsetParent ? headerInput : null);
    if (!input) { location.hash = '#/search'; return; }
    input.focus();
    input.select();
  };
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); focusSearch(); return; }
    if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      focusSearch();
    }
  });
}

function setActive(route, kind) {
  const key = route === 'home' ? 'home' : route === 'graph' ? SECTION[kind] : SECTION[route] ?? route;
  for (const a of [...navLinks, ...tabLinks]) {
    if (a.dataset.key === key) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
}

async function loadView(route) {
  const name = route === 'notfound' ? 'notfound' : route;
  try {
    return await import(`./views/${name}.js`);
  } catch (e) {
    console.warn(`view ${name} unavailable`, e);
    return import('./views/notfound.js');
  }
}

const scrollMem = new Map();
let popped = false;
addEventListener('popstate', () => { popped = true; });
addEventListener('scroll', () => scrollMem.set(location.hash, scrollY), { passive: true });

let renderToken = 0;
export async function render() {
  if (!ctx) return;
  const token = ++renderToken;
  let { route, id, query, kind } = parseHash(location.hash);
  const group = route === 'graph' ? GRAPH_GROUP[kind] : DETAIL_GROUP[route];
  if (group && !ctx.store.byId[group].has(id)) route = 'notfound';
  setActive(route, kind);
  if (route !== 'search' && headerInput) headerInput.value = '';
  else if (headerInput && document.activeElement !== headerInput) headerInput.value = query.q ?? '';
  const view = await loadView(route);
  if (token !== renderToken) return;
  // až teď: route-specific layout (např. celoplošný graf) se nesmí projevit na staré stránce během načítání view
  document.body.dataset.route = route;
  const refocus = document.activeElement?.closest?.('.big-search') ? true : false;
  mount.replaceChildren(view.render({ ...ctx, params: { id, query, kind }, today: new Date() }));
  if (refocus) {
    const input = mount.querySelector('.big-search input');
    if (input) { input.focus(); input.setSelectionRange(input.value.length, input.value.length); }
  }
  if (route !== 'search') scrollTo({ top: popped ? scrollMem.get(location.hash) ?? 0 : 0, behavior: 'instant' });
  popped = false;
}

async function start() {
  initTheme();
  buildShell();
  const dataUrl = new URLSearchParams(location.search).get('fixture') ? 'dev/fixture.json' : 'data.json';
  mount.replaceChildren(h('p', { class: 'state' }, 'načítám sbírku…'));
  const load = async () => {
    try {
      const store = buildStore(await loadData(dataUrl));
      ctx = { store, index: buildIndex(store), setQuery };
      render();
    } catch (e) {
      mount.replaceChildren(h('div', { class: 'state' }, 'Sbírku se nepodařilo načíst.', h('br'), h('button', { class: 'stamp', type: 'button', onClick: () => { mount.replaceChildren(h('p', { class: 'state' }, 'načítám sbírku…')); load(); } }, 'ZKUSIT ZNOVU')));
    }
  };
  addEventListener('hashchange', render);
  await load();
}

start();
