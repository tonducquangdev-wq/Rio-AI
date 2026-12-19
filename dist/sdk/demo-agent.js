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
  const rio=Rio.init({language:'auto',agent:{level:3,actions},context:()=>'Public demo: countdown timer (1–120 minutes), start/stop, status and scroll-to-timer. No other actions.'});
  $('open-rio').addEventListener('click',()=>rio.startVoice());$('open-text').addEventListener('click',()=>rio.open());
})();
