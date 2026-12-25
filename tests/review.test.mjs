import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {onRequest} from '../functions/api/linkedin-review.js';
import {endpoint} from '../review-ui.js';

const key='a'.repeat(64);
const target=Date.parse('2026-12-28T09:00:00+05:30');
const args={day:'2026-12-28',topic:'knowledge',member:'aditya'};
const draft={...args,action:'submit',test:false,body:'Hello <script>bad()</script>\n\nSource: https://example.com',
  source:{title:'Title',url:'https://example.com',evidence:'Reference'}};

function setup(t){
  const sql=new DatabaseSync(':memory:');
  t.after(()=>sql.close());
  sql.exec(readFileSync('review.sql','utf8'));
  const db={prepare(q){const stmt=sql.prepare(q);
    function bind(...a){return {first:()=>stmt.get(...a),all:()=>({results:stmt.all(...a)}),run:()=>stmt.run(...a)}}
    return {...bind(),bind}}};
  let now=target-3000000, email;
  t.mock.method(Date,'now',()=>now);
  t.mock.method(globalThis,'fetch',async request=>{
    assert.equal(request.url,'https://api.resend.com/emails');
    email=await request.json();
    return Response.json({id:'accepted'});
  });
  const env={REVIEW_DB:db,RESEND_API_KEY:'re_local',
    REVIEW_TOKEN_SHA256:createHash('sha256').update(key).digest('hex'),
    AI:{run:async(_,req)=>({response:req.max_tokens && req.messages[0].content.includes('PASS')?'PASS':'Example '.repeat(100)})}};
  async function call(body,auth=false){
    const headers={'Content-Type':'application/json',Origin:new URL(endpoint).origin};
    if(auth)headers.Authorization='Bearer '+key;
    const res=await onRequest({env,request:new Request(endpoint,{method:'POST',headers,body:JSON.stringify(body)})});
    return {code:res.status,...await res.json()};
  }
  const service=body=>call({...args,...body},true);
  const token=()=>email.html.match(/#([a-f0-9]{64})\/approve/)[1];
  const act=(action,version,body)=>call({action,token:token(),version,body,mode:'none',visual:'none'});
  return {service,call,env,act,token,email:()=>email,time:t=>{now=t}};
}

test('custom IST times drive draft, reminder, email, deadline and claim across UTC midnight',async t=>{
  const x=setup(t),db=x.env.REVIEW_DB;
  const plan={hour:0,minute:5,publishMinutes:47,mode:'none',days:[null,{topic:'knowledge',context:'library'}]};
  const start=Date.parse(args.day+'T00:05:00+05:30'),end=Date.parse(args.day+'T00:47:00+05:30');
  await db.prepare("INSERT INTO owner_schedules VALUES(?,?,'v1')").bind(args.member,JSON.stringify(plan)).run();
  x.time(start-600000);
  const timeline=await x.service({action:'timeline'});
  assert.deepEqual(timeline.events,[{kind:'prepare',at:start},{kind:'publish',at:end}]);
  x.time(start-1);
  assert.equal((await x.service({action:'remind'})).code,409);
  assert.equal((await x.service({...draft,revision:'v1'})).code,409);
  x.time(start);
  const schedule=await x.service({action:'schedule'});
  assert.equal(schedule.reviewAt,start);
  assert.equal(schedule.deadline,end);
  assert.equal((await x.service({...draft,revision:'v1'})).sent,true);
  assert.match(x.email().text,/12:47\sAM IST/);
  assert.equal((await x.act('view')).row.deadline,end);
  assert.equal((await x.act('approve',1)).row.state,'approved');
  await db.prepare("UPDATE owner_schedules SET plan=?").bind(JSON.stringify({...plan,publishMinutes:1240})).run();
  assert.deepEqual((await x.service({action:'timeline'})).events,[{kind:'publish',at:end}]);
  x.time(end-1);
  assert.equal((await x.service({action:'claim'})).code,409);
  x.time(end);
  assert.equal((await x.service({action:'claim'})).approved,true);
  assert.equal((await x.service({action:'claim'})).approved,false);
});

test('private schedule enforces revisions, notes, attachment and a pause after approval',async t=>{
  const x=setup(t),db=x.env.REVIEW_DB;
  assert.equal((await x.service({action:'schedule'})).configured,false);
  const plan={paused:false,days:[null,{topic:'story',context:'notes'}],notes:'My project notes for this week',mode:'none',style:'brief'};
  await db.prepare("INSERT INTO owner_schedules VALUES(?,?,'v1')").bind(args.member,JSON.stringify(plan)).run();
  const settings=await x.service({action:'schedule'});
  assert.equal(settings.rule.topic,'story');
  assert.equal((await x.service(draft)).code,409);
  assert.ok((await x.service({...draft,revision:'v1',body:'Private review',source:{title:'Story',url:'',evidence:plan.notes}})).sent);
  const row=(await x.act('view')).row;
  assert.equal(row.topic,'story');
  assert.equal(row.visual_mode,'none');
  assert.equal((await x.act('approve',1)).code,200);
  plan.paused=true;
  await db.prepare("UPDATE owner_schedules SET plan=?,revision='v2'").bind(JSON.stringify(plan)).run();
  assert.equal((await x.service({action:'schedule'})).rule,null);
  assert.equal((await x.service({action:'remind'})).sent,false);
  x.time(target);
  assert.equal((await x.service({action:'claim'})).approved,false);
  assert.equal((await x.act('view')).row?.state??(await db.prepare('SELECT state FROM reviews').first()).state,'approved');
});

test('Studio slots receive one reminder without replacing the saved copy',async t=>{
  const x=setup(t);
  assert.equal((await x.service({action:'remind'})).reserved,false);
  await x.env.REVIEW_DB.prepare("INSERT INTO reviews(id,day,topic,member,test,token_hash,deadline,source,body) VALUES(?,?,?,?,0,'studio-local',?,?,?)")
    .bind(args.day,args.day,args.topic,args.member,target,JSON.stringify(draft.source),'Written in Studio').run();
  assert.equal((await x.service({action:'remind'})).sent,true);
  assert.equal((await x.act('view')).row.body,'Written in Studio');
  assert.equal((await x.service({action:'remind'})).sent,false);
  assert.equal((await x.service(draft)).code,409);
});

test('Cloudflare publishing saves live drafts without sending an early email',async t=>{
  const x=setup(t);
  const result=await x.service({...draft,silent:true});
  assert.equal(result.saved,true);
  assert.equal(result.sent,false);
  assert.equal(x.email(),undefined);
  assert.equal((await x.service({action:'remind',silent:true})).reserved,true);
  assert.equal(x.email(),undefined);
});

test('only an authenticated scheduler sends email, GET and view never approve',async t=>{
  const x=setup(t);
  assert.equal((await x.call(draft)).code,403);
  assert.equal((await x.service(draft)).sent,true);
  assert.equal((await x.service(draft)).code,409);
  const msg=x.email();
  assert.ok(!msg.html.includes('<script>'));
  for(const k of ['approve','edit','regenerate','reject']) assert.ok(msg.html.includes('/'+k));
  const page=await onRequest({env:x.env,request:new Request(endpoint)});
  assert.equal(page.status,200);
  assert.equal((await x.act('view')).row.state,'pending');
  x.time(target);
  assert.equal((await x.service({action:'claim'})).approved,false);
  assert.equal((await x.act('approve',1)).code,410);
});
test('save invalidates approval, stale links fail, only exact approved text can be claimed once',async t=>{
  const x=setup(t);
  await x.service(draft);
  const edited='My final edited copy.\n\nApproved ✅';
  assert.equal((await x.act('approve',1)).row.state,'approved');
  assert.equal((await x.act('edit',2,edited)).row.state,'pending');
  assert.equal((await x.act('approve',1)).code,409);
  assert.equal((await x.act('approve',3)).row.body,edited);
  assert.equal((await x.service({action:'claim'})).code,409);
  x.time(target);
  assert.equal((await x.service({action:'claim',member:'wrong'})).approved,false);
  const claims=await Promise.all([x.service({action:'claim'}),x.service({action:'claim'})]);
  assert.deepEqual(claims.filter(c=>c.approved).map(c=>c.body),[edited]);
  assert.equal((await x.service({action:'published',version:4})).ok,true);
  assert.equal((await x.service({action:'history'})).history.length,1);
  x.time(target+60000);
  assert.equal((await x.service({action:'claim'})).code,409);
});
for(const mode of ['reject','regenerate','failed generation','test','edit']){
  test(mode+' never authorizes a live post',async t=>{
    const x=setup(t);
    await x.service({...draft,test:mode==='test'});
    await x.act('approve',1);
    if(mode==='reject'){
      assert.equal((await x.act('reject',2)).row.state,'rejected');
      assert.equal((await x.act('approve',3)).code,409);
    }
    if(mode==='edit')await x.act('edit',2,'Replacement');
    if(mode==='regenerate'||mode==='failed generation'){
      if(mode==='failed generation')x.env.AI.run=async()=>{throw Error()};
      const r=await x.act('regenerate',2);
      assert.equal(r.row.state,'pending');
      assert.equal(r.code,mode==='regenerate'?200:422);
    }
    x.time(target);
    assert.equal((await x.service({action:'claim'})).approved,false);
  });
}
test('custom dates deliver only the exact image approved through the review page',async t=>{
  const x=setup(t), day='2026-12-29', topic='custom', deadline=target+86400000;
  x.time(deadline-3000000);
  await x.env.REVIEW_DB.prepare("INSERT INTO reviews(id,day,topic,member,test,token_hash,deadline,source,body) VALUES(?,?,?,?,0,'studio-local',?,?,?)")
    .bind('custom-id',day,'knowledge',args.member,deadline,JSON.stringify({...draft.source,postType:'project'}),'Custom').run();
  assert.equal((await x.service({action:'remind',day,topic})).sent,true);
  assert.match(x.email().html,/Project showcase/);
  assert.match(x.email().text,/Project showcase/);
  assert.equal((await x.act('view')).row.topic,'project');
  const visual=btoa('\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x04\xb0\x00\x00\x02\xf8'+'x'.repeat(210)+'\x00\x00\x00\x00IEND\xaeB\x60\x82');
  const approval={token:x.token(),action:'approve',version:1};
  assert.equal((await x.call(approval)).code,400);
  assert.equal((await x.call({...approval,visual})).row.visual,visual);
  x.time(deadline);
  assert.equal((await x.service({action:'claim',day,topic})).approved,false);
  assert.equal((await x.service({action:'claim',day,topic,withMedia:true})).visual,visual);
  assert.equal((await x.service({action:'published',day,topic,version:2})).ok,true);
});
test('expired tests and previews keep a topic reserved across all future runs',async t=>{
  const x=setup(t);
  assert.equal((await x.service({...draft,test:true})).sent,true);
  await x.env.REVIEW_DB.prepare('DELETE FROM reviews WHERE test=1').run();
  assert.equal((await x.service(draft)).code,409);
  const item={action:'record-preview',title:'Fresh concept',url:'https://example.org/preview'};
  assert.equal((await x.service(item)).saved,true);
  assert.equal((await x.service({...item,url:'https://example.org/other'})).saved,false);
  assert.equal((await x.service({action:'history'})).history.length,2);
});
