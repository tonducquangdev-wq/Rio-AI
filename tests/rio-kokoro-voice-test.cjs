'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
(async()=>{
 let workers=0,queued=[],active=[],played=0;
 class Worker{
  constructor(){workers++;}
  postMessage(data){queued.push(data);queueMicrotask(()=>this.onmessage({data:data.type==='load'?{id:data.id,ready:true}:{id:data.id,pcm:new Float32Array(240).buffer}}))}
  terminate(){}
 }
 class AudioContext{
  constructor(){this.state='running';this.destination={};}
  async resume(){}
  async close(){this.state='closed'}
  createBuffer(){return{copyToChannel(){}}}
  createBufferSource(){return{connect(){},disconnect(){},start(){played++;active.push(this);queueMicrotask(()=>this.onended?.());},stop(){this.stopped=true}}}
 }
 const window={Worker,AudioContext,crypto:{subtle:{}}};
 vm.runInNewContext(fs.readFileSync('dist/sdk/kokoro/voice.js','utf8'),{window,Worker,document:{currentScript:{src:'https://rio.test/sdk/kokoro/voice.js'}},URL,Float32Array,Map,Promise,Error,setTimeout,clearTimeout});
 const voice=new window.RioKokoroVoice();
 assert.equal(workers,0,'constructing is lazy');
 await voice.prepare();
 assert.equal(workers,1);
 assert(voice.supports('vi-VN'));assert(!voice.supports('en-US'));
 const text=('Chào bạn, mình là Rio. Mình cùng học một chút nhé! ').repeat(18).trim();
 await voice.play({text,language:'vi-VN',rate:1});
 const speech=queued.filter(c=>c.type==='speak');
 assert(speech.length>=2&&speech.every(c=>c.text.length<=420));
 assert.equal(speech.map(c=>c.text).join(' '),text);
 assert.equal(played,speech.length);
 const ctrl=new AbortController();ctrl.abort();
 await assert.rejects(()=>voice.play({text:'Chào',language:'vi-VN',signal:ctrl.signal}));
 assert.equal(queued.filter(c=>c.type==='speak').length,speech.length);
 voice.dispose();
 assert(!voice.ready);
 console.log('PASS: Kokoro explicit loading, VI only, bounded long-reply chunks and cancellation.');
})().catch(e=>{console.error(e);process.exitCode=1});
