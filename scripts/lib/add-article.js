import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import YAML from 'yaml';
import { encrypt, gestureKey } from '../../public/app/article-crypto.js';
import { addEntity } from './add-entity.js';
import { parseClipping } from './clipping.js';
import { loadAll, parseEntity, serializeEntity } from './entity-file.js';
import { slugify } from './slug.js';
import { validate } from './validate.js';

// Gesture comes from ABDUH_ARTICLE_KEY (or a local, git-ignored .env); it never lives in the repo.
export function gestureFromEnv() {
  if (!process.env.ABDUH_ARTICLE_KEY && existsSync('.env')) process.loadEnvFile('.env');
  return process.env.ABDUH_ARTICLE_KEY;
}

// keeps the readable original (without the "clippings" tag) in the git-ignored articles-text/<id>.md
function keepOriginal(dataDir, id, raw) {
  const m = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  const fm = YAML.parse(m[1]);
  fm.tags = [].concat(fm.tags ?? []).filter((t) => t !== 'clippings');
  if (!fm.tags.length) delete fm.tags;
  mkdirSync(join(dataDir, 'articles-text'), { recursive: true });
  writeFileSync(join(dataDir, 'articles-text', `${id}.md`), `---\n${YAML.stringify(fm)}---\n${m[2]}`);
}

// Encrypts the text of one clipping, writes articles/<id>.md and moves the readable original
// (without the "clippings" tag) to the git-ignored articles-text/<id>.md.
export async function addArticle({ clippingPath, summary, bands = [], countries = [], styles = [], instruments = [], tags = [], dataDir = 'abduh-data', gesture = gestureFromEnv() }) {
  if (!gesture) throw new Error('ABDUH_ARTICLE_KEY is not set (gesture for article encryption)');
  gestureKey(String(gesture).split('-').map(Number));

  const file = join(dataDir, 'Clippings', clippingPath);
  const raw = readFileSync(file, 'utf8');
  const clip = parseClipping(raw);

  const all = loadAll(dataDir);
  const same = all.find((e) => e.type === 'article' && e.fields.source === clip.source);
  if (!same && !summary?.trim()) throw new Error('summary is required (public, in your own words)');

  const slug = slugify(clip.title);
  const base = all.some((e) => e.id === slug && e.type !== 'article') ? `${slug}-clanek` : slug;
  let id = base;
  for (let n = 2; existsSync(join(dataDir, 'articles', `${id}.md`)); n++) id = `${base}-${n}`;
  const text = await encrypt(clip.text, gesture);
  if (same) {
    // the same article is clipped again: regenerate text, title, author and date; links and summary stay unless given
    const next = { ...same, fields: { ...same.fields, name: clip.title, author: clip.author, published: clip.published, text }, body: summary?.trim() ? `${summary.trim()}\n` : same.body };
    for (const [k, v] of Object.entries({ bands, countries, styles, instruments, tags })) if (v.length) next.fields[k] = v;
    const errors = validate(all.map((e) => (e === same ? next : e)));
    if (errors.length) throw new Error(errors.join('\n'));
    writeFileSync(join(dataDir, 'articles', `${same.id}.md`), serializeEntity(next));
    keepOriginal(dataDir, same.id, raw);
    rmSync(file);
    return { id: same.id, created: false, regenerated: true };
  }
  const fields = { name: clip.title, source: clip.source, author: clip.author, published: clip.published, bands, countries, styles, instruments, tags, text };
  const result = addEntity({ type: 'article', id, fields, body: `${summary.trim()}\n` }, { dataDir });

  keepOriginal(dataDir, result.id, raw);
  rmSync(file);
  return result;
}

// Rebuilds the encrypted text of every article from its readable original in articles-text/
// (use after the cleaning rules in clipping.js change). Returns the ids it updated.
export async function reencryptArticles({ dataDir = 'abduh-data', gesture = gestureFromEnv() } = {}) {
  if (!gesture) throw new Error('ABDUH_ARTICLE_KEY is not set (gesture for article encryption)');
  gestureKey(String(gesture).split('-').map(Number));
  const done = [];
  for (const e of loadAll(dataDir).filter((x) => x.type === 'article')) {
    const original = join(dataDir, 'articles-text', `${e.id}.md`);
    if (!existsSync(original)) continue;
    const clip = parseClipping(readFileSync(original, 'utf8'));
    e.fields.text = await encrypt(clip.text, gesture);
    writeFileSync(join(dataDir, 'articles', `${e.id}.md`), serializeEntity(e));
    done.push(e.id);
  }
  return done;
}
