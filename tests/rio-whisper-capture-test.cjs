'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const code=fs.readFileSync('dist/sdk/whisper-recognizer.js','utf8');
function setup({holdMic=false,fail=false}={}){
  let io,requests=[],stopped=0,closed=0,resolveMic;
  const stream={getTracks:()=>[{stop(){stopped++;}}]};
  const node=()=>({connect(){},disconnect(){}});
  class Context{
    constructor(){this.sampleRate=48000;this.destination={};}
    resume(){return Promise.resolve();}
    close(){closed++;return Promise.resolve();}
    createMediaStreamSource(){return node();}
    createScriptProcessor(){io=node();return io;}
    createGain(){return {...node(),gain:{value:1}};}
  }
  const root={isSecureContext:true,AudioContext:Context,navigator:{mediaDevices:{getUserMedia:()=>holdMic?new Promise(r=>resolveMic=r):Promise.resolve(stream)}},fetch:async(path,opts)=>{
    requests.push({path,opts});return fail?{ok:false,status:429}:{ok:true,json:async()=>({text:'Xin chào',language:'vi'})};
  }};
  vm.runInNewContext(code,{window:root,Uint8Array,Float32Array,ArrayBuffer,DataView,Math,AbortController,setTimeout,clearTimeout});
  const adapter=root.RioWhisper;
  const push=(rms,n=4096)=>{const frame=Float32Array.from({length:n},(_,i)=>rms*Math.sin(i*.24));io.onaudioprocess?.({inputBuffer:{getChannelData:()=>frame}});};
  return {adapter,push,requests,resolve:()=>resolveMic(stream),get stopped(){return stopped},get closed(){return closed}};
}
(async()=>{
  const s=setup();assert(s.adapter.supported());
  assert.equal(s.requests.length,0);
  const r=s.adapter.create();let result,end=0; r.onresult=e=>result=e.results[0][0].transcript;r.onend=()=>end++;
  await r.start();
  for(let i=0;i<8;i++)s.push(.08);
  for(let i=0;i<12;i++)s.push(0);
  await new Promise(r=>setTimeout(r,0));
  assert.equal(s.requests.length,1);assert.equal(s.requests[0].path,'/api/rio-transcribe?language=auto');
  assert(s.requests[0].opts.body.byteLength<=384044);assert.equal(result,'Xin chào');assert.equal(r.detectedLanguage,'vi-VN');assert.equal(end,1);assert.equal(s.stopped,1);assert.equal(s.closed,1);
  const silent=setup();const sr=silent.adapter.create();await sr.start();
  for(let i=0;i<60;i++)silent.push(0);
  assert.equal(silent.requests.length,0);assert.equal(silent.stopped,1);
  const stopped=setup({holdMic:true});const late=stopped.adapter.create();const starting=late.start();late.abort();stopped.resolve();await starting;assert.equal(stopped.stopped,1);assert.equal(stopped.requests.length,0);
  const q=setup({fail:true});const qr=q.adapter.create();let err;qr.onerror=e=>err=e.error;qr.languageMode='en-US';qr.lang='en-US';await qr.start();for(let i=0;i<8;i++)q.push(.08);for(let i=0;i<12;i++)q.push(0);
  await new Promise(r=>setTimeout(r,0));assert.equal(err,'whisper-quota');assert.equal(q.requests[0].path,'/api/rio-transcribe?language=en');
  console.log('PASS: simulated mic, one utterance WAV request on silence, stop tracks, no upload without speech, late permission cancellation, language and quota fallback.');
})().catch(e=>{console.error(e);process.exitCode=1;});
