import assert from 'node:assert/strict';

// Both storage backends must apply the same rules to saved study records.
export async function checkStudyWorkflows({call,editor,advance}) {
  const begun=await call('start',{mode:'diagnostic'});
  assert.equal(begun.questions.length,20);
  for(const subject of ['ga','en','num','rea'])assert.equal(begun.questions.filter(q=>q.subject===subject).length,5);
  assert.ok(begun.questions.every(q=>q.answer===undefined));
  const submit=(kind,value)=>call('answer',{id:begun.id,index:0,kind,value});
  const first=begun.questions[0];
  const record=(await editor('inventory',{query:first.id})).records.find(q=>q.id===first.id);
  const wrong=(first.options.indexOf(record.options[record.answer])+1)%4;
  advance(12000);
  await submit('select',wrong);
  await call('activity',{id:begun.id,index:0,visible:false});
  advance(8*3600000);
  await call('activity',{id:begun.id,index:0,visible:true});
  advance(2*3600000); // An unclean disconnect can only add the idle allowance.
  const result=await submit('submit');
  assert.equal(result.result.seconds,72);
  assert.equal((await call('dashboard')).baseline,null);
  const entry=(await call('notebook',{})).rows.find(r=>r.id===first.id);
  assert.equal(entry.selected,first.options[wrong]);
  assert.equal(entry.correct,record.options[record.answer]);
  assert.ok(entry.due);
  await call('annotate',{questionId:first.id,reason:'Time pressure',note:'Recheck the units.'});
  assert.equal((await call('notebook',{reason:'Time pressure'})).rows[0].note,'Recheck the units.');
  const retry=await call('start',{reason:'Time pressure',filter:'incorrect',count:1});
  assert.equal(retry.questions[0].id,first.id);
  const right=retry.questions[0].options.indexOf(entry.correct);
  await call('answer',{id:retry.id,index:0,kind:'select',value:right});
  await call('answer',{id:retry.id,kind:'submit'});
  assert.equal((await call('notebook',{reason:'Time pressure'})).rows.length,0);

  const before=(await call('count',{})).count;
  const edit=version=>editor('edit',{id:first.id,version,entry:{...record,prompt:record.prompt+' Editorial draft '+version,explanation:'Revised explanation for this item, pending editorial verification.'}});
  await edit(record.version);
  assert.equal((await call('count',{})).count,before);
  const retained=(await call('dashboard')).recalls;
  assert.equal(retained.length,1);
  assert.equal(retained[0].topic,first.topic);
  assert.equal(retained[0].scheduled,1);
  assert.equal((await editor('inventory',{query:first.id})).records.find(q=>q.id===first.id).retained,record.version);
  const duplicate=await editor('import',{entries:[record]});
  assert.equal(duplicate.duplicates,1);
  await editor('withdraw',{id:first.id,version:record.version});
  assert.equal((await call('count',{})).count,before-1);
  assert.equal((await call('dashboard')).recalls.length,0);
  for(const state of ['validated','review','verified','published'])await editor('transition',{id:first.id,state,notes:'Checked the question and its answer.'});
  assert.equal((await call('count',{})).count,before);
  assert.deepEqual((await call('dashboard')).recalls,retained);
  await edit(record.version+1);
  assert.equal((await editor('inventory',{query:first.id})).records.find(q=>q.id===first.id).retained,record.version+1);
  assert.equal((await call('session',{id:begun.id})).questions[0].version,record.version);
}

// Exercise the same compact wire contract on the SQLite and D1 adapters.
export async function checkAutosave({call,advance}) {
  const mock=await call('start',{mode:'mock'});
  const save=(kind,index,value)=>call('answer',{id:mock.id,index,kind,value,compact:true});
  const responses=[];
  for(const [kind,index,value] of [['select',0,1],['mark',0,true],['check',0],['bookmark',0,true],['visit',1],['pause',1]]){
    const response=await save(kind,index,value);
    assert.equal(response.id,mock.id);
    assert.equal(response.index,index);
    assert.equal(response.patch.id,mock.questions[index].id);
    assert.ok(JSON.stringify(response).length<500);
    for(const privateField of ['answer','explanation','source','family','hint','options','prompt']) {
      assert.ok(!(privateField in response.patch));
    }
    responses.push(response);
  }
  assert.equal(responses[0].patch.selected,1);
  assert.equal(responses[1].patch.marked,true);
  assert.equal(responses[2].patch.locked,false);
  assert.equal(responses[3].patch.bookmarked,true);
  assert.equal(responses[4].position,1);
  const restored=await call('session',{id:mock.id});
  assert.equal(restored.position,1);
  assert.equal(restored.questions[0].selected,1);
  assert.equal(restored.questions[0].bookmarked,true);
  await assert.rejects(async()=>save('select',1,true),/Select an answer/);
  advance(121*60000);
  const expired=await save('select',1,2);
  assert.equal(expired.finished,mock.deadline);
  assert.equal(expired.questions.length,100);
  assert.equal(expired.result.blank,99);
  assert.ok(expired.questions.every(q=>q.answer!==undefined && q.explanation));
  const learning=await call('start',{count:2});
  const act=(kind,value)=>call('answer',{id:learning.id,kind,index:0,value,compact:true});
  assert.equal((await act('select',1)).patch.answer,undefined);
  const keyed=await act('check');
  assert.ok(keyed.patch.explanation && keyed.patch.locked);
  assert.equal((await act('select',2)).patch.selected,1);
  const done=await act('submit');
  assert.equal(done.questions[0].answer,keyed.patch.answer);
  assert.deepEqual((await act('submit')).result,done.result);
}

export async function checkTimeAndOrder({call,advance}) {
  const start=await call('start',{count:2,subject:'ga',topic:'Indian Polity'});
  const action=(kind,index=0,value)=>call('answer',{kind,id:start.id,index,value});
  advance(52000);
  await action('visit',1);
  advance(8000);
  await action('select',1,2);
  const review=await action('submit');
  assert.equal(review.result.activeSeconds,60);
  assert.equal(review.result.seconds,8);
  assert.equal(review.result.groups.subject.ga.activeSeconds,60);
  assert.deepEqual(review.questions.map(q=>q.seconds),[52,8]);
  assert.equal((await call('dashboard')).totals.seconds,60);
  assert.deepEqual((await call('session',{id:start.id})).result,review.result);
  const older=await call('start',{mode:'mock'});
  advance(1000);
  const newer=await call('start',{mode:'mock'});
  await call('answer',{kind:'submit',id:newer.id});
  advance(2000);
  const last=await call('answer',{kind:'submit',id:older.id});
  assert.equal(last.result.seconds,0);
  assert.equal(last.result.activeSeconds,3);
  assert.equal((await call('dashboard')).latest.id,older.id);
  assert.equal((await call('history',{kind:'mock'})).rows[0].id,older.id);
}

export async function checkPlanning({call,advance,lookup}) {
  async function finish(settings,count,wrong=0){
    const session=await call('start',settings);
    advance(1000);
    for(let index=0;index<count;index++) {
      const item=session.questions[index];
      const answer=await lookup(item);
      const right=item.options.indexOf(answer);
      assert.notEqual(right,-1);
      await call('answer',{id:session.id,index,kind:'select',value:(right+Number(index<wrong))%4,compact:true});
    }
    return call('answer',{id:session.id,kind:'submit'});
  }
  const initial=await call('dashboard');
  const core=initial.tasks[0];
  assert.equal(core.topic,'Indian Polity');
  assert.equal(initial.syllabusTotal,56);
  assert.equal(initial.coverage,0);
  await call('task',{id:core.id,key:core.key,done:true});
  assert.ok((await call('dashboard')).tasks[0].done);
  await finish({subject:'ga',topic:core.topic,count:10},10,1);
  const plan=await call('dashboard');
  assert.equal(plan.coverage,1);
  assert.equal(plan.tasks[0].topic,'History');
  assert.equal(plan.tasks[0].done,false);
  assert.equal(plan.earlier[0].topic,core.topic);
  assert.equal(plan.weakest.length,0);
  assert.equal(plan.week.at(-1).correct,9);
  assert.equal(plan.week.at(-1).incorrect,1);
  assert.equal(plan.recalls[0].scheduled,1);
  if(plan.outlook.length>=2){
    assert.equal(plan.outlook[0].mcqs,0);
    assert.equal(plan.outlook[1].mcqs,1);
  }
  await assert.rejects(async()=>call('task',{id:core.id,key:core.key,done:true}),/study plan has changed/);
  for(let i=0;i<3;i++)await finish({subject:'num',topic:'Clocks',count:1},1);
  assert.equal((await call('dashboard')).coverage,1);
  await call('profile',{...initial.profile,priority:'en',minutes:75});
  const prefs=await call('dashboard');
  assert.equal(prefs.tasks[0].subject,'en');
  assert.ok(!prefs.tasks.some(t=>t.done));
  assert.equal(prefs.tasks.reduce((n,t)=>n+t.minutes,0),75);
  await call('task',{...prefs.tasks[0],done:true});
  advance(86400000);
  const next=await call('dashboard');
  assert.equal(next.tasks[0].done,false);
  assert.equal(next.streak,1);
  assert.equal(next.due,1);
  assert.equal(next.earlier.length,0);
  if(next.outlook.length===7){
    assert.equal(next.outlook[0].mcqs,0);
    await call('profile',{...prefs.profile,scope:'all',confidence:{rea:1,num:3,ga:4}});
    const rotation=await call('dashboard');
    assert.equal(rotation.outlook[0].mcqs,1);
    assert.equal(rotation.outlook.filter(d=>d.secondary.subject==='rea').length,3);
    assert.equal(new Set(rotation.outlook.map(d=>d.secondary.subject)).size,3);
    assert.equal(new Set(rotation.outlook.map(d=>d.core.topic)).size,7);
    assert.ok(rotation.outlook.every(d=>d.core.subject==='en' && d.questions<=6));
  }
  const baseline=await finish({mode:'diagnostic'},20,6);
  const after=await call('dashboard');
  assert.equal(after.baseline.id,baseline.id);
  assert.equal(after.daysPlan.length,7);
  assert.ok(after.daysPlan.every(t=>t.answered===0));
  assert.equal(new Set(after.daysPlan.slice(0,4).map(t=>t.subject)).size,4);
  const drill=after.daysPlan[0];
  await finish({subject:drill.subject,topic:drill.topic,count:drill.questions,difficulty:drill.difficulty},drill.questions);
  await finish({mode:'diagnostic'},1);
  const partial=await call('dashboard');
  assert.equal(partial.baseline.id,baseline.id);
  assert.equal(partial.daysPlan[0].answered,drill.questions);
  assert.equal(partial.daysPlan.reduce((n,t)=>n+t.answered,0),drill.questions);
  assert.ok(partial.history.every(s=>!s.result?.groups));
}

export async function checkRetries({call,another,advance}) {
  const set=await call('start',{subject:'ga',topic:'Indian Polity',count:3,mode:'timed'});
  assert.equal(set.deadline-set.started,216000);
  const settings=kind=>({review:{kind,id:set.id}});
  const act=(kind,index,value)=>call('answer',{id:set.id,kind,index,value,compact:true});
  await act('select',0,1);
  await act('mark',2,true);
  for(const kind of ['incorrect','blank','marked'])assert.equal((await call('count',settings(kind))).count,0);
  const done=await act('submit',0);
  for(const kind of ['incorrect','blank','marked']) {
    assert.equal((await another('count',settings(kind))).count,0);
    const expected=kind==='marked'?[done.questions[2]]:kind==='blank'?done.questions.slice(1):
      done.questions.filter(q=>q.selected!==null&&q.selected!==q.answer);
    assert.equal((await call('count',settings(kind))).count,expected.length);
    if(expected.length) {
      const retry=await call('start',{...settings(kind),count:expected.length});
      assert.deepEqual(new Set(retry.questions.map(q=>q.id)),new Set(expected.map(q=>q.id)));
      assert.ok(retry.questions.every(q=>q.selected===null&&q.answer===undefined));
    }
  }
  const challenge={challenge:'Daily 10 GK'};
  const first=await call('start',challenge);
  assert.equal(first.questions.length,10);
  assert.ok(first.questions.every(q=>q.subject==='ga'));
  assert.equal((await call('dashboard')).assignments[0].attempt.id,first.id);
  assert.equal((await call('start',challenge)).id,first.id);
  await call('answer',{id:first.id,kind:'submit'});
  assert.equal((await call('dashboard')).assignments[0].attempt.result.blank,10);
  advance(86400000);
  assert.equal((await call('dashboard')).assignments[0].attempt,null);
  assert.notEqual((await call('start',challenge)).id,first.id);
}

// A tag describes a selection rule, not a claim that two different tags
// necessarily cover different academic content.
export async function checkUnseenGroups({call,another,lookup}) {
  const tag=item=>{
    const q=lookup(item);
    return JSON.stringify([q.subject,q.topic,q.variantGroup??q.family??q.id]);
  };
  for(const [subject,expected] of Object.entries({ga:978,en:1381,num:192,rea:171})) {
    const settings={subject,filter:'unseenGroup'};
    const before=await call('count',settings);
    assert.equal(before.count,expected);
    assert.ok(before.records>before.count);
    const first=await call('start',{...settings,count:25});
    assert.equal(new Set(first.questions.map(tag)).size,25);
    assert.ok(first.questions.every(q=>q.family===undefined&&q.answer===undefined));
    for(let i=0;i<4;i++)await call('answer',{id:first.id,kind:'select',index:i,value:1,compact:true});
    await call('answer',{id:first.id,kind:'submit'});
    const used=new Set(first.questions.slice(0,4).map(tag));
    const after=await call('count',settings);
    assert.equal(after.count,before.count-4);
    assert.equal((await another('count',settings)).count,before.count);
    const next=await call('start',{...settings,count:100});
    assert.equal(new Set(next.questions.map(tag)).size,100);
    assert.ok(next.questions.every(item=>!used.has(tag(item))));
  }
  const few={filter:'unseenGroup',subject:'num',topic:'Trains',difficulty:'Medium'};
  const size=(await call('count',few)).count;
  assert.ok(size>0&&size<100);
  assert.equal((await call('start',{...few,count:size})).questions.length,size);
  await assert.rejects(async()=>call('start',{...few,count:size+1}),/eligible groups/);
}
