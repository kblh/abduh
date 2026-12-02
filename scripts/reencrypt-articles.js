import { reencryptArticles } from './lib/add-article.js';

try {
  console.log(JSON.stringify(await reencryptArticles()));
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
