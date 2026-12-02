import { readFileSync } from 'node:fs';
import { addArticle } from './lib/add-article.js';

// stdin: {"clipping":"Sam Lee.md","summary":"…","bands":[],"countries":[],"styles":[],"tags":[]}
try {
  const { clipping, ...rest } = JSON.parse(readFileSync(0, 'utf8'));
  console.log(JSON.stringify(await addArticle({ clippingPath: clipping, ...rest })));
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
