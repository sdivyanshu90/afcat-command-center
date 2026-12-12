import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import worker from '../dist/server/index.js';
import { createWorkerStore } from '../sites-runtime/store.mjs';

const migrations=JSON.parse(readFileSync(new URL('../drizzle/meta/_journal.json',import.meta.url),'utf8')).entries;
function migrate(sql,entries){
  for(const {tag} of entries) {
    const file=readFileSync(new URL('../drizzle/'+tag+'.sql',import.meta.url),'utf8');
    for (const statement of file.split('--> statement-breakpoint')) sql.exec(statement);
  }
}
function d1Fixture({through=migrations.length,readDelay=0}={}){
  const sql=new DatabaseSync(':memory:');
  sql.exec('PRAGMA foreign_keys=ON');
  migrate(sql,migrations.slice(0,through));
  const d1={
    withSession(){return this;},
    prepare(query){
      const statement=sql.prepare(query);
      function bind(...params){
        const delay=()=>new Promise(resolve=>setTimeout(resolve,readDelay));
        return {bind,
          first:async()=>{if(readDelay)await delay();return statement.get(...params)??null;},
          all:async()=>{if(readDelay)await delay();return {results:statement.all(...params)};},
          commit:()=>statement.columns().length?{results:statement.all(...params)}:statement.run(...params)};
      }
      return bind();
    },
    async batch(statements){
      sql.exec('BEGIN');
      try{const result=statements.map(statement=>statement.commit());sql.exec('COMMIT');return result;}
      catch(error){sql.exec('ROLLBACK');throw error;}
    }
  };
  return {sql,d1};
}
const origin='https://afcat.test';
function request(action,payload={},token='',requestOrigin=origin){
  return new Request(origin+'/api/'+action,{method:'POST',headers:{Origin:requestOrigin,'Content-Type':'application/json',Cookie:'afcat_sid='+token},body:JSON.stringify(payload)});
}

test('Node public output contains only the browser entry point and assets',()=>{
  const root=new URL('../dist/client/',import.meta.url);
  assert.deepEqual(readdirSync(root).sort(),['assets','dm-sans-license.txt','index.html','wing.svg']);
  for(const asset of readdirSync(new URL('assets/',root)))assert.match(asset,/^(?:index-[\w-]+\.(js|css)|dm-sans-[\w-]+\.woff2|(?:summit(?:-night)?(?:-mobile)?|study-marks|desk-marks)-[\w-]+\.webp)$/);
});

test('the Site serves the four responsive panoramas and both illustration sheets',async()=>{
  const root=new URL('../dist/client/assets/',import.meta.url);
  const art=readdirSync(root).filter(file=>file.endsWith('.webp'));
  assert.equal(art.length,6);
  for(const path of art){
    const res=await worker.fetch(new Request(origin+'/assets/'+path),{});
    assert.equal(res.headers.get('Content-Type'),'image/webp');
    assert.match(res.headers.get('Cache-Control'),/immutable/);
    const bytes=Buffer.from(await res.arrayBuffer());
    assert.equal(bytes.toString('ascii',0,4),'RIFF');
    assert.equal(bytes.toString('ascii',8,12),'WEBP');
    assert.deepEqual(bytes,readFileSync(new URL(path,root)));
  }
});

test('the Site serves local type, its license and the navigation mark',async()=>{
  const root=new URL('../dist/client/assets/',import.meta.url);
  const fonts=readdirSync(root).filter(file=>file.endsWith('.woff2'));
  assert.ok(fonts.length);
  for(const font of fonts){
    const res=await worker.fetch(new Request(origin+'/assets/'+font),{});
    assert.equal(res.headers.get('Content-Type'),'font/woff2');
    assert.deepEqual(Buffer.from(await res.arrayBuffer()),readFileSync(new URL(font,root)));
  }
  assert.match(await (await worker.fetch(new Request(origin+'/dm-sans-license.txt'),{})).text(),/Open Font License/);
  assert.equal((await worker.fetch(new Request(origin+'/wing.svg'),{})).headers.get('Content-Type'),'image/svg+xml');
});

test('the embedded browser entry matches the build and contains one React runtime',async()=>{
  const html=await (await worker.fetch(new Request(origin),{})).text();
  const path=html.match(/<script[^>]*src="(\/assets\/index-[\w-]+\.js)"/)?.[1];
  assert.ok(path,'The Worker must serve the browser entry.');
  const response=await worker.fetch(new Request(origin+path),{});
  assert.equal(response.status,200);
  const js=await response.text();
  assert.equal(js,readFileSync(new URL('../dist/client'+path,import.meta.url),'utf8'));
  // React 18 preserves this license banner for each bundled runtime. A
  // second copy breaks hook dispatch even though the Worker API still boots.
  assert.equal(js.match(/\* react\.production\.min\.js\b/g)?.length,1,
    'Expected one React 18 runtime in the Worker browser entry.');
});

test('Worker boots a fresh database, loads all practice packs and preserves assessment invariants',async t=>{
  const {sql,d1}=d1Fixture();
  t.after(()=>sql.close());
  const env={DB:d1,APP_ORIGIN:origin};
  assert.equal((await worker.fetch(new Request(origin),env)).status,200);
  assert.equal((await worker.fetch(request('dashboard',{},'','https://other.test'),env)).status,403);
  let response;
  for(let i=0;i<20;i++){
    response=await worker.fetch(request('dashboard'),env);
    if(response.status!==503) break;
  }
  assert.equal(response.status,200);
  const data=await response.json();
  assert.equal(data.count,17083);
  assert.equal(data.research.affairs.length,20);
  assert.equal(data.research.analysis.officialItems,200);
  assert.equal(new Set(data.research.papers.filter(paper=>paper.year).map(paper=>paper.year+':'+paper.cycle)).size,32);
  for(const subject of ['ga','en','num','rea']){
    assert.ok(data.inventory.filter(row=>row.subject===subject).reduce((sum,row)=>sum+row.count,0)>4000);
  }
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM question_versions').get().n,17083);
  assert.equal((await worker.fetch(new Request(origin+'/data/awareness.json'),env)).status,404);
  let time=Date.now();
  const store=()=>createWorkerStore(d1,{clock:()=>time});
  const guest=await worker.fetch(request('guest'),env);
  assert.equal(guest.status,200);
  let token=guest.headers.get('Set-Cookie').match(/afcat_sid=([^;]+)/)[1];
  const call=(action,payload)=>store().api(action,payload,token);
  const card={key:data.cards.newsKeys[0],recalled:true};
  const ratings=await Promise.all(Array.from({length:3},()=>call('card',card)));
  assert.ok(ratings.every(r=>r.stage===1));
  assert.equal((await call('dashboard')).cards.progress.length,1);
  await assert.rejects(call('card',{key:'news|missing',recalled:false}),/unavailable/);
  await assert.rejects(call('card',{...card,recalled:false}),/already scheduled/);
  const practice=await call('start',{subject:'ga',topic:'Indian Polity',count:5});
  const signup=await call('signup',{name:'Asha',email:'asha@example.test',password:'example test password'});
  assert.equal(signup.value.ok,true);
  token=signup.cookie;
  assert.equal((await call('session',{id:practice.id})).id,practice.id);
  const mock=await call('start',{mode:'mock'});
  assert.equal(mock.questions.length,100);
  assert.ok(mock.questions.every(q=>q.answer===undefined));
  await Promise.all([call('answer',{id:mock.id,index:0,kind:'select',value:0}),call('answer',{id:mock.id,index:1,kind:'select',value:1})]);
  assert.equal((await call('session',{id:mock.id})).questions[1].selected,1);
  time=mock.deadline+10;
  const attempts=await Promise.all([call('answer',{id:mock.id,kind:'submit'}),call('answer',{id:mock.id,kind:'submit'}),call('answer',{id:mock.id,index:2,kind:'select',value:2})]);
  const finished=attempts[0];
  assert.equal(finished.finished,mock.deadline);
  assert.equal(finished.questions[2].selected,null);
  assert.equal(finished.result.blank,98);
  assert.equal(finished.result.score,(finished.questions[0].answer===0?3:-1)+(finished.questions[1].answer===1?3:-1));
  assert.ok(attempts.every(attempt=>attempt.result.score===finished.result.score));
  assert.equal((await call('dashboard')).latest.id,mock.id);
  const mentor=await call('mentor',{id:mock.id,index:0,intent:'explain',enhance:false});
  assert.ok(mentor.text.includes(finished.questions[0].options[finished.questions[0].answer]));
  const suggestion=await call('mentor',{id:mock.id,index:0,intent:'next'});
  assert.equal(suggestion.drill.topic,finished.questions[0].topic);
  assert.equal(suggestion.ai,false);
  await assert.rejects(call('inventory'),/Editorial access/);
  const adminStore=()=>createWorkerStore(d1,{clock:()=>time,adminPassword:'administration test secret'});
  const admin=(await adminStore().api('login',{email:'admin@afcat.local',password:'administration test secret'})).cookie;
  const {checkUnseenGroups}=await import('./study-workflows.mjs');
  const tagged=(await store().api('guest')).cookie,other=(await store().api('guest')).cookie;
  const find=sql.prepare('SELECT body FROM question_versions WHERE question_id=? AND version=?');
  await checkUnseenGroups({call:(name,input)=>store().api(name,input,tagged),another:(name,input)=>store().api(name,input,other),
    lookup:q=>JSON.parse(find.get(q.id,q.version).body)});
  const imported=await adminStore().api('import',{entries:Array.from({length:500},(_,i)=>({
    subject:'num',topic:'Averages and Percentages',subtopic:'Fixture',prompt:'Editorial test fixture row '+i,
    options:['One','Two','Three','Four'],answer:0,explanation:'Fixture explanation for deployment testing.',difficulty:'Easy',source:'https://example.test/fixture'
  }))},admin);
  assert.equal(imported.imported,500);
  assert.equal((await adminStore().api('inventory',{state:'draft'},admin)).count,500);
  const editorCall=(action,body)=>adminStore().api(action,body,admin);
  const ids=sql.prepare("SELECT id FROM questions WHERE state='draft' ORDER BY id").all().map(r=>r.id);
  assert.equal(ids.length,500);
  await assert.rejects(editorCall('transition',{id:ids[0],state:'validated',
    expected:[{id:ids[0],version:2,state:'draft'}]}),/current version/);
  let old='draft';
  for(const state of ['validated','review','verified','published']){
    const result=await editorCall('transition',{ids,state,notes:'Batch fixtures reviewed for the worker test.',
      expected:ids.map(id=>({id,version:1,state:old}))});
    assert.equal(result.updated,500);old=state;
  }
  assert.equal((await call('dashboard')).count,17583);
  assert.equal((await editorCall('generate',{topic:'Personalities',count:12})).imported,12);
  await assert.rejects(editorCall('generate',{topic:'Personalities',count:1}),/Only 0 unused/);
  assert.equal((await call('dashboard')).count,17583);
  // Keep the following selection checks on the shipped inventory.
  await editorCall('transition',{ids,state:'unpublished'});
  assert.equal((await call('dashboard')).count,17083);
  const {checkStudyWorkflows,checkAutosave,checkTimeAndOrder,checkPlanning,checkRetries}=await import('./study-workflows.mjs');
  const learner=(await store().api('guest')).cookie;
  await checkPlanning({call:(a,b)=>store().api(a,b,learner),advance:ms=>{time+=ms;},lookup:item=>{
    const q=JSON.parse(sql.prepare('SELECT body FROM question_versions WHERE question_id=? AND version=?').get(item.id,item.version).body);
    return q.options[q.answer];
  }});
  await checkRetries({call,another:(a,b)=>store().api(a,b,learner),advance:ms=>{time+=ms;}});
  const timing=(await store().api('guest')).cookie;
  await checkTimeAndOrder({call:(a,b)=>store().api(a,b,timing),advance:ms=>{time+=ms;}});
  const student=(await store().api('guest')).cookie;
  await checkAutosave({call,advance:ms=>{time+=ms;}});
  await checkStudyWorkflows({
    call:(action,body)=>store().api(action,body,student),
    editor:(action,body)=>adminStore().api(action,body,admin),
    advance:ms=>{time+=ms;}
  });
});

test('Sites catalogue upgrade keeps the deployed chunks and in-progress attempts', {
  skip: !process.env.AFCAT_BASELINE_SITE_WORKER
}, async t=>{
  const {sql,d1}=d1Fixture({through:2});
  t.after(()=>sql.close());
  const {default:baseline}=await import(process.env.AFCAT_BASELINE_SITE_WORKER);
  const env={DB:d1,APP_ORIGIN:origin};
  async function ready(runtime, token='') {
    for(let attempt=0;attempt<20;attempt++){
      const response=await runtime.fetch(request('dashboard',{},token),env);
      const info=await response.json();
      if(response.ok) return info;
      assert.equal(info.code,'initializing');
    }
    assert.fail('Catalogue did not finish installing');
  }
  const priorCount=(await ready(baseline)).count;
  assert.ok([9570,17083].includes(priorCount));
  const guest=await baseline.fetch(request('guest'),env);
  const token=guest.headers.get('Set-Cookie').match(/afcat_sid=([^;]+)/)[1];
  const started=await (await baseline.fetch(request('start',{mode:'mock'},token),env)).json();
  assert.equal(started.questions.length,100);
  const saved=await baseline.fetch(request('answer',{id:started.id,index:0,kind:'select',value:1},token),env);
  assert.equal(saved.status,200);
  const oldChunks=sql.prepare('SELECT id FROM catalog_chunks ORDER BY id').all().map(row=>row.id);
  assert.equal(oldChunks.length,priorCount===9570?22:39);
  migrate(sql,migrations.slice(2));

  const current=await ready(worker,token);
  assert.equal(current.count,17083);
  assert.equal(current.research.affairs.length,20);
  assert.equal((await ready(worker,token)).research.affairs.length,20);
  assert.equal(sql.prepare('SELECT COUNT(DISTINCT body) AS n FROM affairs').get().n,20);
  const upgradedChunks=new Set(sql.prepare('SELECT id FROM catalog_chunks').all().map(row=>row.id));
  assert.equal(upgradedChunks.size,39);
  assert.ok(oldChunks.every(id=>upgradedChunks.has(id)));
  const restored=await (await worker.fetch(request('session',{id:started.id},token),env)).json();
  assert.equal(restored.deadline,started.deadline);
  assert.deepEqual(restored.questions.map(q=>[q.id,q.version,q.options]),started.questions.map(q=>[q.id,q.version,q.options]));
  assert.equal(restored.questions[0].selected,1);
  assert.equal(restored.questions[0].answer,undefined);
});

test('Eight learners save independently even when database reads overlap',async t=>{
  const {sql,d1}=d1Fixture({readDelay:1});
  t.after(()=>sql.close());
  for(let i=0;i<20;i++){
    const response=await worker.fetch(request('dashboard'),{DB:d1});
    if(response.status!==503){assert.equal(response.status,200);break;}
  }
  const call=(action,args,token)=>createWorkerStore(d1).api(action,args,token);
  const sharedBefore=sql.prepare('SELECT revision FROM worker_revision WHERE id=1').get().revision;
  const learners=await Promise.all(Array.from({length:8},async()=>{
    const token=(await call('guest')).cookie;
    const {id}=await call('start',{subject:'ga',topic:'Indian Polity',count:2},token);
    return {token,id};
  }));
  await Promise.all(learners.map(async(learner,i)=>{
    const signup=await call('signup',{email:'student-'+i+'@example.test',password:'student test passphrase'},learner.token);
    learner.token=signup.cookie;
  }));
  for (let round=0;round<3;round++){
    const saved=await Promise.all(learners.map(({token,id},i)=>call('answer',
      {id,index:0,kind:'select',value:(i+round)%4},token)));
    saved.forEach((session,i)=>assert.equal(session.questions[0].selected,(i+round)%4));
  }
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM session_items WHERE selected IS NOT NULL').get().n,8);
  assert.equal(sql.prepare('SELECT revision FROM worker_revision WHERE id=1').get().revision,sharedBefore);
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM learner_revisions').get().n,8);
  const duplicates=await Promise.allSettled([0,1].map(()=>call('signup',{
    email:'same@example.test',password:'student test passphrase'
  })));
  assert.deepEqual(duplicates.map(r=>r.status==='fulfilled'?200:r.reason.status).sort(),[200,409]);
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM users').get().n,9);
});
