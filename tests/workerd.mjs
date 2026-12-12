// Optional integration check against workerd and Miniflare D1. Run after build:sites.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { randomUUID } from 'node:crypto';

const {Miniflare}=createRequire(import.meta.url)('miniflare');
const config={
  modules:true,scriptPath:resolve('dist/server/index.js'),host:'127.0.0.1',port:0,
  d1Databases:{DB:'afcat-local-only'},compatibilityDate:'2026-05-01',
  bindings:{AFCAT_ADMIN_PASSWORD:randomUUID()}
};
const worker=new Miniflare(config);
try {
  const base=(await worker.ready).origin;
  const db=await worker.getD1Database('DB');
  const files=JSON.parse(readFileSync('drizzle/meta/_journal.json','utf8')).entries;
  for(const {tag} of files) {
    const sql=readFileSync('drizzle/'+tag+'.sql','utf8');
    for(const statement of sql.split('--> statement-breakpoint')){
      if(statement.trim())await db.prepare(statement).run();
    }
  }
  console.log('Applied '+files.length+' migrations on Miniflare D1.');
  const post=(action,body={},cookie='')=>worker.dispatchFetch(base+'/api/'+action,{
    method:'POST',headers:{origin:base,'Content-Type':'application/json',cookie},body:JSON.stringify(body)
  });
  const ok=async response=>{
    const data=await response.json();
    assert.equal(response.status,200,data.error);
    return data;
  };
  let dashboard;
  for(let attempt=0;attempt<20;attempt++){
    const response=await post('dashboard');
    if(response.status!==503){dashboard=await ok(response);break;}
    assert.equal((await response.json()).code,'initializing');
  }
  assert.equal(dashboard?.count,17083);
  assert.equal(dashboard.research.affairs.length,20);
  assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM catalog_chunks').first()).n,39);
  console.log('Seed verified. '+dashboard.count+' practice questions and '+dashboard.research.affairs.length+' notes.');
  const learner=async()=>{
    const response=await post('guest');
    const cookie=response.headers.get('Set-Cookie')?.split(';')[0];
    await ok(response);
    assert.ok(cookie);
    return async(name,input)=>ok(await post(name,input,cookie));
  };
  const calls=await Promise.all(Array.from({length:4},learner));
  const answers=await Promise.all(calls.map(async(call,i)=>{
    const session=await call('start',{mode:'mock',mockMix:i%2?'varied':'broad'});
    assert.equal(new Set(session.questions.map(q=>q.id)).size,100);
    assert.equal(session.deadline-session.started,7200000);
    assert.ok(session.questions.every(q=>!Object.hasOwn(q,'answer')&&!Object.hasOwn(q,'explanation')));
    const data={id:session.id,index:0,compact:true};
    const saved=await call('answer',{...data,kind:'select',value:i});
    assert.equal(saved.patch.selected,i);
    const restored=await call('session',{id:session.id});
    assert.equal(restored.questions[0].selected,i);
    const done=await call('answer',{...data,kind:'submit'});
    assert.equal(done.result.score,done.questions[0].answer===i?3:-1);
    assert.equal(done.result.blank,99);
    assert.deepEqual((await call('answer',{...data,kind:'submit'})).result,done.result);
    return done.id;
  }));
  assert.equal(new Set(answers).size,4);
  const call=calls[0];
  const card={key:'num|Time and Work',recalled:true};
  const results=await Promise.all([call('card',card),call('card',card)]);
  assert.deepEqual(results[0],results[1]);
  const personal=await call('dashboard');
  assert.equal(personal.cards.progress.length,1);
  assert.equal(personal.latest.id,answers[0]);
  assert.equal((await calls[1]('dashboard')).cards.progress.length,0);
  const unique={subject:'num',filter:'unseenGroup'};
  assert.ok((await call('count',unique)).count>=191);
  assert.equal((await call('start',{...unique,count:50})).questions.length,50);
  console.log('Concurrent mocks, saved answers, grades, personal cards and practice selection passed.');
  const mock=await call('start',{mode:'mock'});
  const answer=(kind,index,value)=>call('answer',{id:mock.id,kind,index,value,compact:true});
  let payload=0;
  for(let index=0;index<100;index++){
    if(index)payload+=Buffer.byteLength(JSON.stringify(await answer('visit',index)));
    const selected=await answer('select',index,index%4);
    assert.equal(selected.patch.selected,index%4);
    assert.ok(!Object.hasOwn(selected.patch,'answer'));
    payload+=Buffer.byteLength(JSON.stringify(selected));
    if(index===49){
      const restored=await call('session',{id:mock.id});
      assert.equal(restored.position,index);
      assert.ok(restored.questions.every((q,i)=>q.selected===(i<=index?i%4:null)));
    }
  }
  assert.ok(payload<75000);
  const review=await answer('submit',99);
  const correct=review.questions.filter((q,i)=>q.answer===i%4).length;
  assert.equal(review.result.correct,correct);
  assert.equal(review.result.incorrect,100-correct);
  assert.equal(review.result.blank,0);
  assert.equal(review.result.score,4*correct-100);
  assert.equal((await call('dashboard')).latest.id,mock.id);
  const due=await call('start',{mode:'timed',count:1});
  // An expired deadline in this disposable database simulates reconnecting late.
  await db.prepare('UPDATE sessions SET deadline=? WHERE id=?').bind(due.started,due.id).run();
  const closed=await call('answer',{id:due.id,kind:'select',index:0,value:0});
  assert.equal(closed.finished,due.started);
  assert.equal(closed.result.blank,1);
  assert.equal(closed.result.score,0);
  console.log('Scored 100 answers, restored midway and verified expiry. '+payload+' bytes for 199 autosave responses.');
  if(process.argv.includes('--browser')) {
    const run=await promisify(execFile)('python3',['tests/browser.py'],{env:{...process.env,AFCAT_TEST_URL:base},timeout:180000});
    console.log(run.stdout.trim());
  }
} finally {
  await worker.dispose();
}
