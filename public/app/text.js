import { czDate } from './labels.js';

export function normalize(s) {
  return String(s ?? '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/['’‘ʼ`.]/g, '')
    .toLowerCase().replace(/[-_]/g, ' ').replace(/\s+/g, ' ').trim();
}

export const prettyStyle = (name) => String(name ?? '').replace(/-/g, ' ');

// "[[id|text]]" / "[[id]]" -> plain text (for excerpts)
export const stripWikilinks = (s) => String(s ?? '').replace(/\[\[([^\]|#]+)(?:\|([^\]]*))?\]\]/g, (_, id, t) => t ?? id);

// "Author · 1. 5. 2008" (empty parts left out)
export const articleMeta = (a) => [a.author, a.published ? czDate(a.published) : ''].filter(Boolean).join(' · ');
