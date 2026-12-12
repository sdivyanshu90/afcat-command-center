import { orderedQuestion } from './session.mjs';

export const scoringItemsSql=`SELECT i.*,v.body,r.stage AS prior_stage FROM session_items i
  JOIN question_versions v ON v.question_id=i.question_id AND v.version=i.question_version
  LEFT JOIN revision r ON r.user_id=? AND r.question_id=i.question_id
  WHERE i.session_id=? ORDER BY i.position`;

export function closeVisit(run,row,now) {
  run(`UPDATE session_items SET seconds=seconds+MAX(0,MIN(60000,MIN(?,?)-started_view))/1000,
    started_view=NULL WHERE session_id=? AND started_view IS NOT NULL`,now,row.deadline??now,row.id);
}

const intervals=[1,3,7,14,30];
const empty=()=>({correct:0,incorrect:0,blank:0,score:0,total:0,seconds:0,activeSeconds:0});

function record(stats,selected,correct,seconds) {
  stats.total++;
  stats.activeSeconds+=seconds;
  if(selected===null){stats.blank++;return;}
  // Response time has answered questions as its denominator. Study time
  // includes the effort spent on an item even when it was later skipped.
  stats.seconds+=seconds;
  if(correct){stats.correct++;stats.score+=3;}
  else {stats.incorrect++;stats.score--;}
}

export function finishAttempt(run,row,now,items) {
  if(row.finished!==null)return row;
  const finished=Math.min(now,row.deadline??now);
  const groups={subject:{},topic:{},difficulty:{},pattern:{}};
  const result={...empty(),groups};
  const revisions=[];
  for(const item of items){
    const current=item.started_view===null?0:Math.floor(Math.min(60000,Math.max(0,finished-item.started_view))/1000);
    const seconds=item.seconds+current;
    const q=orderedQuestion(item), correct=item.selected===q.answer;
    record(result,item.selected,correct,seconds);
    for(const [kind,key] of [['subject',q.subject],['topic',q.subject+'|'+q.topic],['difficulty',q.difficulty]]) {
      record(groups[kind][key]??=empty(),item.selected,correct,seconds);
    }
    if(item.selected===null)continue;
    if(q.family) {
      const key=JSON.stringify([q.subject,q.topic,q.family]);
      record(groups.pattern[key]??=empty(),item.selected,correct,seconds);
    }
    if(!correct || item.prior_stage!==null) {
      const stage=correct?Math.min(item.prior_stage+1,intervals.length-1):0;
      revisions.push([item.question_id,finished+intervals[stage]*86400000,stage]);
    }
  }
  if(revisions.length)run(`INSERT INTO revision SELECT ?,value->>0,value->>1,value->>2 FROM json_each(?) WHERE 1
    ON CONFLICT(user_id,question_id) DO UPDATE SET due=excluded.due,stage=excluded.stage`,row.user_id,JSON.stringify(revisions));
  closeVisit(run,row,finished);
  const body=JSON.stringify(result);
  run('UPDATE sessions SET finished=?,result=? WHERE id=? AND finished IS NULL',finished,body,row.id);
  return {...row,finished,result:body};
}
