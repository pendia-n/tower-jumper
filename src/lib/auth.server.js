const HUB = 'https://balagan.live';
const GAME = 'tower-jumper';
const SESSION_COOKIE = '__Host-balagan';
const HANDOFF_COOKIE = '__Host-balagan-handoff';

const hex = bytes => Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');
const random = size => hex(crypto.getRandomValues(new Uint8Array(size)));
const cookieOptions = { path: '/', secure: true, httpOnly: true, sameSite: 'lax' };
const handoffName = state => `${HANDOFF_COOKIE}-${state}`;
const safePath = value => {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || /[\\\x00-\x1f\x7f]/.test(value)) return '/';
  const url = new URL(value, 'https://game.invalid');
  return url.origin === 'https://game.invalid' ? `${url.pathname}${url.search}${url.hash}` : '/';
};
const redirect = (location, cookies = []) => {
  const headers = new Headers({ Location: location, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
  for (const value of cookies) headers.append('Set-Cookie', value);
  return new Response(null, { status: 303, headers });
};

async function balaganFetch(event, path, init = {}) {
  const headers = new Headers(init.headers);
  headers.set('X-Balagan-Game', GAME);
  headers.set('User-Agent', event.request.headers.get('User-Agent') || 'TowerJumper/1.0');
  const request = new Request(`${HUB}${path}`, { ...init, headers });
  // Use the identical public HTTPS endpoint only if the service transport throws.
  // Authentication rejections are returned unchanged; they are never retried.
  const fallback = request.clone();
  const binding = event.platform?.env?.BALAGAN;
  if (binding) {
    try { return await binding.fetch(request); } catch { /* use HTTPS below */ }
  }
  return fetch(new Request(fallback, { signal: AbortSignal.timeout(15000) }));
}

export async function authRoute(event) {
  const { request } = event;
  const url = event.url || new URL(request.url);
  if (request.method !== 'GET') return null;
  if (url.pathname === '/auth/start') {
    const verifier = random(32);
    const state = random(16);
    const challenge = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
    const query = new URLSearchParams({ game: GAME, challenge, state });
    const next = safePath(url.searchParams.get('next'));
    event.cookies.set(handoffName(state), JSON.stringify({ verifier, state, next }), { ...cookieOptions, maxAge: 900 });
    return redirect(`${HUB}/api/authorize?${query}`);
  }
  if (url.pathname !== '/auth/callback') return null;
  const state = url.searchParams.get('state');
  const validState = /^[a-f0-9]{32}$/.test(state || '');
  let pending;
  // Svelte's cookie API already decodes the serialized cookie value.
  try { pending = validState ? JSON.parse(event.cookies.get(handoffName(state)) || event.cookies.get(HANDOFF_COOKIE) || 'null') : null; } catch { pending = null; }
  const code = url.searchParams.get('code');
  if (!pending || !/^[a-f0-9]{64}$/.test(code || '') || pending.state !== state || !/^[a-f0-9]{64}$/.test(pending.verifier || '')) return new Response('Sign-in handoff was not retained. Return to Tower Jumper and sign in again.', { status: 400 });
  let result;
  try {
  result = await balaganFetch(event, '/api/exchange', {
    method: 'POST', headers: { 'X-Balagan-Game': GAME, 'X-Balagan-Code': code, 'X-Balagan-Proof': pending.verifier }
  });
  } catch { return new Response('Balagan sign-in is temporarily unavailable. Please return to the game and retry.', { status: 503, headers: { 'Cache-Control': 'no-store' } }); }
  if (!result.ok) return new Response('Balagan could not exchange this sign-in. Return to Tower Jumper and sign in again.', { status: 401 });
  const data = await result.json().catch(() => ({}));
  if (typeof data.token !== 'string' || !Number.isSafeInteger(data.expiresAt)) return new Response('Could not verify sign-in.', { status: 502 });
  const age = Math.max(0, Math.min(data.expiresAt - Math.floor(Date.now() / 1000), 77 * 86400));
  if (!age) return new Response('Sign-in expired.', { status: 401 });
  event.cookies.delete(handoffName(state), { path: '/' });
  event.cookies.delete(HANDOFF_COOKIE, { path: '/' });
  event.cookies.set(SESSION_COOKIE, data.token, { path: '/', secure: true, httpOnly: true, sameSite: 'lax', maxAge: age });
  return redirect(safePath(pending.next));
}

export async function findGameUser(event) {
  const token = event.cookies.get(SESSION_COOKIE);
  if (!token) return null;
  const response = await balaganFetch(event, '/api/session', {
    headers: { 'X-Balagan-Game': GAME, Authorization: `Bearer ${token}` }
  });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error('Balagan could not confirm the session.');
  return response.json();
}
