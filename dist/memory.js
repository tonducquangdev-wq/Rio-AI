"use strict";
// A local, bounded learning notebook. Only explicit corrections are stored;
// unmatched guided answers are not mislabeled as errors.
(() => {
  const DAY=86400000, intervals=[1,3,7,14,30];
  const clean=(v,n=300)=>typeof v==="string"?v.trim().slice(0,n):"";
  const normalize=text=>clean(text,600).toLowerCase().replace(/[’‘]/g,"'").replace(/[^\p{L}\p{N}'\s]/gu," ").replace(/\bi'm\b/g,"i am").replace(/\bcan't\b/g,"cannot").replace(/\bdon't\b/g,"do not").replace(/\bthat's\b/g,"that is").replace(/\s+/g," ").trim();
  state.mistakes=Array.isArray(state.mistakes)?state.mistakes.filter(x=>x&&typeof x.id==="string"&&clean(x.wrong)&&clean(x.correct)&&Number.isFinite(x.due)).slice(0,80):[];
  const entries=()=>state.mistakes;
  const due=()=>entries().filter(x=>x.due<=Date.now()).sort((a,b)=>a.due-b.due);
  function record(wrong,correct,note,source){
    wrong=clean(wrong);correct=clean(correct);note=clean(note,450);
    if(!wrong||!correct||normalize(wrong)===normalize(correct))return;
    const now=Date.now();let item=entries().find(x=>normalize(x.correct)===normalize(correct)&&normalize(x.wrong)===normalize(wrong));
    if(item){item.count=(Number(item.count)||1)+1;item.due=now;item.level=0;item.updated=now;item.note=note||item.note;}
    else{item={id:String(now)+"-"+Math.random().toString(36).slice(2,9),wrong,correct,note,source:source==="gemini"?"gemini":"local",count:1,due:now,level:0,updated:now};entries().unshift(item)}
    state.mistakes=entries().sort((a,b)=>b.updated-a.updated).slice(0,80);save();
  }
  function next(){return due()[0]||null;}
  function mark(id){const x=entries().find(x=>x.id===id);if(!x)return false;const level=Math.max(0,Math.min(intervals.length-1,Math.floor(Number(x.level)||0)));x.due=Date.now()+intervals[level]*DAY;x.level=Math.min(intervals.length-1,level+1);save();return true;}
  function check(id,heard){const x=entries().find(x=>x.id===id);if(!x)return "missing";if(normalize(heard)!==normalize(x.correct))return "retry";mark(id);return "match";}
  function element(tag,text,cls){const el=document.createElement(tag);el.textContent=text;if(cls)el.className=cls;return el;}
  function button(text,fn){const b=element("button",text,"outline small");b.type="button";b.onclick=fn;return b;}
  function render(){
    const root=$("memory-list");root.replaceChildren();const waiting=due().length;
    $("memory-summary").textContent=entries().length?`${entries().length} câu đã lưu · ${waiting} cần ôn` : "Chưa có lỗi nào được lưu. Rio sẽ nhớ những câu đã sửa.";
    $("review-start").disabled=!waiting;
    if(!entries().length){root.append(element("p","Hãy trò chuyện với Rio để bắt đầu.","empty"));return;}
    const ordered=[...entries()].sort((a,b)=>a.due-b.due);
    for(const x of ordered){
      const card=document.createElement("article");card.className="memory-entry";
      const head=document.createElement("div");head.className="memory-entry-head";head.append(element("span",x.due<=Date.now()?"Đến hạn ôn":"Ôn lại "+new Date(x.due).toLocaleDateString("vi-VN"),x.due<=Date.now()?"memory-due":"note"),element("span",`${Number(x.count)||1} lần · ${x.source==="gemini"?"Gemini":"Mẫu"}`,"note"));
      const wrong=element("p",x.wrong,"memory-original");wrong.lang="en";const correct=element("p",x.correct,"memory-correct");correct.lang="en";card.append(head,wrong,correct);if(x.note)card.append(element("p",x.note,"note"));
      const actions=document.createElement("div");actions.className="memory-actions";
      actions.append(button("Nghe câu đúng",()=>speak(x.correct,.8)),button("Đã ôn",()=>{mark(x.id);render()}),button("Xóa",()=>{state.mistakes=entries().filter(v=>v.id!==x.id);save();render()}));card.append(actions);root.append(card);
    }
  }
  $("review-start").onclick=()=>{if(!next())return;window.rioUI?.openRobot();window.rioHandsfree?.start({review:true});};
  window.rioMemory={record,next,mark,check,render};
})();
