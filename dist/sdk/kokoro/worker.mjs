// Local inference only. Asset URLs are immutable, byte lengths and SHA-256 pinned.
import * as ort from './vendor/ort.mjs';
import { SeaDictionary, phonemizeChunks } from './vendor/frontend.mjs';
const base='https://huggingface.co/loanhviet/Kokoro-Vietnamese-Lite/resolve/a4c4cfefa8caf35aaaeb5ec628be996858df2121/';
const assets={
  dictionary:['https://raw.githubusercontent.com/pnnbao97/SEA-G2P/e825173f/python/sea_g2p/sea_g2p.bin',62829820,'4346e690d0711ebc5231e7a42c5c88aaf6e40377e894b4617c018fd81c6f4096'],
  model:[base+'kokoro_vi_lite.onnx',9210026,'64d423426f09e1b9eac74d8f0c64781a24f4d37c784c05db847086324166c791'],
  wasm:['https://cdn.jsdelivr.net/npm/onnxruntime-web@1.30.0/dist/ort-wasm-simd-threaded.wasm',14239897,'3398c10d07d229bd91b364548e130e0e51a8e5704b88c7c083ebbeb78842dee2']
};
let session,dict,vocab,queue=Promise.resolve();
const hex=buf=>Array.from(new Uint8Array(buf),x=>x.toString(16).padStart(2,'0')).join('');
async function verified(data,len,hash){return data.byteLength===len&&hex(await crypto.subtle.digest('SHA-256',data))===hash;}
async function bytes(id){
  const [url,len,hash]=assets[id], key=new URL('./cache-'+hash,location.href).href;
  let cache;
  try{cache=await caches.open('rio-kokoro-lite-assets-v1');const hit=await cache.match(key);if(hit){const data=await hit.arrayBuffer();if(await verified(data,len,hash))return data;await cache.delete(key);}}catch{}
  const r=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',cache:'force-cache',signal:AbortSignal.timeout(180000)});
  if(!r.ok)throw Error('Không tải được '+id);
  const data=await r.arrayBuffer();
  if(!await verified(data,len,hash))throw Error('Tệp '+id+' không đúng phiên bản');
  try{await cache?.put(key,new Response(data));}catch{} // cache failure isn't an inference failure
  return data;
}
async function init(id){
  if(session)return;
  postMessage({id,status:'Đang tải từ điển tiếng Việt…'});
  dict=new SeaDictionary(new Uint8Array(await bytes('dictionary')));
  postMessage({id,status:'Đang tải giọng nữ…'});
  const model=await bytes('model');
  postMessage({id,status:'Đang tải bộ xử lý âm thanh…'});
  ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;
  ort.env.wasm.wasmBinary=await bytes('wasm');
  vocab=(await (await fetch('./vendor/config.json',{credentials:'omit'})).json()).vocab;
  session=await ort.InferenceSession.create(new Uint8Array(model),{executionProviders:['wasm'],graphOptimizationLevel:'all'});
}
async function synthesize(text,speed){
  if(typeof text!=='string'||!text.trim()||text.length>500)throw Error('Câu đọc quá dài');
  const chunks=phonemizeChunks(text,dict,vocab).chunks;
  if(!chunks.length||chunks.length>6)throw Error('Không đọc được câu này');
  const parts=[];let length=0,peak=0;
  for(const chunk of chunks){
    const out=await session.run({
      input_ids:new ort.Tensor('int64',BigInt64Array.from(chunk.tokens,BigInt),[1,chunk.tokens.length]),
      speed:new ort.Tensor('float32',new Float32Array([Math.max(.85,Math.min(1.12,Number(speed)||1))]),[1]),
      voice:new ort.Tensor('int64',BigInt64Array.of(0n),[1])
    });
    const pcm=Float32Array.from(out.waveform.data);
    for(const v of pcm){if(!Number.isFinite(v))throw Error('Âm thanh lỗi');peak=Math.max(peak,Math.abs(v));}
    if((length+=pcm.length)>24000*90)throw Error('Âm thanh quá dài');
    parts.push(pcm);
    Object.values(out).forEach(t=>t.dispose?.());
  }
  const result=new Float32Array(length);let offset=0;
  for(const p of parts){result.set(p,offset);offset+=p.length;}
  if(peak<.001)throw Error('Âm thanh trống');
  const gain=Math.min(1,.85/peak);for(let i=0;i<result.length;i++)result[i]*=gain;
  return result;
}
self.onmessage=event=>{
  const {id,type,text,speed}=event.data||{};
  if(!Number.isSafeInteger(id)||!['load','speak'].includes(type))return;
  queue=queue.then(async()=>{
    try{
      await init(id);
      if(type==='load'){postMessage({id,ready:true});return;}
      const waveform=await synthesize(text,speed);
      postMessage({id,pcm:waveform.buffer},[waveform.buffer]);
    }catch(e){postMessage({id,error:String(e?.message||'Giọng AI chưa khả dụng').slice(0,180)});}
  });
};
