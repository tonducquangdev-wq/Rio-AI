"use strict";
(() => {
  // One output controller for sample audio, iOS activation and conversation.
  // Never send text to an external TTS provider: use on-device browser voices.
  const synth=window.speechSynthesis, U=window.SpeechSynthesisUtterance;
  const platform=navigator.platform||"", agent=navigator.userAgent||"";
  const ios=/iPhone|iPad|iPod/i.test(agent)||(/Mac/i.test(platform)&&navigator.maxTouchPoints>1);
  let active=null, available=[], primed=false, diagnostics="";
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
    const chosen=state.settings[lang==="vi-VN"?"voiceVi":"voiceEn"];
    return list.find(v=>(v.voiceURI||v.name)===chosen)||list.find(v=>v.localService&&/Samantha|Ava|Tom|Evan|Linh|Google US English/i.test(v.name))||list.find(v=>v.localService)||list.find(v=>v.default)||list[0]||(lang==="vi-VN"?available.find(v=>normalize(v.lang).startsWith("vi")):null);
  }
  function render(){
    for(const [lang,id,key] of [["en-US","voice-en","voiceEn"],["vi-VN","voice-vi","voiceVi"]]){
      const select=$(id);if(!select)continue;
      const options=matching(lang);
      const auto=document.createElement("option");auto.value="";auto.textContent="Tự động · giọng thiết bị";
      select.replaceChildren(auto);
      for(const v of options){const o=document.createElement("option");o.value=v.voiceURI||v.name;o.textContent=v.name+(v.localService?" · thiết bị":"");select.append(o)}
      select.value=options.some(v=>(v.voiceURI||v.name)===state.settings[key])?state.settings[key]:"";
    }
    const status=$("voice-device-status");if(status)status.textContent=diagnostics||(!supports?"Trình duyệt không hỗ trợ giọng đọc.":`Giọng Mỹ: ${matching("en-US").length||"tự động"} · Giọng Việt: ${matching("vi-VN").length||"tự động"}`);
  }
  function report(text){diagnostics=text;render()}
  function detach(job){if(job.timer!=null)clearTimeout(job.timer);job.timer=null;if(job.u)job.u.onstart=job.u.onend=job.u.onerror=null;job.u=null}
  function cancel(){
    if(!active)return;
    const old=active;active=null;detach(old);
    try{synth.cancel()}catch{}
  }
  function play(text,{lang="en-US",rate=.9,onStart=()=>{},onEnd=()=>{},onError=()=>{}}={}){
    cancel();
    if(!supports){onError("unsupported");return;}
    const job={timer:null,u:null,started:false,attempt:0};active=job;
    function fail(code){
      if(active!==job)return;
      active=null;detach(job);try{synth.cancel()}catch{}
      report("Chưa phát được âm thanh ("+code+"). Thử lại bằng nút Nghe thử, tăng âm lượng và kiểm tra giọng của iPhone.");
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
        u=new U(text);u.lang=lang;u.rate=Math.max(.65,Math.min(1.1,Number(rate)||.9));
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
        u.onend=()=>{if(!valid())return;active=null;detach(job);if(!job.started){report("Giọng đọc kết thúc trước khi phát. Hãy thử lại.");onError("no-start");return;}report("Giọng đọc đã hoàn tất. Nếu không nghe, hãy kiểm tra âm lượng hoặc Bluetooth.");onEnd()};
        u.onerror=e=>failed(e?.error||"speech-error");
        synth.speak(u); // Called synchronously in a real button tap on iOS.
      }catch{fail("speech-error")}
    }
    attempt();
  }
  window.rioVoice={play,cancel,route,ios,supports,get primed(){return primed},refresh:render,report};
  for(const [id,key] of [["voice-en","voiceEn"],["voice-vi","voiceVi"]])$(id)?.addEventListener("change",()=>{state.settings[key]=$(id).value;save();diagnostics="";render()});
  synth?.addEventListener?.("voiceschanged",render);
  document.addEventListener("visibilitychange",()=>{if(document.hidden){cancel();primed=false}else render()});
  window.addEventListener("pagehide",cancel);
  render();
})();
