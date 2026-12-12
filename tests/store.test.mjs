import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createStore } from '../server/store.mjs';

const day=86_400_000;
const timestamp=Date.parse('2026-11-22T10:00:00Z');
const password='editor test secret phrase';
function fixture(t, filename=':memory:'){
  let now=timestamp;
  const store=createStore(filename,{clock:()=>now,adminPassword:password,installPacks:false});
  t.after(()=>store.close());
  let token=store.api('guest').cookie;
  return {store,advance:ms=>{now+=ms;},use:(name,body={})=>store.api(name,body,token),token:()=>token,
    signup:()=>{token=store.api('signup',{email:'student@example.test',password:'student test secret',name:'Asha'},token).cookie;},
    editor:()=>{const editor=store.api('login',{email:'admin@afcat.local',password}).cookie;return (name,body={})=>store.api(name,body,editor);}};
}

test('verified format, both historical cycles and real inventory',t=>{
  const {use}=fixture(t);
  const d=use('dashboard');
  assert.equal(d.blueprint.duration,120);
  assert.equal(d.blueprint.count,100);
  assert.equal(d.count,117);
  assert.equal(d.research.papers.filter(x=>x.type==='OFFICIAL_MODEL').length,2);
  assert.equal(new Set(d.research.papers.filter(x=>x.year).map(x=>x.year+':'+x.cycle)).size,32);
  assert.equal(d.historical.length,0);
  assert.equal(use('count',{subject:'ga',topic:'Indian Polity'}).count,22);
  assert.throws(()=>use('start',{subject:'ga',topic:'Indian Polity',count:23}),/22 eligible/);
});
test('signup preserves guest progress, onboarding drives GK plan, Polity practice checks and scores',async t=>{
  const {use,signup,advance,store}=fixture(t);
  const begun=use('start',{subject:'ga',topic:'Indian Polity',count:20});
  assert.equal(new Set(begun.questions.map(q=>q.id)).size,20);
  assert.equal(begun.questions[0].answer,undefined);
  signup();
  const profile=use('dashboard').profile;
  use('profile',{...profile,priority:'ga',scope:'priority',minutes:180});
  const plan=use('dashboard').tasks;
  assert.deepEqual(plan.map(x=>x.minutes),[60,45,30,30,15]);
  assert.equal(plan[0].topic,'Indian Polity');
  use('task',{id:'core',done:true});
  assert.equal(use('dashboard').tasks[0].done,true);
  assert.throws(()=>store.api('session',{id:begun.id},store.api('guest').cookie),/Session not found/);
  const submit=(index,kind,value)=>use('answer',{id:begun.id,index,kind,value});
  advance(5000);
  submit(0,'select',0);
  const first=submit(0,'check').questions[0];
  assert.match(first.explanation,/./);
  assert.equal(submit(0,'select',1).questions[0].selected,0);
  assert.equal(submit(0,'bookmark',true).questions[0].bookmarked,true);
  submit(1,'visit');
  advance(10000);
  submit(1,'select',0);
  const second=submit(1,'check').questions[1];
  const finished=submit(1,'submit');
  const correct=[first,second].filter(q=>q.answer===0).length;
  assert.equal(finished.result.score,4*correct-2);
  assert.equal(finished.result.blank,18);
  assert.equal(finished.result.seconds,15);
  assert.deepEqual(submit(1,'submit').result,finished.result);
  assert.equal(use('dashboard').totals.correct,correct);
  assert.equal(use('count',{filter:'bookmarked'}).count,1);
  const mentor=await use('mentor',{id:begun.id,index:0,intent:'explain'});
  assert.equal(mentor.ai,false);
  assert.ok(mentor.text.includes(first.options[first.answer]));
});
test('a first-time user can create an account without a guest cookie',t=>{
  const {store}=fixture(t);
  assert.throws(()=>store.api('signup',{email:'admin@afcat.local',password:'a student passphrase'}),/different email/);
  const session=store.api('signup',{email:'new@example.test',password:'new student secret',name:'First-time student'});
  assert.equal(store.api('dashboard',{},session.cookie).profile.name,'First-time student');
});
test('mock persists through reopen, hides keys, and expiry is server-authoritative', async t=>{
  const filename=join(mkdtempSync(join(tmpdir(),'afcat-test-')),'database.sqlite');
  const {use,token}=fixture(t,filename);
  const mock=use('start',{mode:'mock'});
  assert.equal(mock.questions.length,100);
  assert.equal(new Set(mock.questions.map(q=>q.id)).size,100);
  assert.equal(mock.deadline-timestamp,120*60_000);
  assert.ok(mock.questions.every(q=>!('answer' in q)&&!('explanation' in q)));
  await assert.rejects(use('mentor',{id:mock.id,index:0,intent:'explain'}),/Complete this question/);
  use('answer',{id:mock.id,kind:'select',index:0,value:1});
  use('answer',{id:mock.id,kind:'mark',index:0,value:true});
  use('answer',{id:mock.id,kind:'visit',index:17});
  let now=timestamp+4000;
  const reopened=createStore(filename,{clock:()=>now,installPacks:false});
  t.after(()=>reopened.close());
  const resumed=reopened.api('session',{id:mock.id},token());
  assert.deepEqual(resumed.questions[0].options,mock.questions[0].options);
  assert.equal(resumed.position,17);
  assert.equal(resumed.questions[0].selected,1);
  assert.equal(resumed.questions[0].marked,true);
  assert.equal(resumed.deadline,mock.deadline);
  now=mock.deadline+1000;reopened.expire();
  const result=reopened.api('answer',{id:mock.id,kind:'select',index:17,value:0},token());
  assert.equal(result.finished,mock.deadline);
  assert.equal(result.questions[17].selected,null);
  assert.equal(result.result.blank,99);
  assert.equal(result.result.score,result.questions[0].answer===1?3:-1);
  assert.deepEqual(reopened.api('dashboard',{},token()).latest,{id:mock.id,score:result.result.score});
});

const sample={subject:'num',topic:'Averages and Percentages',subtopic:'Percentage Change',prompt:'Compute the final percentage on fixture example.',options:['20%','30%','40%','50%'],answer:1,explanation:'The result is 30 percent in this test fixture.',difficulty:'Easy',source:'https://example.com/facts'};
test('bulk import handles 500 rows, rejects duplicates and enforces review transitions',t=>{
  const {use,editor}=fixture(t),admin=editor();
  assert.throws(()=>use('import',{entries:[sample]}),/Editorial access/);
  const entries=Array.from({length:500},(_,i)=>({...sample,prompt:sample.prompt+' '+i}));
  const report=admin('import',{entries});
  assert.equal(report.imported,500);
  assert.equal(admin('import',{entries}).duplicates,500);
  assert.equal(use('dashboard').count,117);
  const ids=Array.from({length:17},(_,page)=>admin('inventory',{state:'draft',query:'fixture example',page}).records).flat().map(r=>r.id);
  assert.equal(ids.length,500);
  assert.throws(()=>admin('transition',{ids,state:'published'}),/cannot move/);
  for(const state of ['validated','review','verified','published']){
    const result=admin('transition',{ids,state,notes:'Verified fixtures for testing.'});
    assert.equal(result.updated,500);
  }
  assert.equal(use('dashboard').count,617);
  const record=admin('inventory',{query:ids[0]}).records[0];
  const old=use('start',{subject:'num',topic:'Averages and Percentages',count:100});
  const target=old.questions.find(q=>q.id.startsWith('numeric-'))??old.questions[0];
  const edit=admin('inventory',{query:target.id}).records.find(x=>x.id===target.id);
  assert.ok(record);
  assert.ok(edit);
  admin('edit',{id:edit.id,version:edit.version,entry:{...edit,explanation:'New draft explanation retained out of historical attempts.'}});
  const current=use('session',{id:old.id});
  assert.equal(current.questions.find(q=>q.id===target.id).version,edit.version);
  assert.equal(admin('inventory',{query:edit.id}).records.find(x=>x.id===edit.id).version,edit.version+1);
});
test('revision derives from wrong answers and recall updates the next date',t=>{
  const {use,advance}=fixture(t);
  const s=use('start',{subject:'ga',topic:'Indian Polity',count:1});
  const act=(kind,value,id=s.id)=>use('answer',{id,index:0,kind,value});
  act('select',0);
  const first=act('check');
  const target=first.questions[0].answer;
  if(target===0){
    assert.equal(act('submit').result.correct,1);
    // Use a fresh question rather than changing a locked response.
    const mock=use('start',{subject:'ga',topic:'Indian Polity',count:20});
    for(let i=0;i<20;i++)use('answer',{id:mock.id,index:i,kind:'select',value:0});
    assert.ok(use('answer',{id:mock.id,kind:'submit'}).result.incorrect>0);
  }else assert.equal(act('submit').result.incorrect,1);
  assert.equal(use('count',{mode:'revision'}).count,0);
  assert.ok(use('dashboard').weakest.length>0);
  advance(day);
  const before=use('count',{mode:'revision'}).count;
  assert.ok(before>0);
  const revision=use('start',{mode:'revision',count:1});
  act('select',0,revision.id);act('check',undefined,revision.id);act('submit',undefined,revision.id);
  assert.equal(use('count',{mode:'revision'}).count,before-1);
});
test('generation produces drafts and provenance gates historical practice',t=>{
  const {use,editor}=fixture(t),admin=editor();
  const draft=admin('generate',{count:3,topic:'Ratio and Proportion'});
  assert.ok(draft.imported>=1);
  assert.equal(use('dashboard').count,117);
  const historical={...sample,year:2020,cycle:'02',number:1,classification:'LICENSED_PREVIOUS_YEAR'};
  assert.equal(admin('import',{entries:[historical]}).imported,0);
  const approved=admin('edit',{entry:{...historical,permission:'Integration test publication permission.'}}).id;
  for(const state of ['validated','review','verified','published'])admin('transition',{id:approved,state,notes:'Test rights and answer verified.'});
  const [paper]=use('dashboard').historical;
  assert.equal(paper.count,1);
  assert.equal(use('start',{paper,count:1}).questions[0].classification,'LICENSED_PREVIOUS_YEAR');
  assert.equal(use('count',{mode:'mock'}).bySubject.num,22);
});

test('50,000-question capacity smoke test pages inventory and builds a filtered session',t=>{
  const directory=mkdtempSync(join(tmpdir(),'afcat-capacity-'));
  const filename=join(directory,'database.sqlite');
  const {use,editor}=fixture(t,filename);
  t.after(()=>rmSync(directory,{recursive:true,force:true}));
  const db=new DatabaseSync(filename);
  const base=JSON.stringify({...sample,classification:'ORIGINAL_AFCAT_STYLE',version:1,objective:'Capacity test objective.',style:'Fixture'});
  db.exec('BEGIN');
  db.prepare(`WITH RECURSIVE sequence(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM sequence WHERE i<50000)
    INSERT INTO questions
    SELECT 'capacity-'||i, 'capacity-'||i, 1, 'published', 'num', 'Averages and Percentages',
      'Percentage Change', 'Easy', 'ORIGINAL_AFCAT_STYLE',
      json_set(?, '$.id', 'capacity-'||i, '$.prompt', 'Capacity fixture '||i), ?
    FROM sequence`).run(base,timestamp);
  db.exec(`INSERT INTO question_versions
    SELECT id,version,body,changed FROM questions WHERE id LIKE 'capacity-%'; COMMIT;`);
  db.close();
  assert.ok(use('count',{subject:'num',topic:'Averages and Percentages',difficulty:'Easy'}).count>=50000);
  const session=use('start',{mode:'learn',subject:'num',topic:'Averages and Percentages',count:100});
  assert.equal(new Set(session.questions.map(q=>q.id)).size,100);
  const inventory=editor()('inventory',{query:'Capacity fixture',page:100});
  assert.equal(inventory.count,50000);
  assert.equal(inventory.records.length,30);
});

test('expanded packs preserve existing attempts, cover all topics, and seed each subject once',async t=>{
  const directory=mkdtempSync(join(tmpdir(),'afcat-expansion-'));
  const filename=join(directory,'database.sqlite');
  t.after(()=>rmSync(directory,{recursive:true,force:true}));
  const baseline=createStore(filename,{clock:()=>timestamp,installPacks:false});
  const token=baseline.api('guest').cookie;
  const previous=baseline.api('start',{subject:'ga',topic:'Indian Polity',count:3},token);
  baseline.api('answer',{id:previous.id,index:0,kind:'select',value:2},token);
  const previousResult=baseline.api('answer',{id:previous.id,index:0,kind:'submit'},token);
  baseline.close();

  const db=createStore(filename,{clock:()=>timestamp});
  const call=(action,input={})=>db.api(action,input,token);
  const d=call('dashboard');
  assert.deepEqual(call('session',{id:previous.id}),previousResult);
  for(const subject of Object.keys(d.subjects)) {
    const subjectCount=call('count',{subject}).count;
    assert.ok(subjectCount>4000,subject+' has '+subjectCount+' published questions');
    for(const [topic,,,priority] of d.taxonomy[subject]) {
      if(priority!=='supporting') assert.ok(call('count',{subject,topic}).count>=5,'Thin topic: '+topic);
    }
  }
  const {checkUnseenGroups}=await import('./study-workflows.mjs');
  const tagged=db.api('guest').cookie,other=db.api('guest').cookie;
  const reader=new DatabaseSync(filename,{readOnly:true});
  try{
    const find=reader.prepare('SELECT body FROM question_versions WHERE question_id=? AND version=?');
    await checkUnseenGroups({call:(name,input)=>db.api(name,input,tagged),another:(name,input)=>db.api(name,input,other),
      lookup:q=>JSON.parse(find.get(q.id,q.version).body)});
  } finally{reader.close();}
  const mock=call('start',{mode:'mock'});
  const mockTopics=new Set(mock.questions.map(q=>q.subject+'|'+q.topic));
  assert.ok(mockTopics.size>=40,'Full mock should sample broadly');
  const varied=call('start',{mode:'mock',mockMix:'varied'});
  assert.equal(new Set([...mock.questions,...varied.questions].map(q=>q.id)).size,200);
  for(const [subject,count] of Object.entries(d.blueprint.split)){
    assert.equal(varied.questions.filter(q=>q.subject===subject).length,count);
  }
  assert.equal(varied.deadline-varied.started,7200000);
  assert.ok(mock.questions.every(q=>q.answer===undefined&&q.source===undefined&&q.family===undefined));
  const pattern=call('patterns',{subject:'num',topic:'Time and Work'}).find(row=>row.count>=5);
  assert.ok(pattern);
  const filters={subject:'num',topic:'Time and Work',family:pattern.family,filter:'new'};
  const drill=call('start',{...filters,count:5});
  call('answer',{id:drill.id,index:0,kind:'select',value:0});
  const reviewed=call('answer',{id:drill.id,index:0,kind:'check'});
  assert.equal(reviewed.questions[0].family,pattern.family);
  assert.equal(call('count',filters).count,pattern.count-1);
  const completed=call('answer',{id:drill.id,kind:'submit'});
  assert.ok(completed.questions.every(q=>q.family===pattern.family));
  db.close();

  const reopened=createStore(filename,{clock:()=>timestamp});
  assert.equal(reopened.api('dashboard',{},token).count,d.count);
  reopened.close();
  const sqlite=new DatabaseSync(filename,{readOnly:true});
  assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM content_packs').get().n,8);
  sqlite.close();
});

test('diagnostic, active time, notebook and retained publication',async t=>{
  const {use,editor,advance}=fixture(t);
  const {checkStudyWorkflows}=await import('./study-workflows.mjs');
  await checkStudyWorkflows({call:use,editor:editor(),advance});
});

test('filter session history before pagination and keep older completed work discoverable',t=>{
  const {use,advance}=fixture(t);
  const mock=use('start',{mode:'mock'});
  use('answer',{id:mock.id,kind:'submit'});
  for(let i=0;i<51;i++){advance(100);use('start',{count:1});}
  assert.equal(use('history',{kind:'completed'}).rows[0].id,mock.id);
  assert.equal(use('history',{kind:'mock'}).rows[0].id,mock.id);
  assert.equal(use('history',{kind:'unfinished',page:2}).rows.length,11);
  assert.equal(use('dashboard').recentCompleted[0].id,mock.id);
});

test('compact autosaves, pinned restores and full reviews',async t=>{
  const {use,advance}=fixture(t);
  const {checkAutosave}=await import('./study-workflows.mjs');
  await checkAutosave({call:use,advance});
});

test('include skipped time in study duration and rank mocks by completion',async t=>{
  const directory=mkdtempSync(join(tmpdir(),'afcat-time-'));
  const filename=join(directory,'database.sqlite');
  t.after(()=>rmSync(directory,{recursive:true,force:true}));
  const {use,advance}=fixture(t,filename);
  const {checkTimeAndOrder}=await import('./study-workflows.mjs');
  await checkTimeAndOrder({call:use,advance});
  // Simulate saved, pre-upgrade results without the active-time field.
  const db=new DatabaseSync(filename);
  const rows=db.prepare('SELECT id,result FROM sessions').all();
  for(const row of rows){
    const original=JSON.stringify(JSON.parse(row.result),(key,value)=>key==='activeSeconds'?undefined:value);
    db.prepare('UPDATE sessions SET result=? WHERE id=?').run(original,row.id);
  }
  const legacy=use('dashboard');
  assert.equal(legacy.totals.seconds,63);
  const practice=use('session',{id:legacy.recentCompleted.find(s=>s.mode==='learn').id});
  assert.equal(practice.result.activeSeconds,60);
  assert.equal(practice.result.groups.subject.ga.activeSeconds,60);
  assert.equal(practice.result.seconds,8);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM sessions WHERE json_extract(result,'$.activeSeconds') IS NOT NULL").get().n,0);
  db.close();
});

test('daily identities, mastery, diagnostic coverage and drill credit',async t=>{
  const {use,advance,editor}=fixture(t);
  const admin=editor();
  const {checkPlanning}=await import('./study-workflows.mjs');
  await checkPlanning({call:use,advance,lookup:item=>{
    const record=admin('inventory',{query:item.id}).records.find(q=>q.id===item.id);
    return record.options[record.answer];
  }});
});

test('retries use a completed attempt and daily challenges reset on schedule',async t=>{
  const {store,use,advance}=fixture(t);
  const token=store.api('guest').cookie;
  const {checkRetries}=await import('./study-workflows.mjs');
  await checkRetries({call:use,another:(action,args)=>store.api(action,args,token),advance});
});

test('current affairs are dated, sourced, and installed once on old databases',async t=>{
  const {validateAffair}=await import('../shared/affairs.mjs');
  const folder=mkdtempSync(join(tmpdir(),'afcat-news-'));
  const file=join(folder,'old.sqlite');
  t.after(()=>rmSync(folder,{recursive:true,force:true}));
  const open=()=>createStore(file,{installPacks:false});
  const first=open();
  const notes=first.api('dashboard').research.affairs;
  assert.equal(notes.length,20);
  assert.equal(new Set(notes.map(n=>n.category)).size,6);
  for(const note of notes)assert.deepEqual(validateAffair(note,'2026-12-12'),note);
  assert.throws(()=>validateAffair({...notes[0],event:'2030-01-01'},'2026-12-12'),/Check the event/);
  first.close();
  const db=new DatabaseSync(file);
  db.exec("DELETE FROM affairs WHERE body->>'prompt' IS NOT NULL");
  assert.equal(db.prepare('SELECT COUNT(*) n FROM affairs').get().n,3);
  db.exec("UPDATE affairs SET id='older-'||id");
  db.close();
  for(let i=0;i<2;i++){
    const upgraded=open();
    assert.deepEqual(upgraded.api('dashboard').research.affairs,notes);
    upgraded.close();
  }
});

test('spaced cards are private, survive account creation and keep MCQ grades independent',t=>{
  const {store,use,signup,advance}=fixture(t);
  const key='en|Analogies';
  const before=use('dashboard');
  assert.equal(before.cards.newsKeys.length,before.research.affairs.length);
  assert.equal(before.cards.progress.length,0);
  assert.throws(()=>store.api('card',{key,recalled:true}),/guest/);
  assert.throws(()=>use('card',{key:'ga|Analogies',recalled:true}),/Unknown lesson/);
  assert.throws(()=>use('card',{key:'news|missing',recalled:false}),/unavailable/);
  const first=use('card',{key,recalled:true});
  assert.deepEqual(first,{key,stage:1,due:'2026-11-23',reviewed:'2026-11-22'});
  assert.deepEqual({...use('card',{key,recalled:true})},first);
  assert.throws(()=>use('card',{key,recalled:false}),/already scheduled/);
  signup();
  assert.deepEqual({...use('dashboard').cards.progress[0]},first);
  assert.equal(store.api('dashboard',{},store.api('guest').cookie).cards.progress.length,0);
  const newsKey=before.cards.newsKeys[0];
  assert.equal(use('card',{key:newsKey,recalled:false}).stage,0);
  // 18:30 UTC is the next calendar day in India.
  advance(8.5*3600000);
  const second=use('card',{key,recalled:true});
  assert.equal(second.due,'2026-11-26');
  assert.equal(second.stage,2);
  assert.match(use('dashboard').tasks.at(-1).objective,/0 MCQs and 1 cards? due/);
  assert.equal(use('card',{key:newsKey,recalled:true}).stage,1);
  assert.throws(()=>use('card',{key,recalled:false}),/scheduled/);
  advance(3*day);
  assert.equal(use('card',{key,recalled:false}).stage,0);
  const after=use('dashboard');
  assert.equal(after.cards.progress.length,2);
  assert.equal(after.due,0);
  assert.equal(after.coverage,0);
  assert.deepEqual(after.totals,before.totals);
});

test('mentor keeps the published answer separate, uses consent and falls back on provider failure',async t=>{
  const {tutor,mentorRequest}=await import('../shared/mentor.mjs');
  const {use}=fixture(t);
  const first=use('start',{subject:'ga',topic:'Indian Polity',count:2});
  const request=mentorRequest.parse({id:first.id,index:0,intent:'compare'});
  let calls=0,quota=0;
  const send=async (url,init)=>{
    calls++;
    assert.equal(url,'https://api.openai.com/v1/responses');
    const data=JSON.parse(init.body);
    assert.equal(data.store,false);
    assert.equal(data.input.includes(first.id),false);
    assert.equal(data.input.includes(first.questions[1].prompt),false);
    const item=JSON.parse(data.input);
    assert.equal(item.studentAnswer,first.questions[0].options[1]);
    assert.equal(item.correctAnswer,checked.questions[0].options[checked.questions[0].answer]);
    return Response.json({output:[{content:[{type:'output_text',text:'Tutor response'}]}]});
  };
  const options={request,session:first,aiKey:'test-key',aiModel:'fixture',quota:()=>{quota++;},send};
  await assert.rejects(tutor(options),/Complete this question/);
  use('answer',{id:first.id,kind:'select',index:0,value:1});
  const checked=use('answer',{id:first.id,kind:'check',index:0});
  options.session=checked;
  const local=await tutor(options);
  assert.equal(local.ai,false);
  assert.equal(calls,0);
  assert.equal(quota,0);
  const enhanced={...options,request:{...request,enhance:true}};
  const response=await tutor(enhanced);
  assert.equal(response.ai,true);
  assert.equal(response.text,'Tutor response');
  assert.equal(calls,1);
  assert.equal(quota,1);
  assert.deepEqual((await tutor({...enhanced,send:async()=>{throw Error('Offline');}})),{...local,unavailable:true});
  assert.deepEqual((await tutor({...enhanced,quota:()=>{throw Error('Quota exceeded');}})),{...local,unavailable:true});
  assert.equal(calls,1);
  assert.equal(use('session',{id:first.id}).questions[0].answer,checked.questions[0].answer);
  const recommended=await use('mentor',{id:first.id,index:0,intent:'next'});
  assert.match(recommended.text,/no completed attempts/);
  assert.equal(recommended.drill.mode,'learn');
  assert.equal(recommended.drill.topic,'Indian Polity');
  assert.equal(use('start',recommended.drill).questions.length,recommended.drill.count);
  const timed=await tutor({...enhanced,request:{...request,intent:'next',enhance:true},
    overview:()=>({topics:[{subject:'ga',topic:'Indian Polity',attempts:4,correct:3}],inventory:[{subject:'ga',topic:'Indian Polity',count:3}]})});
  assert.equal(timed.drill.mode,'timed');
  assert.equal(timed.drill.count,3);
  assert.equal(calls,1);
});

test('an editorial selection cannot silently approve a replacement draft',t=>{
  const {editor}=fixture(t),admin=editor();
  assert.equal(admin('import',{entries:[sample]}).imported,1);
  const [original]=admin('inventory',{state:'draft'}).records;
  const {id,version,state}=original;
  admin('edit',{id,version,entry:{...sample,explanation:'An amended worked answer needing review.'}});
  assert.throws(()=>admin('transition',{ids:[id],expected:[{id,version,state}],state:'validated'}),/current version/);
  assert.equal(admin('inventory',{state:'draft'}).records[0].version,2);
  const expected=[{id,version:2,state:'draft'}];
  assert.equal(admin('transition',{ids:[id],expected,state:'validated'}).updated,1);
  assert.throws(()=>admin('transition',{ids:[id],expected,state:'review'}),/current version/);
  assert.equal(admin('import',{entries:[{...sample,prompt:'An invalid chronology for a dated question.',verifiedOn:'2026-01-09',reviewBy:'2026-01-01'}]}).imported,0);
});

test('shared time rotates by IST weekday across all subjects while focused budgets stay intact',t=>{
  const {use,advance}=fixture(t);
  const {profile,outlook}=use('dashboard');
  assert.equal(outlook.length,7);
  assert.equal(outlook[0].day,'2026-11-22');
  assert.equal(outlook[0].core.topic,'Indian Polity');
  assert.equal(outlook[0].secondary.topic,'Defence');
  assert.ok(outlook.every(d=>d.core.subject==='ga' && d.secondary.subject==='ga'));
  use('profile',{...profile,minutes:101,scope:'all',confidence:{num:1,en:4,rea:2}});
  const {outlook:week}=use('dashboard');
  assert.deepEqual(week.map(d=>d.secondary.subject),['en','num','rea','en','num','rea','num']);
  assert.ok(week.every(d=>d.core.subject==='ga'&&d.mode==='learn'&&d.questions<=8));
  for(const [i,entry] of week.entries()){
    const d=use('dashboard');
    assert.equal(d.tasks.reduce((sum,task)=>sum+task.minutes,0),101);
    assert.equal(d.tasks[1].subject,entry.secondary.subject);
    assert.equal(d.outlook[0].day,entry.day);
    assert.equal(d.tasks[3].questions,d.outlook[0].questions);
    assert.equal(d.tasks[3].mode,d.outlook[0].mode);
    if(i===0){
      advance(8.5*3600000-1);
      assert.equal(use('dashboard').outlook[0].day,entry.day);
      advance(1);
    }else advance(day);
  }
  use('profile',{...profile,minutes:15,priority:'num',level:'Advanced'});
  const advanced=use('dashboard');
  assert.ok(advanced.outlook.every(d=>d.mode==='timed'&&d.questions===1&&d.secondary.subject==='num'));
  assert.equal(advanced.tasks[3].mode,'timed');
  assert.equal(advanced.tasks[0].mode,'learn');
  assert.equal(advanced.tasks.reduce((n,t)=>n+t.minutes,0),15);
});

test('study outlook respects the exam boundary and eases daily drills in the final week',t=>{
  const {use,advance}=fixture(t);
  const exam=Date.parse(use('dashboard').blueprint.date+'T00:00:00+05:30');
  advance(exam-timestamp-9*day);
  const sprint=use('dashboard');
  assert.equal(sprint.days,9);
  assert.equal(sprint.stage,'Mock Examination Training');
  assert.equal(sprint.tasks[3].mode,'timed');
  assert.equal(sprint.outlook[0].questions,14);
  assert.equal(sprint.outlook[2].questions,Math.min(5,use('count',sprint.outlook[2].core).count));
  assert.equal(sprint.outlook[2].mode,'learn');
  advance(7*day);
  const last=use('dashboard');
  assert.equal(last.stage,'Final Revision');
  assert.equal(last.tasks[3].questions,5);
  assert.deepEqual(last.outlook.map(d=>d.day),['2027-01-29','2027-01-30']);
  advance(2*day);
  assert.deepEqual(use('dashboard').outlook,[]);
});

test('review outlook scopes due items to the profile and counts each overdue item only once',t=>{
  const {use,advance,editor}=fixture(t);
  const {profile}=use('dashboard');
  use('card',{key:'num|Decimal Fractions',recalled:false});
  use('card',{key:'ga|Indian Polity',recalled:true});
  const s=use('start',{count:1,topic:'Indian Polity',subject:'ga'});
  const item=s.questions[0];
  const record=editor()('inventory',{query:item.id}).records.find(q=>q.id===item.id);
  const right=item.options.indexOf(record.options[record.answer]);
  assert.notEqual(right,-1);
  use('answer',{kind:'select',id:s.id,index:0,value:(right+1)%4});
  use('answer',{kind:'submit',id:s.id,index:0});
  const week=use('dashboard').outlook;
  assert.equal(week[1].mcqs,1);
  assert.equal(week[1].cards,1);
  use('profile',{...profile,scope:'all'});
  assert.equal(use('dashboard').outlook[1].cards,2);
  advance(2*day);
  const late=use('dashboard').outlook;
  assert.equal(late[0].mcqs,1);
  assert.equal(late[0].cards,2);
  assert.ok(late.slice(1).every(r=>r.mcqs===0 && r.cards===0));
  use('profile',{...profile,priority:'num'});
  const nums=use('dashboard').outlook;
  assert.equal(nums[0].cards,1);
  assert.equal(nums[0].mcqs,0);
});

test('review schedules include the final eligible day and skip earlier expiries',t=>{
  const {use,editor,advance}=fixture(t);
  const admin=editor();
  const {profile,tasks}=use('dashboard');
  use('task',{...tasks.at(-1),done:true});
  use('profile',{...profile,scope:'all'});
  assert.equal(use('dashboard').tasks.at(-1).done,false);
  const entries=['2026-11-22','2026-11-23'].map(reviewBy=>({...sample,reviewBy,subtopic:'Expiry fixture',prompt:sample.prompt+' '+reviewBy}));
  assert.equal(admin('import',{entries}).imported,2);
  const ids=admin('inventory',{state:'draft'}).records.map(q=>q.id);
  for(const state of ['validated','review','verified','published'])admin('transition',{ids,state,notes:'Fixture check.'});
  const s=use('start',{subtopic:'Expiry fixture',count:2});
  for(const [index,item] of s.questions.entries())use('answer',{id:s.id,kind:'select',index,value:item.options.indexOf(sample.options[0])});
  assert.equal(use('answer',{id:s.id,kind:'submit'}).result.incorrect,2);
  const d=use('dashboard');
  assert.equal(d.outlook[1].mcqs,1);
  assert.equal(d.recalls[0].scheduled,1);
  advance(day);
  assert.equal(use('dashboard').due,1);
  advance(day);
  assert.equal(use('dashboard').recalls.length,0);
});
