import YAML from 'yaml';
import { youtubeId, youtubeWatchUrl } from '../../public/app/youtube.js';

const wikiText = (s) => String(s).replace(/\[\[([^\]|]+)(?:\|([^\]]*))?\]\]/g, (_, id, text) => text ?? id).trim();

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ' };

// raw HTML the clipper could not convert: drop iframe/script/style whole, <br> -> newline, other tags keep their text
// YouTube becomes the Markdown image form ![](watch url), which the app renders as a player
function youtube(s) {
  const video = (url) => { const id = youtubeId(url); return id ? `\n\n![](${youtubeWatchUrl(id)})\n\n` : null; };
  return s
    .replace(/<iframe\b[^>]*?\bsrc=["']([^"']+)["'][^>]*>[\s\S]*?<\/iframe\s*>/gi, (m, src) => video(src) ?? m)
    .replace(/\[!\[[^\]]*\]\([^)]*\)\]\(([^)\s]+)\)/g, (m, url) => video(url) ?? m)
    .replace(/<img\b[^>]*?\bsrc=["']([^"']+)["'][^>]*>/gi, (m, src) => `![](${src})`)
    .replace(/^\s*(?:\[[^\]]*\]\()?(https?:\/\/[^\s)]+)\)?\s*$/gm, (m, url) => video(url) ?? m);
}

function stripHtml(s) {
  return s
    .replace(/<(iframe|script|style)\b[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?[a-zA-Z][^>]*>/g, '')
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, e) => ENTITIES[e]);
}

// Obsidian Web Clipper file -> clean fields. Images are kept as Markdown (remote links, never downloaded), YouTube becomes a video marker, the "Rubriky" line is returned separately.
export function parseClipping(markdown) {
  const m = markdown.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) throw new Error('clipping: missing frontmatter');
  const fm = YAML.parse(m[1]) ?? {};
  if (!fm.title) throw new Error('clipping: missing title');
  if (!fm.source) throw new Error('clipping: missing source');
  const authors = Array.isArray(fm.author) ? fm.author : fm.author ? [fm.author] : [];
  let body = m[2];
  let rubriky = [];
  body = body.replace(/^\|\s*Rubriky:(.*)$/m, (_, rest) => {
    rubriky = [...rest.matchAll(/\[([^\]]+)\]\([^)]*\)/g)].map((x) => x[1]);
    return '';
  });
  body = stripHtml(youtube(body)).replace(/\n{3,}/g, '\n\n').trim();
  return {
    title: String(fm.title).trim(),
    source: String(fm.source).trim(),
    author: authors.map(wikiText).filter(Boolean).join(', '),
    published: fm.published ? String(fm.published) : '',
    rubriky,
    text: body,
  };
}
