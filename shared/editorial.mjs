import { z } from 'zod';
import taxonomy from '../data/curriculum.json' with {type:'json'};

const classifications = ['OFFICIAL_PREVIOUS_YEAR','OFFICIAL_MODEL','LICENSED_PREVIOUS_YEAR','MEMORY_BASED_RECONSTRUCTION','ORIGINAL_AFCAT_STYLE','TREND_INFORMED_PRACTICE'];
const short = z.string().trim().min(1).max(200);
const httpUrl = z.string().url().refine(url => /^https?:\/\//i.test(url), 'Use an HTTP or HTTPS URL');
const question = z.object({
  subject:z.enum(['ga','en','num','rea']), topic:short, subtopic:short, prompt:z.string().trim().min(12).max(5000),
  options:z.array(z.string().trim().min(1).max(650)).length(4), answer:z.number().int().min(0).max(3),
  explanation:z.string().trim().min(20).max(3500), difficulty:z.enum(['Easy','Medium','Hard']),
  source:z.string().trim().min(4).max(800), diagram:z.string().max(3000).optional(), hint:z.string().max(700).optional(),
  objective:short.optional(), style:short.optional(), family:z.string().trim().min(1).max(100).optional(),
  concept:short.optional(), variantGroup:short.optional(), mockEligible:z.boolean().optional(), references:z.array(httpUrl).max(6).optional(), classification:z.enum(classifications).default('ORIGINAL_AFCAT_STYLE'),
  year:z.number().int().min(2000).max(2100).optional(), cycle:z.enum(['01','02']).optional(), permission:short.optional(),
  number:z.number().int().positive().optional(), verifiedOn:z.string().date().optional(), reviewBy:z.string().date().optional()
}).superRefine((q, ctx) => {
  const reject = message => ctx.addIssue({code:'custom',message});
  if (new Set(q.options.map(normalize)).size !== 4) reject('Options must be distinct.');
  if (!taxonomy[q.subject].some(([name]) => name === q.topic)) reject('Topic must belong to the subject taxonomy.');
  if (q.reviewBy && q.verifiedOn && q.reviewBy<q.verifiedOn) reject('The review date cannot precede the verification date.');
  if (['OFFICIAL_PREVIOUS_YEAR','LICENSED_PREVIOUS_YEAR','MEMORY_BASED_RECONSTRUCTION'].includes(q.classification) && (!q.year || !q.cycle || !q.permission)) reject('Historical content requires year, cycle and publication permission.');
  if (q.classification === 'OFFICIAL_MODEL' && !q.permission) reject('Model content requires publication permission.');
});
const profileSchema = z.object({name:z.string().trim().min(1).max(60),level:z.enum(['Beginner','Intermediate','Advanced']),minutes:z.number().int().min(15).max(480),priority:z.enum(['ga','en','num','rea']),scope:z.enum(['priority','all']),target:z.number().int().min(0).max(300).nullable(),confidence:z.partialRecord(z.enum(['ga','en','num','rea']),z.number().int().min(1).max(5)).default({})});
const defaults = {name:'Cadet',level:'Beginner',minutes:180,priority:'ga',scope:'priority',target:null,confidence:{}};
const initial = {label:'AFCAT 01/2027',date:'2027-01-31',duration:120,count:100,correct:3,wrong:-1,blank:0,split:{ga:30,en:25,num:20,rea:25}};
function normalize(value) { return value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim(); }
const transitions={draft:['validated','rejected'],validated:['review','rejected'],review:['verified','rejected'],verified:['published','rejected'],published:['unpublished'],unpublished:['review'],rejected:['draft']};

const transitionRequest=z.object({
  id:short.optional(),ids:z.array(short).max(500).optional(),state:z.enum(Object.keys(transitions)),
  notes:z.string().trim().max(2000).default(''),
  expected:z.array(z.object({id:short,version:z.number().int().positive(),state:z.enum(Object.keys(transitions))})).max(500).optional()
});
const reject=(status,message)=>{throw Object.assign(Error(message),{status});};

export function reviewSelection(input) {
  const {id,ids,state,notes,expected}=transitionRequest.parse(input);
  const selected=[...new Set(ids??(id?[id]:[]))];
  if(!selected.length)reject(400,'Select at least one question.');
  if(['verified','rejected'].includes(state)&&!notes)reject(400,'Record the basis for this review.');
  const before=expected&&new Map(expected.map(e=>[e.id,e]));
  if(before&&(selected.length!==before.size||!selected.every(key=>before.has(key))))reject(400,'The reviewed selection has changed.');
  return {selected,state,notes,validate(rows){
    if(rows.length!==selected.length)reject(409,'A selected question is missing.');
    for(const row of rows) {
      const seen=before?.get(row.id);
      if(seen&&(seen.version!==row.version||seen.state!==row.state))reject(409,'The question or its status changed. Refresh and review the current version.');
      if(!transitions[row.state].includes(state))reject(409,'A selected question cannot move to '+state+'.');
      if(state==='validated')question.parse(JSON.parse(row.body));
    }
  }};
}

export {normalize,short,question,profileSchema,defaults,initial,transitions};
