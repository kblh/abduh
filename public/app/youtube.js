// YouTube URL (watch, youtu.be, embed, shorts, nocookie) -> 11-char video id, or null.
export function youtubeId(url) {
  let u;
  try { u = new URL(String(url).trim().replace(/&amp;/g, '&')); } catch { return null; }
  if (!/^https?:$/.test(u.protocol)) return null;
  const host = u.hostname.replace(/^(www|m)\./, '');
  let id = null;
  if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (u.pathname === '/watch') id = u.searchParams.get('v');
    else { const m = u.pathname.match(/^\/(?:embed|shorts|v|live)\/([^/?]+)/); if (m) id = m[1]; }
  }
  return id && /^[\w-]{11}$/.test(id) ? id : null;
}

export const youtubeWatchUrl = (id) => `https://www.youtube.com/watch?v=${id}`;
