const HUB = 'https://balagan.live';
const GAME = 'tower-jumper';
const SESSION_COOKIE = '__Host-balagan';
const HANDOFF_COOKIE = '__Host-balagan-handoff';

const hex = bytes => Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');
const random = size => hex(crypto.getRandomValues(new Uint8Array(size)));
const cookie = (request, name) => request.headers.get('Cookie')?.split(/;\s*/).find(value => value.startsWith(`${name}=`))?.slice(name.length + 1);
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

export async function authRoute(event) {
  const { request, platform } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET') return null;
  if (url.pathname === '/auth/start') {
    const verifier = random(32);
    const state = random(16);
    const challenge = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
    const query = new URLSearchParams({ game: GAME, challenge, state });
    const next = safePath(url.searchParams.get('next'));
    event.cookies.set(HANDOFF_COOKIE, JSON.stringify({ verifier, state, next }), { path: '/', secure: true, httpOnly: true, sameSite: 'lax', maxAge: 900 });
    return redirect(`${HUB}/api/authorize?${query}`);
  }
  if (url.pathname !== '/auth/callback') return null;
  let pending;
  try { pending = JSON.parse(decodeURIComponent(cookie(request, HANDOFF_COOKIE) || 'null')); } catch { pending = null; }
  const code = url.searchParams.get('code');
  if (!pending || !code || pending.state !== url.searchParams.get('state')) return new Response('Sign-in handoff was not retained. Return to Tower Jumper and sign in again.', { status: 400 });
  let result;
  try {
  result = await platform.env.BALAGAN.fetch(new Request(`${HUB}/api/exchange`, {
    method: 'POST', headers: { 'X-Balagan-Game': GAME, 'X-Balagan-Code': code, 'X-Balagan-Proof': pending.verifier }
  }));
  } catch { return new Response('Balagan sign-in is temporarily unavailable. Please return to the game and retry.', { status: 503, headers: { 'Cache-Control': 'no-store' } }); }
  if (!result.ok) return new Response('Balagan could not exchange this sign-in. Return to Tower Jumper and sign in again.', { status: 401 });
  const data = await result.json().catch(() => ({}));
  if (typeof data.token !== 'string' || !Number.isSafeInteger(data.expiresAt)) return new Response('Could not verify sign-in.', { status: 502 });
  const age = Math.max(0, Math.min(data.expiresAt - Math.floor(Date.now() / 1000), 77 * 86400));
  if (!age) return new Response('Sign-in expired.', { status: 401 });
  event.cookies.delete(HANDOFF_COOKIE, { path: '/' });
  event.cookies.set(SESSION_COOKIE, data.token, { path: '/', secure: true, httpOnly: true, sameSite: 'lax', maxAge: age });
  return redirect(safePath(pending.next));
}

export async function findGameUser(event) {
  const token = cookie(event.request, SESSION_COOKIE);
  if (!token || !event.platform?.env?.BALAGAN) return null;
  const response = await event.platform.env.BALAGAN.fetch(new Request(`${HUB}/api/session`, {
    headers: { 'X-Balagan-Game': GAME, Authorization: `Bearer ${token}` }
  }));
  if (response.status === 401) return null;
  if (!response.ok) throw new Error('Balagan could not confirm the session.');
  return response.json();
}
