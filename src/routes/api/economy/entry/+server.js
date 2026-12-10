import { json } from '@sveltejs/kit';

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export async function POST({ request, locals, platform }) {
  if (!locals.balaganUser?.id) return json({ error: 'Sign in to enter an endless run.', signIn: '/auth/start?next=%2F' }, { status: 401 });
  const data = await request.json().catch(() => ({}));
  if (typeof data.runId !== 'string' || !uuid.test(data.runId)) return json({ error: 'Invalid run.' }, { status: 400 });
  const entry = await platform.env.BALAGAN_WALLET.fetch(new Request('https://wallet.internal/entry', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId: locals.balaganUser.id, game: 'tower-jumper', runId: data.runId })
  }));
  if(!entry.ok)return entry;
  return platform.env.BALAGAN_WALLET.fetch(new Request('https://wallet.internal/tower-start',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({userId:locals.balaganUser.id,game:'tower-jumper',runId:data.runId})}));
}
