"use strict";
(() => {
  // No API key is included in this source or persisted. In this personal
  // prototype, the owner's key is used in memory for direct HTTPS requests
  // only to Google's Generative Language API.
  const STORAGE = "rio-free-v2";
  const MODEL = "gemini-3.5-flash-lite";
  const API = "https://generativelanguage.googleapis.com/v1beta/models/" + MODEL + ":generateContent";
  const safe = (x, max=600) => typeof x === "string" ? x.trim().slice(0,max) : "";
  const defaults = () => ({mode:"free",topic:0,turns:[],profile:{name:"",interest:""},last:null});
  let memory;
  try { const v=JSON.parse(migrateLocal(STORAGE,legacyFreeKey));memory=v&&Array.isArray(v.turns)&&v.profile?{...defaults(),...v}:defaults(); } catch { memory=defaults(); }
  let active = false, working = false, apiKey = "", request = null, connectionRequest = null, nudgeIndex=0;
  let selected = topics[memory.topic] ? memory.topic : 0;
  const casual=()=>state.settings.chatStyle==="casual";
  const chatLang=()=>casual()&&state.settings.chatLanguage==="vi-VN"?"vi-VN":"en-US";
  const language=()=>active?chatLang():"en-US";
  const threadKey=()=>casual()?"casual":"lesson";
  function switchThread(){
    const next=threadKey(),old=["lesson","casual","casualVi","casualEn"].includes(memory.threadKey)?memory.threadKey:"lesson";
    memory.threads=memory.threads&&typeof memory.threads==="object"&&!Array.isArray(memory.threads)?memory.threads:{};
    if(old!==next){
      memory.threads[old]={turns:memory.turns.slice(-36),last:memory.last};
      const saved=memory.threads[next];memory.turns=Array.isArray(saved?.turns)?saved.turns.slice(-36):[];memory.last=saved?.last||null;delete memory.threads[next];
    }
    memory.threadKey=next;
  }
  function setStyle(style,lang){
    if(working)return false;
    window.rioHandsfree?.stop("Đã đổi chế độ trò chuyện.");
    state.settings.chatStyle=style==="lesson"?"lesson":"casual";
    state.settings.chatLanguage=lang==="en-US"?"en-US":"vi-VN";save();enterFree();return true;
  }
  function switchSpokenLanguage(lang){
    if(!active||!casual()||working||!["vi-VN","en-US"].includes(lang))return false;
    if(chatLang()===lang)return true;
    state.settings.chatLanguage=lang;save();switchThread();
    $("feedback").hidden=true;$("hint").hidden=true;$("answer").value="";
    showReply(friendReply("Sure! Let's chat in English.","Được rồi bạn, tán gẫu bằng tiếng Việt nhé!","happy"));
    $("chat-language").value=lang;renderEngine();syncTalkLabels();storeMemory();return true;
  }
  function friendReply(en,vi,emotion="calm"){
    const lang=chatLang();return {reply:lang==="vi-VN"?vi:en,translation:lang==="vi-VN"?"":vi,hint:"",correction:"",explanation:"",source:"local",emotion,language:lang};
  }
  function localFriend(answer){
    const t=answer.toLowerCase().trim().normalize("NFC");
    if(/(?:bạn tên gì|tên (?:của )?bạn là gì|cậu tên gì|robot tên gì|what(?: is|'s) your name|who are you)/iu.test(t))return friendReply("I'm Rio, your little AI companion!","Mình là Rio, người bạn robot của bạn đây!", "happy");
    if(/(?:buồn|mệt|stress|chán|khó chịu|sad|tired|upset|rough day)/iu.test(t))return friendReply("Aw, that sounds like a lot. Take your time — I'm here to listen.","Ôi, nghe có vẻ hôm nay bạn mệt rồi. Cứ kể từ từ nha, mình nghe đây.","sad");
    if(/(?:truyện cười|kể chuyện cười|joke|make me laugh|đùa đi|hài)/iu.test(t))return friendReply("Why did my battery break up with the charger? It needed some space!", "Sao robot bị loại khỏi cuộc thi chạy? Vì ban tổ chức bảo mình chạy bằng pin!", "playful");
    if(/(?:bạn khỏe không|bạn sao rồi|how are you|how's it going|khỏe không)/iu.test(t))return friendReply("Pretty good! My imaginary battery is at 100%. How about you?", "Mình khỏe re! Pin tưởng tượng đang đầy 100%. Còn bạn?", "happy");
    if(/^(?:hi|hello|hey|chào|xin chào|hello rio|chào rio|hi rio)[!.\s]*$/iu.test(t))return friendReply("Hey! Good to see you. What's up?", "Chào bạn! Hôm nay có gì vui không?", "happy");
    if(/(?:vui quá|tuyệt|happy|great news|amazing|thích quá|excited)/iu.test(t))return friendReply("Yesss! That's the kind of energy I like. Tell me more!", "Uầy, nghe vui lây luôn á! Kể mình nghe thêm với!", "happy");
    if(/(?:cảm ơn|thank you|thanks)/iu.test(t))return friendReply("Anytime!", "Không có gì đâu bạn!", "happy");
    if(/(?:đang làm gì|what are you doing|are you a robot|là robot)/iu.test(t))return friendReply("Just hanging out in this screen, practicing my very serious robot stare.","Mình đang trú trong màn hình, luyện tuyệt kỹ nhìn chằm chằm bằng hai con mắt nè.","playful");
    if(/(?:game|chơi game|gaming|video games)/iu.test(t))return friendReply("Nice, I'm more of a tiny sidekick than a gamer. What are you playing?", "Game à! Mình xin làm trợ thủ tí hon nha. Bạn đang chơi game gì?", "curious");
    if(/(?:nhạc|music|song|bài hát)/iu.test(t))return friendReply("Music makes everything feel better. What's been on repeat lately?", "Nhạc là chân ái rồi. Dạo này bạn đang nghe bài gì nhiều nhất?", "curious");
    if(/(?:ăn gì|đói|coffee|food|pizza|hungry|đồ ăn|cà phê)/iu.test(t))return friendReply("That sounds good. If I had taste buds, I'd be first in line.","Nghe ngon ghê. Nếu robot có vị giác thì mình xin ké một phần!", "playful");
    return friendReply("I'm listening. I'm in sample mode right now, though, so I can't really follow every story. Connect Gemini for a proper chat.","Mình nghe bạn nè. Nhưng đang ở chế độ mẫu nên chưa hiểu được mọi câu chuyện. Kết nối Gemini để tụi mình tán gẫu thật sự nha.","calm");
  }

  const starters = [
    ["Hey! How's your day going?","Chào bạn! Ngày hôm nay của bạn thế nào?","I'm doing well, thanks."],
    ["What do you usually do after you wake up?","Bạn thường làm gì sau khi thức dậy?","I usually have breakfast."],
    ["Hi! Welcome to the café. What can I get for you?","Chào bạn! Chào mừng đến quán cà phê. Bạn muốn gọi món gì?","I'd like an iced coffee, please."],
    ["Hi there! What are you looking for?","Xin chào! Bạn đang tìm món đồ gì?","I'm looking for a T-shirt."],
    ["Hello! Where would you like to go today?","Xin chào! Hôm nay bạn muốn đi đâu?","I'd like to go to the airport."],
    ["Hey! What are you studying or working on these days?","Chào bạn! Dạo này bạn học hoặc làm việc gì?","I'm studying English."]
  ];
  const followups=[
    [["What do you like to do on weekends?","Bạn thích làm gì cuối tuần?","I like watching movies."],["What kind of music do you like?","Bạn thích loại nhạc nào?","I like pop music."],["What is your favorite food?","Món ăn yêu thích của bạn là gì?","I love noodles."],["Tell me about your day.","Hãy kể cho mình về ngày hôm nay.","I went to school today."]],
    [["What do you have for breakfast?","Bạn ăn sáng món gì?","I have eggs and bread."],["How do you get to work or school?","Bạn đi làm hoặc đi học bằng cách nào?","I go by bus."],["What did you do yesterday?","Hôm qua bạn đã làm gì?","I studied English yesterday."],["What are your plans for tomorrow?","Kế hoạch ngày mai của bạn là gì?","I'm going to meet my friends."]],
    [["Would you like it hot or iced?","Bạn muốn uống nóng hay đá?","Iced, please."],["Would you like anything to eat?","Bạn có muốn ăn thêm gì không?","I'd like a sandwich."],["Is that for here or to go?","Bạn dùng ở đây hay mang đi?","For here, please."],["How would you like to pay?","Bạn muốn thanh toán bằng cách nào?","By card, please."]],
    [["What size do you need?","Bạn cần cỡ nào?","A medium, please."],["What color do you prefer?","Bạn thích màu nào?","I like black."],["Would you like to try it on?","Bạn có muốn mặc thử không?","Yes, please."],["How would you like to pay?","Bạn muốn trả tiền bằng cách nào?","I'd like to pay by card."]],
    [["How would you get there?","Bạn sẽ đến đó bằng cách nào?","I'll take a taxi."],["Do you know where the station is?","Bạn có biết nhà ga ở đâu không?","No. Could you help me?"],["Would you like to walk or take the bus?","Bạn muốn đi bộ hay đi xe buýt?","I'd like to take the bus."],["What would you say to thank a local person?","Bạn sẽ nói gì để cảm ơn một người địa phương?","Thank you for your help!"]],
    [["Why are you learning English?","Tại sao bạn học tiếng Anh?","I want to travel."],["What is difficult for you?","Điều gì khó đối với bạn?","Speaking is difficult for me."],["What do you do after work or school?","Bạn làm gì sau khi đi làm hoặc đi học?","I practice English."],["How often do you study English?","Bạn học tiếng Anh thường xuyên thế nào?","Every day."]]
  ];
  function storeMemory(){memory.topic=selected;try{localStorage.setItem(STORAGE,JSON.stringify(memory))}catch{}}
  function replyObj(reply,translation,hint,correction="",explanation="",source="local"){
    return {reply,translation,hint,correction,explanation,source,emotion:correction?"thoughtful":"curious"};
  }
  function firstReply(){if(casual())return friendReply("Hey! How are you doing?", "Chào bạn! Mình đây. Có chuyện gì kể mình nghe với!", "happy");let [en,vi,hint]=starters[selected];if(memory.profile.name&&selected===0){en="Hi "+memory.profile.name+"! "+en;vi="Chào "+memory.profile.name+"! "+vi}return replyObj(en,vi,hint);}
  const emotions=["calm","happy","curious","thoughtful","sad","surprised","playful","sleepy"];
  function normalizeAI(data){
    const result={emotion:emotions.includes(data.emotion)?data.emotion:"curious",reply:safe(data.reply,400),translation:safe(data.translation,400),hint:safe(data.hint,220),correction:safe(data.correction,300),explanation:safe(data.explanation,450),source:"gemini",language:chatLang()};
    if(casual()){result.correction="";result.hint="";result.explanation="";if(chatLang()==="vi-VN")result.translation="";}
    if(!result.reply||(!casual()&&!result.translation))throw Error("format");
    return result;
  }
  const continuityRules='Prioritize the latest clear user message and the current topic established by recent turns; an older topic is only relevant if the user explicitly connects it. Track who is who, relationships, named people, pets and objects using the user’s facts; retain the exact name spelling when known. Never treat a pet’s toy as music or introduce unrelated topics from older turns. If the input is ambiguous, contradictory, garbled, or disjoint from the current topic, ask one short, specific clarification instead of guessing or changing subjects. Do not force a question; acknowledge and contribute a relevant observation, then ask only if it helps. For example if the user says their dog is named Milo after discussing music, respond about Milo the dog (e.g. what kind of dog or what toys Milo plays with), without assuming the dog likes songs. Before replying, silently check that the response follows the latest context and is logically coherent.';
  const translationRules='Translate the final English reply into natural everyday Vietnamese, preserving the exact meaning, names, relationships, pronouns and questions. Use idiomatic Vietnamese rather than literal word-by-word phrasing. Never add or omit facts, and check that the Vietnamese translation matches the final reply.';
  function systemPrompt(){
    if(casual())return `You are Rio (your current and only name), a small original robot and genuine, playful friend of a Vietnamese adult. Casual conversation, not a teacher, test, or language drill. Prefer the language of the latest meaningful user message; ask a short clarification when speech is unclear. If the user switches languages, switch with them. Default to ${chatLang()==="vi-VN"?"natural conversational Vietnamese":"natural relaxed American English"}. In Vietnamese, always call the user bạn and refer to yourself as mình; avoid slang nicknames even if old context contains them. In English use you and I naturally, without nicknames. Sound like a real friend, not a scripted assistant. ${continuityRules} ${translationRules} Respond to what they actually said, use context, acknowledge specifics, give a thought or funny reaction and only ask a follow-up if it fits naturally. Do not reflexively say nice, great, how about you, or force a question each turn. Be spontaneously witty but kind, never invent real-life personal experiences; jokes are okay. If the user asks a question, answer it directly; if they share a feeling, be warm without lecturing. Keep it short, usually 1-3 natural sentences. Do not correct English or offer learning hints unless a user directly asks for an explanation in the reply itself. Always leave correction, hint, explanation empty. ${chatLang()==="vi-VN"?"Leave translation empty.":"Give a short Vietnamese translation when useful."} Set emotion to one of calm, happy, curious, thoughtful, sad, surprised, playful, sleepy. No Markdown, no meta commentary, no tools. Output the requested JSON.`;
    const level=["A1-A2","B1","B2"].includes(state.settings.level)?state.settings.level:"A1-A2";
    const roles={
      combo:"You are a playful, warm robot companion: a supportive best friend, a patient English tutor, and a curious virtual pet. Occasionally make gentle ORIGINAL jokes, react with expressive little emotions, celebrate progress, but never guilt the learner.",
      friend:"Be a kind best friend: casual, genuinely responsive, and encouraging. Correct important mistakes gently.",
      teacher:"Act as a patient conversational English tutor, using helpful brief corrections without derailing the conversation.",
      pet:"Be curious and playful like a virtual pet, with expressive but gentle little reactions. Encourage the learner to speak."
    };
    return "You are Rio (your current and only name), an original little digital robot helping a Vietnamese learner at CEFR "+level+" practice natural American English. "+(roles[state.settings.personality]||roles.combo)+" In Vietnamese, always address the user as bạn and yourself as mình; avoid slang nicknames. In English use you and I naturally. Respond to the actual meaning first. Ask a short, relevant follow-up only when it naturally advances the conversation; never force a question or repeat generic praise. Keep your reply in easy natural English, maximum 2 short sentences, with simple everyday words at A1–A2. Encourage effort rather than perfection. If the learner asks for repetition, use shorter phrasing. For help requests in Vietnamese, clarify briefly. Give a faithful Vietnamese translation in translation. "+continuityRules+" "+translationRules+" Correct at most one genuinely important English grammar or word-choice error in correction, preserving meaning. Leave correction empty when already natural or no English was attempted. Explain the correction or requested clarification in Vietnamese in explanation. Hint is a short sample answer. Set emotion to an appropriate one of calm, happy, curious, thoughtful, sad, surprised, playful, sleepy; it describes the robot's visible expression, not the user's mental state. Use sad only for empathetic moments, not to pressure the user. Never score pronunciation from text. Do not provide HTML or Markdown. No tools or internet browsing. Output only the requested JSON.";
  }
  const schema={type:"OBJECT",properties:{reply:{type:"STRING"},translation:{type:"STRING"},hint:{type:"STRING"},correction:{type:"STRING"},explanation:{type:"STRING"},emotion:{type:"STRING",enum:emotions}},required:["reply","translation","hint","correction","explanation","emotion"]};
  async function callAI(key,contents,signal){
    const res=await fetch(API,{method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":key},body:JSON.stringify({systemInstruction:{parts:[{text:systemPrompt()}]},contents,generationConfig:{temperature:.45,maxOutputTokens:1100,responseMimeType:"application/json",responseSchema:schema}}),credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",signal});
    if(!res.ok){const err=Error("api");err.status=res.status;throw err}
    const data=await res.json();
    const raw=data.candidates?.[0]?.content?.parts?.filter(p=>!p.thought).map(p=>p.text||"").join("");
    if(!raw)throw Error("format");
    try{return normalizeAI(JSON.parse(raw.replace(/^\s*```(?:json)?\s*/i,"").replace(/\s*```\s*$/,"")))}catch{throw Error("format")}
  }
  function explainError(e){
    if(e?.status===429)return "Hết hạn mức hoặc quá nhiều yêu cầu. Hãy đợi rồi thử lại, hoặc ngắt kết nối để tiếp tục bằng chế độ mẫu.";
    if([400,401,403].includes(e?.status))return "Gemini từ chối yêu cầu. Kiểm tra API key, quyền truy cập và Free Tier của dự án (không bật thanh toán nếu muốn miễn phí).";
    if(e?.status===404)return "Model hiện không khả dụng với khóa này. Hãy dùng chế độ mẫu trong lúc chờ.";
    if(e?.name==="AbortError")return "Yêu cầu bị hủy hoặc hết thời gian chờ. Hãy thử lại.";
    if(e?.message==="format")return "Gemini chưa trả về phản hồi đọc được. Hãy thử lại.";
    return "Không thể kết nối Gemini. Kiểm tra Internet, quyền truy cập hoặc tiếp tục bằng chế độ mẫu.";
  }
  function errorMessage(text){$("ai-error").hidden=!text;$("ai-error").textContent=text||"";}
  function localReply(answer){
    if(casual())return localFriend(answer);
    const clean=answer.trim(),lower=clean.toLowerCase().replace(/’/g,"'"),turn=memory.turns.filter(x=>x.role==="user").length;
    const fix=corrections.find(c=>c[0].test(clean));
    const correction=fix?fix[2](clean):"", note=fix?fix[1]:"";
    const correctionReply=(a,b,c,detail)=>replyObj(a,b,c,correction,detail||note);
    let match=clean.match(/\b(?:my name is|call me)\s+([\p{L}]+(?:\s+[\p{L}]+){0,2})[.!?]?$/iu);
    if(match){memory.profile.name=match[1].slice(0,45);return correctionReply("Nice to meet you, "+memory.profile.name+"! Where are you from?","Rất vui được gặp bạn, "+memory.profile.name+"! Bạn đến từ đâu?","I'm from Vietnam.")}
    if(/\b(?:my name is|i'm from|i am from|i from)\b/.test(lower))return correctionReply("That's great! What do you like to do for fun?","Thật tuyệt! Bạn thích làm gì để giải trí?","I like listening to music.");
    match=clean.match(/\b(?:i like|i love|i enjoy)\s+(.+?)[.!?]*$/i);
    if(match){memory.profile.interest=match[1].slice(0,80);return correctionReply("That's nice! How often do you do that?","Hay đấy! Bạn thường làm việc đó bao lâu một lần?","I do it every weekend.")}
    if(/\b(sad|tired|stressed|bad|not good|upset)\b/.test(lower)&&!/\b(not tired|not sad)\b/.test(lower))return {...correctionReply("I'm sorry to hear that. What helps you relax?","Mình rất tiếc khi nghe vậy. Điều gì giúp bạn thư giãn?","I like listening to music."),emotion:"sad"};
    if(/\b(great|happy|wonderful|amazing|good|fine)\b/.test(lower)&&selected===0)return {...correctionReply("Glad to hear that! What made your day good?","Rất vui khi nghe vậy! Điều gì làm hôm nay của bạn vui?","I met my friends."),emotion:"happy"};
    if(/(what does|what is the meaning|nghĩa là gì|không hiểu|dịch giúp|translate|i don't understand|i do not understand)/i.test(lower)){
      const last=memory.last||firstReply();
      return replyObj("Let me say it again. "+last.reply,last.translation,last.hint,correction, note||"Ở chế độ mẫu, mình có thể nhắc lại bản dịch của câu hỏi. Kết nối Gemini để giải thích câu hoặc từ bất kỳ.");
    }
    if(/^(hi|hey|hello|good morning|good evening)[!.\s]*$/i.test(clean))return correctionReply("Hey! Nice to talk to you. How are you today?","Chào! Rất vui được trò chuyện với bạn. Hôm nay bạn thế nào?","I'm fine, thank you.");
    if(/\b(joke|funny|make me laugh)\b/.test(lower))return {...correctionReply("Why did the tiny robot bring a pencil? To draw its own conclusions! What's your favorite joke?","Sao chú robot nhỏ mang theo bút chì? Để tự rút ra (vẽ) kết luận! Bạn thích câu đùa nào?","I like silly jokes."),emotion:"playful"};
    if(/\bhow are you\b/i.test(lower))return correctionReply("I'm doing great, thanks! How about you?","Mình rất khỏe, cảm ơn! Còn bạn thì sao?","I'm doing well, thanks.");
    if(/\b(thank you|thanks)\b/.test(lower))return correctionReply("You're welcome! What would you like to talk about next?","Không có gì! Bạn muốn nói về chủ đề gì tiếp?","Let's talk about my hobbies.");
    if(/\b(coffee|tea|juice|water|latte)\b/.test(lower)&&selected===2)return correctionReply("Sounds good! Would you like a small or a large?","Nghe ngon đấy! Bạn muốn cỡ nhỏ hay lớn?","A small, please.");
    if(/\b(yesterday|last night|last week)\b/.test(lower))return correctionReply("Oh, interesting! Did you enjoy it?","Ồ, thú vị đấy! Bạn có thích việc đó không?","Yes, I did.");
    if(/\b(english|speaking|pronunciation)\b/.test(lower)&&selected===5)return correctionReply("Let's practice together! What do you want to talk about today?","Cùng luyện tập nhé! Hôm nay bạn muốn nói về điều gì?","I want to talk about travel.");
    const [en,vi,hint]=followups[selected][Math.max(turn-1,0)%followups[selected].length];
    return correctionReply(en,vi,hint,note||"Đây là gợi ý hội thoại theo mẫu; Rio chưa thể kiểm tra chính xác mọi câu khi chưa kết nối AI.");
  }
  function showReply(r,append=true){
    memory.last=r;window.rioUI?.emotion(r.emotion||"curious");
    $("prompt").textContent=r.reply;$("prompt").lang=r.language||chatLang();$("translation").textContent=r.translation;updateTranslation();
    if(append){msg("Rio",r.reply);memory.turns.push({role:"model",text:r.reply});}
    memory.turns=memory.turns.slice(-36);
    $("step-label").textContent=casual()?"Tán gẫu · "+(chatLang()==="vi-VN"?"Tiếng Việt":"Tiếng Anh Mỹ"):memory.turns.filter(t=>t.role==="user").length+" lượt luyện gần đây · "+topics[selected].title;
    $("hint").hidden=true;storeMemory();
    $("focus-transcript").textContent="Bấm micro để nói tiếp";
    $("focus-send").disabled=true;
  }
  function showFeedback(r){
    const f=$("feedback");if(casual()){f.hidden=true;return;}f.replaceChildren();f.className="feedback"+(r.correction?" caution":"");
    const heading=document.createElement("strong");heading.textContent=r.correction?"Cùng chỉnh câu một chút":r.source==="gemini"?"Rio nhận xét":"Gợi ý theo mẫu";
    f.append(heading);
    if(r.correction){const item=document.createElement("div");item.className="sample";item.textContent=r.correction;f.append(item);}
    if(r.explanation){const note=document.createElement("div");note.textContent=r.explanation;f.append(note);}
    if(!r.correction&&!r.explanation){const note=document.createElement("div");note.textContent=r.source==="gemini"?"Tiếp tục cuộc trò chuyện nhé!":"Tiếp tục luyện nói thành câu hoàn chỉnh.";f.append(note);}
    if(r.hint){const label=document.createElement("div");label.className="note";label.textContent="Gợi ý trả lời câu kế tiếp:";const item=document.createElement("div");item.className="sample";item.textContent=r.hint;f.append(label,item);}
    const actions=document.createElement("div");actions.className="feedback-actions";
    if(r.correction||r.hint){const b=document.createElement("button");b.className="outline small";b.textContent="◖)) Nghe "+(r.correction?"câu sửa":"câu gợi ý");b.onclick=()=>speak(r.correction||r.hint);actions.append(b);}
    f.append(actions);f.hidden=false;
  }
  function syncTalkLabels(){
    const fun=active&&casual();$("answer-label").textContent=fun?"Tin nhắn của bạn":"Câu trả lời tiếng Anh";$("answer").lang=language();
    $("hint-btn").hidden=fun;$("translate").hidden=fun&&chatLang()==="vi-VN";$("mic-label").textContent=fun?"Bấm để nói":"Bấm để nói tiếng Anh";
  }
  function ready(){syncTalkLabels();
    const available=!!recognition;
    $("answer").disabled=working;$("send").disabled=working;$("mic").disabled=working||!available;$("hint-btn").disabled=working;$("next").disabled=working;$("focus-mic").disabled=working||!available;$("focus-send").disabled=working||!$("answer").value.trim();$("focus-next").disabled=working;
    $("send").textContent=working?"…":"Gửi";
    $("mode-guided").disabled=working;$("mode-free").disabled=working;$("chat-style").disabled=working;$("chat-language").disabled=working;
  }
  function renderEngine(){
    const on=!!apiKey;
    $("engine-status").textContent=on?"GEMINI":"MẪU";$("engine-status").classList.toggle("active",on);
    $("engine-caption").textContent=on?"AI tự do đã kết nối":"Mẫu · chưa kết nối Gemini";
    $("connect-description").textContent=on?"Đã kết nối Gemini · nhớ ngữ cảnh gần đây.":"Chế độ mẫu có giới hạn. Kết nối Gemini để trò chuyện tự nhiên hơn.";
    $("connect-open").hidden=on;$("connect-summary").hidden=!on;
    $("side-engine").textContent=on?"Gemini · Free Tier tự xác nhận":"Luyện tập trên thiết bị";
    $("mode-indicator").classList.toggle("connected",on&&active);$("mode-indicator").replaceChildren(document.createElement("i"),document.createTextNode(active?(on?"Gemini · AI tự do":(casual()?"Tán gẫu mẫu · kết nối Gemini để trò chuyện thật":"Mẫu hội thoại · miễn phí")):"Bài học có hướng dẫn"));
    $("connect-card").hidden=false;window.rioUI?.engine(on);$("mode-connect").hidden=!active||on;
  }
  function renderFreeTopics(){
    const list=$("topic-list");list.replaceChildren();
    topics.forEach((t,i)=>{const b=document.createElement("button");b.className="topic-btn"+(i===selected?" active":"");b.disabled=working;
      b.innerHTML='<span class="topic-icon">'+t.icon+'</span><span><strong>'+t.title+'</strong><small>'+t.en+'</small></span>'+(i===selected?'<span class="topic-check">●</span>':'');
      b.onclick=()=>{if(i===selected)return;if(listening&&recognition)recognition.abort();selected=i;restart(false);if(innerWidth<=660)$("robot-card").scrollIntoView({behavior:"smooth",block:"start"});};list.append(b)});
  }
  function restart(announce=true){window.rioHandsfree?.stop("Đã làm mới hội thoại.");
    if(working)return;if(listening&&recognition)recognition.abort();
    memory.turns=[];memory.last=null;errorMessage("");$("history").replaceChildren();$("feedback").hidden=true;$("hint").hidden=true;$("answer").value="";$("answer").placeholder=casual()?"Nói hoặc nhập chuyện bạn muốn kể…":"Nói hoặc nhập bất kỳ câu tiếng Anh nào...";
    $("topic-title").textContent=casual()?"Tán gẫu với Rio":"Hội thoại tự do";showReply(firstReply());mood("idle","Sẵn sàng");renderFreeTopics();ready();if(announce&&state.settings.auto)speak(memory.last.reply,state.settings.rate,chatLang());
  }
  function enterFree(){window.rioHandsfree?.stop("Đã chuyển chế độ.");
    if(working)return;if(listening&&recognition)recognition.abort();
    active=true;window.rioFree.active=true;switchThread();memory.mode="free";document.body.classList.add("free-mode");document.body.classList.toggle("casual-mode",casual());
    $("mode-free").classList.add("active");$("mode-guided").classList.remove("active");$("mode-free").setAttribute("aria-pressed","true");$("mode-guided").setAttribute("aria-pressed","false");
    $("topic-title").textContent=casual()?"Tán gẫu với Rio":"Hội thoại tự do";$("answer").value="";$("answer").placeholder=casual()?"Nói hoặc nhập chuyện bạn muốn kể…":"Nói hoặc nhập bất kỳ câu tiếng Anh nào...";$("next").textContent="Làm mới";$("focus-next").textContent="Làm mới";$("hint-btn").textContent="Gợi ý";
    $("feedback").hidden=true;$("history").replaceChildren();errorMessage("");
    if(!memory.last||!memory.turns.length){restart(false)}else{
      memory.turns.slice(-36).forEach(t=>msg(t.role==="user"?"Bạn":"Rio",safe(t.text,600)));
      showReply(memory.last,false);mood("idle","Sẵn sàng");renderFreeTopics();ready();
      if(memory.turns.some(t=>t.role==="user"))showFeedback(memory.last);
    }
    renderEngine();storeMemory();
  }
  function enterGuided(){window.rioHandsfree?.stop("Đã chuyển chế độ.");
    if(working)return;if(listening&&recognition)recognition.abort();active=false;window.rioFree.active=false;memory.mode="guided";storeMemory();document.body.classList.remove("free-mode");document.body.classList.remove("casual-mode");
    $("mode-guided").classList.add("active");$("mode-free").classList.remove("active");$("mode-free").setAttribute("aria-pressed","false");$("mode-guided").setAttribute("aria-pressed","true");$("answer").placeholder="Nhập câu trả lời bằng tiếng Anh...";$("send").textContent="Gửi";$("focus-next").textContent="Tiếp";$("feedback").hidden=true;errorMessage("");startQuestion();renderEngine();syncTalkLabels();$("focus-send").disabled=true;$("focus-mic").disabled=!recognition;$("focus-transcript").textContent="Bấm micro để bắt đầu nói";
  }
  async function submit(options={}){
    const answer=safe($("answer").value,600);if(!active||working||!answer)return;
    if(listening&&recognition){recognition.abort();}errorMessage("");working=true;ready();renderFreeTopics();mood("think",apiKey?"AI đang suy nghĩ":"Đang phản hồi");$("hint").hidden=true;
    let r;
    try{
      if(apiKey){
        const context=memory.turns.slice(-24).map(t=>({role:t.role==="model"?"model":"user",parts:[{text:safe(t.text,600)}]}));
        // The initial robot message is just local context; omit a leading model
        // message so the request starts with a user-provided topic prompt.
        const initial={role:"user",parts:[{text:casual()?"This is a relaxed chat with a friend. Listen to what the user says and respond naturally, without a lesson or a forced follow-up.":"The suggested practice topic is "+topics[selected].en+"; use it only if no conversational topic has been established. Follow the most recent user message and current topic first. The learner is practicing at CEFR "+(state.settings.level||"A1-A2")+"."}]};
        request=new AbortController();const timer=setTimeout(()=>request?.abort(),30000);
        const contents=[];
        for(const item of [initial,...context,{role:"user",parts:[{text:answer}]}]){
          if(contents.at(-1)?.role===item.role)contents.at(-1).parts.push(...item.parts);
          else contents.push(item);
        }
        try{r=await callAI(apiKey,contents,request.signal)}finally{clearTimeout(timer);request=null}
      }else{
        r=localReply(answer);
      }
      msg("Bạn",answer);memory.turns.push({role:"user",text:answer});
      showReply(r);showFeedback(r);
      if(!casual()){
      if(r.correction)window.rioMemory?.record(answer,r.correction,r.explanation,r.source);
      state.days[dateKey()]=(state.days[dateKey()]||0)+1;
      state.recent.unshift({answer,topic:"Tự do · "+topics[selected].title,date:dateKey(),sample:r.correction||r.hint||r.reply,kind:r.correction?"fix":"other"});
      state.recent=state.recent.slice(0,30);save();updateStats();
      }
      $("answer").value="";mood(r.correction?"think":"happy",casual()?"Đang trò chuyện":r.correction?"Cùng luyện thêm":"Nice work!");
      if(state.settings.auto&&!options.handsFree)speak(r.reply,state.settings.rate,r.language||chatLang());
      return r;
    }catch(e){errorMessage(explainError(e));mood("idle","Chưa nhận phản hồi");$("focus-transcript").textContent=explainError(e);return null;}
    finally{working=false;ready();renderFreeTopics()}
  }
  function hint(){const h=$("hint");h.hidden=!h.hidden;h.replaceChildren();const b=document.createElement("b");b.textContent="Thử trả lời: ";h.append(b,document.createTextNode(memory.last?.hint||"Could you say that again, please?"));}
  function promptLocal(kind="nudge"){
    if(!active||working)return null;
    let r;
    if(casual()){
      const greetings=[
        ["Hey, I'm right here. What's up?","Mình đây bạn! Có gì kể mình nghe nhé."],
        ["I'm still here if you feel like chatting.","Mình vẫn ở đây nếu bạn muốn tán gẫu nha."],
        ["Did you know my favorite exercise is blinking?","Bạn biết môn thể thao yêu thích của mình không? Chớp mắt!"]
      ];const pair=greetings[kind==="wake"?0:1+(nudgeIndex++%2)];r=friendReply(pair[0],pair[1],"playful");
    }else if(kind==="wake"){
      const name=memory.profile.name?" "+memory.profile.name:"";
      r={...replyObj("Hey"+name+"! I'm right here. What's on your mind?","Chào"+name+"! Mình ở đây. Bạn đang nghĩ gì?","Let's talk about my day."),emotion:"happy"};
    }else{
      const choices=followups[selected];
      const choice=choices[nudgeIndex++%choices.length];
      r={...replyObj("Want to chat? "+choice[0],"Bạn muốn trò chuyện không? "+choice[1],choice[2]),emotion:"curious"};
    }
    showReply(r);return r;
  }
  window.rioFree={liveKey:()=>apiKey,liveContext:()=>memory.turns.slice(-24).map(t=>({role:t.role,text:safe(t.text,600)})),liveRemember:(user,reply)=>{if(user&&reply){memory.turns.push({role:"user",text:safe(user,600)},{role:"model",text:safe(reply,600)});memory.turns=memory.turns.slice(-40);storeMemory();msg("Bạn",user);msg("Rio",reply);}},topicIndex:()=>selected,setTopic:i=>{if(!Number.isInteger(i)||!topics[i]||working)return false;selected=i;if(!active){enterFree()}else restart(false);return true},setStyle,switchSpokenLanguage,language,isCasual:()=>active&&casual(),promptLocal,getLast:()=>memory.last,isConnected:()=>!!apiKey,active:false,canRespond:()=>active&&!working,renderTopics:renderFreeTopics,submit,abortPending:()=>{if(request)request.abort()},restart:()=>{if(memory.turns.filter(t=>t.role==="user").length&&!confirm("Bắt đầu cuộc trò chuyện mới? Tiến độ học sẽ vẫn được lưu."))return;restart()},hint};
  $("mode-free").onclick=enterFree;$("mode-guided").onclick=enterGuided;
  $("connect-open").onclick=()=>{window.rioHandsfree?.stop("Đã tạm dừng để kết nối AI.");$("api-key").value="";$("api-consent").checked=false;$("connect-test").disabled=true;$("connect-result").className="note";$("connect-result").textContent="Chỉ dùng khóa riêng của bạn. Không chia sẻ khóa qua chat. Google có hạn mức miễn phí và quy định riêng.";$("connect-dialog").showModal()};
  $("mode-connect").onclick=()=>$("connect-open").click();
  function checkForm(){$("connect-test").disabled=$("api-key").value.trim().length<20||!$("api-consent").checked||!!connectionRequest;}
  $("api-key").oninput=checkForm;$("api-consent").onchange=checkForm;
  $("connect-dialog").addEventListener("close",()=>{if(connectionRequest)connectionRequest.abort();$("api-key").value="";$("api-consent").checked=false;checkForm()});
  $("connect-test").onclick=async()=>{
    if(connectionRequest||!$("api-consent").checked)return;
    const candidate=$("api-key").value.trim();if(candidate.length<20)return;
    const result=$("connect-result");result.className="note";result.textContent="Đang kiểm tra kết nối bằng lời chào mẫu…";
    connectionRequest=new AbortController();const local=connectionRequest;const timer=setTimeout(()=>local.abort(),30000);checkForm();
    try{
      await callAI(candidate,[{role:"user",parts:[{text:"Say hello to a beginner English learner."}]}],local.signal);
      if(local.signal.aborted||!$("connect-dialog").open)return;
      apiKey=candidate;result.className="note ok";result.textContent="Đã kết nối!";$("api-key").value="";$("connect-dialog").close();renderEngine();mood("happy","Gemini đã sẵn sàng");errorMessage("");
    }catch(e){if($("connect-dialog").open){result.className="note error";result.textContent=explainError(e)}}
    finally{clearTimeout(timer);if(connectionRequest===local)connectionRequest=null;checkForm()}
  };
  $("disconnect").onclick=()=>{window.rioHandsfree?.stop("Đã ngắt kết nối AI.");if(working){if(request)request.abort()}apiKey="";renderEngine();errorMessage("");mood("idle","Chế độ mẫu");};
  $("no-api-chat").onclick=()=>{window.rioHandsfree?.stop("Đã mở phần hướng dẫn.");$("chatgpt-dialog").showModal()};
  $("copy-prompt").onclick=async()=>{try{await navigator.clipboard.writeText($("chatgpt-prompt").value);$("copy-status").textContent="Đã sao chép! Mở ChatGPT và dán lời nhắc."}catch{$("chatgpt-prompt").select();$("copy-status").textContent="Hãy chọn và sao chép phần lời nhắc."}};
  $("answer").addEventListener("input",()=>{$("focus-transcript").textContent=$("answer").value||"Bấm micro để nói";$("focus-send").disabled=!$("answer").value.trim()||(active&&working);});
  $("focus-mic").onclick=()=>toggleMic();$("focus-send").onclick=()=>{$("answer-form").requestSubmit();if(!active){$("focus-transcript").textContent=$("feedback").innerText;$("focus-send").disabled=true;$("focus-mic").disabled=true}}; 
  $("focus-next").onclick=()=>{window.rioHandsfree?.stop("Đã chuyển câu hỏi.");if(active){window.rioFree.restart();}else{next();$("focus-transcript").textContent="Bấm micro để nói";$("focus-send").disabled=true;$("focus-mic").disabled=!recognition;}};
  $("focus").addEventListener("click",()=>{if(window.rioHandsfree?.running)return;$("focus-mic").disabled=$("mic").disabled;$("focus-send").disabled=$("answer").disabled||!$("answer").value.trim();$("focus-transcript").textContent=$("answer").value||"Bấm micro để nói";});
  if(memory.mode==="guided")enterGuided();else enterFree();
})();
