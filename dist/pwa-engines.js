"use strict";
(() => {
  // Choices are session-only. Never request microphone access or model files on load.
  const consent=$("whisper-consent"), status=$("whisper-status");
  const femaleButton=$("female-voice-enable"), femaleOff=$("female-voice-disable"), femaleStatus=$("female-voice-status");
  let optedIn=false, checking=null, female=null, femaleToken=0;
  function stopVoiceAndMic(){
    window.rioHandsfree?.stop("Đã dừng để thay đổi giọng nói.");
    stopManualRecognition();
    window.rioVoice?.cancel();
  }
  function refresh(){refreshRecognitionCapability();}
  function disableWhisper(message="Đang dùng nhận diện của trình duyệt."){
    optedIn=false;consent.checked=false;
    checking?.abort();checking=null;
    status.textContent=message;
    refresh();
  }
  const supportsWhisper=()=>!!window.RioWhisper?.supported?.();
  window.rioEngines={
    whisperEnabled:()=>optedIn&&supportsWhisper(),
    femaleVoice:()=>female?.ready?female:null,
    unlock:()=>{if(female?.ready)female.unlock()},
    createRecognition:(preferWhisper=true)=>{
      if(preferWhisper&&optedIn&&supportsWhisper())return window.RioWhisper.create();
      const R=window.SpeechRecognition||window.webkitSpeechRecognition;
      return R?new R():null;
    },
    recognitionFailure:code=>{
      if(code==="whisper-quota")disableWhisper("Whisper đã hết hạn mức miễn phí. Dùng nhận diện trình duyệt hoặc nhập chữ; không tự gửi lại âm thanh.");
      else if(code==="whisper-unavailable")disableWhisper("Whisper tạm thời không khả dụng. Dùng nhận diện trình duyệt hoặc nhập chữ; không tự gửi lại âm thanh.");
    }
  };
  consent.checked=false;
  consent.disabled=!supportsWhisper();
  status.textContent=consent.disabled?"Thiết bị chưa hỗ trợ Whisper.":"Đang dùng nhận diện của trình duyệt.";
  consent.addEventListener("change",async()=>{
    stopVoiceAndMic();
    if(!consent.checked){disableWhisper();return;}
    if(!supportsWhisper()){disableWhisper("Thiết bị chưa hỗ trợ Whisper.");return;}
    const request=new AbortController();checking?.abort();checking=request;
    optedIn=false;
    status.textContent="Đang kiểm tra Whisper miễn phí…";refresh();
    const timer=setTimeout(()=>request.abort(),12000);
    try{
      const r=await fetch("/api/rio-transcribe",{method:"GET",credentials:"omit",cache:"no-store",signal:request.signal});
      const data=r.ok?await r.json():null;
      if(checking!==request||!consent.checked)return;
      if(!data?.configured)throw Error("not configured");
      optedIn=true;
      status.textContent="Đã bật Whisper. Chạm Rio để nói. Chi phí: 0đ trong hạn mức.";
    }catch{
      if(checking===request)disableWhisper("Whisper chưa khả dụng. Giữ nhận diện trình duyệt hoặc nhập chữ.");
    }finally{
      clearTimeout(timer);
      if(checking===request)checking=null;
      refresh();
    }
  });
  function disableFemale(message="Đang dùng giọng thiết bị."){
    ++femaleToken;
    window.rioVoice?.cancel();
    female?.dispose();female=null;
    femaleOff.hidden=true;femaleButton.disabled=!window.RioKokoroVoice||!window.Worker||!(window.AudioContext||window.webkitAudioContext)||!window.crypto?.subtle;
    femaleStatus.textContent=message;
  }
  femaleOff.hidden=true;
  femaleButton.disabled=!window.RioKokoroVoice||!window.Worker||!(window.AudioContext||window.webkitAudioContext)||!window.crypto?.subtle;
  femaleStatus.textContent=femaleButton.disabled?"Thiết bị chưa hỗ trợ giọng AI cục bộ.":"Đang dùng giọng thiết bị.";
  femaleButton.addEventListener("click",async()=>{
    if(female||femaleButton.disabled)return;
    stopVoiceAndMic();
    const token=++femaleToken;
    const candidate=new window.RioKokoroVoice(text=>{if(femaleToken===token)femaleStatus.textContent=text});
    female=candidate;femaleButton.disabled=true;femaleOff.hidden=false;
    try{
      // prepare() synchronously unlocks audio during this button gesture.
      await candidate.prepare();
      if(femaleToken!==token)return;
      if(!candidate.ready)throw Error("not ready");
      femaleStatus.textContent="Giọng nữ AI đã sẵn sàng. Chạm Rio để trò chuyện tiếng Việt.";
    }catch{
      if(femaleToken===token)disableFemale("Không tải được giọng nữ AI. Bạn có thể thử lại hoặc dùng giọng thiết bị.");
    }
  });
  femaleOff.addEventListener("click",()=>{stopVoiceAndMic();disableFemale()});
  const sample=$("female-voice-sample");
  sample.addEventListener("click",()=>{
    if(!female?.ready){femaleStatus.textContent="Bật giọng nữ AI trước khi nghe thử.";return;}
    stopVoiceAndMic();female.unlock();
    window.rioVoice.play("Chào bạn! Mình là Rio. Hôm nay bạn muốn làm gì?",{
      lang:"vi-VN",rate:1,onError:()=>{femaleStatus.textContent="Không phát được giọng nữ AI. Chạm để thử lại hoặc dùng giọng thiết bị."}
    });
  });
  function hide(){
    if(checking)disableWhisper("Đã dừng kiểm tra Whisper. Bật lại nếu bạn muốn.");
    if(female)disableFemale("Đã giải phóng giọng AI. Bật lại khi dùng; tệp đã tải có thể được tái sử dụng.");
  }
  document.addEventListener("visibilitychange",()=>{if(document.hidden)hide()});
  window.addEventListener("pagehide",()=>{disableWhisper();hide()});
})();
