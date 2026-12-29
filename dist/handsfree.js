"use strict";
(() => {
  // Explicit opt-in; no microphone access on load. A turn uses a fresh,
  // single-utterance recognizer. The recognizer is finished before the
  // request and the speech synthesizer run, preventing feedback loops.
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const buttons = [$("handsfree-toggle"), $("focus-handsfree")];
  let running=false, generation=0, rec=null, utterance=null, phase="off";
  let listenTimer=null, retryTimer=null, endTimer=null, sessionTimer=null;
  let attemptedActivation=false, failedReply=null;
  let silenceCount=0, isAutoRequest=false, wakeLock=null;
  let awake=true,lastActivity=0,lastNudge=0,quickSilences=0;
  let lastSpoken="", lastLanguage="en-US", reviewPending=null;
  const chatLanguage=()=>window.rioFree?.language?.()||"en-US";
  const IDLE_NUDGE=90000, NUDGE_GAP=120000, WAKE_IDLE=90000;
  const wakeMode=()=>!!state.settings.wakeWord;
  const waiting=()=>wakeMode()&&!awake;
  const valid=token=>running && token===generation && !document.hidden;
  function clearTimers(){
    [listenTimer,retryTimer,endTimer,sessionTimer].forEach(t=>{if(t!==null)clearTimeout(t)});
    listenTimer=retryTimer=endTimer=sessionTimer=null;
  }
  function setPhase(next, label){
    phase=next;$("handsfree-panel").dataset.phase=next;
    $("handsfree-status").textContent=label;
    $("focus-handsfree-status").textContent=label;window.rioUI?.session(next,label,running);
    if(running){
      const moodType=next==="standby"?"sleep":next==="listen"?"listen":next==="speak"?"speak":next==="think"?"think":"idle";
      mood(moodType,next==="standby"?"Chờ Hey Rio":next==="listen"?"Đang nghe":next==="speak"?"Đang nói":next==="think"?"Đang suy nghĩ":"Chuẩn bị");
    }
  }
  function showTranscript(text){
    $("handsfree-transcript").textContent=text;$("handsfree-transcript").hidden=!text;
    $("live-heard").hidden=!text||!running;$("live-heard").textContent=text?"Rio nghe: "+text.replace(/^Bạn: /,""):"";
    $("focus-transcript").textContent=text||(chatLanguage()==="vi-VN"?"Tán gẫu tự nhiên nha.":"Nói tiếng Anh tự nhiên.");
  }
  function renderButtons(){
    document.body.classList.toggle("handsfree-on",running);
    buttons.forEach(b=>{
      b.setAttribute("aria-pressed",String(running));
      b.querySelector(".hf-button-icon").textContent=running?"■":"◉";
      b.querySelector(".hf-button-label").textContent=running?"Dừng rảnh tay":"Bật rảnh tay";
    });
  }
  async function keepScreenAwake(token){
    if(!state.settings.keepAwake||!navigator.wakeLock?.request)return;
    try{
      const lock=await navigator.wakeLock.request("screen");
      if(!valid(token)){await lock.release();return;}
      wakeLock=lock;
      lock.addEventListener("release",()=>{if(wakeLock===lock)wakeLock=null});
    }catch{/* Optional screen lock; speech still works if unsupported. */}
  }
  function stop(message="Đã dừng. Bật lại khi bạn muốn luyện tiếp."){
    if(!running)return;
    running=false;$("live-heard").hidden=true;generation++;clearTimers();reviewPending=null;window.rioUI?.review(null);
    if(wakeLock){const lock=wakeLock;wakeLock=null;try{Promise.resolve(lock.release()).catch(()=>{})}catch{}}
    const old=rec;rec=null;if(old){old.onstart=old.onresult=old.onerror=old.onend=old.onspeechend=old.ontranscribing=null;try{old.abort()}catch{}}
    if(utterance){utterance=null;window.rioVoice?.cancel();}
    if(isAutoRequest){isAutoRequest=false;window.rioFree?.abortPending?.();}
    window.rioVoice?.route("auto");renderButtons();setPhase("off",message);mood("idle","Rảnh tay đã dừng");
    // Keep a recognized draft after an API or speech-output failure, so the
    // learner can recover it manually rather than silently sending twice.
    $("focus-send").disabled=$("answer").disabled||!$("answer").value.trim();
    $("focus-mic").disabled=$("mic").disabled;
  }
  function unavailable(message){
    setPhase("off",message);$("voice-note").textContent=message;
  }
  function scheduleListen(token,delay=450){
    if(!valid(token))return;
    if(retryTimer!==null)clearTimeout(retryTimer);
    retryTimer=setTimeout(()=>{retryTimer=null;if(valid(token))listen(token)},delay);
  }
  function failureMessage(code){
    if(code==="not-allowed"||code==="service-not-allowed")return "Micro chưa được phép. Mở Safari, cho phép micro (và bật Siri nếu cần), rồi chạm khuôn mặt Rio.";
    if(code==="whisper-quota")return "Whisper đã hết hạn mức miễn phí. Nhận diện trình duyệt đã được chọn lại; chạm Rio hoặc nhập chữ để tiếp tục.";
    if(code==="whisper-unavailable")return "Whisper tạm thời không khả dụng. Nhận diện trình duyệt đã được chọn lại; chạm Rio hoặc nhập chữ để tiếp tục.";
    if(code==="network")return "Dịch vụ nhận dạng giọng nói bị gián đoạn. Kiểm tra Internet rồi bật lại.";
    if(code==="audio-capture")return "Không tìm thấy micro khả dụng. Kiểm tra thiết bị rồi bật lại.";
    if(code==="language-not-supported")return "Thiết bị chưa hỗ trợ nhận dạng ngôn ngữ đã chọn. Hãy dùng bàn phím hoặc trình duyệt khác.";
    return "Nhận dạng giọng nói bị gián đoạn. Chạm khuôn mặt Rio để thử lại.";
  }
  function listen(token){
    if(!valid(token))return;
    if(rec||utterance){stop("Không thể bắt đầu lượt nghe mới. Hãy bật lại.");return;}
    if(window.rioFree?.active&&!window.rioFree.canRespond()){
      stop("Rio chưa sẵn sàng. Đợi phản hồi hoàn tất rồi bật lại.");return;
    }
    let thisRec;
    try{
      // Keep the optional wake-word standby local to the browser. Do not send
      // background utterances to Cloudflare before the user calls Rio.
      thisRec=window.rioEngines?window.rioEngines.createRecognition(!waiting()):Recognition?new Recognition():null;
      if(!thisRec){stop(waiting()?"Chờ Hey Rio cần nhận diện trình duyệt. Hãy tắt tùy chọn Chờ Hey Rio.":"Trình duyệt không thể mở micro. Hãy thử bằng Safari.");return;}
    }catch{stop("Trình duyệt không thể mở micro. Hãy thử bằng Safari.");return;}
    rec=thisRec;
    thisRec.lang=reviewPending?"en-US":chatLanguage();thisRec.languageMode=!reviewPending&&window.rioFree?.isCasual?.()?"auto":"fixed";thisRec.continuous=false;thisRec.interimResults=true;thisRec.maxAlternatives=1;
    let finalText="", confidence=null, failure=null, sawFinal=false, listenStarted=Date.now();
    const currentRec=()=>valid(token)&&rec===thisRec;
    setPhase(waiting()?"standby":"listen","Đang mở micro…");
    if(listenTimer!==null)clearTimeout(listenTimer);
    // Includes permission/start time. Never keep retrying if a browser fails to end.
    listenTimer=setTimeout(()=>{if(currentRec())stop("Đã dừng vì micro không phản hồi. Kiểm tra quyền rồi bật lại.");},thisRec.isWhisper?42000:25000);
    thisRec.onstart=()=>{
      if(!currentRec())return;
      listenStarted=Date.now();
      setPhase(waiting()?"standby":"listen",waiting()?"Đang chờ lời gọi Hey Rio.":thisRec.isWhisper?"Whisper đang lắng nghe":"Đang lắng nghe");
      if(thisRec.isWhisper){showTranscript("");return;}
      clearTimeout(listenTimer);
      listenTimer=setTimeout(()=>{
        if(!currentRec())return;
        try{thisRec.stop()}catch{stop("Micro bị gián đoạn. Chạm Rio để thử lại.");return;}
        if(currentRec())listenTimer=setTimeout(()=>{if(currentRec())stop("Micro không tự đóng được. Chạm Rio để thử lại.");},2500);
      },30000);
      showTranscript("");
      // A normal turn should finish on silence. The watchdog covers engines
      // that never deliver an end event.
    };
    thisRec.ontranscribing=()=>{if(currentRec())setPhase("think","Whisper đang nhận dạng · micro đã tắt.");};
    thisRec.onresult=e=>{
      if(!currentRec())return;
      let finals=[],interims=[],confidences=[];
      for(let i=0;i<e.results.length;i++){
        const r=e.results[i], t=r?.[0]?.transcript;
        if(typeof t!=="string")continue;
        (r.isFinal?finals:interims).push(t.trim());
        if(r.isFinal&&Number.isFinite(r[0].confidence)&&r[0].confidence>0)confidences.push(r[0].confidence);
      }
      const partial=[...finals,...interims].join(" ").trim();
      if(partial&&!waiting())showTranscript(partial.slice(0,600));
      if(finals.length){
        finalText=finals.join(" ").trim().slice(0,600);
        sawFinal=!!finalText;confidence=confidences.length?Math.min(...confidences):null;
        if(sawFinal){
          setPhase(waiting()?"standby":"listen",waiting()?"Chờ lời gọi Hey Rio":"Đã nghe xong");
          // Some implementations automatically close after a final result;
          // stop only if they haven't done so. Submission waits for onend.
          if(!thisRec.isWhisper){clearTimeout(endTimer);endTimer=setTimeout(()=>{if(currentRec()){try{thisRec.stop()}catch{}}},650);}
        }
      }
    };
    thisRec.onerror=e=>{
      if(!currentRec())return;
      failure=e.error||"unknown";
      // Non-silence errors are terminal; no recursive permission prompts.
      if(failure!=="no-speech"){stop(failureMessage(failure));window.rioEngines?.recognitionFailure?.(failure);}
    };
    thisRec.onend=()=>{
      if(!currentRec())return;
      rec=null;thisRec.onstart=thisRec.onresult=thisRec.onerror=thisRec.onend=thisRec.ontranscribing=null;
      clearTimeout(listenTimer);clearTimeout(endTimer);listenTimer=endTimer=null;
      if(failure&&failure!=="no-speech"){stop(failureMessage(failure));return;}
      if(!finalText){
        silenceCount++;
        quickSilences=Date.now()-listenStarted<1500?quickSilences+1:0;
        // Silence is normal for a desk companion. Reopen recognition, but
        // don't loop endlessly if the engine immediately fails repeatedly.
        if(quickSilences>=5){stop("Nhận dạng giọng nói kết thúc quá nhanh. Chạm Rio để thử lại.");return;}
        const now=Date.now();
        if(!reviewPending&&wakeMode()&&awake&&now-lastActivity>=WAKE_IDLE)awake=false;
        if(!reviewPending&&!waiting()&&state.settings.proactive&&now-lastActivity>=IDLE_NUDGE&&now-lastNudge>=NUDGE_GAP){
          lastNudge=now;lastActivity=now;
          if(window.rioFree?.active&&!window.rioFree.isCasual?.()&&window.rioMemory?.next()){beginReview(token);return;}
          const r=window.rioFree?.active?window.rioFree.promptLocal?.("nudge"):null;
          const prompt=r?.reply||$("prompt").textContent;
          if(prompt){speakThen(prompt,token,()=>listen(token));return;}
        }
        setPhase(waiting()?"standby":"listen",waiting()?"Đang chờ Hey Rio":"Đang lắng nghe");
        scheduleListen(token,1000);return;
      }
      silenceCount=0;quickSilences=0;processTurn(token,finalText,confidence);
    };
    window.rioVoice?.route("play-and-record");
    try{thisRec.start()}catch{stop("Không thể tự mở lại micro. Trình duyệt có thể yêu cầu bạn chạm khuôn mặt Rio lần nữa.");}
  }
  function speakThen(text,token,after,rate=DEFAULT_SPEECH_RATE,lang=reviewPending?"en-US":chatLanguage(),activation=false){
    if(!valid(token))return;
    if(rec){stop("Không thể phát giọng nói khi micro chưa đóng.");return;}
    const output={text,lang,rate};utterance=output;
    if(!activation){lastSpoken=text;lastLanguage=lang;}
    setPhase("speak","Rio đang trả lời. Micro đã tắt.");
    const currentVoice=()=>valid(token)&&utterance===output;
    window.rioVoice.play(text,{lang,rate,
      onEnd:()=>{
        if(!currentVoice())return;
        utterance=null;failedReply=null;window.rioUI?.audioFailure(null);
        setPhase(waiting()?"standby":"listen",waiting()?"Đang chờ Hey Rio":"Chuẩn bị lắng nghe…");
        retryTimer=setTimeout(()=>{retryTimer=null;if(valid(token))after()},window.rioVoice.ios?650:400);
      },
      onError:code=>{
        if(!currentVoice())return;
        utterance=null;
        if(activation){stop("Chưa kích hoạt được âm thanh. Kiểm tra âm lượng hoặc Bluetooth rồi chạm Rio để thử lại.");return;}
        failedReply=output;stop("Chưa phát được âm thanh. Nghe lại để tiếp tục, không gửi lại câu nói.");
        window.rioUI?.audioFailure(output);
      }
    });
  }
  function interrupt(){
    if(!running||phase!=="speak"||!utterance)return false;
    const token=generation;utterance=null;
    window.rioVoice?.cancel();
    setPhase("listen","Đã ngắt câu. Rio đang nghe tiếp…");
    scheduleListen(token,window.rioVoice.ios?650:450);return true;
  }
  function beginReview(token){
    if(!valid(token))return;
    const item=window.rioMemory?.next();
    if(!item){reviewPending=null;window.rioUI?.review(null);speakThen("Nice work! You have no sentences due for review. Let's keep talking.",token,()=>listen(token));return;}
    reviewPending=item;window.rioUI?.review(item);awake=true;lastActivity=Date.now();
    window.rioUI?.emotion("thoughtful");showTranscript("Ôn tập: "+item.correct);
    speakThen("Let's practice a sentence. Please say: "+item.correct,token,()=>listen(token),Math.min(.8,DEFAULT_SPEECH_RATE));
  }
  async function processTurn(token,text,confidence=null){
    if(!valid(token))return;
    const clean=text.trim();
    const command=clean.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z\s]/g,"").trim().replace(/\bryo\b/g,"rio");
    const viCommand=clean.toLowerCase().normalize("NFC").replace(/[.,!?;:]/g,"").trim();
    if(["stop rio","rio stop","stop listening","end conversation","stop conversation","hey rio stop","hey rio stop listening"].includes(command)||["dừng lại","dừng rio","rio dừng lại","dừng ri ô","ri ô dừng lại","dừng ri-ô","ngừng nghe","tắt micro"].includes(viCommand)){
      showTranscript(text);stop("Đã nhận lệnh dừng. Micro đã tắt.");return;
    }
    // The optional wake phrase is checked locally, before any API call.
    // Accept the common recognition variant "Hey Ryo".
    const called=clean.match(/^\s*(?:(?:hey|hi|hello|okay|ok|chào|ê)\s+)?(?:rio|ryo|río|ri[\s-]*ô)(?=$|[\s,!.:?;-])[\s,!.:?;-]*/i);
    if(waiting()&&!called){setPhase("standby","Đang chờ Hey Rio");scheduleListen(token,450);return;}
    if(called){
      awake=true;
      text=clean.slice(called[0].length).trim();
      if(!text){
        lastActivity=Date.now();
        const r=window.rioFree?.active?window.rioFree.promptLocal?.("wake"):null;
        speakThen(r?.reply||"Hey! I'm listening. "+$("prompt").textContent,token,()=>listen(token));return;
      }
    }
    if(!text.trim()){scheduleListen(token,450);return;}
    lastActivity=Date.now();
    const words=text.toLowerCase().replace(/[’‘]/g,"'").replace(/[^a-z'\s]/g," ").replace(/\s+/g," ").trim();
    if(window.rioFree?.isCasual?.()&&!reviewPending){
      const toEnglish=["nói tiếng anh","chuyển sang tiếng anh","chuyển tiếng anh","english please","speak english","switch to english"].includes(viCommand)||["english please","speak english","switch to english"].includes(words);
      const toVietnamese=["nói tiếng việt","chuyển sang tiếng việt","tiếng việt","vietnamese please","speak vietnamese","switch to vietnamese"].includes(viCommand)||["vietnamese please","speak vietnamese","switch to vietnamese"].includes(words);
      const target=toEnglish?"en-US":toVietnamese?"vi-VN":null;
      if(target&&window.rioFree.switchSpokenLanguage(target)){
        window.rioUI?.emotion("happy");
        speakThen(target==="en-US"?"Sure! Let's chat in English.":"Được rồi bạn, tán gẫu bằng tiếng Việt nhé!",token,()=>listen(token),DEFAULT_SPEECH_RATE,target);return;
      }
    }
    const repeat=["say that again","repeat","repeat please","please repeat","can you repeat that","could you say that again","say it again"];
    const slower=["speak slowly","speak slower","slow down","more slowly","please speak slowly"];
    const slowCommand=slower.includes(words)||["nói chậm lại","nói chậm hơn","nói chậm"].includes(viCommand);
    if(repeat.includes(words)||slowCommand||["nói lại","nhắc lại","nói lại đi"].includes(viCommand)){
      const phrase=lastSpoken||$("prompt").textContent;
      if(phrase){speakThen(phrase,token,()=>listen(token),slowCommand?.7:DEFAULT_SPEECH_RATE,lastSpoken?lastLanguage:chatLanguage());return;}
    }
    if(["give me a hint","give me a hint please","hint please","help me answer"].includes(words)){
      const hint=reviewPending?.correct||(window.rioFree?.active?window.rioFree.getLast?.()?.hint:current()?.[2]);
      speakThen(hint?"You can say: "+hint:"Try one short sentence.",token,()=>listen(token),.8);return;
    }
    if(["review my mistakes","review mistakes","practice my mistakes","review my sentences","let's review"].includes(words)||["ôn lỗi","ôn lại lỗi","ôn tiếng anh"].includes(viCommand)){beginReview(token);return;}
    if(reviewPending){
      const item=reviewPending;
      if(["skip","skip review","cancel review","let's chat"].includes(words)){reviewPending=null;window.rioUI?.review(null);speakThen("Of course. Let's keep chatting.",token,()=>listen(token));return;}
      const verdict=window.rioMemory?.check(item.id,text);
      if(verdict==="match"){
        reviewPending=null;window.rioUI?.review(null);window.rioUI?.emotion("happy");showTranscript("Đã ôn: "+item.correct);
        speakThen("Nice work! You got the sentence. Let's keep chatting.",token,()=>listen(token),.85,"en-US");return;
      }
      if(verdict!=="retry"){reviewPending=null;window.rioUI?.review(null);scheduleListen(token,400);return;}
      showTranscript("Cùng thử lại: "+item.correct);window.rioUI?.emotion("thoughtful");
      speakThen("Good try. Let's say it again: "+item.correct,token,()=>listen(token),.75);return;
    }
    // Positive confidence scores vary by engine. Zero or missing scores are
    // treated as unavailable (common on Safari); only clearly low scores ask again.
    if(confidence!==null&&confidence<.35){
      showTranscript("Bạn: "+text);window.rioUI?.emotion("thoughtful");
      const lang=chatLanguage();speakThen(lang==="vi-VN"?"Mình nghe chưa rõ. Bạn nói lại giúp mình nhé?":"I didn't quite catch that. Could you say it again?",token,()=>listen(token),DEFAULT_SPEECH_RATE,lang);return;
    }
    setPhase("think","Đang suy nghĩ");
    showTranscript("Bạn: "+text);$("answer").value=text;
    if(window.rioFree?.active){
      isAutoRequest=true;
      let r;
      try{r=await window.rioFree.submit({handsFree:true})}
      catch{r=null}
      finally{if(token===generation)isAutoRequest=false}
      if(!valid(token))return;
      if(!r){stop("Chưa nhận được phản hồi. Kiểm tra kết nối Gemini trong Quản lý rồi chạm Rio.");return;}
      const correction=r.correction?.trim();const spoken=correction?"Try saying: "+correction.replace(/[.!?]+$/,"")+". "+r.reply:r.reply;
      showTranscript("Bạn: "+text);
      speakThen(spoken,token,()=>listen(token),DEFAULT_SPEECH_RATE,r.language||chatLanguage());
    }else{
      const r=submitAnswer();
      if(!valid(token))return;
      if(!r){stop("Bài học chưa sẵn sàng. Chuyển câu rồi bật lại.");return;}
      let reply=r.kind==="ok"?"Nice work!":"Try saying: "+r.sample+".";
      next(false);
      reply+=" "+$("prompt").textContent;
      const done=finished;
      showTranscript("Bạn: "+text);
      speakThen(reply,token,()=>done?stop("Bạn đã hoàn thành tình huống! Bật lại hoặc chọn bài khác."):listen(token));
    }
  }
  function start(options={}){
    if(running)return;
    if(!Recognition&&!window.rioEngines?.whisperEnabled?.()){unavailable("Trình duyệt chưa hỗ trợ nhận dạng giọng nói. Chọn Whisper trong Quản lý hoặc nhập chữ.");return;}
    if(!Recognition&&wakeMode()&&!options.review){unavailable("Chờ Hey Rio cần nhận diện trình duyệt. Hãy tắt tùy chọn Chờ Hey Rio để dùng Whisper.");return;}
    if(!window.rioVoice?.supports){unavailable("Trình duyệt chưa hỗ trợ giọng đọc tự động.");return;}
    if(document.hidden){unavailable("Mở trang Rio để bắt đầu.");return;}
    if(listening||manualStarting){unavailable("Hãy kết thúc lượt micro thủ công trước.");return;}
    if(window.rioFree?.active&&!window.rioFree.canRespond()){unavailable("Đợi Rio trả lời xong rồi bật lại.");return;}
    if(!window.rioFree?.active&&(answered||finished)){next(false);if(finished)next(false);}
    // Start on the actual button interaction so browser microphone
    // permission can be requested. First, say hello or answer the displayed question.
    window.rioVoice.cancel();window.rioEngines?.unlock?.();
    const retry=options.retry?failedReply:null;failedReply=null;window.rioUI?.audioFailure(null);
    running=true;const token=++generation;silenceCount=0;quickSilences=0;awake=!!options.review||!wakeMode();lastActivity=Date.now();lastNudge=0;reviewPending=null;lastSpoken="";lastLanguage=chatLanguage();showTranscript("");
    renderButtons();
    const limit=Number(state.settings.sessionLimit);
    if([15,30,60].includes(limit))sessionTimer=setTimeout(()=>{if(valid(token))stop("Phiên rảnh tay đã đủ "+limit+" phút. Chạm Rio để học tiếp.");},limit*60*1000);
    if(retry)speakThen(retry.text,token,()=>listen(token),retry.rate,retry.lang);
    else if(options.review)beginReview(token);
    else if(window.rioVoice.ios&&!window.rioVoice.primed&&!attemptedActivation){
      // A real, short audible utterance made while the tap is active gives
      // Safari its user gesture before any asynchronous recognition/API work.
      attemptedActivation=true;
      speakThen(chatLanguage()==="vi-VN"?"Chào bạn!":"Hi! I'm Rio.",token,()=>listen(token),DEFAULT_SPEECH_RATE,chatLanguage(),true);
    }else listen(token);
    if(valid(token))keepScreenAwake(token);
  }
  buttons.forEach(b=>b.addEventListener("click",()=>running?stop():start()));
  document.addEventListener("visibilitychange",()=>{if(document.hidden){attemptedActivation=false;stop("Đã dừng micro vì bạn rời trang hoặc khóa màn hình.");}});
  window.addEventListener("pagehide",()=>stop("Đã dừng micro vì bạn rời trang."));
  window.rioHandsfree={get running(){return running},get phase(){return phase},stop,start,interrupt,retrySpeech:()=>{if(failedReply&&!running)start({retry:true})},toggle:()=>running?stop():start()};
  renderButtons();
})();
