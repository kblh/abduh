// Article text encryption: PBKDF2-SHA256 -> AES-256-GCM. Shared by the Node scripts and the browser.
// Blob format: v1.<salt>.<iv>.<ciphertext> (base64url). The key is derived from the gesture "0-1-2-5-8".
const ITERATIONS = 300000;
export const MIN_POINTS = 4;

const enc = new TextEncoder();
const dec = new TextDecoder();

const toB64 = (bytes) => {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64 = (s) => {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
};

export function gestureKey(points) {
  if (!Array.isArray(points) || points.length < MIN_POINTS) throw new Error(`gesture needs at least ${MIN_POINTS} points`);
  if (!points.every((p) => Number.isInteger(p) && p >= 0 && p <= 8)) throw new Error('gesture points must be 0–8');
  if (new Set(points).size !== points.length) throw new Error('gesture points must be unique');
  return points.join('-');
}

const normalizeGesture = (g) => gestureKey(String(g).split('-').map((x) => (/^\d$/.test(x) ? Number(x) : NaN)));

export const isBlob = (s) => typeof s === 'string' && /^v1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(s);

async function deriveKey(gesture, salt) {
  const base = await crypto.subtle.importKey('raw', enc.encode(normalizeGesture(gesture)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function encrypt(text, gesture) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(gesture, salt);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(text)));
  return `v1.${toB64(salt)}.${toB64(iv)}.${toB64(ct)}`;
}

export async function decrypt(blob, gesture) {
  if (!isBlob(blob)) throw new Error('invalid blob');
  const [, s, i, c] = blob.split('.');
  const key = await deriveKey(gesture, fromB64(s));
  try {
    return dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(i) }, key, fromB64(c)));
  } catch {
    throw new Error('wrong gesture or damaged text');
  }
}
