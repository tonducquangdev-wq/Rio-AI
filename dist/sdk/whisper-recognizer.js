/* Rio Whisper beta adapter: explicit opt-in, one short utterance per request. */
(function(root){
  'use strict';
  const RATE=16000, MAX_SECONDS=11.5, END_SILENCE_MS=760, MAX_WAIT_MS=4500;
  // Average each source window before downsampling. Encode canonical bounded PCM WAV.
  function toWav(chunks,sourceRate){
    const length=chunks.reduce((n,c)=>n+c.length,0);
    const input=new Float32Array(length);let offset=0;
    for(const chunk of chunks){input.set(chunk,offset);offset+=chunk.length;}
    const n=Math.min(RATE*12,Math.floor(length*RATE/sourceRate)), wav=new ArrayBuffer(44+n*2), view=new DataView(wav);
    const tag=(at,s)=>[...s].forEach((v,i)=>view.setUint8(at+i,v.charCodeAt(0)));
    tag(0,'RIFF');view.setUint32(4,36+n*2,true);tag(8,'WAVE');tag(12,'fmt ');
    view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);
    view.setUint32(24,RATE,true);view.setUint32(28,RATE*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);
    tag(36,'data');view.setUint32(40,n*2,true);
    for(let i=0;i<n;i++){
      let sum=0,count=0;
      for(let j=Math.floor(i*sourceRate/RATE);j<Math.min(length,Math.max(Math.floor(i*sourceRate/RATE)+1,Math.floor((i+1)*sourceRate/RATE)));j++){sum+=input[j];count++;}
      const s=Math.max(-1,Math.min(1,count?sum/count:0));view.setInt16(44+i*2,s<0?s*32768:s*32767,true);
    }
    return wav;
  }
  class VoiceGate {
    constructor(){this.voicedMs=0;this.silenceMs=0;this.elapsedMs=0;this.started=false;this.noise=.005;}
    push(frame,rate){
      const ms=frame.length/rate*1000;
      let power=0;for(const v of frame)power+=v*v;
      const rms=Math.sqrt(power/frame.length);
      this.elapsedMs+=ms;
      if(!this.started&&rms<.02)this.noise=.96*this.noise+.04*rms;
      if(rms>Math.max(.012,this.noise*3.2)){this.voicedMs+=ms;this.silenceMs=0;if(this.voicedMs>=130)this.started=true;}
      else {this.silenceMs+=ms;if(!this.started)this.voicedMs=0;}
      if(!this.started&&this.elapsedMs>=MAX_WAIT_MS)return 'silent';
      if(this.started&&(this.silenceMs>=END_SILENCE_MS||this.elapsedMs>=MAX_SECONDS*1000))return 'finish';
      if(this.elapsedMs>=MAX_SECONDS*1000)return 'silent';
      return 'listen';
    }
  }
  function supported(){return !!(root.isSecureContext!==false&&root.navigator?.mediaDevices?.getUserMedia&&(root.AudioContext||root.webkitAudioContext)&&root.fetch);}
  class WhisperRecognition {
    constructor(){
      this.isWhisper=true;this.lang='vi-VN';this.languageMode='auto';this.detectedLanguage=null;this.closed=false;this.finishing=false;this.context=null;this.stream=null;this.chunks=[];this.ctrl=new AbortController();
    }
    clearMic(){
      clearTimeout(this.timer);this.timer=null;
      if(this.processor){this.processor.onaudioprocess=null;try{this.processor.disconnect()}catch{}this.processor=null;}
      try{this.source?.disconnect();this.mute?.disconnect()}catch{}
      this.source=this.mute=null;
      this.stream?.getTracks().forEach(track=>track.stop());this.stream=null;
      try{const ctx=this.context;this.context=null;ctx?.close().catch(()=>{});}catch{}
    }
    abort(){this.closed=true;this.ctrl.abort();clearTimeout(this.requestTimer);this.clearMic();this.chunks=[];}
    error(code){if(this.closed)return;this.abort();this.onerror?.({error:code});}
    async start(){
      if(!supported()){this.error('whisper-unavailable');return;}
      const Audio=root.AudioContext||root.webkitAudioContext;
      try{
        const ctx=new Audio();this.context=ctx;const resume=ctx.resume().then(()=>true,()=>false);
        // Do both inside the initiating gesture. No microphone request on load.
        const mic=root.navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
        this.timer=setTimeout(()=>this.error('whisper-unavailable'),10000);
        const stream=await mic; if(this.closed){stream.getTracks().forEach(t=>t.stop());return;}
        this.stream=stream;if(!await resume)throw Error("audio resume");if(this.closed)return;
        clearTimeout(this.timer);this.sampleRate=ctx.sampleRate;
        const gate=new VoiceGate(), source=ctx.createMediaStreamSource(stream), processor=ctx.createScriptProcessor(4096,1,1), mute=ctx.createGain();
        this.source=source;this.processor=processor;this.mute=mute;mute.gain.value=0;
        source.connect(processor);processor.connect(mute);mute.connect(ctx.destination);
        processor.onaudioprocess=event=>{
          if(this.closed||this.finishing)return;
          const frame=Float32Array.from(event.inputBuffer.getChannelData(0));
          this.chunks.push(frame);const outcome=gate.push(frame,this.sampleRate);
          if(outcome==='finish')void this.finish();
          if(outcome==='silent')this.finishSilent();
        };
        this.timer=setTimeout(()=>gate.started?void this.finish():this.finishSilent(),MAX_SECONDS*1000+300);
        this.onstart?.();
      }catch(e){this.error(e?.name==='NotAllowedError'||e?.name==='SecurityError'?'not-allowed':'whisper-unavailable');}
    }
    finishSilent(){if(this.closed||this.finishing)return;this.finishing=true;this.clearMic();this.chunks=[];this.closed=true;this.onend?.();}
    async finish(){
      if(this.closed||this.finishing)return;this.finishing=true;
      const wav=toWav(this.chunks,this.sampleRate);this.chunks=[];this.clearMic();
      this.ontranscribing?.();
      try{
        const language=this.languageMode==='auto'?'auto':this.lang.startsWith('en')?'en':'vi';
        this.requestTimer=setTimeout(()=>this.ctrl.abort(),14000);
        const response=await root.fetch('/api/rio-transcribe?language='+language,{method:'POST',headers:{'Content-Type':'audio/wav'},body:wav,credentials:'omit',cache:'no-store',signal:this.ctrl.signal});
        if(this.closed)return;
        if(!response.ok){this.error(response.status===429?'whisper-quota':'whisper-unavailable');return;}
        const result=await response.json();if(this.closed)return;
        const text=typeof result.text==='string'?result.text.trim():'';
        this.detectedLanguage=result.language==='en'?'en-US':result.language==='vi'?'vi-VN':null;
        clearTimeout(this.requestTimer);this.closed=true;
        if(text)this.onresult?.({resultIndex:0,results:[Object.assign([{transcript:text,confidence:1}],{isFinal:true})]});
        this.onend?.();
      }catch{if(!this.closed)this.error('whisper-unavailable');}finally{clearTimeout(this.requestTimer);}
    }
  }
  const api={supported,create:()=>new WhisperRecognition(),toWav,VoiceGate,WhisperRecognition};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.RioWhisper=Object.freeze(api);
})(typeof window!=='undefined'?window:globalThis);
