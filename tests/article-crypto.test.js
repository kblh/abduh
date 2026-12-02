import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encrypt, decrypt, gestureKey, isBlob, MIN_POINTS } from '../public/app/article-crypto.js';

const G = '0-1-2-5-8';
const TEXT = 'Příliš žluťoučký kůň úpěl ďábelské ódy. '.repeat(200);

test('round-trip returns the original text', async () => {
  assert.equal(await decrypt(await encrypt(TEXT, G), G), TEXT);
});

test('wrong gesture rejects', async () => {
  const blob = await encrypt('tajné', G);
  await assert.rejects(decrypt(blob, '8-5-2-1-0'));
});

test('tampered or truncated blob rejects', async () => {
  const blob = await encrypt('tajné', G);
  const flipped = blob.slice(0, -2) + (blob.at(-2) === 'A' ? 'B' : 'A') + blob.at(-1);
  await assert.rejects(decrypt(flipped, G));
  await assert.rejects(decrypt(blob.slice(0, 20), G));
  await assert.rejects(decrypt('', G));
  await assert.rejects(decrypt('v2.a.b.c', G));
});

test('two encryptions of the same text differ', async () => {
  assert.notEqual(await encrypt('x', G), await encrypt('x', G));
});

test('blob matches v1.<salt>.<iv>.<ct> and isBlob recognises it', async () => {
  const blob = await encrypt('x', G);
  assert.match(blob, /^v1\.[\w-]+\.[\w-]+\.[\w-]+$/);
  assert.equal(isBlob(blob), true);
  assert.equal(isBlob('plain text'), false);
  assert.equal(isBlob(undefined), false);
});

test('gestureKey canonicalises and validates', () => {
  assert.equal(MIN_POINTS, 4);
  assert.equal(gestureKey([0, 1, 2, 5, 8]), '0-1-2-5-8');
  assert.throws(() => gestureKey([0, 1, 2]));
  assert.throws(() => gestureKey([0, 1, 1, 2]));
  assert.throws(() => gestureKey([0, 1, 2, 9]));
});

test('encrypt rejects an invalid gesture', async () => {
  await assert.rejects(encrypt('x', '0-1'));
});
