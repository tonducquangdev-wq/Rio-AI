const vm=require('vm'),fs=require('fs'),assert=require('assert');
const listeners={},stored=new Map(),deleted=[],cache={put:async(req,res)=>stored.set(req.url,res),match:async req=>stored.get(req.url)};
let offline=false,fetchCount=0,claimed=false,activated=false;
const self={location:{href:'https://rio.test/sw.js'},clients:{claim:async()=>{claimed=true}},skipWaiting(){activated=true},addEventListener:(name,fn)=>listeners[name]=fn};
const caches={open:async name=>{assert.equal(name,'rio-static-610');return cache},keys:async()=>['vector-static-520','rio-static-511','rio-static-600','rio-static-601','rio-static-610','unrelated'],delete:async key=>deleted.push(key)};
const fetch=async req=>{fetchCount++;if(offline)throw Error('offline');return new Response(req.mode==='navigate'?'private navigation':'asset',{headers:{'content-type':req.mode==='navigate'?'text/html':'text/javascript'}})};
const ctx={self,caches,fetch,Response,URL};vm.runInNewContext(fs.readFileSync('dist/sw.js','utf8'),ctx);
function dispatch(name,props={}){let result;listeners[name]({...props,waitUntil:p=>result=p,respondWith:p=>result=p});return result}
(async()=>{
 await dispatch('install');await dispatch('activate');assert(claimed);assert.deepEqual(deleted,['vector-static-520','rio-static-511','rio-static-600','rio-static-601']);
 const nav={url:'https://rio.test/',method:'GET',mode:'navigate'};
 assert.equal(await (await dispatch('fetch',{request:nav})).text(),'private navigation');assert.equal(stored.size,0);
 const asset={url:'https://rio.test/voice.js?v=610',method:'GET',mode:'same-origin'};
 assert.equal(await (await dispatch('fetch',{request:asset})).text(),'asset');assert(stored.has(asset.url));
 assert.equal(dispatch('fetch',{request:{url:'https://generativelanguage.googleapis.com/v1beta/models/x',method:'POST',mode:'cors'}}),undefined);
 assert.equal(dispatch('fetch',{request:{url:'https://rio.test/private-data',method:'GET',mode:'same-origin'}}),undefined);
 offline=true;
 assert.equal(await (await dispatch('fetch',{request:asset})).text(),'asset');
 const page=await dispatch('fetch',{request:nav});assert.equal(page.status,503);assert.match(await page.text(),/Rio đang offline/);
 assert.equal(stored.size,1);dispatch('message',{data:{type:'RIO_ACTIVATE'}});assert(activated);activated=false;dispatch('message',{data:{type:'VECTOR_ACTIVATE'}});assert(activated);
 const manifest=JSON.parse(fs.readFileSync('dist/manifest.json'));assert.equal(manifest.display,'standalone');for(const icon of manifest.icons)assert(fs.existsSync('dist/'+icon.src));
 console.log('PASS: PWA manifest, assets only, authentication/navigation remains network-only, offline fallback, no API caching, update activation and old-cache cleanup.');
})().catch(e=>{console.error(e);process.exit(1)});
