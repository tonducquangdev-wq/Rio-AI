"use strict";
(() => {
  // The full-screen face is intentionally separate from the management UI.
  // Both views share the same speech engine, context, and locally saved data.
  const EYE_COLORS={
    mint:["#b4fa88","#71b752","#a5f87550"],
    cyan:["#78ddff","#399cca","#61dcff50"],
    amber:["#ffd083","#dc9843","#ffbf6a50"],
    violet:["#cdb6ff","#9972d6","#c4a5ff50"]
  };
  const VALID_EMOTIONS=["calm","happy","curious","thoughtful","sad","surprised","playful","sleepy"];
  let tab="robot",phase="off",sessionActive=false,reviewItem=null,audioError=null;
  const face=$("face-stage"),touch=$("robot-touch");
  let motionTimer=null,blinkTimer=null;
  const reduceMotion=()=>window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  function stopMotion(){clearTimeout(motionTimer);clearTimeout(blinkTimer);motionTimer=blinkTimer=null;face.classList.remove("is-blinking");face.style.setProperty("--look-x","0px");face.style.setProperty("--look-y","0px");}
  function startMotion(){
    stopMotion();if(tab!=="robot"||document.hidden||reduceMotion())return;
    function tick(){
      if(tab!=="robot"||document.hidden||reduceMotion()){stopMotion();return;}
      const idle=face.dataset.mood==="idle";
      if(idle&&Math.random()>.27){face.style.setProperty("--look-x",Math.round((Math.random()-.5)*22)+"px");face.style.setProperty("--look-y",Math.round((Math.random()-.5)*14)+"px");}
      if(face.dataset.mood!=="sleep"&&Math.random()>.12){face.classList.add("is-blinking");blinkTimer=setTimeout(()=>{face.classList.remove("is-blinking");blinkTimer=null},135);}
      motionTimer=setTimeout(tick,Math.round(2800+Math.random()*3600));
    }
    motionTimer=setTimeout(tick,Math.round(2000+Math.random()*2400));
  }
  function syncCaption(){
    const shown=!!state.settings.faceCaption||!!audioError;
    $("face-subtitles").hidden=!shown;
    $("face-en").textContent=audioError?.text||reviewItem?.correct||$("prompt").textContent;$("face-en").lang=audioError?.lang||(reviewItem?"en-US":(window.rioFree?.active&&window.rioFree?.getLast?.()?.language)||window.rioFree?.language?.()||"en-US");
    $("face-vi").textContent=reviewItem?"Đọc lại câu này bằng tiếng Anh.":$("translation").textContent;
    $("face-vi").hidden=!!audioError||!state.settings.translation;
  }
  function emotion(value){
    face.dataset.emotion=VALID_EMOTIONS.includes(value)?value:"calm";
  }
  function mood(m,label){
    // Keep the face in the correct state for a voice session. The response
    // emotion stays applied while speaking; listening has its own expression.
    face.dataset.mood=phase==="standby"&&sessionActive?"sleep":m;
    if(m!=="idle"){face.style.setProperty("--look-x","0px");face.style.setProperty("--look-y","0px");}
    syncCaption();
  }
  function engine(connected){
    $("face-engine").textContent=connected?"GEMINI AI":"MẪU";$("face-note").textContent=connected?"Micro chỉ bật khi bạn chạm. Lời nói đã nhận dạng được gửi đến Google.":"Chế độ mẫu. Kết nối Gemini trong Quản lý để tán gẫu tự nhiên. Micro chỉ bật khi bạn chạm.";
  }
  function session(next,label,running){
    phase=next;sessionActive=!!running;
    $("face-status").textContent=label;
    $("face-led").dataset.live=String(sessionActive&&(next==="listen"||next==="standby"));
    touch.setAttribute("aria-pressed",String(sessionActive));
    $("face-stop").hidden=!sessionActive;
    touch.setAttribute("aria-label",sessionActive?(next==="speak"?"Chạm để ngắt câu và nghe tiếp":"Chạm để dừng micro"):"Chạm để bật micro và trò chuyện");
    $("face-touch-hint").textContent=sessionActive?(next==="speak"?"Chạm để ngắt câu":(window.rioFree?.language?.()==="vi-VN"?"Nói Dừng lại để tắt micro":"Nói Stop Rio để dừng")):"Chạm vào khuôn mặt để trò chuyện";
    $("face-note").hidden=sessionActive;
    if(!sessionActive){face.dataset.mood="idle";emotion("calm")}
    else if(next==="standby"){face.dataset.mood="sleep";emotion("sleepy")}
    syncCaption();
  }
  function selectTab(next){
    tab=next;const robot=next==="robot";
    $("robot-page").hidden=!robot;$("management-shell").hidden=robot;
    document.body.classList.toggle("robot-view",robot);
    $("tab-robot").classList.toggle("active",robot);$("tab-manage").classList.toggle("active",!robot);
    $("tab-robot").setAttribute("aria-current",robot?"page":"false");$("tab-manage").setAttribute("aria-current",robot?"false":"page");
    document.body.style.overflow="";
    if(robot)startMotion();else stopMotion();
    window.scrollTo({top:0,behavior:"auto"});
  }
  function openRobot(){
    // No microphone is opened on tab navigation. Touch the face to activate,
    // even if the user had previously activated a session in another view.
    if(tab!=="robot"){
      window.rioHandsfree?.stop("Chạm Rio để bắt đầu");
      if((listening||manualStarting)&&recognition){try{recognition.abort()}catch{}}
    }
    $("robot-card").classList.remove("focused");
    if(tab==="manage")window.rioVoice?.cancel();selectTab("robot");syncCaption();engine(window.rioFree?.isConnected());
    if(!window.rioHandsfree?.running)session("off","Chạm vào Rio để bắt đầu",false);
  }
  function openManage(){
    if(tab==="manage")return;
    window.rioHandsfree?.stop("Đã dừng khi chuyển sang Quản lý.");window.rioVoice?.cancel();
    selectTab("manage");showPage("settings");syncSettings();
  }
  function applyEyeColor(color){
    if(!Object.hasOwn(EYE_COLORS,color))color="mint";
    const [light,shade,glow]=EYE_COLORS[color];
    document.body.style.setProperty("--face-light",light);
    document.body.style.setProperty("--face-shadow",shade);
    document.body.style.setProperty("--face-glow",glow);
    document.querySelectorAll(".eye-swatch").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.color===color)));
  }
  function syncSettings(){
    $("chat-style").value=state.settings.chatStyle==="lesson"?"lesson":"casual";
    $("chat-language").value=state.settings.chatLanguage==="en-US"?"en-US":"vi-VN";
    $("chat-language-setting").hidden=$("chat-style").value==="lesson";$("lesson-settings").hidden=$("chat-style").value!=="lesson";$("lesson-topic").value=String(window.rioFree?.topicIndex?.()||0);
    $("chat-style-note").textContent=$("chat-style").value==="lesson"?"Luyện giao tiếp tiếng Anh, nhận gợi ý và lưu những câu cần sửa.":"Tán gẫu tự nhiên, kể chuyện, đùa nhẹ, không tự động sửa lỗi hoặc hỏi bài.";
    $("personality").value=["combo","friend","teacher","pet"].includes(state.settings.personality)?state.settings.personality:"combo";
    $("english-level").value=["A1-A2","B1","B2"].includes(state.settings.level)?state.settings.level:"A1-A2";
    $("face-caption-toggle").checked=!!state.settings.faceCaption;
    $("wake-toggle").checked=!!state.settings.wakeWord;
    $("proactive-toggle").checked=!!state.settings.proactive;
    $("keep-awake-toggle").checked=!!state.settings.keepAwake;
    $("session-limit").value=String([15,30,60].includes(Number(state.settings.sessionLimit))?state.settings.sessionLimit:0);
    applyEyeColor(state.settings.eyeColor);
    document.querySelectorAll(".level").forEach(el=>el.textContent=$("english-level").value.replace("A1-A2","A1–A2"));
  }
  window.rioUI={syncCaption,emotion,mood,engine,session,openRobot,openManage,audioFailure:reply=>{audioError=reply;$("face-retry").hidden=!reply;syncCaption()},review:item=>{reviewItem=item;syncCaption()}};
  touch.addEventListener("click",()=>{if(window.rioHandsfree?.phase==="speak"&&window.rioHandsfree.interrupt())return;window.rioHandsfree?.toggle()});
  $("face-retry").addEventListener("click",()=>window.rioHandsfree?.retrySpeech());
  $("face-stop").addEventListener("click",()=>window.rioHandsfree?.stop("Đã dừng. Chạm Rio để tiếp tục."));
  document.addEventListener("visibilitychange",()=>document.hidden?stopMotion():startMotion());
  window.addEventListener("pagehide",stopMotion);
  $("tab-robot").addEventListener("click",openRobot);$("tab-manage").addEventListener("click",openManage);
  $("chat-style").addEventListener("change",()=>{window.rioFree?.setStyle($("chat-style").value,$("chat-language").value);syncSettings()});
  $("lesson-topic").addEventListener("change",()=>{window.rioFree?.setTopic(Number($("lesson-topic").value));syncSettings()});
  $("chat-language").addEventListener("change",()=>{window.rioFree?.setStyle($("chat-style").value,$("chat-language").value);syncSettings()});
  $("personality").addEventListener("change",()=>{state.settings.personality=$("personality").value;save()});
  $("english-level").addEventListener("change",()=>{state.settings.level=$("english-level").value;save();syncSettings()});
  for(const [id,key] of [["face-caption-toggle","faceCaption"],["wake-toggle","wakeWord"],["proactive-toggle","proactive"],["keep-awake-toggle","keepAwake"]]){
    $(id).addEventListener("change",()=>{state.settings[key]=$(id).checked;save();syncCaption()});
  }
  $("session-limit").addEventListener("change",()=>{state.settings.sessionLimit=Number($("session-limit").value)||0;save()});
  document.querySelectorAll(".eye-swatch").forEach(b=>b.addEventListener("click",()=>{state.settings.eyeColor=b.dataset.color;applyEyeColor(b.dataset.color);save()}));
  // Start in the uncluttered robot view. The history and settings remain
  // available, but are not visible until the management tab is opened.
  syncSettings();syncCaption();engine(window.rioFree?.isConnected());openRobot();
})();
