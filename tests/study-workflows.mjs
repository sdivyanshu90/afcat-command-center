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
  assert.equal((await call('dashboard')).baseline.id,begun.id);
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
  assert.equal((await editor('inventory',{query:first.id})).records.find(q=>q.id===first.id).retained,record.version);
  const duplicate=await editor('import',{entries:[record]});
  assert.equal(duplicate.duplicates,1);
  await editor('withdraw',{id:first.id,version:record.version});
  assert.equal((await call('count',{})).count,before-1);
  for(const state of ['validated','review','verified','published'])await editor('transition',{id:first.id,state,notes:'Checked the question and its answer.'});
  assert.equal((await call('count',{})).count,before);
  await edit(record.version+1);
  assert.equal((await editor('inventory',{query:first.id})).records.find(q=>q.id===first.id).retained,record.version+1);
  assert.equal((await call('session',{id:begun.id})).questions[0].version,record.version);
}
