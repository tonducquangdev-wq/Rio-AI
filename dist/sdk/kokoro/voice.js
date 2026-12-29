(function(root){
  'use strict';
  const workerUrl=new URL('./worker.mjs?v=1',document.currentScript.src);
  function segments(text){
    const parts=[];let remaining=String(text||'').trim().normalize('NFC');
    if(!remaining||remaining.length>3000)throw Error('Câu đọc quá dài.');
    while(remaining.length>420){
      const head=remaining.slice(0,420),punct=Math.max(head.lastIndexOf('. '),head.lastIndexOf('! '),head.lastIndexOf('? '),head.lastIndexOf('; '));
      let split=punct>160?punct+1:head.lastIndexOf(' ');
      if(split<1)split=420;
      // Never divide a surrogate pair.
      if(/[\uD800-\uDBFF]/.test(remaining[split-1]))split--;
      parts.push(remaining.slice(0,split).trim());remaining=remaining.slice(split).trim();
    }
    if(remaining)parts.push(remaining);
    return parts;
  }
  class Voice {
    constructor(status=()=>{}){this.status=status;this.ready=false;this.worker=null;this.ctx=null;this.pending=new Map();this.id=0;this.stopPlayback=null;}
    supported(){return !!(root.Worker&&(root.AudioContext||root.webkitAudioContext)&&root.crypto?.subtle);}
    supports(lang){return this.ready&&lang==='vi-VN';}
    unlock(){
      if(!this.supported())return;
      try{
        if(!this.ctx||this.ctx.state==='closed')this.ctx=new (root.AudioContext||root.webkitAudioContext)();
        void this.ctx.resume().catch(()=>{});
      }catch{}
    }
    ensureWorker(){
      if(this.worker)return;
      this.worker=new Worker(workerUrl,{type:'module'});
      this.worker.onmessage=({data})=>{
        const p=this.pending.get(data.id);if(!p)return;
        if(data.status){this.status(data.status);return;}
        this.pending.delete(data.id);p.cleanup();
        if(data.error)p.reject(Error(data.error));else p.resolve(data);
      };
      this.worker.onerror=()=>this.dispose(Error('Thiết bị chưa chạy được bộ đọc AI.'));
    }
    request(type,fields={},signal,timeout=240000){
      if(signal?.aborted)return Promise.reject(Error('cancelled'));
      this.ensureWorker();
      const id=++this.id;
      return new Promise((resolve,reject)=>{
        const abort=()=>{this.pending.delete(id);cleanup();reject(Error('cancelled'));};
        const cleanup=()=>{clearTimeout(timer);signal?.removeEventListener('abort',abort);};
        const timer=setTimeout(()=>{this.pending.delete(id);cleanup();reject(Error('Bộ đọc AI phản hồi quá lâu.'));},timeout);
        this.pending.set(id,{resolve,reject,cleanup});signal?.addEventListener('abort',abort,{once:true});
        this.worker.postMessage({id,type,...fields});
      });
    }
    async prepare(){
      if(!this.supported())throw Error('Trình duyệt chưa hỗ trợ bộ đọc AI.');
      this.unlock();this.status('Đang chuẩn bị giọng AI…');
      await this.request('load');this.ready=true;
      this.status('Giọng nữ AI đã sẵn sàng.');
    }
    async play(args){try{return await this.render(args);}catch(e){if(!args.signal?.aborted&&this.ready)this.status('Không phát được giọng AI. Nghe thử lại hoặc quay về giọng máy.');throw e;}}
    async render({text,language,rate=1,signal}){
      if(!this.supports(language)||signal?.aborted)throw Error('Giọng AI chưa sẵn sàng.');
      for(const part of segments(text)){
        if(signal?.aborted)throw Error('cancelled');
        await this.playPart(part,rate,signal);
      }
      if(this.ready)this.status('Giọng nữ AI đã sẵn sàng.');
    }
    async playPart(text,rate,signal){
      this.status('Đang tạo âm thanh tiếng Việt trên máy…');
      const {pcm}=await this.request('speak',{text,speed:rate},signal,25000);
      if(signal?.aborted)throw Error('cancelled');
      const ctx=this.ctx;
      if(!ctx||ctx.state==='closed')throw Error('Chạm Rio hoặc nút nghe thử để mở âm thanh.');
      let resumeTimer;try{await Promise.race([ctx.resume(),new Promise((_,reject)=>{resumeTimer=setTimeout(()=>reject(Error('Chạm để mở âm thanh.')),2500);})]);}finally{clearTimeout(resumeTimer);}
      if(signal?.aborted||ctx.state!=='running')throw Error('Âm thanh đang bị khóa.');
      const samples=new Float32Array(pcm);
      const buffer=ctx.createBuffer(1,samples.length,24000);buffer.copyToChannel(samples,0);
      const source=ctx.createBufferSource();source.buffer=buffer;source.connect(ctx.destination);
      await new Promise((resolve,reject)=>{
        const clean=()=>{if(this.stopPlayback===abort)this.stopPlayback=null;signal?.removeEventListener('abort',abort);source.onended=null;source.disconnect();};
        const abort=()=>{clean();try{source.stop();}catch{}if(this.ready)this.status('Đã dừng phát giọng AI.');reject(Error('cancelled'));};
        this.stopPlayback=abort;signal?.addEventListener('abort',abort,{once:true});
        source.onended=()=>{clean();resolve();};
        if(signal?.aborted){abort();return;}
        try{source.start();this.status('Đang phát giọng nữ AI.');}catch(e){clean();reject(e);}
      });
    }
    dispose(reason=Error('cancelled')){
      this.ready=false;this.stopPlayback?.();this.stopPlayback=null;this.worker?.terminate();this.worker=null;
      for(const p of this.pending.values()){p.cleanup();p.reject(reason);}this.pending.clear();
      if(this.ctx){void this.ctx.close().catch(()=>{});this.ctx=null;}
    }
  }
  root.RioKokoroVoice=Voice;
})(window);
