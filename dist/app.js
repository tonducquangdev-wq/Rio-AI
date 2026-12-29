"use strict";
const $ = id => document.getElementById(id);
const DEFAULT_SPEECH_RATE=1.1;
const topics=[
{title:"Làm quen",en:"Getting to know you",icon:"👋",questions:[
["Hi! What's your name?","Chào bạn! Bạn tên gì?","My name is Alex. / I'm Alex.","My name is …",/\b(my name is|i am|i'm|call me)\b/i,"Giới thiệu tên bằng “My name is…” hoặc “I'm…”.",["name","tên","My name is Alex."],["nice to meet you","rất vui được gặp bạn","Nice to meet you!"]],
["Where are you from?","Bạn đến từ đâu?","I'm from Vietnam.","I'm from …",/\b(from|vietnam|viet nam)\b/i,"Dùng “I'm from…” để nói nơi bạn đến.",["from","đến từ","I'm from Vietnam."],["country","đất nước","Vietnam is my country."]],
["What do you like to do in your free time?","Bạn thích làm gì lúc rảnh?","I like listening to music.","I like …",/\b(like|love|enjoy|usually|play|watch|read)\b/i,"Sau “I like” có thể dùng động từ thêm -ing hoặc “to” + động từ.",["free time","thời gian rảnh","What do you do in your free time?"],["hobby","sở thích","Music is my hobby."]],
["How are you feeling today?","Hôm nay bạn cảm thấy thế nào?","I'm feeling good, thank you.","I'm feeling …",/\b(feel|feeling|good|great|fine|tired|happy|sad|okay|ok|well)\b/i,"“I'm feeling…” diễn tả cảm xúc hiện tại.",["feeling","cảm thấy","I'm feeling great."],["tired","mệt","I'm a little tired."]]]},
{title:"Cuộc sống hằng ngày",en:"Daily life",icon:"☀️",questions:[
["What time do you wake up?","Bạn thức dậy lúc mấy giờ?","I wake up at seven.","I wake up at …",/\b(wake|get up|at|seven|six|eight|nine|\d+)\b/i,"Dùng “at” trước một giờ cụ thể.",["wake up","thức dậy","I wake up at seven."],["early","sớm","I wake up early."]],
["What do you usually have for breakfast?","Bạn thường ăn sáng món gì?","I usually have eggs and bread.","I usually have …",/\b(eat|have|breakfast|usually|eggs|rice|bread|noodles)\b/i,"Dùng hiện tại đơn để nói thói quen.",["usually","thường xuyên","I usually have coffee."],["breakfast","bữa sáng","I have breakfast at home."]],
["What did you do yesterday?","Hôm qua bạn đã làm gì?","I went to school yesterday.","Yesterday, I …",/\b(yesterday|went|studied|watched|worked|played|stayed|had|did|visited|ate|slept)\b/i,"Với “yesterday”, hãy dùng động từ quá khứ.",["yesterday","hôm qua","I worked yesterday."],["went","đã đi","I went to school."]],
["What are you going to do tomorrow?","Ngày mai bạn định làm gì?","I'm going to study English.","I'm going to …",/\b(going to|will|plan|tomorrow)\b/i,"“I'm going to…” nói về kế hoạch tương lai.",["tomorrow","ngày mai","See you tomorrow."],["plan","kế hoạch","I plan to study English."]]]},
{title:"Quán cà phê",en:"At a café",icon:"☕",questions:[
["Hi! What would you like to drink?","Xin chào! Bạn muốn uống gì?","I'd like an iced coffee, please.","I'd like …, please.",/\b(like|want|have|coffee|tea|juice|water)\b/i,"“I'd like…” là cách gọi món lịch sự.",["I'd like","tôi muốn","I'd like a coffee."],["iced coffee","cà phê đá","An iced coffee, please."]],
["Would you like it hot or iced?","Bạn muốn dùng nóng hay đá?","Iced, please.","… , please.",/\b(hot|iced|cold|ice)\b/i,"Trả lời ngắn “Hot, please” hoặc “Iced, please”.",["hot","nóng","Hot tea, please."],["iced","có đá","Iced coffee, please."]],
["Would you like anything to eat?","Bạn có muốn ăn gì không?","Yes, I'd like a sandwich. / No, thank you.","Yes, I'd like … / No, thank you.",/\b(yes|no|sandwich|cake|like|thanks|thank|nothing)\b/i,"Dùng “No, thank you” khi không muốn thêm gì.",["anything","bất cứ thứ gì","Would you like anything else?"],["sandwich","bánh mì kẹp","I'd like a sandwich."]],
["How would you ask for the bill?","Bạn sẽ hỏi thanh toán như thế nào?","Could I have the bill, please?","Could I have …, please?",/\b(bill|check|pay|total)\b/i,"“Could I have the check, please?” cũng tự nhiên trong tiếng Anh Mỹ.",["check","hóa đơn (Mỹ)","Can I have the check?"],["pay","thanh toán","Can I pay by card?"]]]},
{title:"Đi mua sắm",en:"Shopping",icon:"🛍️",questions:[
["How can I help you?","Tôi có thể giúp gì cho bạn?","I'm looking for a T-shirt.","I'm looking for …",/\b(looking|want|need|like|shirt|shoes|buy)\b/i,"Dùng “I'm looking for…” để nói món đồ bạn đang tìm.",["looking for","đang tìm","I'm looking for shoes."],["T-shirt","áo thun","I need a T-shirt."]],
["What size do you need?","Bạn cần cỡ nào?","I need a medium, please.","I need a …",/\b(size|small|medium|large|extra|need|\d+)\b/i,"Dùng small, medium, large để chọn kích thước.",["size","kích cỡ","What size do you need?"],["medium","cỡ vừa","A medium, please."]],
["How would you ask the price?","Bạn sẽ hỏi giá như thế nào?","How much is this?","How much …?",/\b(how much|price|cost)\b/i,"“How much is this?” dùng với một món đồ.",["how much","bao nhiêu tiền","How much is this shirt?"],["price","giá","What's the price?"]],
["Would you like to pay by cash or card?","Bạn muốn thanh toán tiền mặt hay thẻ?","By card, please.","By …, please.",/\b(cash|card|money|credit)\b/i,"Dùng “by card” hoặc “in cash”.",["cash","tiền mặt","I'll pay in cash."],["card","thẻ","Can I pay by card?"]]]},
{title:"Du lịch & hỏi đường",en:"Asking for directions",icon:"🧭",questions:[
["Where would you like to go?","Bạn muốn đi đâu?","I'd like to go to the airport.","I'd like to go to …",/\b(go|airport|station|hotel|beach|museum|want|like)\b/i,"“I'd like to go to…” để nói điểm đến.",["airport","sân bay","Where is the airport?"],["station","nhà ga","I'm going to the station."]],
["How would you ask where the nearest bus stop is?","Bạn sẽ hỏi trạm xe buýt gần nhất như thế nào?","Excuse me, where is the nearest bus stop?","Excuse me, where is …?",/\b(where|bus stop|nearest)\b/i,"Bắt đầu bằng “Excuse me” để hỏi lịch sự.",["excuse me","xin lỗi (để bắt chuyện)","Excuse me, could you help me?"],["nearest","gần nhất","Where is the nearest station?"]],
["Do you prefer to walk or take a taxi?","Bạn thích đi bộ hay đi taxi?","I'd prefer to walk.","I'd prefer to …",/\b(walk|taxi|take|prefer|bus)\b/i,"“I'd prefer to…” diễn tả lựa chọn của bạn.",["walk","đi bộ","Let's walk."],["take a taxi","đi taxi","I'll take a taxi."]],
["How would you thank someone for their help?","Bạn sẽ cảm ơn ai đó vì đã giúp bạn như thế nào?","Thank you for your help!","Thank you for …",/\b(thank|thanks|appreciate)\b/i,"“Thank you for your help” là một lời cảm ơn tự nhiên.",["thank you","cảm ơn bạn","Thank you for your help."],["help","giúp đỡ","Could you help me?"]]]},
{title:"Học tập & công việc",en:"School and work",icon:"📚",questions:[
["Are you a student or do you work?","Bạn là học sinh/sinh viên hay đang đi làm?","I'm a student. / I work in an office.","I'm … / I work …",/\b(student|study|work|school|office|job|teacher)\b/i,"Giới thiệu công việc bằng “I'm a…” hoặc “I work…”.",["student","học sinh/sinh viên","I'm a student."],["office","văn phòng","I work in an office."]],
["Why are you learning English?","Tại sao bạn học tiếng Anh?","I'm learning English to talk to people.","I'm learning English to …",/\b(to|because|want|learning|english|for)\b/i,"Dùng “to” + động từ để nói mục đích.",["learn","học","I want to learn English."],["communicate","giao tiếp","I want to communicate better."]],
["What is difficult for you in English?","Điều gì khó đối với bạn khi học tiếng Anh?","Speaking English is difficult for me.","… is difficult for me.",/\b(speak|speaking|listen|listening|grammar|pronunciation|word|vocabulary|difficult)\b/i,"Dùng “Speaking English is difficult for me” để nêu khó khăn.",["difficult","khó","English is difficult sometimes."],["pronunciation","phát âm","I practice my pronunciation."]],
["How often do you practice English?","Bạn luyện tiếng Anh thường xuyên thế nào?","I practice English every day.","I practice English …",/\b(every|daily|week|sometimes|usually|often|rarely|never|once|twice)\b/i,"“Every day” là mỗi ngày, “twice a week” là mỗi tuần hai lần.",["every day","mỗi ngày","I practice every day."],["twice a week","hai lần mỗi tuần","I practice twice a week."]]]}
];
const key="rio-learning-v1";
const legacyKey="vector-learning-v1";
const legacyFreeKey="vector-free-v2";
// One-time on-device migration; retain the source if a write fails.
function migrateLocal(next,previous){
  try{
    const current=localStorage.getItem(next);
    if(current!==null)return current;
    const old=localStorage.getItem(previous);
    if(old!==null){try{localStorage.setItem(next,old);localStorage.removeItem(previous)}catch{ /* keep source if storage quota is full */ }}
    return old;
  }catch{return null}
}
const defaults=()=>({days:{},recent:[],saved:[],mistakes:[],settings:{translation:true,personality:"combo",chatStyle:"casual",chatLanguage:"vi-VN",level:"A1-A2",eyeColor:"mint",faceCaption:false,wakeWord:false,proactive:true,keepAwake:true,sessionLimit:0},topic:0,step:0});
function read(){try{
  const s=JSON.parse(migrateLocal(key,legacyKey));
  if(!s||!s.days||!s.saved||!s.settings)return defaults();
  const settings={...defaults().settings,...s.settings};
  // Retire only obsolete audio preferences, preserving learning data and other settings.
  for(const obsolete of ["auto","rate","voiceEn","voiceVi"])delete settings[obsolete];
  return {...defaults(),...s,settings};
}catch{return defaults()}}
let state=read(),topic=Number.isInteger(state.topic)&&topics[state.topic]?state.topic:0,step=Number.isInteger(state.step)&&topics[topic].questions[state.step]?state.step:0,answered=false,finished=false,filter=-1,savedOnly=false,recognition=null,listening=false,manualStarting=false;
function save(){state.topic=topic;state.step=step;try{localStorage.setItem(key,JSON.stringify(state))}catch{}}
const dateKey=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
const total=()=>Object.values(state.days).reduce((a,b)=>a+Number(b||0),0);
function streak(){let d=new Date(),n=0;if(!state.days[dateKey(d)])d.setDate(d.getDate()-1);while(state.days[dateKey(d)]&&n<10000){n++;d.setDate(d.getDate()-1)}return n}
function mood(m,t){$("bot").dataset.mood=m;$("robot-status").textContent=t;window.rioUI?.mood(m,t)}
function speak(text,rate=DEFAULT_SPEECH_RATE,lang="en-US"){window.rioHandsfree?.stop("Đã tạm dừng để bạn nghe mẫu.");if(!window.rioVoice){$("voice-note").textContent="Giọng đọc chưa sẵn sàng.";return}if(listening||manualStarting){$("voice-note").textContent="Hãy dừng micro trước khi nghe mẫu.";return}window.rioVoice.play(text,{lang,rate,onStart:()=>mood("speak","Đang nói"),onEnd:()=>mood("idle","Sẵn sàng"),onError:()=>{mood("idle","Sẵn sàng");$("voice-note").textContent="Không phát được giọng đọc. Hãy thử lại, kiểm tra âm lượng hoặc Bluetooth."}})}
function current(){return topics[topic].questions[step]}
function msg(who,text){const item=document.createElement("div");item.className="msg "+(who==="Bạn"?"user":"");const a=document.createElement("span");a.className="speaker";a.textContent=who;const b=document.createElement("div");b.className="bubble";b.textContent=text;item.append(a,b);$("history").append(item);$("history").scrollTop=$("history").scrollHeight}
function updateTranslation(){ $("translation").hidden=!state.settings.translation;$("translate").querySelector("span").textContent=state.settings.translation?"Ẩn dịch":"Hiện dịch";$("show-translation").checked=state.settings.translation;window.rioUI?.syncCaption()}
function renderTopics(){if(window.rioFree?.active){window.rioFree.renderTopics();return}const list=$("topic-list");list.innerHTML="";topics.forEach((t,i)=>{let b=document.createElement("button");b.className="topic-btn"+(i===topic?" active":"");b.innerHTML='<span class="topic-icon">'+t.icon+'</span><span><strong>'+t.title+'</strong><small>'+t.en+'</small></span>'+(i===topic?'<span class="topic-check">●</span>':'');b.addEventListener("click",()=>{if(i===topic&&!finished&&!answered&&step===0)return;window.rioHandsfree?.stop("Đã đổi tình huống.");stopManualRecognition();topic=i;step=0;finished=false;startQuestion(true);if(window.innerWidth<=660)$("robot-card").scrollIntoView({behavior:"smooth",block:"start"})});list.append(b)})}
function startQuestion(autoplay=false){answered=false;finished=false;const q=current();$("prompt").textContent=q[0];$("translation").textContent=q[1];$("topic-title").textContent=topics[topic].title;$("step-label").textContent="Câu "+(step+1)+" / "+topics[topic].questions.length;$("lesson-bars").innerHTML=topics[topic].questions.map((_,i)=>'<i class="'+(i<step?"done":i===step?"current":"")+'"></i>').join("");$("feedback").hidden=true;$("hint").hidden=true;$("answer").value="";$("answer").disabled=false;$("send").disabled=false;$("mic").disabled=!canRecognize();$("hint-btn").disabled=false;$("next").textContent="Tiếp";$("history").innerHTML="";msg("Rio",q[0]);mood("idle","Sẵn sàng");renderTopics();updateTranslation();save();if(autoplay)speak(q[0]);}
const corrections=[
[/\bi go to (.+?) yesterday\b/i,"Với “yesterday”, dùng quá khứ: “went” thay cho “go”.",s=>s.replace(/\bi go\b/i,"I went")],
[/\bi am agree\b/i,"“Agree” là động từ; không cần “am”.",s=>s.replace(/\bi am agree\b/i,"I agree")],
[/\bi very like\b/i,"Dùng “really like” hoặc “like … very much”.",s=>s.replace(/\bi very like\b/i,"I really like")],
[/\bi from\b/i,"Dùng động từ “to be”: “I'm from…”.",s=>s.replace(/\bi from\b/i,"I'm from")],
[/\bmy name (?!is\b|has\b)/i,"Giới thiệu tên bằng “My name is…”.",s=>s.replace(/\bmy name\b/i,"My name is")],
[/\bi want (go|buy|eat|drink|learn|study|speak)\b/i,"Sau “want”, dùng “to” + động từ.",s=>s.replace(/\bi want (go|buy|eat|drink|learn|study|speak)\b/i,"I want to $1")],
[/\bi like (listen|play|watch|read)\b/i,"Sau “like”, dùng “to” + động từ hoặc V-ing.",s=>s.replace(/\bi like (listen|play|watch|read)\b/i,"I like to $1")],
[/\bhow much this\b/i,"Hỏi giá: thêm “is” trước “this”.",s=>s.replace(/\bhow much this\b/i,"How much is this")]
];
function evaluate(answer,q){const text=answer.trim();const fix=corrections.find(c=>c[0].test(text));if(fix)return {kind:"fix",title:"Good try! Cùng chỉnh một chút.",note:fix[1],sample:fix[2](text)};if(q[4].test(text))return {kind:"ok",title:"Nice work!",note:"Câu trả lời có từ hoặc mẫu câu phù hợp với tình huống. "+q[5],sample:q[2]};return {kind:"other",title:"Keep practicing!",note:"Rio chưa nhận ra mẫu câu của bài này. Câu của bạn vẫn có thể đúng; hãy thử mẫu dưới đây.",sample:q[2]}}
function submitAnswer(){const answer=$("answer").value.trim();if(!answer||answered||finished)return;const q=current(),r=evaluate(answer,q);answered=true;msg("Bạn",answer);const f=$("feedback");f.replaceChildren();f.className="feedback"+(r.kind==="ok"?"":" caution");const title=document.createElement("strong");title.textContent=r.title;const note=document.createElement("div");note.textContent=r.note;const sample=document.createElement("div");sample.className="sample";sample.textContent=r.sample;const listen=document.createElement("button");listen.className="outline small";listen.type="button";listen.textContent="◖)) Nghe câu mẫu";listen.addEventListener("click",()=>speak(r.sample));f.append(title,note,sample,listen);f.hidden=false;$("hint").hidden=true;$("answer").value="";$("answer").disabled=true;$("send").disabled=true;$("mic").disabled=true;$("hint-btn").disabled=true;$("next").textContent=step===topics[topic].questions.length-1?"Hoàn thành":"Câu sau";state.days[dateKey()]=(state.days[dateKey()]||0)+1;state.recent.unshift({answer,topic:topics[topic].title,date:dateKey(),sample:r.sample,kind:r.kind});state.recent=state.recent.slice(0,30);if(r.kind==="fix")window.rioMemory?.record(answer,r.sample,r.note,"local");save();updateStats();mood(r.kind==="ok"?"happy":"think",r.kind==="ok"?"Làm tốt lắm!":"Cùng luyện thêm");return r;}
function next(autoplay=true){stopManualRecognition();if(finished){step=0;startQuestion(autoplay);return}if(step<topics[topic].questions.length-1){step++;startQuestion(autoplay)}else{finished=true;answered=false;$("prompt").textContent="Great effort!";$("translation").textContent="Bạn đã đi hết tình huống này. Hãy thử chủ đề khác hoặc luyện lại.";$("step-label").textContent="Đã xem hết tình huống";$("lesson-bars").innerHTML=topics[topic].questions.map(()=>'<i class="done"></i>').join("");$("history").innerHTML="";$("feedback").hidden=true;$("hint").hidden=true;$("answer").value="";$("answer").disabled=true;$("send").disabled=true;$("mic").disabled=true;$("hint-btn").disabled=true;$("next").textContent="Luyện lại";mood("happy","Hoàn thành");step=0;save();if(autoplay)speak("Great effort!")}}
const SpeechRecognitionAPI=window.SpeechRecognition||window.webkitSpeechRecognition;
let manualTimer=null, manualGeneration=0, browserRecognition=null;
const canRecognize=()=>!!(window.rioEngines?.whisperEnabled?.()||browserRecognition);
function resetManualControls(){
  manualStarting=false;listening=false;clearTimeout(manualTimer);manualTimer=null;
  $("mic").classList.remove("on");$("mic-label").textContent="Bấm để nói";
}
function stopManualRecognition(){
  manualGeneration++;const old=recognition;
  if(old&&(listening||manualStarting)){
    old.onstart=old.onresult=old.onerror=old.onend=old.ontranscribing=null;
    try{old.abort()}catch{}
  }
  resetManualControls();recognition=browserRecognition;
}
function refreshRecognitionCapability(){
  const enabled=canRecognize()&&(window.rioFree?.active?window.rioFree.canRespond():!answered&&!finished);
  $("mic").disabled=!enabled;$("focus-mic").disabled=!enabled;
  if(!canRecognize())$("mic-label").textContent="Micro chưa hỗ trợ";
}
function initRecognition(){
  if(SpeechRecognitionAPI)try{browserRecognition=new SpeechRecognitionAPI();recognition=browserRecognition}catch{}
  if(!canRecognize())$("voice-note").textContent="Trình duyệt này không hỗ trợ nhận dạng giọng nói. Bạn có thể dùng bàn phím.";
  refreshRecognitionCapability();
}
function toggleMic(){
  if(window.rioHandsfree?.running){window.rioHandsfree.stop("Đã dừng chế độ rảnh tay.");return;}
  if(!canRecognize()||document.hidden||(window.rioFree?.active?!window.rioFree.canRespond():answered||finished))return;
  if(listening||manualStarting){
    if(recognition?.isWhisper){stopManualRecognition();$("voice-note").textContent="Đã hủy đoạn nói.";}
    else try{recognition?.stop()}catch{stopManualRecognition()}
    return;
  }
  const token=++manualGeneration;
  let r;
  try{
    r=window.rioEngines?.whisperEnabled?.()?window.rioEngines.createRecognition():browserRecognition;
    if(!r)throw Error("no recognizer");
    recognition=r;manualStarting=true;
    r.lang=window.rioFree?.language?.()||"en-US";
    r.languageMode=window.rioFree?.isCasual?.()?"auto":"fixed";
    r.interimResults=false;r.continuous=false;r.maxAlternatives=1;
    const valid=()=>token===manualGeneration&&recognition===r&&!document.hidden;
    r.onstart=()=>{if(!valid())return;manualStarting=false;listening=true;$("mic").classList.add("on");$("mic-label").textContent="Đang nghe…";$("voice-note").textContent=r.isWhisper?"Whisper đang nghe. Tự nhận dạng khi bạn ngừng nói; bấm lại để hủy.":"Hãy nói theo ngôn ngữ đã chọn. Bạn có thể bấm lần nữa để dừng.";mood("listen","Đang lắng nghe")};
    r.ontranscribing=()=>{if(!valid())return;$("mic-label").textContent="Đang nhận dạng…";$("voice-note").textContent="Whisper đang nhận dạng. Micro đã tắt.";mood("think","Đang nhận dạng")};
    let gotText=false;
    r.onresult=e=>{if(!valid())return;const t=e.results?.[e.resultIndex||0]?.[0]?.transcript;
      if(t&&(window.rioFree?.canRespond()||(!window.rioFree?.active&&!answered&&!finished))){gotText=true;$("answer").value=t;$("answer").dispatchEvent(new Event("input"));$("voice-note").textContent="Đã nhận dạng lời nói. Kiểm tra câu và bấm Gửi."}};
    r.onerror=e=>{if(!valid())return;const messages={"not-allowed":"Micro chưa được cấp quyền. Hãy cho phép micro trong Safari hoặc nhập câu.","no-speech":"Rio chưa nghe được lời nói. Hãy thử lại.","network":"Không kết nối được dịch vụ nhận dạng. Bạn có thể nhập câu.","whisper-quota":"Whisper đã hết hạn mức miễn phí. Bạn có thể thử lại bằng nhận diện trình duyệt.","whisper-unavailable":"Whisper chưa kết nối được. Bạn có thể thử lại bằng nhận diện trình duyệt."};
      stopManualRecognition();window.rioEngines?.recognitionFailure?.(e.error);$("voice-note").textContent=messages[e.error]||"Không nhận dạng được giọng nói. Hãy nhập câu hoặc thử lại.";mood("idle","Sẵn sàng")};
    r.onend=()=>{if(!valid())return;if(r.isWhisper&&!gotText)$("voice-note").textContent="Rio chưa nghe rõ. Chạm micro để thử lại.";manualGeneration++;resetManualControls();recognition=browserRecognition;if(window.rioFree?.canRespond()||(!window.rioFree?.active&&!answered&&!finished))mood("idle","Sẵn sàng")};
    window.rioVoice?.cancel();window.rioVoice?.route("play-and-record");
    manualTimer=setTimeout(()=>{if(valid()){stopManualRecognition();$("voice-note").textContent="Micro không phản hồi. Chạm để thử lại.";mood("idle","Sẵn sàng")}},r.isWhisper?42000:35000);
    r.start();
  }catch{stopManualRecognition();$("voice-note").textContent="Không thể mở micro. Hãy kiểm tra quyền hoặc dùng bàn phím."}
}
document.addEventListener("visibilitychange",()=>{if(document.hidden)stopManualRecognition()});
window.addEventListener("pagehide",stopManualRecognition);
function updateStats(){const count=state.days[dateKey()]||0;$("today-count").textContent=count;$("daily-ring").style.setProperty("--pct",Math.min(count/5*100,100)+"%");$("goal-text").textContent=count>=5?"Tuyệt vời! Đạt mục tiêu":count?"Cố lên bạn nhé!":"Bắt đầu thôi!";$("streak").textContent=streak();$("total").textContent=total();$("today-date").textContent=new Date().toLocaleDateString("vi-VN",{day:"2-digit",month:"2-digit"});$("progress-total").textContent=total();$("progress-streak").textContent=streak();$("progress-saved").textContent=state.saved.length;}
const vocab=topics.flatMap((t,ti)=>t.questions.flatMap((q,qi)=>q.slice(6).map((w,wi)=>({id:ti+"-"+qi+"-"+wi,term:w[0],vi:w[1],ex:w[2],ti}))));
function renderVocab(){const row=$("vocab-filters");row.innerHTML="";[-1,...topics.map((_,i)=>i)].forEach(i=>{const b=document.createElement("button");b.textContent=i===-1?"Tất cả":topics[i].title;b.className="outline small"+(filter===i?" active":"");b.onclick=()=>{filter=i;renderVocab()};row.append(b)});$("filter-saved").textContent=savedOnly?"★ Đang xem từ đã lưu":"☆ Chỉ từ đã lưu";$("filter-saved").setAttribute("aria-pressed",String(savedOnly));const grid=$("words");grid.innerHTML="";const words=vocab.filter(w=>(filter===-1||filter===w.ti)&&(!savedOnly||state.saved.includes(w.id)));if(!words.length){grid.innerHTML='<p class="empty">Chưa có từ nào. Bấm ngôi sao để lưu từ bạn muốn học.</p>';return}for(const w of words){const el=document.createElement("article");el.className="word";const selected=state.saved.includes(w.id);el.innerHTML='<div class="word-top"><div><h3 lang="en">'+w.term+'</h3><p>'+w.vi+'</p></div><button class="star '+(selected?"saved":"")+'" aria-label="'+(selected?"Bỏ lưu":"Lưu từ")+'" aria-pressed="'+selected+'">'+(selected?"★":"☆")+'</button></div><div class="example" lang="en">'+w.ex+'</div><button class="outline small">◖)) Nghe mẫu</button>';el.querySelector(".star").onclick=()=>{state.saved=selected?state.saved.filter(id=>id!==w.id):[...state.saved,w.id];save();updateStats();renderVocab()};el.querySelector(".outline").onclick=()=>speak(w.term+". "+w.ex);grid.append(el)}}
function renderProgress(){window.rioMemory?.render();updateStats();const dates=Array.from({length:7},(_,i)=>{let d=new Date();d.setDate(d.getDate()-6+i);return{d,count:state.days[dateKey(d)]||0}});const max=Math.max(5,...dates.map(x=>x.count));$("chart").innerHTML="";dates.forEach(({d,count})=>{const div=document.createElement("div");div.className="chart-col";div.innerHTML='<span class="bar-count">'+count+'</span><div class="bar" style="height:'+Math.max(count/max*75,2)+'%"></div><span>'+d.toLocaleDateString("vi-VN",{day:"numeric",month:"numeric"})+'</span>';div.setAttribute("aria-label",d.toLocaleDateString("vi-VN")+": "+count+" câu");$("chart").append(div)});const recent=$("recent");recent.replaceChildren();if(!state.recent.length){recent.innerHTML='<p class="empty">Chưa có câu nào. Hãy luyện tập cùng Rio!</p>';return}for(const item of state.recent.slice(0,10)){let div=document.createElement("div");div.className="recent-item";let b=document.createElement("b");b.textContent=item.answer;let p=document.createElement("p");p.textContent=item.topic+" · "+item.date;let s=document.createElement("p");s.textContent="Mẫu: "+item.sample;div.append(b,p,s);recent.append(div)}}
function showPage(page){if(!["settings","vocab","progress"].includes(page))return;window.rioHandsfree?.stop("Đã dừng vì bạn chuyển trang.");stopManualRecognition();window.rioVoice?.cancel();document.querySelectorAll(".page").forEach(el=>el.classList.toggle("active",el.id===page));document.querySelectorAll(".nav").forEach(el=>{el.classList.toggle("active",el.dataset.page===page);if(el.dataset.page===page)el.setAttribute("aria-current","page");else el.removeAttribute("aria-current")});$("crumb").textContent=({vocab:"Từ vựng",progress:"Tiến độ",settings:"Cài đặt"})[page];if(page==="vocab")renderVocab();if(page==="progress")renderProgress();window.scrollTo({top:0,behavior:"auto"})}
document.querySelectorAll(".nav").forEach(b=>b.addEventListener("click",()=>showPage(b.dataset.page)));
$("answer-form").addEventListener("submit",e=>{e.preventDefault();if(window.rioHandsfree?.running)return;if(window.rioFree?.active)window.rioFree.submit();else submitAnswer()});$("next").onclick=()=>{window.rioHandsfree?.stop("Đã chuyển câu hỏi.");return window.rioFree?.active?window.rioFree.restart():next()};$("mic").onclick=toggleMic;$("hear").onclick=()=>speak($("prompt").textContent,DEFAULT_SPEECH_RATE,(window.rioFree?.active&&window.rioFree?.getLast?.()?.language)||window.rioFree?.language?.()||"en-US");$("slow").onclick=()=>speak($("prompt").textContent,.7,(window.rioFree?.active&&window.rioFree?.getLast?.()?.language)||window.rioFree?.language?.()||"en-US");$("translate").onclick=()=>{state.settings.translation=!state.settings.translation;updateTranslation();save()};$("hint-btn").onclick=()=>{if(window.rioFree?.active){window.rioFree.hint();return}const h=$("hint");h.hidden=!h.hidden;h.replaceChildren();const b=document.createElement("b");b.textContent="Mẫu bắt đầu: ";h.append(b,document.createTextNode(current()[3]));const p=document.createElement("p");p.textContent=current()[5];h.append(p)};$("focus").onclick=()=>window.rioUI?.openRobot();$("close-focus").onclick=()=>{$("robot-card").classList.remove("focused");document.body.style.overflow=""};document.addEventListener("keydown",e=>{if(e.key==="Escape")$("close-focus").click()});$("filter-saved").onclick=()=>{savedOnly=!savedOnly;renderVocab()};$("show-translation").onchange=e=>{state.settings.translation=e.target.checked;updateTranslation();save()};$("reset").onclick=()=>{if(confirm("Xóa toàn bộ tiến độ, từ đã lưu và cài đặt Rio trên thiết bị này?")){localStorage.removeItem(key);localStorage.removeItem("rio-free-v2");localStorage.removeItem(legacyKey);localStorage.removeItem(legacyFreeKey);location.reload()}};
startQuestion();initRecognition();updateStats();
