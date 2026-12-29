(function(){
  'use strict';
  const $=id=>document.getElementById(id);
  let available=false,instance;
  function needsConsent(){ $('whisper').disabled=!available||!$('consent').checked; }
  $('consent').addEventListener('change',()=>{needsConsent();if(!$('consent').checked&&instance){instance.destroy();instance=null;$('mode').textContent='Đã ngừng micro.';}});
  function select(useWhisper){
    if(useWhisper&&(!available||!$('consent').checked))return;
    instance?.destroy();
    const onTranscript=({text,engine,language})=>{
      $('transcript').textContent=text;
      $('engine').textContent=(engine==='whisper'?'Whisper':'Trình duyệt')+' · '+language;
    };
    instance=Rio.init({language:'auto',voice:true,voiceFirst:true,whisperBeta:useWhisper,onTranscript,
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
