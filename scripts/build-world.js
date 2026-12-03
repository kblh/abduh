// Builds public/world.json (land outlines + country anchors) from a Natural Earth 110m admin-0 GeoJSON (public domain).
// Usage: node scripts/build-world.js <ne_110m_admin_0_countries.geojson>
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { project, unproject, WIDTH, HEIGHT } from '../public/app/map/project.js';

// our country id -> Natural Earth ADMIN name (the rest is in MANUAL below or is listed as unmatched)
const NE = {
  usa: 'United States of America', brasil: 'Brazil', czech: 'Czechia', island: 'Iceland', bosnia: 'Bosnia and Herzegovina',
  'congo-democratic-republic-of-the-congo-zaire': 'Democratic Republic of the Congo', 'ivory-coast-cote-d-ivoire': 'Ivory Coast',
  swaziland: 'eSwatini', serbia: 'Republic of Serbia', macedonia: 'North Macedonia', tanzania: 'United Republic of Tanzania',
  'latvia-lotyssko': 'Latvia', 'south-korea': 'South Korea', 'new-zealand': 'New Zealand', 'united-kingdom': 'United Kingdom',
  'burkina-faso': 'Burkina Faso', 'dominican-republic': 'Dominican Republic', 'equatorial-guinea': 'Equatorial Guinea',
  'guinea-bissau': 'Guinea-Bissau', 'sierra-leone': 'Sierra Leone', 'south-africa': 'South Africa', 'puerto-rico': 'Puerto Rico',
  'trinidad-and-tobago': 'Trinidad and Tobago', 'western-sahara': 'Western Sahara', 'solomon-islands': 'Solomon Islands',
  'faroe-islands': null, 'cape-verde': null,
};
// places without their own polygon at 110m: [lat, lng, radius in map units]
const MANUAL = {
  catalonia: [41.8, 1.6, 5], galicia: [42.8, -8.0, 4], kurdistan: [36.5, 43.5, 14], tibet: [31.5, 88, 25], 'tuva-russia': [51.7, 94.4, 9],
  hawaii: [20.8, -156.5, 4], 'faroe-islands': [62, -6.9, 2], 'guadeloupe-france': [16.2, -61.5, 2], 'martinique-france': [14.65, -61, 2],
  mayotte: [-12.8, 45.15, 1.5], 'reunion-france': [-21.1, 55.5, 2], 'cape-verde': [15.1, -23.6, 2.5], comoros: [-11.65, 43.35, 2],
  mauritius: [-20.3, 57.6, 2], palestine: [31.9, 35.2, 3], 'puerto-rico': [18.2, -66.5, 3], 'trinidad-and-tobago': [10.5, -61.3, 3],
  'solomon-islands': [-9.6, 160.2, 7],
};

const [, , src] = process.argv;
if (!src) { console.error('usage: node scripts/build-world.js <ne_110m_admin_0_countries.geojson>'); process.exit(1); }
const geo = JSON.parse(readFileSync(src, 'utf8'));
const r1 = (n) => Math.round(n * 10) / 10;

const polys = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates);
const ringArea = (ring) => Math.abs(ring.reduce((s, [x, y], i) => { const [x2, y2] = ring[(i + 1) % ring.length]; return s + (x * y2 - x2 * y); }, 0) / 2);
const projRing = (ring) => ring.map(([lng, lat]) => { const p = project(Math.max(-58, lat), lng); return [p.x, p.y]; });

const byName = new Map();
let d = '';
for (const f of geo.features) {
  const parts = polys(f.geometry).map((p) => projRing(p[0])).filter((r) => r.some(([, y]) => y < HEIGHT - 1));
  if (!parts.length) continue; // Antarctica
  byName.set(f.properties.ADMIN, parts);
  for (const ring of parts) {
    if (ringArea(ring) < 1.5) continue;
    d += `M${ring.map(([x, y]) => `${r1(x)} ${r1(y)}`).join('L')}Z`;
  }
}

const anchors = {};
const unmatched = [];
for (const file of readdirSync('abduh-data/countries')) {
  const id = file.replace(/\.md$/, '');
  if (MANUAL[id]) { const [lat, lng, r] = MANUAL[id]; anchors[id] = { lat, lng, r }; continue; }
  const name = id in NE ? NE[id] : id.replace(/(^|-)(\w)/g, (_, a, c) => (a ? ' ' : '') + c.toUpperCase());
  const parts = name && byName.get(name);
  if (!parts) { unmatched.push(id); continue; }
  const main = parts.reduce((a, b) => (ringArea(b) > ringArea(a) ? b : a));
  let cx = 0, cy = 0, a = 0;
  main.forEach(([x, y], i) => { const [x2, y2] = main[(i + 1) % main.length]; const c = x * y2 - x2 * y; a += c; cx += (x + x2) * c; cy += (y + y2) * c; });
  a /= 2; cx /= 6 * a; cy /= 6 * a;
  const { lat, lng } = unproject(cx, cy);
  anchors[id] = { lat: r1(lat * 100) / 100 === lat ? lat : Math.round(lat * 100) / 100, lng: Math.round(lng * 100) / 100, r: r1(Math.sqrt(ringArea(main) / Math.PI)) };
}
writeFileSync('public/world.json', JSON.stringify({ width: WIDTH, height: HEIGHT, land: d, countries: anchors }));
console.log(`land ${(d.length / 1024).toFixed(0)} kB, anchors ${Object.keys(anchors).length}, unmatched: ${unmatched.join(', ') || 'none'}`);
