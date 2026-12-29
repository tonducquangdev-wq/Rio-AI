const vm=require('vm'),fs=require('fs'),assert=require('assert');
class El{
 constructor(id=''){this.id=id;this.value='';this.hidden=false;this.disabled=false;this.children=[];this.dataset={};this.style={setProperty(){}};this.attrs={};this.handlers={};this.open=false;this.classes=new Set;this.q={};this.classList={add:(a)=>this.classes.add(a),remove:(a)=>this.classes.delete(a),toggle:(a,v)=>v?this.classes.add(a):this.classes.delete(a)};}
 set textContent(x){this.txt=String(x);this.children=[]}get textContent(){return this.txt||this.children.map(c=>c.textContent||String(c)).join('')}
 set innerHTML(x){this.html=x;this.children=[]}get innerHTML(){return this.html||''}get innerText(){return this.textContent}
 append(...c){this.children.push(...c)} replaceChildren(...c){this.txt='';this.children=c}addEventListener(n,fn){(this.handlers[n]??=[]).push(fn)}
 dispatchEvent(e){(this.handlers[e.type]||[]).forEach(fn=>fn(e));return true}
 querySelector(s){return this.q[s]??=new El(s)}setAttribute(k,v){this.attrs[k]=v}removeAttribute(k){delete this.attrs[k]}
 scrollIntoView(){}showModal(){this.open=true}close(){this.open=false;this.dispatchEvent({type:'close'})}
 click(){this.dispatchEvent({type:'click'});return this.onclick?.()}select(){}requestSubmit(){this.dispatchEvent({type:'submit',preventDefault(){}})}
}
const dom=Object.fromEntries([...fs.readFileSync('dist/index.html','utf8').matchAll(/id="([\w-]+)"/g)].map(m=>[m[1],new El(m[1])]));
const pages=['practice','vocab','progress','settings'].map(id=>dom[id]);
const swatches=['mint','cyan','amber','violet'].map(color=>{const el=new El;el.dataset.color=color;return el});
const document={getElementById:id=>dom[id],querySelectorAll:(sel)=>sel==='.page'?pages:sel==='.eye-swatch'?swatches:[],createElement:()=>new El(),createTextNode:x=>x,handlers:{},addEventListener(n,f){(this.handlers[n]??=[]).push(f)},dispatch(n){(this.handlers[n]||[]).forEach(f=>f())},body:new El('body'),hidden:false};
let apiCalls=0,pending=null,lastSignal=null,lastBody=null;
const fakeResponse=()=>({ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify({reply:"What is your favorite book?",translation:"Cuốn sách yêu thích của bạn là gì?",hint:"I like comics.",correction:"",explanation:""})}]}}]})});
const fakeFetch=(url,opts)=>{apiCalls++;lastBody=JSON.parse(opts.body);lastSignal=opts.signal;if(apiCalls===1)return Promise.resolve(fakeResponse());return new Promise((resolve,reject)=>{pending=()=>resolve(fakeResponse());opts.signal.addEventListener("abort",()=>reject(Object.assign(Error("cancelled"),{name:"AbortError"})),{once:true})})};
const storage=new Map([["rio-learning-v1",JSON.stringify({days:{},recent:[],saved:[],settings:{chatStyle:"lesson",chatLanguage:"en-US",auto:true,rate:.65,voiceEn:"legacy-en",voiceVi:"legacy-vi"}})]]);if(process.env.RIO_MIGRATION_TEST){
 storage.delete("rio-learning-v1");
 storage.set("vector-learning-v1",JSON.stringify({days:{"2026-01-01":4},recent:[],saved:["0-0-0"],settings:{chatStyle:"lesson",chatLanguage:"en-US",eyeColor:"cyan",translation:false,auto:true,rate:.65,voiceEn:"legacy-en",voiceVi:"legacy-vi"}}));
 storage.set("vector-free-v2",JSON.stringify({mode:"free",topic:0,turns:[{role:"user",text:"My name is Quang"}],profile:{name:"Quang",interest:""},last:{reply:"Hi Quang!",translation:"Chào Quang",hint:"Hello",language:"en-US"}}));
}
const recs=[],spoken=[],timers=new Map;let timerId=0;
function fakeSet(fn,delay){timers.set(++timerId,{fn,delay});return timerId}
function fakeClear(id){timers.delete(id)}
function runTimer(delay){const t=[...timers].find(([id,x])=>x.delay===delay);assert(t,'missing timer '+delay);timers.delete(t[0]);t[1].fn()}
let activeRecs=0;
class Rec{
 constructor(){recs.push(this);this.active=false;}
 start(){assert(!this.active);assert.equal(activeRecs,0,'two microphones started');this.active=true;activeRecs++;this.onstart?.()}
 result(text,final=true){const r=[{transcript:text}];r.isFinal=final;this.onresult?.({results:[r],resultIndex:0})}
 stop(){this.end()}
 end(){if(this.active){this.active=false;activeRecs--}this.onend?.()}
 abort(){this.aborted=true;this.end()}
 error(error){this.onerror?.({error})}
}
let voiceFault=null;
const synth={getVoices:()=>[{lang:'en-US',name:'Other English',voiceURI:'legacy-en'},{lang:'en-US',name:'Samantha',localService:true},{lang:'vi-VN',name:'Other Vietnamese',voiceURI:'legacy-vi'},{lang:'vi-VN',name:'Linh',localService:true}],speak(u){assert.equal(activeRecs,0,'speech with mic open');spoken.push(u);if(voiceFault){const code=voiceFault;voiceFault=null;u.onerror?.({error:code});return}u.onstart?.()},cancel(){this.cancelled=(this.cancelled||0)+1}};
let now=Date.now();class TestDate extends Date{constructor(...args){super(...(args.length?args:[now]))}static now(){return now}};
const ctx={console,JSON,Date:TestDate,Math,Array,Object,RegExp,String,Number,Error,Intl,AbortController,setTimeout:fakeSet,clearTimeout:fakeClear,Event:class{constructor(type){this.type=type}},confirm:()=>true,
localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},innerWidth:400,navigator:{userAgent:process.env.RIO_IOS_TEST?'iPhone':'Chrome',audioSession:{type:'auto'},clipboard:{writeText:async()=>{}}},location:{reload(){}},SpeechRecognition:Rec,SpeechSynthesisUtterance:class{constructor(text){this.text=text}},speechSynthesis:synth,document,fetch:fakeFetch,addEventListener(){},scrollTo(){}};
ctx.window=ctx;vm.createContext(ctx);
for(const f of ['app.js','voice.js','memory.js','free.js','handsfree.js','robot-ui.js','pwa.js'])vm.runInContext(fs.readFileSync('dist/'+f,'utf8'),ctx);
const tick=async()=>{await new Promise(resolve=>setImmediate(resolve))};
(async()=>{
 const prefs=JSON.parse(storage.get('rio-learning-v1')).settings;
 for(const key of ['auto','rate','voiceEn','voiceVi'])assert(!Object.hasOwn(prefs,key),'obsolete preference: '+key);
 assert.equal(spoken.length,0,'no audio on initialization, even with old auto setting');
 if(process.env.RIO_MIGRATION_TEST){
   assert.equal(prefs.translation,false);assert.equal(dom['show-translation'].checked,false);
   assert.equal(dom.total.textContent,"4");assert.equal(dom["progress-saved"].textContent,"1");assert.equal(JSON.parse(storage.get("rio-learning-v1")).settings.eyeColor,"cyan");
   assert.match(JSON.parse(storage.get("rio-free-v2")).turns[0].text,/Quang/);assert(!storage.has("vector-learning-v1"));assert(!storage.has("vector-free-v2"));
   assert.equal(apiCalls,0);assert.equal(activeRecs,0);
   console.log("PASS: same-origin learning and conversation data migration to Rio keys, no API or microphone startup.");return;
 }
 if(process.env.RIO_IOS_TEST){
   assert(ctx.rioVoice.ios);
   assert(!ctx.rioHandsfree.running);assert.equal(activeRecs,0);assert.equal(spoken.length,0);
   dom['robot-touch'].click();
   assert(ctx.rioHandsfree.running);assert.equal(ctx.rioHandsfree.phase,'speak');assert.match(spoken.at(-1).text,/Hi! I'm Rio/);assert.equal(spoken.at(-1).rate,1.1);assert.equal(spoken.at(-1).voice.name,'Samantha');assert.equal(activeRecs,0);assert.equal(ctx.navigator.audioSession.type,'playback');
   spoken.at(-1).onend();runTimer(650);assert.equal(activeRecs,1);assert.equal(ctx.navigator.audioSession.type,'play-and-record');
   let r=recs.at(-1);voiceFault='not-allowed';r.result('I from Vietnam');r.end();await tick();
   assert(!ctx.rioHandsfree.running);assert.equal(activeRecs,0);assert.equal(dom['face-retry'].hidden,false);assert.match(dom['face-en'].textContent,/I'm from Vietnam/);assert.equal(dom['face-subtitles'].hidden,false);
   const progress=dom.total.textContent;const failed=spoken.at(-1).text;
   dom['face-retry'].click();assert(ctx.rioHandsfree.running);assert.equal(spoken.at(-1).text,failed);assert.equal(activeRecs,0);assert.equal(apiCalls,0);assert.equal(dom.total.textContent,progress);
   spoken.at(-1).onend();runTimer(650);assert.equal(activeRecs,1);assert(dom['face-retry'].hidden);
   document.hidden=true;document.dispatch('visibilitychange');assert.equal(activeRecs,0);assert(!ctx.rioVoice.primed);document.hidden=false;
   dom['robot-touch'].click();assert.equal(ctx.rioHandsfree.phase,'speak');assert.match(spoken.at(-1).text,/Hi! I'm Rio/);dom['face-stop'].click();assert(!ctx.rioHandsfree.running);
   // Test one bounded default-voice retry, and no restart for stale callbacks.
   let complete=0;voiceFault='voice-unavailable';const base=spoken.length;
   ctx.rioVoice.play('Hello',{lang:'en-US',onEnd:()=>complete++});assert.equal(spoken.length,base+2);assert.equal(spoken.at(-1).voice,undefined);spoken.at(-1).onend();assert.equal(complete,1);
   console.log('PASS: simulated iOS tap activation, audio routing, mic safety, audible reply retry without duplicate learning/API, caption recovery, foreground activation, one default-voice fallback.');
   return;
 }
 assert.equal(dom['management-shell'].hidden,true);assert.equal(dom['robot-page'].hidden,false);assert.equal(dom['tab-robot'].attrs['aria-current'],'page');
 dom['tab-manage'].click();assert.equal(dom['management-shell'].hidden,false);assert.equal(dom['robot-page'].hidden,true);assert(pages[3].classes.has('active'));
 swatches[1].click();assert.equal(JSON.parse(storage.get('rio-learning-v1')).settings.eyeColor,'cyan');
 dom['face-caption-toggle'].checked=true;dom['face-caption-toggle'].dispatchEvent({type:'change'});assert.equal(dom['face-subtitles'].hidden,false);
 dom['tab-robot'].click();assert.equal(dom['management-shell'].hidden,true);
 assert.equal(activeRecs,0);assert.equal(recs.length,1);assert(!ctx.rioHandsfree.running);
 dom['robot-touch'].click();assert(ctx.rioHandsfree.running);assert.equal(dom['robot-touch'].attrs['aria-pressed'],'true');assert.equal(activeRecs,1);assert.equal(recs.length,2);
 let r=recs.at(-1);r.result('I from',false);assert.equal(spoken.length,0);assert.equal(dom.total.textContent,'0');
 r.result('I from Vietnam');assert.equal(spoken.length,0);assert.equal(dom.total.textContent,'0');r.end();await tick();
 assert.equal(activeRecs,0);assert.equal(dom.total.textContent,'1');assert.equal(spoken.length,1);assert.match(spoken[0].text,/I'm from Vietnam/);assert.equal(spoken[0].rate,1.1);assert.equal(spoken[0].voice.name,'Samantha');
 const voice=spoken[0];voice.onend();runTimer(400);assert.equal(recs.length,3);assert.equal(activeRecs,1);
 r=recs.at(-1);r.result('My name is Quang');r.end();await tick();assert.equal(dom.total.textContent,'2');assert.match(spoken.at(-1).text,/Quang/);
 const callback=spoken.at(-1).onend;dom['focus-handsfree'].click();assert(!ctx.rioHandsfree.running);callback();assert.equal(activeRecs,0);
 assert(![...timers.values()].some(t=>t.delay===400));
 dom['handsfree-toggle'].click();r=recs.at(-1);r.result('Stop Rio');r.end();await tick();assert(!ctx.rioHandsfree.running);assert.equal(dom.total.textContent,'2');
 dom['handsfree-toggle'].click();r=recs.at(-1);document.hidden=true;document.dispatch('visibilitychange');assert(!ctx.rioHandsfree.running);assert(r.aborted);assert.equal(activeRecs,0);document.hidden=false;
 dom['handsfree-toggle'].click();r=recs.at(-1);r.error('not-allowed');assert(!ctx.rioHandsfree.running);assert.match(dom['handsfree-status'].textContent,/Micro chưa được phép/);
 dom['handsfree-toggle'].click();for(let i=0;i<5;i++){r=recs.at(-1);r.error('no-speech');r.end();if(i<4)runTimer(1000)}assert(!ctx.rioHandsfree.running);assert.equal(dom.total.textContent,'2');
 dom['mode-guided'].click();dom['handsfree-toggle'].click();r=recs.at(-1);r.result('My name is Quang');r.end();await tick();assert.equal(dom.total.textContent,'3');assert.match(spoken.at(-1).text,/Where are you from/);assert.equal(activeRecs,0);spoken.at(-1).onend();runTimer(400);assert.equal(activeRecs,1);
 dom['handsfree-toggle'].click();assert.equal(activeRecs,0);assert(!ctx.rioHandsfree.running);
 dom['mode-free'].click();dom['connect-open'].click();dom['api-key'].value='FAKE-TEST-KEY-NEVER-SENT-TO-GOOGLE';dom['api-consent'].checked=true;await dom['connect-test'].click();assert.equal(apiCalls,1);assert.equal(dom['engine-status'].textContent,'GEMINI');
 dom['handsfree-toggle'].click();r=recs.at(-1);let speechCount=spoken.length;r.result('I like books');r.end();await tick();assert.equal(apiCalls,2);assert.equal(activeRecs,0);assert.equal(spoken.length,speechCount);pending();await tick();assert.equal(spoken.length,speechCount+1);assert.match(spoken.at(-1).text,/favorite book/);
 spoken.at(-1).onend();runTimer(400);r=recs.at(-1);r.result('I like comics');r.end();await tick();assert.equal(apiCalls,3);dom['handsfree-toggle'].click();await tick();assert(lastSignal.aborted);assert.equal(activeRecs,0);assert(!ctx.rioHandsfree.running);assert.equal(spoken.length,speechCount+1);
 dom.disconnect.click();dom['tab-manage'].click();dom['wake-toggle'].checked=true;dom['wake-toggle'].dispatchEvent({type:'change'});dom['tab-robot'].click();
 const totalBefore=dom.total.textContent,callsBefore=apiCalls,voiceBefore=spoken.length;
 dom['robot-touch'].click();assert.equal(ctx.rioHandsfree.phase,'standby');
 r=recs.at(-1);r.result('I like books');r.end();await tick();assert.equal(dom.total.textContent,totalBefore);assert.equal(spoken.length,voiceBefore);assert.equal(apiCalls,callsBefore);runTimer(450);
 r=recs.at(-1);r.result('Hey Ryo');r.end();await tick();assert.equal(spoken.length,voiceBefore+1);assert.match(spoken.at(-1).text,/right here/);assert.equal(dom.total.textContent,totalBefore);assert.equal(apiCalls,callsBefore);spoken.at(-1).onend();runTimer(400);
 r=recs.at(-1);r.result('I am sad');r.end();await tick();assert.equal(dom['face-stage'].dataset.emotion,'sad');assert.equal(Number(dom.total.textContent),Number(totalBefore)+1);
 spoken.at(-1).onend();runTimer(400);dom['tab-manage'].click();assert(!ctx.rioHandsfree.running);assert.equal(activeRecs,0);assert.equal(dom['robot-page'].hidden,true);
 dom['wake-toggle'].checked=false;dom['wake-toggle'].dispatchEvent({type:'change'});dom['proactive-toggle'].checked=true;dom['proactive-toggle'].dispatchEvent({type:'change'});dom['tab-robot'].click();dom['robot-touch'].click();
 const nudgeBase=spoken.length,nudgeProgress=dom.total.textContent;
 // Ordinary (slow) silence reopens the microphone instead of stopping.
 for(let i=0;i<4;i++){now+=10000;r=recs.at(-1);r.error('no-speech');r.end();assert(ctx.rioHandsfree.running);runTimer(1000)}
 now+=52000;r=recs.at(-1);r.error('no-speech');r.end();await tick();assert.equal(spoken.length,nudgeBase+1);assert.equal(dom.total.textContent,nudgeProgress);assert.equal(apiCalls,callsBefore);
 assert.match(spoken.at(-1).text,/practice a sentence/i);
 dom['face-stop'].click();assert(!ctx.rioHandsfree.running);
 // Review from the voice interface. The notebook uses actual corrections only.
 let saved=JSON.parse(storage.get('rio-learning-v1')).mistakes;
 assert.equal(saved.length,1);assert.equal(saved[0].correct,"I'm from Vietnam");
 const initialDue=saved[0].due;dom['robot-touch'].click();r=recs.at(-1);r.result('Review my mistakes');r.end();await tick();
 assert.match(spoken.at(-1).text,/Please say: I'm from Vietnam/);assert.equal(apiCalls,callsBefore);
 const oldEnd=spoken.at(-1).onend;dom['robot-touch'].click();assert(ctx.rioHandsfree.running);oldEnd();runTimer(450);assert.equal(activeRecs,1);
 r=recs.at(-1);r.result('I am from Vietnam');r.end();await tick();assert.match(spoken.at(-1).text,/Nice work/);saved=JSON.parse(storage.get('rio-learning-v1')).mistakes;assert(saved[0].due>initialDue);assert.equal(saved[0].level,1);assert.equal(ctx.rioMemory.next(),null);
 spoken.at(-1).onend();runTimer(400);r=recs.at(-1);r.result('Speak slowly');r.end();await tick();assert.equal(spoken.at(-1).rate,.7);assert.match(spoken.at(-1).text,/Nice work/);assert.equal(apiCalls,callsBefore);dom['face-stop'].click();assert(!ctx.rioHandsfree.running);
 ctx.rioMemory.render();assert.match(dom['memory-summary'].textContent,/1 câu đã lưu/);assert(dom['review-start'].disabled);
 // New casual mode: bilingual switching, no forced correction or study counters.
 const beforeCasual=dom.total.textContent;
 dom['tab-manage'].click();dom['chat-style'].value='casual';dom['chat-language'].value='vi-VN';dom['chat-style'].dispatchEvent({type:'change'});dom['tab-robot'].click();
 assert(ctx.rioFree.isCasual());assert.match(dom.prompt.textContent,/Chào bạn/i);
 dom['robot-touch'].click();r=recs.at(-1);assert.equal(r.lang,'vi-VN');r.result('Kể chuyện cười đi');r.end();await tick();assert.equal(spoken.at(-1).lang,'vi-VN');assert.equal(spoken.at(-1).rate,1.1);assert.equal(spoken.at(-1).voice.name,'Linh');assert.match(spoken.at(-1).text,/robot/);assert.equal(dom.total.textContent,beforeCasual);assert(dom.feedback.hidden);
 spoken.at(-1).onend();runTimer(400);r=recs.at(-1);r.result('Nói tiếng Anh');r.end();await tick();assert.equal(spoken.at(-1).lang,'en-US');assert.match(spoken.at(-1).text,/chat in English/);spoken.at(-1).onend();runTimer(400);r=recs.at(-1);assert.equal(r.lang,'en-US');
 r.result('I from Vietnam');r.end();await tick();assert(!spoken.at(-1).text.includes('Try saying'));assert.equal(dom.total.textContent,beforeCasual);
 spoken.at(-1).onend();runTimer(400);r=recs.at(-1);r.result('Vietnamese please');r.end();await tick();assert.equal(spoken.at(-1).lang,'vi-VN');assert.match(dom.history.textContent,/Kể chuyện cười đi/);spoken.at(-1).onend();runTimer(400);r=recs.at(-1);assert.equal(r.lang,'vi-VN');r.result('Dừng lại');r.end();await tick();assert(!ctx.rioHandsfree.running);
 // Gemini connection and request use casual instructions, no obligatory question or correction.
 dom['tab-manage'].click();dom['connect-open'].click();dom['api-key'].value='FAKE-TEST-KEY-NEVER-SENT-TO-GOOGLE';dom['api-consent'].checked=true;const connecting=dom['connect-test'].click();await tick();pending();await connecting;assert(ctx.rioFree.isConnected());
 assert.match(lastBody.systemInstruction.parts[0].text,/You are Rio/);assert.match(lastBody.systemInstruction.parts[0].text,/natural conversational Vietnamese/);assert.match(lastBody.systemInstruction.parts[0].text,/call the user bạn and refer to yourself as mình/);assert.match(lastBody.systemInstruction.parts[0].text,/not a teacher/);
 dom['tab-robot'].click();dom['robot-touch'].click();r=recs.at(-1);r.result('Hôm nay mình có chuyện vui');r.end();await tick();assert.match(lastBody.systemInstruction.parts[0].text,/only ask a follow-up if it fits/);assert.match(lastBody.systemInstruction.parts[0].text,/latest clear user message/);assert.match(lastBody.systemInstruction.parts[0].text,/natural everyday Vietnamese/);pending();await tick();assert.equal(spoken.at(-1).lang,'vi-VN');assert(dom.feedback.hidden);assert.equal(dom.total.textContent,beforeCasual);dom['face-stop'].click();
 // Poor recognition must ask for repetition without adding a turn or sending it to Gemini.
 dom['robot-touch'].click();r=recs.at(-1);let callsAtClarification=apiCalls;
 const low=[{transcript:'Lulu thích nhạc đồ chơi',confidence:.18}];low.isFinal=true;r.onresult({results:[low],resultIndex:0});r.end();await tick();
 assert.equal(apiCalls,callsAtClarification);assert.match(spoken.at(-1).text,/nghe chưa rõ/);assert.match(dom['live-heard'].textContent,/Lulu thích nhạc đồ chơi/);
 spoken.at(-1).onend();runTimer(400);r=recs.at(-1);
 const first=[{transcript:'Tôi có một chú chó',confidence:.94}];first.isFinal=true;
 const second=[{transcript:'tên LuLu',confidence:.92}];second.isFinal=true;
 r.onresult({results:[first],resultIndex:0});r.onresult({results:[first,second],resultIndex:1});r.end();await tick();
 assert.equal(apiCalls,callsAtClarification+1);assert.equal(lastBody.contents.at(-1).parts.at(-1).text,'Tôi có một chú chó tên LuLu');
 pending();await tick();dom['face-stop'].click();assert(dom['live-heard'].hidden);
 const html=fs.readFileSync('dist/index.html','utf8'),css=fs.readFileSync('dist/style.css','utf8');
 assert(!html.includes('class="face-mouth"'));assert.equal((html.match(/class="face-eye face-eye-/g)||[]).length,2);
 assert(!/\.face-stage[^{}]*\.face-eye-(?:left|right)/.test(css));
 console.log('PASS: unclear speech clarification before AI, combined final segments, symmetric face and no dots.');
 // Simplified settings: no voice card or obsolete controls, translation and wake remain.
 for(const id of ['test-voice','test-voice-vi','voice-en','voice-vi','voice-rate','rate-val','auto-speak','voice-device-status'])assert(!dom[id],id);
 assert(!html.includes('<h2>Giọng nói</h2>'));
 assert(dom['wake-toggle']);assert(dom['show-translation']);
 const beforeSettings=spoken.length;
 dom['tab-manage'].click();
 dom['show-translation'].onchange({target:{checked:false}});assert(dom.translation.hidden);
 assert.equal(JSON.parse(storage.get('rio-learning-v1')).settings.translation,false);
 dom['show-translation'].onchange({target:{checked:true}});assert.equal(dom.translation.hidden,false);
 dom.disconnect.click();dom['chat-style'].value='lesson';dom['chat-style'].dispatchEvent({type:'change'});
 assert.equal(spoken.length,beforeSettings,'opening/changing management settings must be silent');
 dom['tab-robot'].click();dom['mode-guided'].click();
 assert.equal(spoken.length,beforeSettings,'switching modes must be silent');
 // Guided next and explicit listening use the normal rate; slow remains available.
 dom['next'].click();assert.equal(spoken.length,beforeSettings+1);assert.equal(spoken.at(-1).rate,1.1);spoken.at(-1).onend();
 dom['hear'].click();assert.equal(spoken.at(-1).rate,1.1);spoken.at(-1).onend();
 dom['slow'].click();assert.equal(spoken.at(-1).rate,.7);spoken.at(-1).onend();
 dom['mode-free'].click();const beforeManual=spoken.length;
 dom.answer.value='I like music';dom['answer-form'].requestSubmit();await tick();
 assert.equal(spoken.length,beforeManual+1);assert.equal(spoken.at(-1).rate,1.1);spoken.at(-1).onend();
 assert.equal(activeRecs,0);
 console.log('PASS: simplified settings, obsolete preference migration, automatic bilingual voices and 1.10x rate, translation retained, no startup speech, guided/manual auto speech and slow playback.');
 console.log('PASS: casual Vietnamese and English, voice language switching, separate conversation history, casual prompt, no automatic grading.');
 console.log('PASS: local mistake notebook, scheduled review, voice commands, exact transcript practice, interrupt-and-resume, stop and no extra API calls.');
 console.log('PASS: 2-tab UI, local preferences, tap face control, wake gating, wake greeting, animated empathy state, management stop, continuous silence retry & proactive no-API prompt.');
 console.log('PASS: async Gemini waits for response, speaks only after reply, cancels pending request with Stop.');
 console.log('PASS: no auto mic on load; interim not sent; auto send after recognition end; synthesized correction and reply; auto re-listen only after TTS; stop cancels stale events; voice stop not sent; hidden page closes mic; permission error; silence cutoff; guided mode progression; progress preserved; no extra API calls.');
 // Opt-in engines use a fake UI recognizer and local voice so network and mic
 // lifecycle can be verified without user data or quota consumption.
 let healthCalls=0,voicePrepared=0,voiceDisposed=0,localTurns=[],femaleInstance;
 class CloudRec extends Rec{
   constructor(){super();this.isWhisper=true;this.detectedLanguage='vi-VN';}
 }
 ctx.RioWhisper={supported:()=>true,create:()=>new CloudRec()};
 ctx.Worker=class{};ctx.AudioContext=class{};ctx.crypto={subtle:{}};
 ctx.RioKokoroVoice=class{
   constructor(status){this.status=status;this.ready=false;femaleInstance=this}
   async prepare(){voicePrepared++;this.ready=true}
   supports(lang){return this.ready&&lang==='vi-VN'}
   unlock(){}
   play({text,language,rate,signal}){assert.equal(activeRecs,0);return new Promise((resolve,reject)=>{const turn={text,language,rate,signal,end:resolve};localTurns.push(turn);signal.addEventListener('abort',()=>reject(Error('cancelled')),{once:true})})}
   dispose(){voiceDisposed++;this.ready=false}
 };
 const previousFetch=ctx.fetch;
 ctx.fetch=(url,opts)=>{if(url==='/api/rio-transcribe'){assert.equal(opts.method,'GET');healthCalls++;return Promise.resolve({ok:true,json:async()=>({configured:true})});}return previousFetch(url,opts)};
 vm.runInContext(fs.readFileSync('dist/pwa-engines.js','utf8'),ctx);
 assert.equal(healthCalls,0);assert.equal(voicePrepared,0);assert.equal(activeRecs,0);
 assert(!ctx.rioEngines.whisperEnabled());assert(!ctx.rioEngines.femaleVoice());
 dom['tab-manage'].click();
 dom['chat-style'].value='casual';dom['chat-language'].value='vi-VN';dom['chat-style'].dispatchEvent({type:'change'});
 dom['whisper-consent'].checked=true;dom['whisper-consent'].dispatchEvent({type:'change'});await tick();
 assert.equal(healthCalls,1);assert(ctx.rioEngines.whisperEnabled());assert.equal(activeRecs,0);
 dom['female-voice-enable'].click();await tick();
 assert.equal(voicePrepared,1);assert.equal(ctx.rioEngines.femaleVoice(),femaleInstance);assert.equal(localTurns.length,0);
 dom['female-voice-sample'].click();await tick();assert.equal(localTurns.length,1);assert.equal(activeRecs,0);localTurns.at(-1).end();await tick();
 dom['tab-robot'].click();dom['robot-touch'].click();r=recs.at(-1);
 assert(r.isWhisper);assert.equal(r.languageMode,'auto');assert.equal(r.lang,'vi-VN');
 r.result('Kể chuyện cười đi');r.end();await tick();
 assert.equal(localTurns.length,2);assert.match(localTurns.at(-1).text,/robot/);assert.equal(localTurns.at(-1).language,'vi-VN');assert.equal(localTurns.at(-1).rate,1);assert.equal(activeRecs,0);
 const cancelled=localTurns.at(-1);dom['face-stop'].click();assert(cancelled.signal.aborted);cancelled.end();await tick();assert(!ctx.rioHandsfree.running);assert.equal(activeRecs,0);
 dom['robot-touch'].click();r=recs.at(-1);assert(r.isWhisper);r.result('Nói tiếng Anh');r.end();await tick();assert.equal(spoken.at(-1).lang,'en-US');spoken.at(-1).onend();runTimer(400);r=recs.at(-1);assert(r.isWhisper);assert.equal(r.languageMode,'auto');
 r.error('whisper-quota');await tick();assert(!ctx.rioHandsfree.running);assert(!ctx.rioEngines.whisperEnabled());assert.equal(dom['whisper-consent'].checked,false);assert.equal(activeRecs,0);
 dom['robot-touch'].click();r=recs.at(-1);assert(!r.isWhisper);dom['face-stop'].click();
 // Opting back in then wake gating: native while waiting, Whisper only after explicit wake.
 dom['tab-manage'].click();dom['wake-toggle'].checked=true;dom['wake-toggle'].dispatchEvent({type:'change'});dom['whisper-consent'].checked=true;dom['whisper-consent'].dispatchEvent({type:'change'});await tick();
 dom['tab-robot'].click();dom['robot-touch'].click();r=recs.at(-1);assert(!r.isWhisper);assert.equal(ctx.rioHandsfree.phase,'standby');r.result('Hey Rio');r.end();await tick();spoken.at(-1).onend();runTimer(400);assert(recs.at(-1).isWhisper);dom['face-stop'].click();
 dom['tab-manage'].click();dom['wake-toggle'].checked=false;dom['wake-toggle'].dispatchEvent({type:'change'});dom['chat-style'].value='lesson';dom['chat-style'].dispatchEvent({type:'change'});
 dom['mic'].click();r=recs.at(-1);assert(r.isWhisper);assert.equal(r.languageMode,'fixed');assert.equal(r.lang,'en-US');
 r.result('I like coffee');r.end();assert.equal(dom.answer.value,'I like coffee');assert.equal(activeRecs,0);
 dom['mic'].click();r=recs.at(-1);assert(r.isWhisper);document.hidden=true;document.dispatch('visibilitychange');assert(r.aborted);assert.equal(activeRecs,0);assert.equal(ctx.rioEngines.femaleVoice(),null);assert.equal(voiceDisposed,1);
 document.hidden=false;dom['whisper-consent'].checked=false;dom['whisper-consent'].dispatchEvent({type:'change'});assert(!ctx.rioEngines.whisperEnabled());
 console.log('PASS: Whisper consent, no startup download/microphone, manual fixed-English and casual auto recognition, quota teardown without replay, local wake standby, Kokoro explicit load, VI-only output/cancel, visibility cleanup.');

})().catch(e=>{console.error(e);process.exit(1)})
