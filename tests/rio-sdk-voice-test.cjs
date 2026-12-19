'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const code=fs.readFileSync('dist/sdk/rio.js','utf8');
class E {
 constructor(name=''){this.name=name;this.attrs={};this.style={};this.dataset={};this.handlers={};this.children=[];this.hidden=false;this.textContent='';this.value='';this.checked=false;this.disabled=false;this.offsetWidth=120;this.offsetHeight=35;}
 addEventListener(type,fn){(this.handlers[type]??=[]).push(fn);}
 removeEventListener(type,fn){this.handlers[type]=(this.handlers[type]||[]).filter(x=>x!==fn);}
 fire(type,data={}){const e={preventDefault(){},...data};for(const fn of [...(this.handlers[type]||[])])fn(e);}
 setAttribute(k,v){this.attrs[k]=String(v);}
 getAttribute(k){return this.attrs[k];}
 append(e){this.children.push(e);}
 get firstElementChild(){return this.children[0];}
 remove(){this.removed=true;}
 replaceChildren(){this.children=[];}
 focus(){}
 setPointerCapture(){}
 getBoundingClientRect(){const face=this.name==='.face';return {x:0,y:0,left:0,top:0,right:face?80:1200,bottom:face?72:800,width:face?80:1200,height:face?72:800};}
}
function fixture({unsupported=false,voiceSupported=true,ios=false,opts={}}={}){
 const elements={};const get=s=>elements[s]??=new E(s);const shadow=new E('shadow');shadow.querySelector=get;
 get('.panel').hidden=true;get('.caption').hidden=true;get('.settings').hidden=true;
 const document=new E('document');document.body=new E('body');document.hidden=false;
 document.createElement=name=>{const el=new E(name);if(name==='div')el.attachShadow=()=>shadow;if(name==='template')el.content={cloneNode:()=>new E('fragment')};return el;};
 const recordings=[],utterances=[],timers=new Map;let id=0,current=null,cancelled=0;
 class Recognition {
  constructor(){recordings.push(this);}
  start(){this.started=true;this.onstart?.();}
  abort(){this.aborted=true;this.onend?.();}
  result(text,confidence=.99){this.onresult?.({resultIndex:0,results:[Object.assign([{transcript:text,confidence}],{isFinal:true})]});}
  end(){this.onend?.();}
  error(error){this.onerror?.({error});}
 }
 class U {constructor(text){this.text=text;}}
 const synthesis={paused:false,getVoices:()=>[{lang:'vi-VN',name:'Linh',localService:true},{lang:'en-US',name:'US',localService:true}],resume(){this.paused=false;},speak(u){utterances.push(u);current=u;},cancel(){cancelled++;current=null;}};
 const root=new E('window');Object.assign(root,{document,location:new URL('https://test.example/'),isSecureContext:true,navigator:{audioSession:{type:'auto'},userAgent:ios?'iPhone':''},localStorage:{getItem:()=>null,setItem(){}},matchMedia:()=>({matches:false})});
 if(!unsupported)root.SpeechRecognition=Recognition;
 if(voiceSupported){root.speechSynthesis=synthesis;root.SpeechSynthesisUtterance=U;}
 const requests=[];let deferred;
 const reply=async data=>{requests.push(data);if(deferred)return deferred.promise;return 'Mình chào bạn!';};
 const context=vm.createContext({window:root,URL,AbortController,console,setTimeout:(fn,ms)=>{timers.set(++id,{fn,ms});return id;},clearTimeout:key=>timers.delete(key),setInterval:()=>++id,clearInterval(){}});
 vm.runInContext(code,context);
 const api=root.Rio.init({reply,...opts});
 const fire=(s,type='click',data={})=>get(s).fire(type,data);
 const tick=ms=>{for(const [k,v] of [...timers])if(v.ms===ms){timers.delete(k);v.fn();}};
 const drain=async()=>{for(let i=0;i<30;i++)await Promise.resolve();};
 const hold=()=>{let resolve;const promise=new Promise(r=>resolve=r);deferred={promise,resolve};return deferred;};
 return {api,get,fire,root,document,requests,recordings,utterances,tick,drain,hold,synthesis,get cancelled(){return cancelled},get current(){return current}};
}
(async()=>{
 const f=fixture();
 assert.equal(f.recordings.length,0,'no microphone before gesture');
 assert.equal(f.get('.panel').hidden,true);
 f.fire('.face');
 assert.equal(f.get('.panel').hidden,true,'face starts voice without chat');
 assert.equal(f.recordings.length,1);assert.equal(f.get('.face').dataset.state,'listening');
 assert.equal(f.get('.face').getAttribute('aria-pressed'),'true');
 assert.equal(f.root.navigator.audioSession.type,'play-and-record');
 f.recordings[0].result('Chào Rio');f.recordings[0].end();await f.drain();
 assert.equal(f.requests.length,1);assert.equal(f.requests[0].message,'Chào Rio');
 assert.equal(f.utterances.length,1);assert.equal(f.get('.panel').hidden,true);
 assert.equal(f.get('.face').dataset.state,'speaking');assert.equal(f.root.navigator.audioSession.type,'playback');
 f.tick(220);assert.equal(f.recordings.length,1,'do not hear own speech');
 f.current.onstart();f.current.onend();f.tick(220);
 assert.equal(f.recordings.length,2,'automatically listens after speech');
 f.recordings[1].result('Dừng lại');f.recordings[1].end();await f.drain();
 assert.equal(f.requests.length,1);assert.equal(f.get('.face').getAttribute('aria-pressed'),'false');
 assert.equal(f.root.navigator.audioSession.type,'auto');
 console.log('PASS: face tap starts voice with chat closed; recognition → AI → speech → auto-listen; stop command and audio route restoration.');
 // drag is not a click; keyboard/chat fallback stays separate.
 f.fire('.face','pointerdown',{button:0,pointerId:1,clientX:100,clientY:100});
 f.fire('.face','pointermove',{pointerId:1,clientX:220,clientY:250});
 f.fire('.face','pointerup',{pointerId:1});f.fire('.face');assert.equal(f.recordings.length,2);
 f.tick(0);f.fire('.chat-toggle');assert.equal(f.get('.panel').hidden,false);assert.equal(f.recordings.length,2);
 f.fire('.close');assert.equal(f.get('.panel').hidden,true);
 // second tap while waiting must abort and suppress stale answer
 f.fire('.face');const wait=f.hold();f.recordings.at(-1).result('Tell me a joke');f.recordings.at(-1).end();await f.drain();
 assert.equal(f.get('.face').dataset.state,'thinking');
 f.fire('.face');assert.equal(f.requests.at(-1).signal.aborted,true);
 wait.resolve('late answer');await f.drain();
 assert.equal(f.utterances.length,1);assert.equal(f.get('.face').dataset.state,'idle');
 // recognize then stop from face, or when hidden; callbacks must be invalidated
 f.fire('.face');let rec=f.recordings.at(-1);f.fire('.face');assert(rec.aborted);assert.equal(f.get('.face').getAttribute('aria-pressed'),'false');
 f.fire('.face');rec=f.recordings.at(-1);f.document.hidden=true;f.document.fire('visibilitychange');assert(rec.aborted);assert.equal(f.get('.face').getAttribute('aria-pressed'),'false');
 f.api.destroy();assert.equal(f.document.body.children[0].removed,true);
 console.log('PASS: drag does not activate mic; separate text-chat button; tap cancels pending AI; no stale reply; hidden page cancels microphone.');
 const denied=fixture();denied.fire('.face');denied.recordings[0].error('not-allowed');assert.equal(denied.get('.panel').hidden,false);assert.match(denied.get('.status').textContent,/chưa được cấp quyền/);assert.equal(denied.get('.face').getAttribute('aria-pressed'),'false');
 const unsupported=fixture({unsupported:true});unsupported.fire('.face');assert.equal(unsupported.get('.panel').hidden,false);assert.equal(unsupported.recordings.length,0);
 const legacy=fixture({opts:{voiceFirst:false}});legacy.fire('.face');assert.equal(legacy.get('.panel').hidden,false);assert.equal(legacy.recordings.length,0);legacy.fire('.mic');assert.equal(legacy.recordings.length,1);
 const noVoice=fixture({opts:{voice:false}});noVoice.fire('.face');assert.equal(noVoice.get('.panel').hidden,false);assert.equal(noVoice.recordings.length,0);
 const silent=fixture();silent.fire('.face');for(let i=0;i<3;i++){silent.recordings.at(-1).error('no-speech');silent.recordings.at(-1).end();silent.tick(220);}
 assert.equal(silent.recordings.length,3);assert.equal(silent.requests.length,0);assert.equal(silent.get('.face').getAttribute('aria-pressed'),'false');
 const low=fixture();low.fire('.face');low.recordings[0].result('garbled',.2);low.recordings[0].end();low.tick(220);assert.equal(low.requests.length,0);assert.equal(low.recordings.length,2);
 console.log('PASS: permission denial and unsupported speech fall back to text, legacy mode, bounded silence retries, low-confidence clarification.');
 const output=fixture();output.fire('.face');output.recordings[0].result('Chào Rio');output.recordings[0].end();await output.drain();
 output.current.onerror();assert.equal(output.utterances.length,2,'retry using default voice');output.current.onerror();
 assert.equal(output.get('.panel').hidden,false);assert.equal(output.get('.face').getAttribute('aria-pressed'),'false');assert.match(output.get('.status').textContent,/Không phát được tiếng/);
 const stop=fixture();stop.fire('.face');stop.recordings[0].result('Chào Rio');stop.recordings[0].end();await stop.drain();const old=stop.current.onend;stop.fire('.face');old();stop.tick(220);assert.equal(stop.recordings.length,1);assert(stop.cancelled>0);
 const iphone=fixture({ios:true});iphone.fire('.face');assert.equal(iphone.recordings.length,0);assert.equal(iphone.utterances.length,1);assert.equal(iphone.get('.panel').hidden,true);iphone.current.onstart();iphone.current.onend();iphone.tick(220);assert.equal(iphone.recordings.length,1);iphone.fire('.face');iphone.fire('.face');assert.equal(iphone.recordings.length,2);
 console.log('PASS: speech output retries once, text fallback on failure, stop during speech cancels re-listen.');
 // Agent actions run in the same voice-first turn, using actual host results.
 let started=0,received;
 const agent=fixture({opts:{agent:{level:3,actions:[{id:'timer.start',kind:'safe',description:'Start timer',parameters:{minutes:{type:'integer',min:1,max:120}},run:async({minutes})=>{started=minutes;return {ok:true,message:'Đã bật '+minutes+' phút.'};}}]},reply:async data=>{received=data;return {reply:'Unverified claim',actions:[{id:'timer.start',args:{minutes:5}}]};}}});
 agent.fire('.face');agent.recordings[0].result('Bật bộ đếm 5 phút');agent.recordings[0].end();await agent.drain();
 assert.equal(started,5);assert.equal(received.agent.level,3);assert.equal(agent.utterances.at(-1).text,'Đã bật 5 phút.');
 agent.current.onstart();agent.current.onend();agent.tick(220);assert.equal(agent.recordings.length,2);
 const stale=fixture({opts:{agent:{level:2,actions:[{id:'timer.start',kind:'safe',description:'Start timer',run:()=>{throw Error('must never run');}}]}}});
 stale.fire('.face');const proposed=stale.hold();stale.recordings[0].result('Bật giờ');stale.recordings[0].end();await stale.drain();stale.fire('.face');
 proposed.resolve({reply:'',actions:[{id:'timer.start',args:{}}]});await stale.drain();assert.equal(stale.utterances.length,0);
 console.log('PASS: agent voice-first executes host handler and voices actual result; cancelled AI turn discards late action proposal.');
})().catch(e=>{console.error(e);process.exitCode=1;});
