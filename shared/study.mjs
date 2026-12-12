import { z } from 'zod';

export const retainedPromptsSql=`SELECT r.id,v.body->>'prompt' AS prompt FROM retained_publications r
  JOIN question_versions v ON v.question_id=r.id AND v.version=r.version`;

export const reasons=['Concept gap','Calculation slip','Misread question','Time pressure','Other'];
const reason=z.enum(reasons);
export const reasonFilter=reason.or(z.literal('')).default('');
export const annotation=z.object({questionId:z.string().min(1).max(200),reason:reasonFilter,note:z.string().trim().max(1000).default('')});
const page=z.number().int().min(0).max(100000).default(0);
export const pageSize=20;

export function historyQuery(input,userId) {
  const settings=z.object({kind:z.enum(['completed','mock','unfinished']),page}).parse(input);
  const filter={completed:'finished IS NOT NULL',mock:"mode='mock'",unfinished:'finished IS NULL'}[settings.kind];
  const order={completed:'finished',mock:'COALESCE(finished,started)',unfinished:'started'}[settings.kind];
  return [`SELECT id,title,mode,started,deadline,finished,json_remove(result,'$.groups') AS result
    FROM sessions WHERE user_id=? AND ${filter} ORDER BY ${order} DESC,rowid DESC LIMIT ? OFFSET ?`,
    userId,pageSize+1,settings.page*pageSize];
}
export function historyRow(s) {
  return {id:s.id,title:s.title,mode:s.mode,started:s.started,deadline:s.deadline,finished:s.finished,result:s.result?JSON.parse(s.result):null};
}
export function notebookQuery(input,userId) {
  const settings=z.object({reason:reasonFilter,page}).parse(input);
  return [`WITH attempts AS (
    SELECT i.question_id,i.question_version,i.selected,i.option_order,s.finished,
      ROW_NUMBER() OVER(PARTITION BY i.question_id ORDER BY s.finished DESC,s.rowid DESC) AS attempt
    FROM sessions s JOIN session_items i ON i.session_id=s.id
    WHERE s.user_id=? AND s.finished IS NOT NULL AND i.selected IS NOT NULL
  )
  SELECT a.question_id AS id,v.body->>'prompt' AS prompt,v.body->>'topic' AS topic,
    json_extract(v.body,'$.options[' || json_extract(a.option_order,'$[' || a.selected || ']') || ']') AS selected,
    json_extract(v.body,'$.options[' || (v.body->>'answer') || ']') AS correct,
    v.body->>'explanation' AS explanation, r.due,COALESCE(n.reason,'') AS reason,COALESCE(n.note,'') AS note
  FROM attempts a JOIN question_versions v ON v.question_id=a.question_id AND v.version=a.question_version
  LEFT JOIN mistake_notes n ON n.user_id=? AND n.question_id=a.question_id
  LEFT JOIN revision r ON r.user_id=? AND r.question_id=a.question_id
  WHERE a.attempt=1 AND json_extract(a.option_order,'$[' || a.selected || ']')<>v.body->>'answer'
    AND (?='' OR n.reason=?) ORDER BY a.finished DESC,a.question_id LIMIT ? OFFSET ?`,
    userId,userId,userId,settings.reason,settings.reason,pageSize+1,settings.page*pageSize];
}
export function pageResult(rows,transform=x=>x) {
  return {rows:rows.slice(0,pageSize).map(transform),more:rows.length>pageSize};
}

export const activitySchema=z.object({id:z.string().min(1).max(200),index:z.number().int().min(0).max(99),visible:z.boolean()});
// A missing heartbeat can contribute at most one minute after the last observation.
export const activitySql=`UPDATE session_items SET
  seconds=seconds+COALESCE(MAX(0,MIN(60000,?-started_view))/1000,0),
  started_view=CASE WHEN ? THEN ? END
  WHERE session_id=? AND position=? AND EXISTS (
    SELECT 1 FROM sessions WHERE id=session_items.session_id AND user_id=? AND position=session_items.position
      AND finished IS NULL AND (deadline IS NULL OR deadline>?))`;
