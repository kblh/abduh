import { h, s } from '../ui/dom.js';
import { initials } from '../ui/components.js';
import { attachPanZoom } from '../graph/pan-zoom.js';
import { setKMax, K_MAX } from '../graph/viewport.js';
import { project } from '../map/project.js';
import { spread, fitZoom, groupPx, labelShown, labelWidth } from '../map/spread.js';
import { cluster } from '../map/cluster.js';
import { buildHash } from '../router.js';

const MAP_K_MAX = 96;
const FOCUS_ZOOM = 32;
const DOT_R = 15, CLUSTER_MIN_DIST = 34, LABEL_ZOOM = 4;

async function loadWorld() {
  const res = await fetch('world.json');
  if (!res.ok) throw new Error(`world.json ${res.status}`);
  return res.json();
}

const countryName = (store, id) => store.byId.countries.get(id)?.name ?? id ?? '';

function toItems(bands, world, store) {
  return bands.map((b) => {
    const { x, y } = project(b.location[0], b.location[1]);
    const home = b.countries?.[0];
    return { id: b.id, x, y, r: world.countries[home]?.r ?? 3, labelW: labelWidth(countryName(store, home)), band: b };
  });
}

export function render({ store, params }) {
  const focusId = params?.query?.band;
  setKMax(MAP_K_MAX);
  const located = (store.data.bands ?? []).filter((b) => Array.isArray(b.location));
  const land = s('path', { class: 'map-land' });
  const worldG = s('g', { class: 'world' }, land);
  const dots = s('g', { class: 'map-dots' });
  const names = s('g', { class: 'map-countries' });
  const svgEl = s('svg', { class: 'map-svg', role: 'group', 'aria-label': 'Mapa kapel' }, worldG, names, dots);
  const stage = h('div', { class: 'map-stage', tabindex: '0', role: 'region', 'aria-label': 'Mapa kapel' }, svgEl);

  let items = [];
  let T = { x: 0, y: 0, k: 1 };

  const dotEl = (p) => {
    const b = p.band;
    const clipId = `map-clip-${b.id}`;
    const kids = [s('title', null, b.name), s('circle', { class: 'map-circle', r: DOT_R })];
    if (b.image) {
      kids.push(s('clipPath', { id: clipId }, s('circle', { r: DOT_R })));
      kids.push(s('image', { href: b.image, x: -DOT_R, y: -DOT_R, width: DOT_R * 2, height: DOT_R * 2, 'clip-path': `url(#${clipId})`, preserveAspectRatio: 'xMidYMid slice' }));
    } else kids.push(s('text', { class: 'map-initials', y: 5, 'text-anchor': 'middle' }, initials(b.name)));
    kids.push(s('text', { class: 'map-name', y: DOT_R + 14, 'text-anchor': 'middle' }, b.name));
    return s('a', { class: `map-dot${b.id === focusId ? ' is-selected' : ''}${p.dense ? ' is-dense' : ''}`, href: buildHash('band', { id: b.id }), 'aria-label': b.name }, ...kids);
  };

  const clusterEl = (c, size) => {
    const el = s('g', { class: 'map-cluster', role: 'button', tabindex: '0', 'aria-label': `${c.items.length} kapel, přiblížit` },
      s('title', null, c.items.map((i) => i.band.name).join(', ')),
      s('circle', { class: 'map-circle', r: size }),
      s('text', { class: 'map-count', y: 5, 'text-anchor': 'middle' }, String(c.items.length)));
    const zoomIn = () => {
      const xs = c.items.map((i) => i.x), ys = c.items.map((i) => i.y);
      const w = Math.max(...xs) - Math.min(...xs), hh = Math.max(...ys) - Math.min(...ys);
      const r = stage.getBoundingClientRect();
      const fit = Math.min((r.width - 160) / Math.max(w, 1), (r.height - 160) / Math.max(hh, 1));
      // bands sharing one spot (same country) separate once the country is big enough to hold them
      const home = c.items[0].anchor;
      const sameSpot = w < 1 && hh < 1;
      const k = Math.min(MAP_K_MAX, Math.max(T.k * 2, sameSpot ? fitZoom(c.items.length, home.r, home.labelW, MAP_K_MAX, groupPx(c.items.length, home.r, home.labelW, MAP_K_MAX)) * 1.05 : fit));
      const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
      pz.set({ x: r.width / 2 - cx * k, y: r.height / 2 - cy * k, k });
    };
    el.addEventListener('click', zoomIn);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); zoomIn(); } });
    return el;
  };

  // dots and country names live in screen space (constant size); only their positions follow the transform
  const els = new Map();
  let sig = '';
  let labels = [];
  const paintDots = (t) => {
    T = t;
    if (!items.length) return;
    const pos = spread(items, t.k, MAP_K_MAX);
    const w = stage.clientWidth, hh = stage.clientHeight, m = 60;
    // only what is on screen (plus a margin) is clustered and drawn
    const points = [];
    for (const it of items) {
      const p = pos.get(it.id);
      const sx = p.x * t.k + t.x, sy = p.y * t.k + t.y;
      if (sx > -m && sx < w + m && sy > -m && sy < hh + m) points.push({ id: it.id, ...p, band: it.band, anchor: it });
    }
    const groups = cluster(points, t.k, CLUSTER_MIN_DIST).map((c) => {
      const single = c.items.length === 1;
      const p = single ? c.items[0] : null;
      return { ...c, single, p, key: c.items.map((i) => i.id).sort().join(',') + (p?.outside ? ':o' : '') };
    });
    const next = groups.map((g) => g.key).sort().join('|');
    if (next !== sig) {
      sig = next;
      const keep = new Map();
      for (const g of groups) {
        const o = els.get(g.key) ?? {
          el: g.single ? dotEl(g.p) : clusterEl(g, DOT_R + Math.min(8, g.items.length)),
          line: g.single && g.p.outside && g.p.ringN <= 12 ? s('line', { class: 'map-link' }) : null,
        };
        keep.set(g.key, o);
      }
      els.clear();
      for (const [k, o] of keep) els.set(k, o);
      dots.replaceChildren(...[...els.values()].filter((o) => o.line).map((o) => o.line), ...[...els.values()].map((o) => o.el));
    }
    for (const g of groups) {
      const o = els.get(g.key);
      const x = g.x * t.k + t.x, y = g.y * t.k + t.y;
      o.el.setAttribute('transform', `translate(${x} ${y})`);
      if (o.line) { o.line.setAttribute('x1', g.p.ax * t.k + t.x); o.line.setAttribute('y1', g.p.ay * t.k + t.y); o.line.setAttribute('x2', x); o.line.setAttribute('y2', y); }
    }
    stage.classList.toggle('show-names', t.k >= LABEL_ZOOM);
  };

  const paintLabels = (t) => {
    const w = stage.clientWidth, hh = stage.clientHeight;
    for (const l of labels) {
      const x = l.x * t.k + t.x, y = l.y * t.k + t.y;
      const visible = labelShown(l.r, t.k, l.w, MAP_K_MAX) && x > -80 && x < w + 80 && y > -20 && y < hh + 20;
      if (visible !== l.on) { l.el.style.display = visible ? '' : 'none'; l.on = visible; }
      if (visible) l.el.setAttribute('transform', `translate(${x} ${y})`);
    }
  };

  const pz = attachPanZoom(stage, { world: worldG, onChange: (t) => { paintDots(t); paintLabels(t); }, reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches });

  let world = null;
  let worldBounds = { minX: 0, minY: 0, maxX: 1440, maxY: 568 };
  const btn = (label, aria, fn) => h('button', { class: 'map-btn', type: 'button', 'aria-label': aria, onClick: fn }, label);
  const controls = h('div', { class: 'map-controls' },
    btn('+', 'Přiblížit', () => pz.zoomBy(1.4)),
    btn('−', 'Oddálit', () => pz.zoomBy(1 / 1.4)),
    btn('⤢', 'Zobrazit celou mapu', () => pz.fit(worldBounds)));
  const status = h('p', { class: 'state map-state' }, 'načítám mapu…');
  const title = h('div', { class: 'map-title' }, h('span', { class: 'eyebrow' }, 'MAPA'), located.some((b) => b.id === focusId)
    ? h('a', { class: 'stamp-link graph-back', href: `#/bands/${encodeURIComponent(focusId)}` }, '← zpět na detail')
    : h('strong', null, `${located.length} kapel na mapě`));
  const wrap = h('div', { class: 'map-wrap' }, stage, title, controls, status);

  let fitted = false;
  const fitFirst = () => {
    if (fitted || !world || stage.clientWidth === 0 || stage.clientHeight < 100) return;
    fitted = true;
    pz.fit(worldBounds);
    const target = items.some((p) => p.id === focusId) ? spread(items, FOCUS_ZOOM, MAP_K_MAX).get(focusId) : null;
    if (target) {
      const r = stage.getBoundingClientRect(), k = FOCUS_ZOOM;
      pz.set({ x: r.width / 2 - target.x * k, y: r.height / 2 - target.y * k, k });
    }
  };
  const resize = () => {
    const top = wrap.getBoundingClientRect().top;
    const tab = document.querySelector('.tabbar');
    const tabH = tab && getComputedStyle(tab).display !== 'none' ? tab.offsetHeight : 0;
    wrap.style.height = `${Math.max(240, innerHeight - top - tabH)}px`;
    fitFirst();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(stage);
  const onResize = () => {
    if (!wrap.isConnected) { removeEventListener('resize', onResize); ro.disconnect(); setKMax(K_MAX); return; }
    resize();
  };
  addEventListener('resize', onResize);

  loadWorld().then((w) => {
    world = w;
    worldBounds = { minX: 0, minY: 0, maxX: w.width, maxY: w.height };
    land.setAttribute('d', w.land);
    items = toItems(located, w, store);
    labels = Object.entries(w.countries).map(([id, a]) => {
      const text = store.byId.countries.get(id)?.name ?? id;
      const { x, y } = project(a.lat, a.lng);
      const el = s('text', { class: 'map-country', 'text-anchor': 'middle', style: 'display:none' }, text);
      names.append(el);
      return { el, x, y, r: a.r, w: labelWidth(text), on: false };
    });
    status.remove();
    if (!located.length) wrap.append(h('p', { class: 'state map-state' }, 'zatím žádná kapela nemá polohu'));
    fitFirst();
    paintDots(pz.get());
    paintLabels(pz.get());
  }).catch(() => { status.textContent = 'Mapu se nepodařilo načíst.'; });
  requestAnimationFrame(resize);
  return wrap;
}
