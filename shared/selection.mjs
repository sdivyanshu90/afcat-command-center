import { z } from 'zod';
import { reasonFilter } from './study.mjs';
import { challenges, challengeKey, dateKey } from './calendar.mjs';

const text=z.string().trim().min(1).max(200);
export const selection=z.object({
  reason:reasonFilter, family:z.string().max(100).default(''),
  mode:z.enum(['learn','timed','mock','examstyle','revision','daily','diagnostic']).default('learn'),
  mockMix:z.enum(['broad','varied']).default('broad'),
  subject:z.enum(['','ga','en','num','rea']).default(''),
  topic:z.string().max(200).default(''),subtopic:z.string().max(200).default(''),
  difficulty:z.enum(['','Easy','Medium','Hard']).default(''),
  filter:z.enum(['all','new','unseenGroup','attempted','incorrect','bookmarked','due']).default('all'),
  count:z.number().int().min(1).max(100).default(10),
  challenge:z.enum(challenges.map(c=>c.title)).optional(),
  paper:z.object({year:z.number().int(),cycle:z.enum(['01','02']),
    classification:z.enum(['OFFICIAL_PREVIOUS_YEAR','LICENSED_PREVIOUS_YEAR','MEMORY_BASED_RECONSTRUCTION']),
    source:z.string().trim().min(4).max(800)}).optional(),
  review:z.object({id:text,kind:z.enum(['incorrect','blank','marked'])}).optional()
}).refine(s=>s.filter!=='unseenGroup'||(!s.paper&&!s.challenge&&['learn','timed','examstyle'].includes(s.mode)),
  'Unseen groups are available for original practice sessions.').transform(settings=>{
  if(!settings.challenge)return settings;
  const c=challenges.find(entry=>entry.title===settings.challenge);
  return {challenge:c.title,subject:c.subject,topic:c.topic,count:c.count,
    mode:c.title==='Weekend revision'?'revision':'daily',filter:'all'};
});

const wrong="json_extract(i.option_order,'$[' || i.selected || ']')<>json_extract(v.body,'$.answer')";
const priorAttempt=`SELECT 1 FROM session_items i JOIN sessions s ON s.id=i.session_id
  JOIN question_versions v ON v.question_id=i.question_id AND v.version=i.question_version
  WHERE s.user_id=? AND i.question_id=q.id`;

// Rewordings of a tagged fact share a group, even across different
// formats. When no group was authored, fall back to the method or item.
const groupKey=(body,id)=>`COALESCE('group:'||(${body}->>'variantGroup'),
  'family:'||(${body}->>'family'),'item:'||${id})`;
const group=groupKey('q.body','q.id');
const groupIdentity=`json_array(q.subject,q.topic,${group})`;
const unseenGroups=`${groupIdentity} NOT IN (
  SELECT json_array(v.body->>'subject',v.body->>'topic',${groupKey('v.body','i.question_id')})
  FROM sessions h JOIN session_items i ON i.session_id=h.id
  JOIN question_versions v ON v.question_id=i.question_id AND v.version=i.question_version
  WHERE h.user_id=? AND i.selected IS NOT NULL
)`;

// Counts, pattern selectors and draws all use this exact eligibility predicate.
export function candidates(user,settings,now) {
  const userId=user?.id??'';
  let where="q.state='published' AND (json_extract(q.body,'$.reviewBy') IS NULL OR json_extract(q.body,'$.reviewBy')>=?)";
  const args=[dateKey(now)];
  for(const key of ['subject','topic','subtopic','difficulty']) if(settings[key]) {
    where+=' AND q.'+key+'=?';args.push(settings[key]);
  }
  if(['mock','diagnostic','examstyle'].includes(settings.mode)) where+=` AND q.classification IN ('ORIGINAL_AFCAT_STYLE','TREND_INFORMED_PRACTICE')
    AND q.topic<>'Clocks' AND COALESCE(json_extract(q.body,'$.mockEligible'),1)=1`;
  if(settings.family){where+=" AND json_extract(q.body,'$.family')=?";args.push(settings.family);}
  if(settings.paper) {
    const {year,cycle,classification,source}=settings.paper;
    where+=" AND json_extract(q.body,'$.year')=? AND json_extract(q.body,'$.cycle')=? AND q.classification=? AND json_extract(q.body,'$.source')=?";
    args.push(year,cycle,classification,source);
  }
  if(settings.review) {
    const condition={incorrect:'i.selected IS NOT NULL AND '+wrong,blank:'i.selected IS NULL',marked:'i.marked=1'}[settings.review.kind];
    // Compare with the saved key and option order of the finished attempt,
    // then draw the currently published revision for a new practice session.
    where+=` AND EXISTS(${priorAttempt} AND s.id=? AND s.finished IS NOT NULL AND ${condition})`;
    args.push(userId,settings.review.id);
  }
  const filter=settings.mode==='revision'?'due':settings.filter;
  if(settings.reason) {
    where+=' AND EXISTS(SELECT 1 FROM mistake_notes n WHERE n.user_id=? AND n.question_id=q.id AND n.reason=?)';
    args.push(userId,settings.reason);
  }
  if(filter==='unseenGroup'){where+=' AND '+unseenGroups;args.push(userId);}
  if(filter==='bookmarked') {where+=' AND EXISTS(SELECT 1 FROM bookmarks b WHERE b.user_id=? AND b.question_id=q.id)';args.push(userId);}
  if(filter==='due') {where+=' AND EXISTS(SELECT 1 FROM revision r WHERE r.user_id=? AND r.question_id=q.id AND r.due<=?)';args.push(userId,now);}
  if(['new','attempted','incorrect'].includes(filter)){
    const check=filter==='incorrect'?` AND s.finished IS NOT NULL AND ${wrong} AND s.id=(
      SELECT newest.id FROM session_items ni JOIN sessions newest ON newest.id=ni.session_id
      WHERE ni.question_id=q.id AND ni.selected IS NOT NULL AND newest.user_id=s.user_id
      AND newest.finished IS NOT NULL ORDER BY newest.finished DESC,newest.rowid DESC LIMIT 1)`:'';
    where+=` AND ${filter==='new'?'NOT ':''}EXISTS(${priorAttempt} AND i.selected IS NOT NULL${check})`;
    args.push(userId);
  }
  return {where,args};
}

export function countQuery(user,settings,now,patterns=false) {
  const {where,args}=candidates(user,patterns?{...settings,family:''}:settings,now);
  const count=settings.filter==='unseenGroup'?`COUNT(DISTINCT ${groupIdentity})`:'COUNT(*)';
  if(patterns)return [`SELECT q.body->>'family' AS family,${count} AS count
    FROM published_questions q WHERE ${where} AND q.body->>'family' IS NOT NULL
    GROUP BY family ORDER BY family`,...args];
  return [`SELECT ${count} AS count,COUNT(*) AS records,
    COUNT(DISTINCT json_array(q.subject,q.topic,COALESCE(q.body->>'family',q.id))) AS patterns
    FROM published_questions q WHERE ${where}`,...args];
}

function draw(user,settings,now,count) {
  const {where,args}=candidates(user,settings,now);
  if(settings.paper)return [`SELECT q.id,q.version FROM published_questions q WHERE ${where}
    ORDER BY COALESCE(json_extract(q.body,'$.number'),999999),q.id LIMIT ?`,...args,count];
  const unique=settings.filter==='unseenGroup';
  const partition=unique?group:"COALESCE(json_extract(q.body,'$.variantGroup'),q.id)";
  const prioritizeFresh=settings.filter==='all' && !settings.review && settings.mode!=='revision';
  const seen=prioritizeFresh?`EXISTS(SELECT 1 FROM session_items i JOIN sessions history ON history.id=i.session_id
    WHERE i.question_id=q.id AND history.user_id=? AND (i.selected IS NOT NULL
      ${settings.mode==='mock'?"OR history.mode='mock'":''}))`:'0';
  // The broad mix visits each topic in turn. The varied mix draws across
  // question families without imposing an equal topic quota.
  const mix=settings.mockMix==='varied'?'family_turn,draw':'topic_turn,family_turn,draw';
  return [`WITH eligible AS MATERIALIZED (
      SELECT q.id,q.version,q.subject,q.topic,
        COALESCE(json_extract(q.body,'$.family'),q.id) AS family,
        ${partition} AS variant_group,
        ${seen} AS seen,RANDOM() AS draw
      FROM published_questions q WHERE ${where}
    ), by_variant AS (
      SELECT *,ROW_NUMBER() OVER(PARTITION BY subject,topic,variant_group ORDER BY seen,draw) AS variant_turn FROM eligible
    ), by_family AS (
      SELECT *,ROW_NUMBER() OVER(PARTITION BY subject,topic,family ORDER BY seen,variant_turn,draw) AS family_turn FROM by_variant ${unique?'WHERE variant_turn=1':''}
    ), by_topic AS (
      SELECT *,ROW_NUMBER() OVER(PARTITION BY subject,topic ORDER BY seen,variant_turn,family_turn,draw) AS topic_turn FROM by_family
    )
    SELECT id,version FROM by_topic ORDER BY seen,variant_turn,${mix} LIMIT ?`,
    ...(prioritizeFresh?[user.id]:[]),...args,count];
}

export function sessionPlan(user,input,blueprint,now,subjects) {
  const s=selection.parse(input);
  const mock=s.mode==='mock', diagnostic=s.mode==='diagnostic';
  const split=diagnostic?{ga:5,en:5,num:5,rea:5}:blueprint.split;
  const challenge=s.challenge?challengeKey(s.challenge,now):null;
  const parts=mock||diagnostic
    ?Object.entries(split).map(([subject,count])=>({count,query:draw(user,{mode:'mock',subject,filter:'all',mockMix:mock?s.mockMix:'broad'},now,count)}))
    :[{count:s.count,query:draw(user,s,now,s.count)}];
  const reviewTitle=s.review?{incorrect:'Missed answers',blank:'Skipped questions',marked:'Marked questions'}[s.review.kind]:'';
  const title=challenge??(diagnostic?'Four-subject diagnostic':mock?blueprint.label+' Full Mock'+(s.mockMix==='varied'?' · Varied mix':''):
    s.mode==='revision'?'Spaced Revision':s.filter==='unseenGroup'?'New patterns · '+(s.topic||subjects[s.subject]||'Mixed practice'):reviewTitle?reviewTitle+' · Retry':s.family?'Pattern drill · '+s.family:
    s.topic||(s.subject?subjects[s.subject]:'Mixed Practice'));
  const mode=mock||diagnostic||s.mode==='timed'?s.mode:'learn';
  const duration=blueprint.duration*60000;
  const deadline=mock?now+duration:s.mode==='timed'?now+Math.round(s.count*duration/blueprint.count):null;
  return {parts,title,challenge,deadline,mode,now,unique:s.filter==='unseenGroup',version:mock?blueprint.version:null};
}

export function savePlan(run,user,id,plan,groups,shuffle) {
  groups.forEach((rows,i)=>{
    const count=plan.parts[i].count;
    if(rows.length<count)throw Object.assign(Error('This selection has '+rows.length+(plan.unique?' eligible groups. ':' eligible questions. ')+count+' were requested.'),{status:409});
  });
  const rows=groups.length>1?shuffle(groups.flat()):groups[0];
  run('INSERT INTO sessions(id,user_id,mode,title,blueprint,started,deadline) VALUES(?,?,?,?,?,?,?)',
    id,user.id,plan.mode,plan.title,plan.version,plan.now,plan.deadline);
  run(`INSERT INTO session_items(session_id,position,question_id,question_version,option_order,visited,started_view)
      SELECT ?,key,value->>0,value->>1,value->2,key=0,CASE WHEN key=0 THEN ? END FROM json_each(?)`,
    id,plan.now,JSON.stringify(rows.map(q=>[q.id,q.version,shuffle([0,1,2,3])])));
}
