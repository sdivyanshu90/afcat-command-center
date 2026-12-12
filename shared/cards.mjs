import { z } from 'zod';
import { dateKey } from './calendar.mjs';

export const readCardProgress='SELECT card_key AS key,stage,due_day AS due,reviewed_day AS reviewed FROM card_reviews WHERE user_id=?';
const schema=z.object({key:z.string().min(3).max(200), recalled:z.boolean()}).strict();
const spacing=[1,1,3,7,14,30];

export function cardRequest(input,taxonomy) {
  const rating=schema.parse(input);
  const note=rating.key.startsWith('news|')?rating.key.slice(5):null;
  if(note===null && !Object.entries(taxonomy).some(([s,topics])=>topics.some(([topic])=>rating.key===s+'|'+topic))) {
    throw Object.assign(Error('Unknown lesson card.'),{status:400});
  }
  return {...rating,note};
}

export function rateCard(userId,rating,previous,noteExists,now) {
  if(rating.note!==null && !noteExists)throw Object.assign(Error('Current affairs card unavailable.'),{status:404});
  const today=dateKey(now);
  if(previous && previous.due>today){
    // A repeated click or retry must not advance the schedule a second time.
    if(previous.reviewed===today && (previous.stage>0)===rating.recalled)return {progress:previous};
    throw Object.assign(Error('This card is already scheduled. Refresh to see its next review.'),{status:409});
  }
  const stage=rating.recalled?Math.min((previous?.stage??0)+1,spacing.length-1):0;
  const due=dateKey(now+spacing[stage]*86400000);
  return {progress:{key:rating.key,stage,due,reviewed:today},
    mutation:[`INSERT INTO card_reviews(user_id,card_key,stage,due_day,reviewed_day) VALUES(?,?,?,?,?)
      ON CONFLICT(user_id,card_key) DO UPDATE SET stage=excluded.stage,due_day=excluded.due_day,reviewed_day=excluded.reviewed_day
      WHERE card_reviews.due_day<=excluded.reviewed_day`,userId,rating.key,stage,due,today]};
}
