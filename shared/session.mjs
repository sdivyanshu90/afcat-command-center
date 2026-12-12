import { z } from 'zod';
import { questionSources } from '../data/source-corrections.mjs';

export const answerSchema=z.object({
  id:z.string().trim().min(1).max(200),index:z.number().int().min(0).max(99).default(0),
  kind:z.enum(['visit','select','mark','check','submit','bookmark','pause']),
  value:z.union([z.number().int().min(0).max(3),z.boolean(),z.null()]).optional(),
  compact:z.boolean().default(false)
}).superRefine(({kind,value},ctx)=>{
  if(kind==='select' && value!==null && typeof value!=='number')
    ctx.addIssue({code:'custom',message:'Select an answer or clear the response.'});
  if((kind==='mark'||kind==='bookmark') && typeof value!=='boolean')
    ctx.addIssue({code:'custom',message:'Specify whether to mark this item.'});
});

// Read only the version attached to this attempt, including its saved option order.
export const itemSql=`SELECT i.*,v.body,EXISTS(SELECT 1 FROM bookmarks b
  WHERE b.user_id=? AND b.question_id=i.question_id) AS bookmarked
  FROM session_items i JOIN question_versions v
  ON v.question_id=i.question_id AND v.version=i.question_version WHERE i.session_id=?`;

export function itemQuery(userId,row,change) {
  const compact=change?.compact && row.finished===null;
  return compact?[itemSql+' AND i.position=?',userId,row.id,change.index]
    :[itemSql+' ORDER BY i.position',userId,row.id];
}

export function orderedQuestion(item) {
  const q=JSON.parse(item.body), order=JSON.parse(item.option_order);
  return {...q,options:order.map(i=>q.options[i]),answer:order.indexOf(q.answer)};
}

function state(item) {
  return {id:item.question_id,version:item.question_version,selected:item.selected,
    marked:!!item.marked,visited:!!item.visited,locked:!!item.locked,bookmarked:!!item.bookmarked};
}

// Explicitly allow fields in a live session. Additional editorial metadata stays private.
function questionView(item,row) {
  const q=orderedQuestion(item);
  const {id,version,subject,topic,subtopic,objective,prompt,options,difficulty,style,classification,diagram}=q;
  const learning=row.mode==='learn';
  const reveal=row.finished!==null || (learning && item.locked);
  return {
    id,version,subject,topic,subtopic,objective,prompt,options,difficulty,style,classification,diagram,
    ...state(item),
    ...(learning && q.hint?{hint:q.hint}:{}),
    ...(row.finished!==null?{seconds:item.seconds+(item.started_view===null?0:
      Math.floor(Math.min(60000,Math.max(0,row.finished-item.started_view))/1000))}:{}),
    ...(reveal?{answer:q.answer,explanation:q.explanation,...questionSources(q),family:q.family,concept:q.concept}:{})
  };
}

export function sessionView(row,items,now,change) {
  const header={id:row.id,serverNow:now,position:row.position};
  // New clients merge a single confirmed item. Completed or expired sessions
  // always receive the entire pinned review, including an automatic submission.
  if(change?.compact && row.finished===null) {
    const item=items[0];
    if(!item)throw Object.assign(Error('Question not found.'),{status:404});
    return {...header,index:item.position,patch:item.locked?questionView(item,row):state(item)};
  }
  const result=row.result?JSON.parse(row.result):null;
  const questions=items.map(item=>questionView(item,row));
  if(result && result.activeSeconds===undefined) {
    // Versions before activeSeconds retained per-item times. Enrich the
    // review without changing any saved result, question or answer.
    result.activeSeconds=questions.reduce((sum,q)=>sum+q.seconds,0);
    for(const q of questions) {
      for(const [kind,key] of [['subject',q.subject],['topic',q.subject+'|'+q.topic],['difficulty',q.difficulty]]) {
        const stats=result.groups[kind]?.[key];
        if(stats)stats.activeSeconds=(stats.activeSeconds??0)+q.seconds;
      }
    }
  }
  return {...header,mode:row.mode,title:row.title,started:row.started,deadline:row.deadline,finished:row.finished,result,questions};
}
