const fs=require("fs"),vm=require("vm"),assert=require("assert");
const nodes=new Map(),events={},tracks=[{stopped:false,stop(){this.stopped=true}}];let socket,ctxAudio,remembered=[],sources=[];
const $=id=>{if(!nodes.has(id))nodes.set(id,{hidden:false,value:"",textContent:"",dataset:{},setAttribute(){},querySelector(){return this},addEventListener(e,f){this[e]=f}});return nodes.get(id)};
$("live-mode").value="live";$("live-voice").value="Puck";
class AC{
 constructor(){ctxAudio=this;this.sampleRate=48000;this.currentTime=1;this.state="running";this.destination={}}
 resume(){return Promise.resolve()}close(){this.closed=true;return Promise.resolve()}
 createMediaStreamSource(){return {connect(){},disconnect(){}}}
 createScriptProcessor(){return this.processor={connect(){},disconnect(){}}}
 createGain(){return {gain:{},connect(){},disconnect(){}}}
 createBuffer(ch,n,rate){const data=new Float32Array(n);return {duration:n/rate,getChannelData:()=>data}}
 createBufferSource(){const s={connect(){},start(){this.started=true},stop(){this.stopped=true}};sources.push(s);return s}
}
class WS{
 constructor(url){socket=this;this.url=url;this.readyState=1;this.sent=[];this.bufferedAmount=0;}
 send(s){this.sent.push(JSON.parse(s))}close(){this.closed=true}
}
const classic={running:false,phase:"off",stop(){},start(){},toggle(){},interrupt(){},retrySpeech(){}};
const env={window:null,$,document:{hidden:false,body:{classList:{toggle(){}}},addEventListener:(n,f)=>events[n]=f},navigator:{mediaDevices:{getUserMedia:async()=>({getTracks:()=>tracks})}},AudioContext:AC,WebSocket:WS,ArrayBuffer,TextDecoder,Uint8Array,DataView,btoa,atob,mood(){},state:{settings:{}},setTimeout,clearTimeout,addEventListener:(n,f)=>events[n]=f,rioHandsfree:classic,rioFree:{active:true,liveKey:()=>"test-only",liveContext:()=>[],liveRemember:(u,r)=>remembered.push([u,r]),isCasual:()=>true,isConnected:()=>true},rioUI:{session(){},engine(){}},rioVoice:{cancel(){}}};
env.window=env;vm.runInNewContext(fs.readFileSync("dist/live.js","utf8"),env);
const tick=()=>new Promise(r=>setImmediate(r));
const deliver=async m=>{socket.onmessage({data:JSON.stringify(m)});await tick()};
(async()=>{
 assert(!socket);await env.rioHandsfree.start();assert(env.rioHandsfree.running);socket.onopen();
 assert.equal(socket.sent[0].setup.model,"models/gemini-4-live");assert.equal(socket.sent[0].setup.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName,"Puck");
 assert.match(socket.sent[0].setup.systemInstruction.parts[0].text,/address the user as bạn and refer to yourself as mình/);assert.match(socket.sent[0].setup.systemInstruction.parts[0].text,/never import older unrelated topics/);
 await deliver({setupComplete:{}});assert.equal(env.rioHandsfree.phase,"listen");
 const arr=new Float32Array(480).fill(.2);const mic=()=>ctxAudio.processor.onaudioprocess({inputBuffer:{getChannelData:()=>arr}});
 mic();assert.equal(atob(socket.sent.at(-1).realtimeInput.audio.data).length,320);
 await deliver({serverContent:{inputTranscription:{text:"Chào Rio"}}});assert.equal($("live-heard").textContent,"Rio nghe: Chào Rio");
 const audio={inlineData:{mimeType:"audio/pcm;rate=24000",data:btoa("\0\0".repeat(240))}};
 await deliver({serverContent:{modelTurn:{parts:[audio]},outputTranscription:{text:"Chào bạn!"}}});assert.equal(env.rioHandsfree.phase,"speak");
 mic();assert(socket.sent.at(-1).realtimeInput.audio);
 await deliver({serverContent:{interrupted:true}});assert(sources[0].stopped);assert.equal(env.rioHandsfree.phase,"listen");
 await deliver({serverContent:{outputTranscription:{text:"Rio nghe đây."},turnComplete:true}});assert.equal(remembered[0][1],"Rio nghe đây.");
 documentHidden();assert(!env.rioHandsfree.running);assert(tracks[0].stopped);assert(socket.closed);assert(ctxAudio.closed);
 function documentHidden(){env.document.hidden=true;events.visibilitychange()}
 console.log("PASS: Live setup, 16 kHz microphone, audio streaming during playback, server interruption, transcript, memory and hidden-page cleanup.");
})().catch(e=>{console.error(e);process.exit(1)});
