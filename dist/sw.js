"use strict";
// Version isolated, public non-personal static assets only. Never cache
// HTML, authenticated navigation responses, API requests or conversation data.
const CACHE="rio-static-613";
const ROOT=new URL("./",self.location.href);
const ASSETS=new Map([
  ["app.js?v=613",/javascript|ecmascript/],["voice.js?v=613",/javascript|ecmascript/],
  ["memory.js?v=613",/javascript|ecmascript/],["free.js?v=613",/javascript|ecmascript/],
  ["handsfree.js?v=613",/javascript|ecmascript/],["robot-ui.js?v=613",/javascript|ecmascript/],
  ["live.js?v=613",/javascript|ecmascript/],["pwa.js?v=613",/javascript|ecmascript/],["pwa-engines.js?v=613",/javascript|ecmascript/],
  ["style.css?v=613",/text\/css/],
  ["manifest.json?v=613",/json/],["icon.png?v=613",/image\/png/],["icon-192.png?v=613",/image\/png/],["rio-apple-touch.png?v=613",/image\/png/],
  ["wallpaper-preview.png",/image\/png/],["rio-wallpaper.png",/image\/png/]
].map(([path,type])=>[new URL(path,ROOT).href,type]));
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE))});
self.addEventListener("activate",e=>{e.waitUntil((async()=>{for(const key of await caches.keys())if((key.startsWith("rio-static-")||key.startsWith("vector-static-"))&&key!==CACHE)await caches.delete(key);await self.clients.claim()})())});
self.addEventListener("message",e=>{if(["RIO_ACTIVATE","VECTOR_ACTIVATE"].includes(e.data?.type))self.skipWaiting()});
self.addEventListener("fetch",e=>{
  const req=e.request;
  if(req.method!=="GET"||new URL(req.url).origin!==ROOT.origin)return;
  if(req.mode==="navigate"){
    // Network only for private page. Offline fallback contains no user data.
    e.respondWith(fetch(req).catch(()=>new Response(`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Rio · Ngoại tuyến</title><style>body{background:#080d0b;color:#dcebd9;font:16px system-ui;min-height:85vh;display:grid;place-items:center;text-align:center;margin:0;padding:24px}main{max-width:350px}h1{color:#b5f580}a{display:inline-block;background:#b5f580;color:#132017;font:inherit;padding:12px 22px;text-decoration:none;border-radius:12px}</style><main><h1>Rio đang offline</h1><p>Kiểm tra Internet để mở lại robot và trò chuyện. Tiến độ vẫn ở trên thiết bị.</p><a href="./">Thử lại</a></main></html>`,{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"},status:503})));
    return;
  }
  const expected=ASSETS.get(req.url);
  if(!expected)return;
  e.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    // Prefer current server replies so authorization checks remain current.
    try{const res=await fetch(req);if(res.ok&&!res.redirected&&expected.test(res.headers.get("content-type")||""))await cache.put(req,res.clone());return res}
    catch{const hit=await cache.match(req);return hit||Response.error()}
  })());
});
