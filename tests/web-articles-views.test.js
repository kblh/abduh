import { test } from 'node:test';
import assert from 'node:assert/strict';
import { articleMeta } from '../public/app/text.js';

test('articleMeta joins author and czech date, skipping empty parts', () => {
  assert.equal(articleMeta({ author: 'UNI', published: '2008-05-01' }), 'UNI · 1. 5. 2008');
  assert.equal(articleMeta({ author: 'UNI' }), 'UNI');
  assert.equal(articleMeta({ published: '2008-05-01' }), '1. 5. 2008');
  assert.equal(articleMeta({}), '');
});
