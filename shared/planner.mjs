import { z } from 'zod';

const stages=['Foundation','Syllabus Development','Examination Application','Weakness Elimination','Mock Examination Training','Final Revision'];
const key=(subject,topic)=>subject+'|'+topic;
const mastered=t=>t.attempts>=3 && t.correct*4>=t.attempts*3;
const taskSchema=z.object({
  id:z.enum(['core','secondary','current','practice','revision']),
  key:z.string().max(600).optional(), done:z.boolean()
});

// A checkmark belongs to the work the learner saw on that day. The same
// slot can be reassigned after a drill, a profile edit or an IST day change.
export function taskMutation(input,userId,today,tasks) {
  const {id,key,done}=taskSchema.parse(input);
  const task=tasks.find(t=>t.id===id);
  if(!task || (key!==undefined && key!==task.key))throw Object.assign(
    Error('Your study plan has changed. Review the updated task and try again.'),{status:409});
  return [done?'INSERT OR IGNORE INTO daily VALUES(?,?,?)':'DELETE FROM daily WHERE user_id=? AND day=? AND task=?',
    userId,today,task.key];
}

function setupDrill(row,profile,requested) {
  if(!row)return {questions:0,difficulty:''};
  const questions=Math.min(row.available,requested);
  let difficulty='';
  if(!row.stats || row.stats.attempts<3) {
    difficulty={Beginner:'Easy',Intermediate:'Medium',Advanced:''}[profile.level];
  } else if(row.stats.accuracy<50) difficulty='Easy';
  else if(row.stats.accuracy<75) difficulty='Medium';
  else if(row.stats.accuracy>=85 && row.stats.attempts>=8) difficulty='Hard';
  // A mixed set keeps the target attainable on topics with limited inventory.
  if(!questions || !difficulty || (row.levels[difficulty]??0)<questions) difficulty='';
  return {questions,difficulty};
}

function diagnosticWeek(baseline,drills,map,profile) {
  if(!baseline)return [];
  const {subject,topic}=baseline.result.groups;
  const subjects=Object.keys(subject).sort((a,b)=>subject[a].score-subject[b].score||a.localeCompare(b));
  const ranked=Object.entries(topic).filter(([k])=>map.get(k)?.available)
    .sort(([a,x],[b,y])=>y.incorrect-x.incorrect||x.correct-y.correct||a.localeCompare(b));
  const remaining=new Map(drills.map(r=>[r.key,r.correct+r.incorrect]));
  return [...subjects,...subjects.slice(0,3)].flatMap((id,i)=>{
    const candidates=ranked.filter(([k])=>map.get(k).subject===id);
    const chosen=candidates[i>=4 && candidates.length>1?1:0];
    if(!chosen)return [];
    const [k,stats]=chosen,row=map.get(k);
    const drill=setupDrill(row,profile,5);
    // A repeated topic cannot count the same follow-up attempts twice.
    const available=remaining.get(k)??0;
    const answered=Math.min(available,drill.questions);
    remaining.set(k,available-answered);
    return [{subject:id,topic:row.topic,answered,...drill,incorrect:stats.incorrect,total:stats.total}];
  });
}

export function createPlan({profile,taxonomy,topics,inventory,days,recalls,baseline,drills,completed,today,cards=[]}) {
  const map=new Map();
  const stats=new Map(topics.map(t=>[key(t.subject,t.topic),t]));
  for(const [subject,syllabus] of Object.entries(taxonomy)) {
    for(const [topic,objective,,priority] of syllabus) {
      if(priority==='supporting')continue;
      const k=key(subject,topic);
      map.set(k,{subject,topic,objective,priority,stats:stats.get(k),available:0,levels:{}});
    }
  }
  for(const item of inventory) {
    const row=map.get(key(item.subject,item.topic));
    if(!row)continue;
    row.available+=item.count;
    row.levels[item.difficulty]=(row.levels[item.difficulty]??0)+item.count;
  }
  const aligned=[...map.values()];
  const coverage=aligned.filter(r=>r.stats && mastered(r.stats)).length;
  const weakest=topics.filter(t=>t.incorrect>0 && !mastered(t) && map.get(key(t.subject,t.topic))?.available)
    .sort((a,b)=>Number(b.attempts>=3)-Number(a.attempts>=3)||a.accuracy-b.accuracy||b.incorrect-a.incorrect);
  const stageIndex=days<=7?5:days<=20?4:weakest.some(t=>t.attempts>=3&&t.accuracy<60)?3:
    profile.level==='Advanced'?2:profile.level==='Intermediate'||coverage>=5?1:0;
  function pick(subject,exclude,preferDefence=false) {
    const options=aligned.filter(r=>r.subject===subject && r!==exclude && r.available>0);
    const weak=weakest.find(t=>t.subject===subject && t.topic!==exclude?.topic && t.attempts>=2);
    if(weak)return map.get(key(subject,weak.topic));
    const open=options.filter(r=>!r.stats||!mastered(r.stats));
    if(preferDefence){
      const defence=open.find(r=>r.topic==='Defence');
      if(defence)return defence;
    }
    return open.find(r=>r.stats && r.stats.attempts<3)??open[0]??
      options.sort((a,b)=>a.stats.lastAttempt-b.stats.lastAttempt)[0];
  }
  const first=pick(profile.priority);
  const other=Object.keys(taxonomy).filter(s=>s!==profile.priority).sort((a,b)=>
    (profile.confidence[a]??3)-(profile.confidence[b]??3));
  const secondarySubject=profile.scope==='all'?other[0]:profile.priority;
  const second=pick(secondarySubject,first,secondarySubject==='ga' && profile.scope==='priority');
  const news=profile.scope==='all'||profile.priority==='ga';
  const budget=profile.minutes;
  const mins=[60,45,30,30].map(n=>Math.floor(n*budget/180));
  const marks=new Set(completed.map(c=>c.task));
  const studyTarget=stageIndex>=2?14:10;
  const tasks=[];
  function add(id,title,subject,row,minutes,route,objective) {
    const topic=row?.topic??'';
    const identity=JSON.stringify([today,id,subject,topic,route,minutes]);
    const drill=setupDrill(row,profile,Math.min(Math.floor(minutes/2),studyTarget));
    tasks.push({id,key:identity,title,subject,topic,minutes,route,objective:objective??row?.objective??'',
      ...drill,done:marks.has(identity)});
  }
  add('core',first?.topic??'Core study',profile.priority,first,mins[0],'practice');
  add('secondary',second?.topic??'Secondary study',secondarySubject,second,mins[1],'practice');
  if(news) add('current','Current Affairs','ga',null,mins[2],'affairs','Read a dated source, then recall the event and why it matters.');
  else add('current','Guided concept review',profile.priority,first,mins[2],'practice','Explain the method from memory, then check it against a worked answer.');
  add('practice','MCQ practice and answer review',profile.priority,first,mins[3],'practice','Try '+(first?.topic??'a mixed set')+' and review every error before moving on.');
  const due=recalls.filter(r=>profile.scope==='all'||r.subject===profile.priority).reduce((n,r)=>n+r.due,0);
  const dueCards=cards.filter(c=>c.due<=today && (profile.scope==='all' ||
    (c.key.startsWith('news|')?'ga':c.key.split('|')[0])===profile.priority)).length;
  add('revision','Spaced revision',profile.priority,null,budget-mins.reduce((a,b)=>a+b,0),'revision',
    due||dueCards?due+(due===1?' MCQ':' MCQs')+' and '+dueCards+(dueCards===1?' card':' cards')+' due. Recall your reasoning before revealing the answer.':'Nothing due yet. Try a short round of recall cards.');
  const earlier=[];
  for(const task of marks){
    // Legacy records store only a slot name. They cannot identify a topic.
    if(!task.startsWith('[')||tasks.some(t=>t.key===task))continue;
    const [,slot,subject,topic]=JSON.parse(task);
    if(topic)earlier.push({slot,subject,topic});
  }
  const reason=first?.stats
    ?first.stats.correct+' of '+first.stats.attempts+' correct in '+first.topic+'. '+
      (mastered(first.stats)?'Refresh an earlier topic.':first.stats.attempts<3?'Build a three-answer baseline.':'Work toward 75% accuracy.')
    :'Begin with the next uncovered topic in your priority subject.';
  return {weakest:weakest.slice(0,6),coverage,syllabusTotal:map.size,tasks,earlier,reason,
    daysPlan:diagnosticWeek(baseline,drills,map,profile),stages,stage:stages[stageIndex]};
}
