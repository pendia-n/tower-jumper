import {json} from '@sveltejs/kit';
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
export async function POST({request,locals,platform}){
 if(!locals.balaganUser?.id)return json({error:'Sign in to earn rewards.'},{status:401});
 const data=await request.json().catch(()=>({}));
 if(!uuid.test(data.runId||'')||!Array.isArray(data.frames)||data.frames.length>300)return json({error:'Invalid controls.'},{status:400});
 return platform.env.BALAGAN_WALLET.fetch(new Request('https://wallet.internal/tower-advance',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({userId:locals.balaganUser.id,game:'tower-jumper',runId:data.runId,seq:data.seq,frames:data.frames})}));
}
