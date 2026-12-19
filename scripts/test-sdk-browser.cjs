// Optional: npm install --no-save --package-lock=false playwright; npx playwright install chromium
const {chromium}=require('playwright');
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
const port=5187,url='http://127.0.0.1:'+port;
(async()=>{
 const server=spawn(process.execPath,['scripts/serve.mjs','--port',String(port)],{stdio:['ignore','pipe','inherit']});
 let browser;
 try{
  await new Promise((resolve,reject)=>{server.stdout.once('data',resolve);server.once('error',reject);server.once('exit',code=>reject(Error('server exited '+code)));});
  browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
  for(const viewport of [{width:1280,height:800},{width:390,height:844},{width:844,height:390}]){
   const page=await browser.newPage({viewport,hasTouch:viewport.width<900});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(url+'/sdk/demo.html');await page.evaluate(()=>{Rio.destroy();Rio.init({demo:true,voiceFirst:false});});
   const host=page.locator('[data-rio-sdk]'),face=host.locator('.face'),panel=host.locator('.panel');
   assert.equal(await host.count(),1);assert.equal(await face.count(),1);
   const before=await face.boundingBox();assert(before.x+before.width<=viewport.width);
   await face.click();await panel.waitFor({state:'visible'});
   // avoid depending on real voices on CI
   await host.locator('.audio').uncheck();
   await host.locator('.input').fill('Kể chuyện cười đi');await host.locator('.send').click();
   await host.locator('.msg.assistant').last().waitFor();
   assert.match(await host.locator('.msg.assistant').last().textContent(),/robot/i);
   await host.locator('.input').fill('Tell me a joke');await host.locator('.send').click();
   assert.match(await host.locator('.msg.assistant').last().textContent(),/Why did the robot/);
   const pb=await panel.boundingBox();assert(pb.x>=0&&pb.y>=0&&pb.x+pb.width<=viewport.width+1&&pb.y+pb.height<=viewport.height+1);
   await host.locator('.close').click();assert(!(await panel.isVisible()));
   const b=await face.boundingBox();await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await page.mouse.down();await page.mouse.move(45,90,{steps:8});await page.mouse.up();
   const moved=await face.boundingBox();assert(moved.x<b.x-20);assert(!(await panel.isVisible()));
   await page.reload();await page.evaluate(()=>{Rio.destroy();Rio.init({demo:true,voiceFirst:false});});const restored=await face.boundingBox();assert(Math.abs(restored.x-moved.x)<2);
   await face.click();await panel.waitFor({state:'visible'});await page.keyboard.press('Escape');assert(!(await panel.isVisible()));
   assert.deepEqual(errors,[]);await page.close();
  }
  const page=await browser.newPage();
  await page.goto(url+'/sdk/demo.html');await page.evaluate(()=>{Rio.destroy();Rio.init({voice:false,endpoint:'/api/rio-chat',context:()=> 'Public store hours: 9–5'}).open()});
  let requests=[];
  await page.route('**/api/rio-chat',async route=>{requests.push(route.request().postDataJSON());await route.fulfill({contentType:'application/json',body:JSON.stringify({reply:'Mock says hello!'})});});
  const host=page.locator('[data-rio-sdk]');
  for(const q of ['My dog is Lulu','What can she play with?']){await host.locator('.input').fill(q);await host.locator('.send').click();await host.locator('.msg.assistant').filter({hasText:'Mock says hello!'}).last().waitFor();await host.locator('.send').waitFor({state:'visible'});await page.waitForFunction(()=>!document.querySelector('[data-rio-sdk]').shadowRoot.querySelector('.send').disabled);}
  assert.equal(requests.length,2);assert.equal(requests[1].history[0].text,'My dog is Lulu');assert.equal(requests[1].context,'Public store hours: 9–5');
  await page.evaluate(()=>Rio.destroy());assert.equal(await host.count(),0);
  await page.close();
  console.log('PASS: Chromium desktop, mobile portrait and landscape, drag, persistence, bounds, bilingual UI, endpoint history, destroy.');
 }finally{await browser?.close();server.kill();}
})().catch(e=>{console.error(e);process.exitCode=1});
