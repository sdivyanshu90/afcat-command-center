import { readCardProgress } from './cards.mjs';
import { challenges, challengeKey, dateKey } from './calendar.mjs';
import { historyRow } from './study.mjs';
import { createPlan } from './planner.mjs';

const dayMs=86400000;

const summary="SELECT id,title,mode,started,deadline,finished,json_remove(result,'$.groups') AS result FROM sessions WHERE user_id=?";
const eligible="(body->>'reviewBy' IS NULL OR body->>'reviewBy'>=?)";
const fullDiagnostic=`SELECT * FROM sessions WHERE user_id=? AND finished IS NOT NULL
  AND mode='diagnostic' AND result->>'blank'=0 AND result->>'total'=20
  ORDER BY finished DESC,rowid DESC LIMIT 1`;

// Joining the UNION view directly builds a temporary index over the entire
// bank. Start both branches at the learner's revision index and fetch only
// the live versions in their queue. Share that small set across both rollups.
const scheduledReviews=`WITH queue AS MATERIALIZED (
    SELECT question_id,due FROM revision WHERE user_id=?
  ), live AS (
    SELECT q.subject,q.topic,q.body->>'reviewBy' AS until,r.due
    FROM queue r CROSS JOIN questions q ON q.id=r.question_id WHERE q.state='published'
    UNION ALL
    SELECT v.body->>'subject',v.body->>'topic',v.body->>'reviewBy',r.due
    FROM queue r CROSS JOIN retained_publications p ON p.id=r.question_id
    CROSS JOIN question_versions v ON v.question_id=p.id AND v.version=p.version
  ), dates AS MATERIALIZED (
    SELECT subject,topic,due,MAX(?,date(due/1000,'unixepoch','+330 minutes')) AS reviewDay,until FROM live
  )
  SELECT subject,topic,SUM(due<=?) AS due,COUNT(*) AS scheduled,MIN(due) AS next,NULL AS day
  FROM dates WHERE until IS NULL OR until>=reviewDay GROUP BY subject,topic
  UNION ALL
  SELECT subject,NULL,NULL,COUNT(*),NULL,reviewDay FROM dates WHERE due<? AND (until IS NULL OR until>=reviewDay)
  GROUP BY subject,reviewDay ORDER BY next,subject,topic`;

// Return bounded lists and aggregate the entire history at the database.
// Full per-question details are only read when opening a saved attempt.
export function dashboardQueries(userId,now) {
  const today=dateKey(now);
  const queries={
    blueprint:['SELECT version,body FROM blueprints ORDER BY version DESC LIMIT 1'],
    inventory:[`SELECT subject,topic,subtopic,difficulty,COUNT(*) AS count
      FROM published_questions WHERE ${eligible} GROUP BY subject,topic,subtopic,difficulty`,today],
    historical:[`SELECT body->>'source' AS source,body->>'year' AS year,body->>'cycle' AS cycle,classification,COUNT(*) AS count
      FROM published_questions WHERE classification IN ('OFFICIAL_PREVIOUS_YEAR','LICENSED_PREVIOUS_YEAR','MEMORY_BASED_RECONSTRUCTION')
      AND ${eligible} GROUP BY source,year,cycle,classification ORDER BY year DESC,cycle DESC`,today],
    affairs:["SELECT id,body FROM affairs ORDER BY body->>'event' DESC,id"]
  };
  if(!userId)return queries;
  return {...queries,
    cards:[readCardProgress,userId],
    activity:[`SELECT date(finished/1000,'unixepoch','+330 minutes') AS day,
      SUM(result->>'correct') AS correct,SUM(result->>'incorrect') AS incorrect,
      SUM(COALESCE(result->>'activeSeconds',
        (SELECT SUM(seconds) FROM session_items i WHERE i.session_id=s.id),result->>'seconds')) AS seconds
      FROM sessions s WHERE user_id=? AND finished IS NOT NULL GROUP BY day`,userId],
    topics:[`SELECT g.key,SUM(g.value->>'correct') correct,SUM(g.value->>'incorrect') incorrect,
      SUM(g.value->>'seconds') seconds,MAX(s.finished) lastAttempt
      FROM sessions s JOIN json_each(s.result,'$.groups.topic') g
      WHERE s.user_id=? AND s.finished IS NOT NULL AND (g.value->>'correct')+(g.value->>'incorrect')>0
      GROUP BY g.key`,userId],
    patterns:[`SELECT g.key,SUM(g.value->>'incorrect') incorrect,
      SUM((g.value->>'incorrect')+(g.value->>'correct')) attempts
      FROM sessions s JOIN json_each(s.result,'$.groups.pattern') g
      WHERE s.user_id=? AND s.finished IS NOT NULL GROUP BY g.key
      HAVING incorrect*4>attempts ORDER BY incorrect DESC,attempts,g.key LIMIT 8`,userId],
    recalls:[scheduledReviews,userId,today,now,Date.parse(today+'T00:00:00+05:30')+7*dayMs],
    completedTasks:['SELECT task FROM daily WHERE user_id=? AND day=?',userId,today],
    baseline:[fullDiagnostic,userId],
    drills:[`WITH baseline AS (${fullDiagnostic})
      SELECT g.key,SUM(g.value->>'correct') AS correct,SUM(g.value->>'incorrect') AS incorrect
      FROM sessions s JOIN baseline b ON s.user_id=b.user_id AND s.finished>b.finished
      JOIN json_each(s.result,'$.groups.topic') g WHERE s.mode IN ('learn','timed')
      GROUP BY g.key`,userId],
    unfinished:['SELECT id FROM sessions WHERE user_id=? AND finished IS NULL ORDER BY started DESC,rowid DESC LIMIT 1',userId],
    challenges:[summary+' AND title IN (SELECT value FROM json_each(?)) ORDER BY started DESC',userId,
      JSON.stringify(challenges.map(c=>challengeKey(c.title,now)))],
    history:[summary+' ORDER BY started DESC,rowid DESC LIMIT 50',userId],
    completed:[summary+' AND finished IS NOT NULL ORDER BY finished DESC,rowid DESC LIMIT 10',userId],
    mocks:[summary+" AND finished IS NOT NULL AND mode='mock' ORDER BY finished DESC,rowid DESC LIMIT 10",userId]
  };
}

export function dashboardView(rows,{user,now,defaults,taxonomy,subjects,research,mentorAvailable=false}) {
  const profile=user?JSON.parse(user.profile):defaults;
  const guest=user?.email.endsWith('@guest.invalid');
  const account=user?{guest,role:user.role,email:guest?'':user.email}:null;
  const [config]=rows.blueprint;
  const blueprint={...JSON.parse(config.body),version:config.version};
  const days=Math.max(0,Math.ceil((Date.parse(blueprint.date+'T00:00:00+05:30')-now)/dayMs));
  const daily=new Map((rows.activity??[]).map(r=>[r.day,r]));
  const totals={correct:0,incorrect:0,seconds:0};
  for(const entry of daily.values())for(const key in totals)totals[key]+=entry[key];
  const active=time=>{
    const entry=daily.get(dateKey(time));
    return entry && entry.correct+entry.incorrect>0;
  };
  let streak=0;
  for(let when=active(now)?now:now-dayMs;active(when);when-=dayMs)streak++;
  const week=Array.from({length:7},(_,i)=>{
    const day=dateKey(now-(6-i)*dayMs);
    return daily.get(day)??{day,correct:0,incorrect:0,seconds:0};
  });
  const weakPatterns=(rows.patterns??[]).map(({key,incorrect,attempts})=>{
    const [subject,topic,family]=JSON.parse(key);
    return {subject,topic,family,attempts,incorrect,accuracy:Math.round(100*(attempts-incorrect)/attempts)};
  });
  const topics=(rows.topics??[]).map(({key,correct,incorrect,seconds,lastAttempt})=>{
    const [subject,topic]=key.split('|'),attempts=correct+incorrect;
    return {subject,topic,correct,incorrect,seconds,attempts,lastAttempt,accuracy:Math.round(100*correct/attempts)};
  });
  const mocks=(rows.mocks??[]).map(historyRow);
  const latest=mocks.length?{id:mocks[0].id,score:mocks[0].result.score}:null;
  const inventory=rows.inventory;
  const count=inventory.reduce((sum,q)=>sum+q.count,0);
  const recalls=[],upcoming=[];
  for(const {day,...row} of rows.recalls??[]){
    if(day)upcoming.push({day,subject:row.subject,count:row.scheduled});
    else recalls.push(row);
  }
  const due=recalls.reduce((sum,row)=>sum+row.due,0);
  const baseline=rows.baseline?.length?historyRow(rows.baseline[0]):null;
  const plan=createPlan({profile,taxonomy,topics,inventory,days,recalls,baseline,cards:rows.cards??[],upcoming,
    drills:rows.drills??[],completed:rows.completedTasks??[],today:dateKey(now)});
  const assignments=challenges.map(c=>{
    const saved=rows.challenges?.find(s=>s.title===challengeKey(c.title,now));
    return {...c,attempt:saved?historyRow(saved):null};
  });
  const cards={today:dateKey(now),newsKeys:rows.affairs.map(r=>'news|'+r.id),progress:rows.cards??[]};
  return {profile,account,subjects,cards,mentorAvailable,taxonomy,blueprint,days,count,inventory,due,recalls,streak,totals,week,assignments,
    topics,weakPatterns,...plan,latest,mocks,baseline,resume:rows.unfinished?.[0]?.id??null,
    recentCompleted:(rows.completed??[]).map(historyRow),history:(rows.history??[]).map(historyRow),
    historical:rows.historical,research:{...research,affairs:rows.affairs.map(r=>JSON.parse(r.body))}};
}
