/* Example host adapter. The timer belongs to the website, not to Rio. */
(function(){
  'use strict';
  const $=id=>document.getElementById(id);
  let until=0;
  function seconds(){return Math.max(0,Math.ceil((until-Date.now())/1000));}
  function show(){
    const s=seconds();$('timer-display').textContent=String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
    $('timer-state').textContent=s?'Đang chạy':until?'Hết giờ':'Đang dừng';
  }
  function start(minutes){
    if(!Number.isInteger(minutes)||minutes<1||minutes>120)return false;
    until=Date.now()+minutes*60000;show();return true;
  }
  function stop(){until=0;show();}
  $('timer-start').addEventListener('click',()=>{const minutes=Number($('timer-minutes').value);if(!start(minutes))$('timer-state').textContent='Nhập số phút từ 1–120';});
  $('timer-stop').addEventListener('click',stop);
  setInterval(show,250);show();
  const say=(language,vi,en)=>language==='en-US'?en:vi;
  const actions=[
    {id:'timer.status',label:'Xem trạng thái bộ đếm',kind:'read',description:'Read the actual countdown remaining seconds and running state / xem thời gian còn lại.',run(_,{language}){const s=seconds();return {ok:true,message:s?say(language,'Còn '+s+' giây.','There are '+s+' seconds left.'):say(language,'Bộ đếm không chạy.','The timer is not running.')};}},
    {id:'timer.start',label:'Bật bộ đếm giờ',kind:'safe',description:'Start or reset the website countdown for a specified number of minutes / bật bộ đếm giờ.',parameters:{minutes:{type:'integer',min:1,max:120}},run({minutes},{language}){const ok=start(minutes);return {ok,message:ok?say(language,'Mình đã bật bộ đếm '+minutes+' phút.','I started the '+minutes+'-minute timer.'):say(language,'Số phút không hợp lệ.','Invalid duration.')};}},
    {id:'timer.stop',label:'Dừng bộ đếm',kind:'safe',description:'Stop and reset the website timer / dừng bộ đếm.',run(_,{language}){stop();return {ok:true,message:say(language,'Mình đã dừng bộ đếm.','I stopped the timer.')};}},
    {id:'page.timer',label:'Mở khu vực bộ đếm',kind:'safe',description:'Scroll to the timer section on this website / cuộn tới bộ đếm.',run(_,{language}){$('agent-demo').scrollIntoView({block:'center',behavior:'auto'});return {ok:true,message:say(language,'Đã chuyển đến khu vực bộ đếm.','I moved to the timer section.')};}}
  ];
  const female=typeof RioKokoroVoice==='function'?new RioKokoroVoice(msg=>{$('kokoro-status').textContent=msg;}):null;
  const rio=Rio.init({language:'auto',naturalSpeech:true,localSpeech:female,agent:{level:3,actions},context:()=>'Public demo: countdown timer (1–120 minutes), start/stop, status and scroll-to-timer. No other actions.'});
  if(female){
    let generation=0;
    const enable=$('kokoro-enable'),disable=$('kokoro-disable'),sample=$('kokoro-sample');
    function disableVoice(){++generation;rio.stopVoice();female.dispose();enable.disabled=false;disable.hidden=true;sample.disabled=false;$('kokoro-status').textContent='Đã quay về giọng máy.';}
    enable.addEventListener('click',async()=>{
      const id=++generation;rio.stopVoice();enable.disabled=true;disable.hidden=false;sample.disabled=true;
      try{await female.prepare();if(id===generation)$('kokoro-status').textContent='Giọng nữ AI đã sẵn sàng.';}
      catch(e){if(id===generation){disableVoice();$('kokoro-status').textContent='Chưa tải được giọng AI. Thử lại với Wi-Fi.';}}
      finally{if(id===generation)sample.disabled=false;}
    });
    disable.addEventListener('click',disableVoice);
    sample.addEventListener('click',()=>rio.previewSpeech('Chào bạn, mình là Rio. Hôm nay mình cùng học một chút nhé!','vi-VN'));
    window.addEventListener('pagehide',disableVoice);
  }
  if(typeof fetch==='function'&&typeof RioWhisper!=='undefined'){
    const toggle=$('whisper-toggle'),label=$('whisper-status');
    fetch('/api/rio-transcribe',{cache:'no-store',credentials:'omit'}).then(r=>r.ok?r.json():{}).then(data=>{
      toggle.disabled=!(data.configured===true&&RioWhisper.supported());
      label.textContent=toggle.disabled?'Whisper chưa khả dụng. Giọng nhận diện thường vẫn dùng được.':'Whisper đã sẵn sàng. Bật nếu bạn muốn dùng.';
    }).catch(()=>{label.textContent='Không kiểm tra được Whisper.';});
    toggle.addEventListener('change',()=>{
      if(!rio.setWhisperEnabled(toggle.checked)){toggle.checked=false;label.textContent='Thiết bị chưa hỗ trợ Whisper.';return;}
      label.textContent=toggle.checked?'Đã bật Whisper. Chạm Rio để nói.':'Đã quay về nhận diện của trình duyệt.';
    });
  }
  $('open-rio').addEventListener('click',()=>rio.startVoice());$('open-text').addEventListener('click',()=>rio.open());
})();
