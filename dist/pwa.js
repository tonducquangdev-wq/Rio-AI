"use strict";
(() => {
  const status=$("pwa-status"),cacheStatus=$("pwa-cache-status"),install=$("pwa-install"),update=$("pwa-update");
  let prompt=null, registration=null, updating=false;
  const standalone=()=>window.matchMedia?.("(display-mode: standalone)")?.matches||navigator.standalone===true;
  const ios=window.rioVoice?.ios;
  function render(){
    status.textContent=standalone()?"Rio đang mở như một ứng dụng.":ios?"Trong Safari: Chia sẻ → Thêm vào màn hình chính → Mở dưới dạng ứng dụng web.":prompt?"Bạn có thể cài Rio lên máy bằng nút bên dưới.":"Mở menu trình duyệt và chọn Cài đặt ứng dụng nếu được hỗ trợ.";
    install.hidden=standalone()||!prompt;
    update.hidden=!registration?.waiting;
  }
  window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();prompt=e;render()});
  window.addEventListener("appinstalled",()=>{prompt=null;render()});
  install.addEventListener("click",async()=>{
    if(!prompt)return;
    const p=prompt;prompt=null;
    try{await p.prompt();await p.userChoice}catch{}finally{render()}
  });
  update.addEventListener("click",()=>{
    if(!registration?.waiting)return;
    if(window.rioFree?.isConnected()&&!confirm("Cập nhật sẽ tải lại Rio và bạn cần kết nối Gemini lại. Tiếp tục?"))return;
    window.rioHandsfree?.stop("Đang cập nhật Rio.");window.rioVoice?.cancel();
    updating=true;registration.waiting.postMessage({type:"RIO_ACTIVATE"});
  });
  window.addEventListener("online",render);
  window.addEventListener("offline",()=>{cacheStatus.textContent="Đang offline. Gemini và micro có thể cần Internet."});
  render();
  if(!navigator.serviceWorker||!window.isSecureContext){cacheStatus.textContent="Bộ nhớ PWA chưa được trình duyệt hỗ trợ ở đây.";return;}
  navigator.serviceWorker.addEventListener("controllerchange",()=>{if(updating)location.reload()});
  navigator.serviceWorker.register("./sw.js",{scope:"./",updateViaCache:"none"}).then(reg=>{
    registration=reg;
    cacheStatus.textContent="PWA đã bật. Chỉ lưu tài nguyên giao diện; AI cần mạng và trang vẫn cần đăng nhập.";
    render();
    reg.addEventListener("updatefound",()=>{const worker=reg.installing;worker?.addEventListener("statechange",render)});
  }).catch(()=>{cacheStatus.textContent="Chưa bật được bộ nhớ PWA. Bạn vẫn có thể thêm Rio vào màn hình chính bằng Safari."});
})();
