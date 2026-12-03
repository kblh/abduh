// Fills the optional `location` ([lat, lng]) of bands from the anchor of their first country (public/world.json).
// Usage: node scripts/set-locations.js [--last N | --all]   (default: --last 10, newest bands without a location first)
import { readFileSync } from 'node:fs';
import { addEntity } from './lib/add-entity.js';

const args = process.argv.slice(2);
const all = args.includes('--all');
const last = Number(args[args.indexOf('--last') + 1]) || 10;
const data = JSON.parse(readFileSync('public/data.json', 'utf8'));
const world = JSON.parse(readFileSync('public/world.json', 'utf8'));

const todo = data.bands.filter((b) => !b.location).sort((a, b) => ((a.added ?? '') < (b.added ?? '') ? 1 : -1));
let done = 0;
for (const b of all ? todo : todo.slice(0, last)) {
  const a = world.countries[b.countries?.[0]];
  if (!a) { console.log(`skip ${b.id}: no anchor for ${b.countries?.[0]}`); continue; }
  addEntity({ type: 'band', id: b.id, fields: { name: b.name, location: [a.lat, a.lng] } }, { merge: true });
  console.log(`${b.id} -> ${b.countries[0]} [${a.lat}, ${a.lng}]`);
  done++;
}
console.log(`${done} bands updated`);
