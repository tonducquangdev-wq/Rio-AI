// Experimental, same-origin speech-to-text only. Deliberately disabled until
// a maintainer verifies the Workers account is Free and sets the environment flag.
export const MODEL = '@cf/openai/whisper-large-v3-turbo';
const RATE = 16000, MAX_SECONDS = 12, MAX_BYTES = 44 + RATE * 2 * MAX_SECONDS;
const enabled = env => env?.RIO_WHISPER_FREE_VERIFIED === '1' && typeof env?.AI?.run === 'function';
const json = (body, status=200, extra={}) => new Response(JSON.stringify(body), {status,headers:{
  'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...extra
}});
function ownPreview(request) {
  const u=new URL(request.url);
  return u.protocol==='https:' && (u.hostname==='rio-ai.pages.dev'||/^[a-z0-9-]+\.rio-ai\.pages\.dev$/.test(u.hostname));
}
export function inspectWav(bytes) {
  if(!(bytes instanceof Uint8Array)||bytes.byteLength<44||bytes.byteLength>MAX_BYTES) return null;
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const tag=(n,s)=>[...s].every((c,i)=>bytes[n+i]===c.charCodeAt(0));
  const count=view.getUint32(40,true);
  if(!tag(0,'RIFF')||view.getUint32(4,true)!==bytes.byteLength-8||!tag(8,'WAVE')||!tag(12,'fmt ')||
      view.getUint32(16,true)!==16||view.getUint16(20,true)!==1||view.getUint16(22,true)!==1||
      view.getUint32(24,true)!==RATE||view.getUint32(28,true)!==RATE*2||
      view.getUint16(32,true)!==2||view.getUint16(34,true)!==16||!tag(36,'data')||
      count!==bytes.byteLength-44||count%2||count< RATE*2*.25) return null;
  let voiced=0;
  for(let n=44;n<bytes.byteLength;n+=2)if(Math.abs(view.getInt16(n,true))>200)voiced++;
  if(voiced<RATE*.03)return null;
  return {seconds:count/(RATE*2)};
}
async function readLimited(request) {
  if(Number(request.headers.get('Content-Length'))>MAX_BYTES)throw Error('too_large');
  const reader=request.body?.getReader();if(!reader)throw Error('invalid_audio');
  const chunks=[];let size=0;
  try {
    while(true) {
      const {value,done}=await reader.read();if(done)break;
      size+=value.byteLength;if(size>MAX_BYTES){await reader.cancel();throw Error('too_large');}
      chunks.push(value);
    }
  } finally {reader.releaseLock();}
  const bytes=new Uint8Array(size);let offset=0;
  for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}return bytes;
}
function encode(bytes){
  let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(binary);
}
// Best effort per-Cloudflare-location counters. Never store audio/transcripts/IPs.
// Account Free-plan hard quota is required; the flag alone is not a billing control.
export async function reserveSpeech(cache,base,ip,now=Date.now()){
  if(!cache||!ip)return false;
  const day=Math.floor(now/86400000), minute=Math.floor(now/60000);
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('rio-whisper:'+day+':'+ip));
  const id=Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
  const limits=[[id+'/m/'+minute,4,120],[id+'/d/'+day,25,86400],['all/d/'+day,120,86400]];
  const entries=await Promise.all(limits.map(async([key,limit,ttl])=>{
    const req=new Request(new URL('/__rio_whisper_counter/'+key,base));
    const prev=await cache.match(req);return {req,count:Number(prev?await prev.text():0)||0,limit,ttl};
  }));
  if(entries.some(e=>e.count>=e.limit))return false;
  await Promise.all(entries.map(e=>cache.put(e.req,new Response(String(e.count+1),{headers:{'Cache-Control':'public, max-age='+e.ttl}}))));
  return true;
}
export async function handle(request,env,cache=globalThis.caches?.default){
  if(!ownPreview(request))return json({error:'origin_not_allowed'},403);
  if(request.method==='GET')return json({configured:enabled(env),model:MODEL,maxSeconds:MAX_SECONDS,experimental:true});
  if(request.method!=='POST')return json({error:'method_not_allowed'},405);
  if(request.headers.get('Origin')!==new URL(request.url).origin)return json({error:'origin_not_allowed'},403);
  if(!enabled(env))return json({error:'beta_disabled'},503);
  if(request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()!=='audio/wav')return json({error:'wav_required'},415);
  const language=new URL(request.url).searchParams.get('language')||'auto';
  if(!['auto','vi','en'].includes(language))return json({error:'invalid_language'},400);
  let data;try{data=await readLimited(request);}catch(e){return json({error:e.message==='too_large'?'audio_too_large':'invalid_audio'},e.message==='too_large'?413:400);}
  if(!inspectWav(data))return json({error:'invalid_or_silent_audio'},400);
  try{if(!await reserveSpeech(cache,new URL(request.url).origin,request.headers.get('CF-Connecting-IP')))return json({error:'rate_limited'},429,{'Retry-After':'60'});}catch{return json({error:'quota_guard_unavailable'},503);}
  try {
    const result=await env.AI.run(MODEL,{audio:encode(data),task:'transcribe',vad_filter:true,condition_on_previous_text:false,beam_size:3,...(language==='auto'?{}:{language})});
    const raw=result?.text??result?.result?.text;
    const text=typeof raw==='string'?raw.trim().slice(0,1000):'';
    const detected=result?.transcription_info?.language??result?.result?.transcription_info?.language;
    return json({text,language:['vi','en'].includes(detected)?detected:null});
  }catch(e){
    const limited=e?.status===429||/quota|rate limit|neurons|exceed|limit reached/i.test(String(e?.message||''));
    return json({error:limited?'quota_exhausted':'transcriber_unavailable'},limited?429:503);
  }
}
export const onRequest=({request,env})=>handle(request,env);
