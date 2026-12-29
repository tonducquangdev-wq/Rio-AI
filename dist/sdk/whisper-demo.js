(function(){
  'use strict';
  const $=id=>document.getElementById(id);
  let available=false,instance,loading=false,generation=0;
  const female=new RioKokoroVoice(status=>{$('kokoro-status').textContent=status;});
  $('kokoro-enable').addEventListener('click',async()=>{
    if(loading||female.ready)return;
    instance?.stopVoice();const ticket=++generation;loading=true;
    $('kokoro-enable').disabled=true;$('kokoro-disable').hidden=false;
    $('test-vi').disabled=true;$('voice-vi').disabled=true;
    try{
      await female.prepare();
      if(ticket!==generation)return;
      $('kokoro-status').textContent='Đã bật giọng nữ AI. Bấm Nghe thử tiếng Việt.';
    }catch(e){
      if(ticket!==generation)return;
      female.dispose();$('kokoro-status').textContent='Chưa tải được giọng AI. Thử lại khi có Wi-Fi. '+(e?.message||'');
      $('kokoro-enable').disabled=false;$('voice-vi').disabled=false;$('kokoro-disable').hidden=true;
    }finally{if(ticket===generation){loading=false;$('test-vi').disabled=false;}}
  });
  function disableFemale(){
    ++generation;loading=false;instance?.stopVoice();female.dispose();
    $('kokoro-enable').disabled=false;$('kokoro-disable').hidden=true;$('voice-vi').disabled=false;$('test-vi').disabled=false;
    $('kokoro-status').textContent='Đã quay về giọng máy.';
  }
  $('kokoro-disable').addEventListener('click',disableFemale);
  window.addEventListener('pagehide',disableFemale);
  const key='rio-whisper-voice-preview-v2';
  let prefs={vi:'',en:'',rate:1};
  try{const saved=JSON.parse(localStorage.getItem(key)||'null');if(saved&&typeof saved==='object')prefs={vi:typeof saved.vi==='string'?saved.vi:'',en:typeof saved.en==='string'?saved.en:'',rate:[.9,1,1.08].includes(saved.rate)?saved.rate:1};}catch{}
  function save(){try{localStorage.setItem(key,JSON.stringify(prefs));}catch{}}
  const voiceProfile=language=>({voiceId:prefs[language==='en-US'?'en':'vi'],rate:prefs.rate});
  const voiceId=v=>v.voiceURI||v.name;
  function refreshVoices(){
    const voices=window.speechSynthesis?.getVoices?.()||[];
    for(const lang of ['vi','en']){
      const select=$('voice-'+lang);
      const matching=voices.filter(v=>(v.lang||'').toLowerCase().split(/[-_]/)[0]===lang);
      select.replaceChildren(new Option('Tự động · ưu tiên giọng tự nhiên',''),...matching.map(v=>new Option(v.name,voiceId(v))));
      select.value=matching.some(v=>voiceId(v)===prefs[lang])?prefs[lang]:'';
    }
    $('voice-status').textContent=window.speechSynthesis?'Chất lượng giọng tùy các giọng đã cài trên máy.':'Thiết bị chưa hỗ trợ đọc giọng.';
  }
  $('voice-rate').value=String(prefs.rate);
  $('voice-rate').addEventListener('change',()=>{prefs.rate=Number($('voice-rate').value);save();instance?.stopVoice();});
  for(const lang of ['vi','en'])$('voice-'+lang).addEventListener('change',()=>{prefs[lang]=$('voice-'+lang).value;save();instance?.stopVoice();});
  refreshVoices();window.speechSynthesis?.addEventListener?.('voiceschanged',refreshVoices);
  for(const lang of ['vi','en'])$('test-'+lang).addEventListener('click',()=>{
    if(!instance)select(false);
    const ok=instance?.previewSpeech(lang==='vi'?'Chào bạn, mình là Rio. Hôm nay mình cùng học một chút nhé!':'Hi there, I’m Rio. Let’s practice English together today!',lang==='vi'?'vi-VN':'en-US');
    $('voice-status').textContent=ok?'Đang phát mẫu giọng. Có thể đổi giọng và nghe lại.':'Chưa thể phát giọng trên thiết bị này.';
  });
  function needsConsent(){ $('whisper').disabled=!available||!$('consent').checked; }
  $('consent').addEventListener('change',()=>{needsConsent();if(!$('consent').checked&&instance){instance.destroy();instance=null;$('mode').textContent='Đã ngừng micro.';}});
  function select(useWhisper){
    if(useWhisper&&(!available||!$('consent').checked))return;
    instance?.destroy();
    const onTranscript=({text,engine,language})=>{
      $('transcript').textContent=text;
      $('engine').textContent=(engine==='whisper'?'Whisper':'Trình duyệt')+' · '+language;
    };
    instance=Rio.init({language:'auto',voice:true,voiceFirst:true,whisperBeta:useWhisper,onTranscript,naturalSpeech:true,voiceProfile,echoSpeechLanguage:true,localSpeech:female,
      reply:({message,language})=>language==='en-US'?'I heard: '+message:'Mình nghe được: '+message});
    $('mode').textContent=useWhisper?'Whisper beta đang được chọn · chạm mặt Rio để nói':'Nhận diện trình duyệt · chạm mặt Rio để nói';
  }
  $('whisper').addEventListener('click',()=>select(true));$('browser').addEventListener('click',()=>select(false));
  fetch('/api/rio-transcribe',{cache:'no-store',credentials:'omit'}).then(r=>r.ok?r.json():null).then(data=>{
    available=data?.configured===true&&RioWhisper.supported();
    $('availability').textContent=available?'Whisper đã sẵn sàng.':data?.configured===true?'Thiết bị này chưa hỗ trợ bộ thu âm thử nghiệm.':'Whisper chưa được bật trên máy chủ thử nghiệm. Nhận diện thường vẫn dùng được.';
    needsConsent();
  }).catch(()=>{$('availability').textContent='Chưa kết nối được dịch vụ thử nghiệm.';needsConsent();});
})();
