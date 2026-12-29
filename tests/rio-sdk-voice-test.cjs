'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const code=fs.readFileSync(require('node:path').join(__dirname,'../dist/sdk/rio.js'),'utf8');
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
function fixture({unsupported=false,voiceSupported=true,ios=false,opts={},voices,whisperAvailable=false}={}){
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
 const synthesis={paused:false,getVoices:()=>voices||[{lang:'vi-VN',name:'Linh',localService:true},{lang:'en-US',name:'US',localService:true}],resume(){this.paused=false;},speak(u){utterances.push(u);current=u;},cancel(){cancelled++;current=null;}};
 const stored=new Map();
 const root=new E('window');Object.assign(root,{document,location:new URL('https://test.example/'),isSecureContext:true,navigator:{audioSession:{type:'auto'},userAgent:ios?'iPhone':''},localStorage:{getItem:key=>stored.get(key)??null,setItem:(key,value)=>stored.set(key,value)},matchMedia:()=>({matches:false})});
 if(!unsupported)root.SpeechRecognition=Recognition;
 if(whisperAvailable)root.RioWhisper={supported:()=>true,create:()=>{const rec=new Recognition();rec.isWhisper=true;return rec;}};
 if(voiceSupported){root.speechSynthesis=synthesis;root.SpeechSynthesisUtterance=U;}
 const requests=[];let deferred;
 const reply=async data=>{requests.push(data);if(deferred)return deferred.promise;return 'Mình chào bạn!';};
 const context=vm.createContext({window:root,URL,AbortController,console,setTimeout:(fn,ms)=>{timers.set(++id,{fn,ms});return id;},clearTimeout:key=>timers.delete(key),setInterval:()=>++id,clearInterval(){}});
 vm.runInContext(code,context);
 const api=root.Rio.init({reply,quickLanguageSwitch:true,...opts});
 const fire=(s,type='click',data={})=>get(s).fire(type,data);
 const tick=ms=>{for(const [k,v] of [...timers])if(v.ms===ms){timers.delete(k);v.fn();}};
 const drain=async()=>{for(let i=0;i<30;i++)await Promise.resolve();};
 const hold=()=>{let resolve;const promise=new Promise(r=>resolve=r);deferred={promise,resolve};return deferred;};
 return {api,get,fire,root,document,requests,recordings,utterances,tick,drain,hold,synthesis,get cancelled(){return cancelled},get current(){return current}};
}
(async()=>{
 const ordinary=fixture({whisperAvailable:true});
 ordinary.fire('.face');assert.equal(ordinary.recordings[0].isWhisper,undefined,'ordinary embeds never activate the beta');
 ordinary.api.destroy();
 const toggle=fixture({whisperAvailable:true});
 assert(toggle.api.setWhisperEnabled(true));
 assert.equal(toggle.recordings.length,0,'changing setting never starts mic');
 toggle.fire('.face');assert(toggle.recordings[0].isWhisper);
 assert(toggle.api.setWhisperEnabled(false));
 assert(toggle.recordings[0].aborted);
 toggle.fire('.face');assert.equal(toggle.recordings[1].isWhisper,undefined);
 toggle.api.destroy();
 const transcripts=[];
 const beta=fixture({whisperAvailable:true,opts:{whisperBeta:true,onTranscript:t=>transcripts.push(t)}});
 assert.equal(beta.recordings.length,0);
 beta.fire('.face');assert.equal(beta.recordings[0].isWhisper,true);
 beta.recordings[0].detectedLanguage='en-US';beta.recordings[0].result('Tell me a joke');beta.recordings[0].end();await beta.drain();
 assert.equal(transcripts[0].engine,'whisper');assert.equal(beta.requests[0].language,'en-US');
 beta.current.onstart();beta.current.onend();beta.tick(220);
 beta.recordings[1].detectedLanguage='vi-VN';beta.recordings[1].result('Mình đang học SQL');beta.recordings[1].end();await beta.drain();
 assert.equal(beta.requests[1].language,'vi-VN');assert.equal(transcripts[1].engine,'whisper');
 beta.current.onstart();beta.current.onend();beta.tick(220);
 beta.recordings[2].error('whisper-quota');beta.tick(220);
 assert.equal(beta.recordings[3].isWhisper,undefined);assert.equal(beta.requests.length,2,'no duplicate or upload replay');
 beta.fire('.face');assert(beta.recordings[3].aborted);
 beta.api.destroy();
 console.log('PASS: Whisper opt-in only, bilingual turn language, transcript callback, quota falls back to native without replay.');
 const natural=fixture({whisperAvailable:true,voices:[
  {lang:'vi-VN',name:'Linh',voiceURI:'basic-vi',localService:true},
  {lang:'vi-VN',name:'Linh (Enhanced)',voiceURI:'enhanced-vi',localService:true},
  {lang:'en-US',name:'Ava (Premium)',voiceURI:'premium-us',localService:false}
 ],opts:{whisperBeta:true,naturalSpeech:true,voiceProfile:l=>({voiceId:l==='vi-VN'?'enhanced-vi':'premium-us',rate:1}),echoSpeechLanguage:true}});
 assert.equal(natural.api.previewSpeech('Chào bạn','vi-VN'),true);
 assert.equal(natural.recordings.length,0,'preview never starts capture');
 assert.equal(natural.current.voice.voiceURI,'enhanced-vi');
 assert.equal(natural.current.rate,1);assert.equal(natural.current.pitch,1);
 natural.current.onstart();natural.current.onend();
 natural.fire('.face');natural.recordings[0].detectedLanguage='en-US';natural.recordings[0].result('Hello');natural.recordings[0].end();await natural.drain();
 assert.equal(natural.current.lang,'en-US','echo uses recognized language even with mixed words');
 assert.equal(natural.current.voice.voiceURI,'premium-us');
 natural.api.destroy();
 console.log('PASS: opt-in natural voice, independent locale settings and microphone-free preview.');
 let resolveLocal,localCalls=[],unlocks=0;
 const neural=fixture({whisperAvailable:true,opts:{whisperBeta:true,naturalSpeech:true,echoSpeechLanguage:true,localSpeech:{
   supports:l=>l==='vi-VN',unlock:()=>unlocks++,
   play:args=>{localCalls.push(args);return new Promise(r=>{resolveLocal=r;});}
 }}});
 neural.fire('.face');assert(unlocks>0);
 neural.recordings[0].detectedLanguage='vi-VN';neural.recordings[0].result('Chào Rio');neural.recordings[0].end();await neural.drain();
 assert.equal(localCalls.length,1);assert.equal(neural.utterances.length,0,'VI uses local voice not browser');
 neural.tick(220);assert.equal(neural.recordings.length,1,'mic stays closed during local playback');
 resolveLocal();await neural.drain();neural.tick(220);assert.equal(neural.recordings.length,2);
 neural.recordings[1].detectedLanguage='en-US';neural.recordings[1].result('Hello');neural.recordings[1].end();await neural.drain();
 assert.equal(neural.utterances.length,1,'EN still uses system voice');
 neural.current.onstart();neural.current.onend();neural.tick(220);
 neural.recordings[2].detectedLanguage='vi-VN';neural.recordings[2].result('Chào Rio');neural.recordings[2].end();await neural.drain();
 const pending=localCalls.at(-1);neural.fire('.face');assert.equal(pending.signal.aborted,true);resolveLocal();await neural.drain();neural.tick(220);
 assert.equal(neural.recordings.length,3,'cancelled local reply cannot restart mic');
 neural.api.destroy();
 console.log('PASS: local Vietnamese synthesis, English native, mic waits for completion, cancellation invalidates stale output.');
 const standard=fixture({opts:{quickLanguageSwitch:false}});
 assert.equal(standard.get('.voice-switch').hidden,true,'existing embeds do not gain an extra floating button');
 standard.fire('.chat-toggle');standard.get('.lang').value='en-US';standard.fire('.lang','change');
 standard.fire('.mic');assert.equal(standard.recordings[0].lang,'en-US');
 standard.get('.lang').value='vi-VN';standard.fire('.lang','change');assert.equal(standard.recordings[0].aborted,true);
 assert.equal(standard.recordings[1].lang,'vi-VN');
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
 assert.equal(low.recordings[1].lang,'en-US','low-confidence Vietnamese turn tries English one time');
 low.recordings[1].result('Hello Rio');low.recordings[1].end();await low.drain();
 assert.equal(low.requests[0].language,'en-US');
 low.current.onstart();low.current.onend();low.tick(220);
 assert.equal(low.recordings[2].lang,'en-US','successful retry keeps the new input language');

 const change=fixture({ios:true});
 change.fire('.voice-switch');assert.equal(change.recordings.length,0,'idle language choice never activates microphone');
 change.fire('.face');assert.equal(change.recordings[0].lang,'en-US');
 change.recordings[0].result('Hello Rio');change.recordings[0].end();await change.drain();
 change.current.onstart();change.current.onend();change.tick(220);
 const oldEnglishEnd=change.recordings[1].onend;
 change.fire('.voice-switch');assert.equal(change.recordings[1].aborted,true);
 assert.equal(change.recordings[2].started,true);assert.equal(change.recordings[2].lang,'vi-VN');
 oldEnglishEnd();assert.equal(change.recordings.length,3,'stale callback after switch is dropped');
 change.recordings[2].result('Chào Rio');change.recordings[2].end();await change.drain();
 assert.equal(change.requests[1].language,'vi-VN');assert.equal(change.requests[1].history.length,3,'same conversation survives the switch');
 change.current.onstart();change.current.onend();change.tick(220);change.fire('.voice-switch');
 assert.equal(change.recordings.at(-1).lang,'en-US','switch works in both directions');

 const pinned=fixture({opts:{language:'en-US'}});
 pinned.fire('.face');pinned.recordings[0].result('garbled',.2);pinned.recordings[0].end();pinned.tick(220);
 assert.equal(pinned.recordings[1].lang,'en-US','explicit language stays locked on poor recognition');
 pinned.fire('.voice-switch');assert.equal(pinned.get('.lang').value,'vi-VN');assert.equal(pinned.recordings[2].lang,'vi-VN');

 const unrecognized=fixture();
 unrecognized.fire('.face');unrecognized.recordings[0].onnomatch();unrecognized.recordings[0].end();unrecognized.tick(220);
 assert.equal(unrecognized.recordings[1].lang,'en-US');
 unrecognized.recordings[1].onnomatch();unrecognized.recordings[1].end();unrecognized.tick(220);
 assert.equal(unrecognized.recordings.length,2);assert.equal(unrecognized.requests.length,0);
 assert.match(unrecognized.get('.status').textContent,/VI ↔/);
 unrecognized.fire('.face');assert.equal(unrecognized.recordings[2].lang,'vi-VN','failed fallback returns to last confirmed language');
 console.log('PASS: permission denial and unsupported speech fall back to text, legacy mode, bounded silence retries, low-confidence clarification.');
 const output=fixture();output.fire('.face');output.recordings[0].result('Chào Rio');output.recordings[0].end();await output.drain();
 output.current.onerror();assert.equal(output.utterances.length,2,'retry using default voice');output.current.onerror();
 assert.equal(output.get('.panel').hidden,false);assert.equal(output.get('.face').getAttribute('aria-pressed'),'false');assert.match(output.get('.status').textContent,/Không phát được tiếng/);
 const stop=fixture();stop.fire('.face');stop.recordings[0].result('Chào Rio');stop.recordings[0].end();await stop.drain();const old=stop.current.onend;stop.fire('.face');old();stop.tick(220);assert.equal(stop.recordings.length,1);assert(stop.cancelled>0);
 const iphone=fixture({ios:true});iphone.fire('.face');assert.equal(iphone.recordings.length,1,'iPhone opens mic inside the first gesture, without waiting for speech');assert.equal(iphone.utterances.length,1);assert.equal(iphone.current.volume,0);assert.equal(iphone.root.navigator.audioSession.type,'play-and-record');assert.equal(iphone.get('.panel').hidden,true);iphone.current.onerror();assert.equal(iphone.recordings.length,1,'silent primer failure does not stop listening');assert.equal(iphone.get('.panel').hidden,true);
 iphone.recordings[0].result('Chào Rio');iphone.recordings[0].end();await iphone.drain();
 assert.equal(iphone.current.text,'Mình chào bạn!');assert.equal(iphone.current.rate,1.12);assert.equal(iphone.current.pitch,1.04);
 iphone.current.onstart();iphone.current.onend();iphone.tick(220);assert.equal(iphone.recordings.length,2);
 iphone.fire('.face');iphone.fire('.face');assert.equal(iphone.recordings.length,3);
 assert.equal(iphone.utterances.length,2,'after real playback, no extra primer on later touches');
 const primerSkipped=fixture({ios:true,voiceSupported:false});
 primerSkipped.fire('.face');assert.equal(primerSkipped.recordings.length,1);assert.equal(primerSkipped.utterances.length,0);
 const variants=fixture({voices:[
   {lang:'vi-VN',name:'Linh',voiceURI:'standard-vi',localService:true},
   {lang:'vi_VN',name:'Linh (Enhanced)',voiceURI:'enhanced-vi',localService:true},
   {lang:'en-US',name:'Samantha',voiceURI:'standard-us',localService:true},
   {lang:'en-US',name:'Ava (Premium)',voiceURI:'premium-us',localService:true}
 ],opts:{reply:async data=>data.message==='Hello'?'Hello! How are you?':'Chào bạn!'}});
 variants.fire('.chat-toggle');variants.fire('.settings-btn');assert.equal(variants.get('.voice-choice').hidden,false);
 const submit=async text=>{variants.get('.input').value=text;variants.fire('.form','submit');await variants.drain();};
 await submit('Chào Rio');assert.equal(variants.current.voice.voiceURI,'enhanced-vi');
 variants.get('.voice-pick').value='standard-vi';variants.fire('.voice-pick','change');
 await submit('Chào Rio');assert.equal(variants.current.voice.voiceURI,'standard-vi');
 await submit('Hello');assert.equal(variants.current.voice.voiceURI,'premium-us');assert.equal(variants.current.rate,1.16);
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
 const typed=fixture({ios:true,unsupported:true});
 typed.fire('.chat-toggle');typed.get('.input').value='Chào Rio';typed.fire('.form','submit');
 assert.equal(typed.utterances[0].volume,0,'typed submit prepares iOS output without an audible greeting');
 typed.current.onstart();typed.current.onend();await typed.drain();
 assert.equal(typed.utterances.at(-1).text,'Mình chào bạn!');
 assert.equal(typed.get('.replay').hidden,false);
 typed.current.onerror();typed.current.onerror();
 assert.match(typed.get('.status').textContent,/Nghe lại/);
 typed.fire('.replay');
 assert.equal(typed.utterances.at(-1).text,'Mình chào bạn!');
 assert.equal(typed.requests.length,1,'replay must not send another request');
 assert.equal(typed.recordings.length,0,'replay must not start the microphone');
 typed.fire('.clear');
 assert.equal(typed.get('.replay').hidden,true);

 const unresponsive=fixture();
 unresponsive.fire('.face');
 const missing=unresponsive.recordings[0];
 const staleEnd=missing.onend;
 unresponsive.tick(12000);
 assert.equal(missing.aborted,true);
 assert.equal(unresponsive.get('.panel').hidden,false);
 assert.match(unresponsive.get('.status').textContent,/Micro không phản hồi/);
 staleEnd();
 assert.equal(unresponsive.requests.length,0);
 const interrupted=fixture();
 interrupted.fire('.face');interrupted.fire('.face');interrupted.tick(12000);
 assert.equal(interrupted.get('.panel').hidden,true,'cancel removes recognition timeout');

 const muted=fixture({ios:true,opts:{speakReplies:false}});
 muted.fire('.chat-toggle');muted.get('.input').value='Chào Rio';muted.fire('.form','submit');await muted.drain();
 assert.equal(muted.utterances.length,0,'muting disables priming and automatic speech');
 muted.fire('.replay');
 assert.equal(muted.utterances.at(-1).text,'Mình chào bạn!');
 assert.equal(muted.get('.audio').checked,false,'one-shot replay does not re-enable future speech');
 muted.current.onstart();muted.current.onend();
 muted.get('.input').value='Chào Rio';muted.fire('.form','submit');await muted.drain();
 assert.equal(muted.utterances.length,1,'next reply stays muted');
 console.log('PASS: typed replies, replay, mute and silent microphone watchdog.');
 console.log('PASS: agent voice-first executes host handler and voices actual result; cancelled AI turn discards late action proposal.');
})().catch(e=>{console.error(e);process.exitCode=1;});
