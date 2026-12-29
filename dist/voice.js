"use strict";
(() => {
  // One output controller for sample audio, iOS activation and conversation.
  // System voices remain the default; opted-in Kokoro synthesizes locally.
  const synth=window.speechSynthesis, U=window.SpeechSynthesisUtterance;
  const platform=navigator.platform||"", agent=navigator.userAgent||"";
  const ios=/iPhone|iPad|iPod/i.test(agent)||(/Mac/i.test(platform)&&navigator.maxTouchPoints>1);
  let active=null, available=[], primed=false;
  const supports=!!(synth&&U);
  function route(type){try{if(navigator.audioSession&&navigator.audioSession.type!==type)navigator.audioSession.type=type}catch{/* optional WebKit audio session */}}
  function voices(){
    try{available=synth?.getVoices?.()||[]}catch{available=[]}
    return available;
  }
  const normalize=s=>String(s||"").toLowerCase().replace(/_/g,"-");
  const matching=lang=>voices().filter(v=>normalize(v.lang)===normalize(lang));
  function pick(lang){
    const list=matching(lang);
    return list.find(v=>v.localService&&/Samantha|Ava|Tom|Evan|Linh|Google US English/i.test(v.name))||list.find(v=>v.localService)||list.find(v=>v.default)||list[0]||(lang==="vi-VN"?available.find(v=>normalize(v.lang).startsWith("vi")):null);
  }
  function detach(job){if(job.timer!=null)clearTimeout(job.timer);job.timer=null;if(job.u)job.u.onstart=job.u.onend=job.u.onerror=null;job.u=null;job.controller?.abort();job.controller=null}
  function cancel(){
    if(!active)return;
    const old=active;active=null;detach(old);
    if(!old.local)try{synth.cancel()}catch{}
  }
  function play(text,{lang="en-US",rate=DEFAULT_SPEECH_RATE,onStart=()=>{},onEnd=()=>{},onError=()=>{}}={}){
    cancel();
    const female=window.rioEngines?.femaleVoice?.();
    if(female?.supports?.(lang)){
      const job={timer:null,u:null,local:true,controller:new AbortController()};active=job;
      const signal=job.controller.signal;
      route("playback");female.unlock();
      onStart();
      if(active!==job)return;
      function fail(){
        if(active!==job)return;
        active=null;detach(job);onError("local-voice");
      }
      job.timer=setTimeout(fail,120000);
      // One local synthesis attempt. Cancelled or partially spoken text is
      // never replayed via the system voice without the user's choice.
      Promise.resolve(female.play({text,language:lang,rate:rate===DEFAULT_SPEECH_RATE?1:Math.max(.85,Math.min(1.12,Number(rate)||1)),signal})).then(()=>{
        if(active!==job)return;
        active=null;detach(job);onEnd();
      }).catch(fail);
      return;
    }
    if(!supports){onError("unsupported");return;}
    const job={timer:null,u:null,started:false,attempt:0};active=job;
    function fail(code){
      if(active!==job)return;
      active=null;detach(job);try{synth.cancel()}catch{}
      onError(code);
    }
    function attempt(useDefault=false){
      if(active!==job)return;
      detach(job);job.started=false;job.attempt++;
      route("playback");
      let u;
      try{
        // Resume before play, but avoid unconditional cancel on WebKit;
        // cancelling immediately before speak can stall iOS synthesis.
        if(synth.paused)synth.resume();
        u=new U(text);u.lang=lang;u.rate=Math.max(.65,Math.min(1.1,Number(rate)||DEFAULT_SPEECH_RATE));
        if(!useDefault){const v=pick(lang);if(v)u.voice=v}
        job.u=u;
        const valid=()=>active===job&&job.u===u;
        function failed(code){
          if(!valid())return;
          // One retry using the system's default voice if the chosen voice
          // is missing or fails before any audio begins. Never duplicate a
          // reply that already started, retry permission errors or loop.
          if(!job.started&&job.attempt===1&&u.voice&&["voice-unavailable","language-unavailable","synthesis-unavailable","synthesis-failed","audio-hardware","no-start"].includes(code)){
            detach(job);try{synth.cancel()}catch{};attempt(true);return;
          }
          fail(code);
        }
        job.timer=setTimeout(()=>failed("no-start"),7000);
        u.onstart=()=>{if(!valid())return;job.started=true;primed=true;clearTimeout(job.timer);job.timer=setTimeout(()=>failed("timeout"),Math.min(70000,Math.max(15000,text.length*160+6000)));onStart()};
        u.onend=()=>{if(!valid())return;active=null;detach(job);if(!job.started){onError("no-start");return;}onEnd()};
        u.onerror=e=>failed(e?.error||"speech-error");
        synth.speak(u); // Called synchronously in a real button tap on iOS.
      }catch{fail("speech-error")}
    }
    attempt();
  }
  window.rioVoice={play,cancel,route,ios,get supports(){return supports||!!window.rioEngines?.femaleVoice?.()},get primed(){return primed}};
  document.addEventListener("visibilitychange",()=>{if(document.hidden){cancel();primed=false}});
  window.addEventListener("pagehide",cancel);
})();
