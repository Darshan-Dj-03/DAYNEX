import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
const url=process.env.DAYNEX_TEST_DATABASE_URL;
if(!url || !new URL(url).pathname.endsWith('_test'))throw new Error('Set DAYNEX_TEST_DATABASE_URL to a disposable, migrated database ending in _test.');
const child=spawn(process.execPath,['--import','tsx','apps/server/src/index.ts'],{env:{...process.env,DATABASE_URL:url,PORT:'3101',WORKER_INTERVAL_MS:'500',TELEGRAM_BOT_TOKEN:'',TELEGRAM_CHAT_ID:''},stdio:['ignore','pipe','pipe']});
let output='';child.stdout.on('data',b=>output+=b);child.stderr.on('data',b=>output+=b);
async function request(path,method='GET',body){
 const r=await fetch('http://127.0.0.1:3101/api'+path,{method,headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined});
 const data=await r.json();assert.equal(r.ok,true,JSON.stringify(data));return data;
}
test('planner, tasks, focus and rewards persist',async()=>{
 try{
  let ready=false;for(let i=0;i<60;i++){try{await request('/bootstrap');ready=true;break}catch{await delay(250)}}
  assert.ok(ready,'API did not start: '+output);
  const date='2099-01-05',other='2099-01-06';
  const n=await request('/days/'+date+'/nodes','POST',{title:'Integration activity',start:'09:00',end:'10:00'});
  await request('/nodes/'+n.id,'PATCH',{completed:true});
  assert.equal((await request('/days/'+date)).nodes[0].title,n.title);
  const t=await request('/tasks','POST',{title:'Integration task'});await request('/tasks/'+t.id,'PATCH',{completed:true});await request('/tasks/'+t.id,'PATCH',{completed:false});await request('/tasks/'+t.id,'PATCH',{completed:true});
  await request('/focus','POST',{minutes:25,sessionKey:crypto.randomUUID()});
  const boot=await request('/bootstrap');assert.equal(boot.xp.filter(x=>x.source==='task:'+t.id).length,1);assert.ok(boot.sessions.some(s=>s.minutes===25));
  const reward=await request('/rewards','POST',{title:'Integration reward',cost:10});await request('/rewards/'+reward.id+'/redeem','POST',{});
  assert.ok((await request('/bootstrap')).rewards.find(r=>r.id===reward.id).redeemedAt);
  assert.ok(Array.isArray((await request('/analytics')).days));
  await request('/settings','PATCH',{settings:{windowsEnabled:false,telegramEnabled:true}});
  const reminder=await request('/tasks','POST',{title:'Reminder test',remindAt:new Date(Date.now()-1000).toISOString()});
  let recent=[];for(let i=0;i<20&&!recent.some(e=>e.title===reminder.title);i++){await delay(250);recent=(await request('/notifications/status')).recent;}
  assert.ok(recent.some(e=>e.title===reminder.title),'Scheduled event should appear');
  const quests=await request('/quests');assert.equal(quests.find(q=>q.id==='focus').progress,1);
  await request('/quests/focus/claim','POST',{});assert.equal((await request('/quests')).find(q=>q.id==='focus').claimed,true);
 }finally{child.kill()}
});
