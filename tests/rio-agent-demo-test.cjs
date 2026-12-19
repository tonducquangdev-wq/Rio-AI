'use strict';
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs');
const {createAgent,executeActions}=require('../dist/sdk/rio.js');
(async()=>{
  const nodes=new Map();
  const get=id=>{
    if(!nodes.has(id))nodes.set(id,{textContent:'',value:'2',handlers:{},addEventListener(name,fn){this.handlers[name]=fn},scrollIntoView(){this.scrolled=true}});
    return nodes.get(id);
  };
  let opts,clock=100000,update;
  vm.runInNewContext(fs.readFileSync('dist/sdk/demo-agent.js','utf8'),{
    document:{getElementById:get},Date:{now:()=>clock},setInterval:fn=>{update=fn},Rio:{init(o){opts=o;return {open(){},startVoice(){}}}}
  });
  const agent=createAgent(opts.agent),signal=new AbortController().signal,ctx={signal,language:'vi-VN'};
  get('timer-start').handlers.click();
  assert.equal(get('timer-display').textContent,'02:00');
  clock+=30000;update();assert.equal(get('timer-display').textContent,'01:30');
  assert.match(await executeActions(agent,[{id:'timer.status',args:{}}],ctx),/90 giây/);
  assert.match(await executeActions(agent,[{id:'timer.stop',args:{}},{id:'timer.start',args:{minutes:1}},{id:'page.timer',args:{}}],ctx),/1 phút/);
  assert.equal(get('timer-display').textContent,'01:00');
  assert.equal(get('agent-demo').scrolled,true);
  get('timer-stop').handlers.click();assert.equal(get('timer-display').textContent,'00:00');
  console.log('PASS: demo manual controls and Rio actions share a real countdown, read live state, sequence stop/start/scroll.');
})().catch(e=>{console.error(e);process.exitCode=1});
