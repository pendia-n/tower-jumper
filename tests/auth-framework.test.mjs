import {test} from 'node:test';
import assert from 'node:assert/strict';
import {server} from '../.svelte-kit/cloudflare/worker/server.js';
await server.init({env:{}});
let exchanges=0;
const options={getClientAddress:()=> '127.0.0.1',platform:{env:{BALAGAN:{fetch:async()=>{exchanges++;return Response.json({token:'fixture-session',expiresAt:Math.floor(Date.now()/1000)+3600})}}}}};
test('built Svelte responses deliver both handoff and session cookies',async()=>{
 const start=await server.respond(new Request('https://tower-jumper.balagan.live/auth/start?next=%2F'),options);
 assert.equal(start.status,303);
 const cookies=start.headers.getSetCookie();
 assert.ok(cookies.some(value=>value.startsWith('__Host-balagan-handoff-')),'The real redirect response must deliver the handoff Set-Cookie header');
 const state=new URL(start.headers.get('Location')).searchParams.get('state');
 const cookie=cookies.map(value=>value.split(';')[0]).join('; ');
 const response=await server.respond(new Request('https://tower-jumper.balagan.live/auth/callback?code='+'a'.repeat(64)+'&state='+state,{headers:{Cookie:cookie}}),options);
 assert.equal(response.status,303);assert.equal(response.headers.get('Location'),'/');
 assert.ok(response.headers.getSetCookie().some(value=>value.startsWith('__Host-balagan=fixture-session;')),'The real callback response must deliver the session Set-Cookie header');
 assert.equal(exchanges,1);
});
