import { isBlob } from '../../public/app/article-crypto.js';

const RELATIONS = {
  band: [['countries', 'country'], ['styles', 'style'], ['instruments', 'instrument'], ['tags', 'tag']],
  cd: [['bands', 'band'], ['styles', 'style']],
  shelf: [['bands', 'band'], ['cds', 'cd']],
  article: [['bands', 'band'], ['countries', 'country'], ['styles', 'style'], ['instruments', 'instrument'], ['tags', 'tag']],
};
export const LINK_TYPES = ['spotify', 'bandcamp', 'apple-music', 'youtube', 'website', 'wikipedia', 'discogs', 'other'];

export function validate(entities, opts = {}) {
  const errors = [];
  const ids = { band: new Set(), cd: new Set(), shelf: new Set(), country: new Set(), style: new Set(), instrument: new Set(), tag: new Set(), article: new Set() };
  for (const e of entities) {
    if (ids[e.type].has(e.id)) errors.push(`duplicate ${e.type} id: ${e.id}`);
    ids[e.type].add(e.id);
  }
  const typeOfId = new Map();
  for (const e of entities) {
    const other = typeOfId.get(e.id);
    if (other && other !== e.type) errors.push(`id "${e.id}" is used by both ${other} and ${e.type}`);
    typeOfId.set(e.id, e.type);
  }
  for (const e of entities) {
    const label = `${e.type} ${e.id}`;
    if (!e.fields.name) errors.push(`${label}: missing name`);
    if (e.type === 'country' && !e.fields.continent) errors.push(`${label}: missing continent`);
    if (e.type === 'band' && (!Array.isArray(e.fields.countries) || e.fields.countries.length === 0)) {
      errors.push(`${label}: needs at least one country`);
    }
    if (e.type === 'cd' && (!Array.isArray(e.fields.bands) || e.fields.bands.length === 0)) {
      errors.push(`${label}: needs at least one band`);
    }
    if (e.type === 'article') {
      if (!/^https?:\/\//i.test(e.fields.source ?? '')) errors.push(`${label}: source must be an http(s) url`);
      if (!isBlob(e.fields.text)) errors.push(`${label}: text must be an encrypted v1 blob`);
    }
    for (const [field, target] of RELATIONS[e.type] ?? []) {
      for (const ref of e.fields[field] ?? []) {
        if (!ids[target].has(ref)) errors.push(`${label}: ${field} refers to unknown ${target} "${ref}"`);
      }
    }
    if (e.type === 'band') {
      const loc = e.fields.location;
      if (loc !== undefined && !(Array.isArray(loc) && loc.length === 2 && loc.every(Number.isFinite) && Math.abs(loc[0]) <= 90 && Math.abs(loc[1]) <= 180)) {
        errors.push(`${label}: location must be [lat, lng]`);
      }
      for (const m of e.fields.members ?? []) {
        const t = typeof m === 'string' ? m.match(/^\[\[([^\]|#]+)\]\]$/)?.[1].trim() : null;
        if (t && !ids.band.has(t.split('/').pop())) errors.push(`${label}: members refers to unknown band "${t}"`);
      }
    }
    for (const m of (e.body ?? '').matchAll(/\[\[([^\]|#]+)(?:\|[^\]]*)?\]\]/g)) {
      const target = m[1].trim().split('/').pop();
      if (!typeOfId.has(target)) errors.push(`${label}: body links to unknown entity "${target}"`);
    }
    for (const l of e.fields.links ?? []) {
      if (!LINK_TYPES.includes(l?.type)) errors.push(`${label}: bad link type "${l?.type}"`);
      if (!/^https?:\/\//i.test(l?.url ?? '')) errors.push(`${label}: link url must be http(s): "${l?.url}"`);
    }
    if (e.fields.image && opts.imageExists && !opts.imageExists(e.fields.image)) {
      errors.push(`${label}: image file missing: ${e.fields.image}`);
    }
  }
  return errors;
}
