import { z } from 'zod';
import analogies from '../data/drafts/analogies.json' with {type:'json'};
import events from '../data/drafts/events.json' with {type:'json'};
import notes from '../data/affairs-2026-12.json' with {type:'json'};
import people from '../data/drafts/personalities.json' with {type:'json'};
import analysis from '../data/exam-analysis.json' with {type:'json'};
import research from '../data/research.json' with {type:'json'};

const modelSources=analysis.models.map(m=>m.url);
const methods={
  'Averages and Percentages':['num','Percentage Change','Inverse percentage change'],
  'Ratio and Proportion':['num','Direct Proportion','Shares from a difference'],
  'Time and Work':['num','Combined Work','Combined daily rate'],
  'Profit and Loss':['num','Discount','Sale price after successive discounts'],
  'Coding-Decoding':['rea','Substitution','Fixed cyclic shift'],
  'Directional Reasoning':['rea','Displacement','Three-leg displacement'],
  'Analogies':['en','Lexical Relations','Word relationships'],
  'Current Affairs':['ga','National Current Affairs','Dated public events'],
  'Personalities':['ga','Personalities','Institutions and contributions']
};
export const draftCollections=Object.entries(methods).map(([topic,[subject,,method]])=>({
  topic,subject,method,size:({'Current Affairs':events.length,'Personalities':people.length,'Analogies':analogies.length})[topic]??null,
  evidence:analysis.findings.find(entry=>entry.subject===subject).anchors
}));
export const draftSchema=z.object({
  count:z.number().int().min(1).max(30),
  topic:z.enum(Object.keys(methods))
});
const words=['MAP','AIR','BEND','NEST','PLAN','MINT','EAST','LIST','WORD','PARK','LINE','NOTE','SAND','RISE','KITE','ROSE','BLUE','JAZZ','CITY','QUIZ','STAR','LAMP','TIME','TIDE','FARM','DUST','LAKE','EXIT','KING','PATH'];
const shift=(word,by)=>[...word].map(c=>String.fromCharCode(65+(c.charCodeAt(0)-65+by+26)%26)).join('');

function* arithmetic(topic){
  for(let a=4;a<=23;a++)for(let b=2;b<=9;b++){
    if(topic==='Averages and Percentages'){
      const initial=100*a,rate=5*b,final=(100+rate)*a;
      yield {prompt:'After an increase of '+rate+'%, a library holds '+final+' maps. How many maps did it have before the increase?',
        correct:initial,alternatives:[initial+rate,initial-rate,initial+5],
        explanation:'The final number is '+(100+rate)+'% of the original. Divide '+final+' by '+(100+rate)+' and multiply by 100 to get '+initial+' maps.'};
    } else if(topic==='Ratio and Proportion'){
      const small=a*b,large=(a+3)*b;
      yield {prompt:'The numbers of blue and white files are in the ratio '+(a+3)+' to '+a+'. There are '+3*b+' more blue files. How many files are there altogether?',
        correct:large+small,alternatives:[large,small,large+small-b],
        explanation:'The difference of three parts equals '+3*b+' files, so one part is '+b+'. The total is '+(2*a+3)+' parts, giving '+(large+small)+' files.'};
    } else if(topic==='Time and Work'){
      const x=a*(b+1),y=a*b*(b+1);
      yield {prompt:'Two teams can finish a survey independently in '+x+' and '+y+' days. At their usual constant rates, how many days will they take working together?',
        correct:a*b,alternatives:[a*b-1,a*b+1,a*b-a],
        explanation:'Measure the job in '+y+' units. The teams complete '+b+' units and 1 unit per day. Together they take '+y+' ÷ '+(b+1)+' = '+a*b+' days.'};
    } else {
      const price=100*a,rate=5*b,sale=price*(100-rate)/100*9/10;
      yield {prompt:'A shop offers successive discounts of '+rate+'% and 10% on a marked price of ₹'+price+'. What is the final price in rupees?',
        correct:sale,alternatives:[a*(90-rate),a*(100-rate),a*(95-rate)],
        explanation:'After the first discount, the price is ₹'+a*(100-rate)+'. Multiply this by 0.90 for the second discount to obtain ₹'+sale+'.'};
    }
  }
}

function* reasoning(topic) {
  if(topic==='Coding-Decoding'){
    for(const word of words)for(let k=1;k<=6;k++){
      yield {prompt:'A code shifts every letter by the same number of places forward, wrapping after Z. If HELP becomes '+shift('HELP',k)+', how is '+word+' written?',
        correct:shift(word,k),alternatives:[shift(word,-k),shift(word,k+1),shift(word,k-1)],
        explanation:'H moves forward by '+k+' position'+(k===1?'':'s')+'. Apply the shift to each letter of '+word+' to obtain '+shift(word,k)+'.'};
    }
  } else {
    for(let scale=1;scale<=7;scale++)for(let excess=1;excess<=9;excess++){
      const north=3*scale+excess,east=4*scale;
      yield {prompt:'A walker goes '+north+' m north, '+east+' m east and finally '+excess+' m south. How far in metres is the walker from the starting point in a straight line?',
        correct:5*scale,alternatives:[7*scale,north+east+excess,scale],
        explanation:'The net distances are '+3*scale+' m north and '+east+' m east. The perpendicular legs form a scaled 3, 4, 5 triangle, giving '+5*scale+' m.'};
    }
  }
}

function* candidates(topic) {
  if(topic==='Analogies'){
    for(const a of analogies)yield {...a,prompt:'Complete the analogy. '+a.first+' is to '+a.second+' as '+a.third+' is to which word or phrase?'};
  }else if(topic==='Personalities'){
    yield* people;
  }else if(topic==='Current Affairs'){
    for(const row of events){
      const note=notes.find(entry=>entry.title===row.event);
      const subtopic=note.category==='International Affairs'?'International Current Affairs':
        note.category==='Defence'?'Defence Current Affairs':'National Current Affairs';
      yield {...row,subtopic,source:note.url,explanation:note.summary};
    }
  }else if(methods[topic][0]==='num')yield* arithmetic(topic);
  else yield* reasoning(topic);
}

export function prepareDrafts({topic,count},existing,shuffle,normalize) {
  const [subject,subtopic,method]=methods[topic];
  const seen=new Set(existing.map(row=>normalize(row.prompt)));
  const unique=[];
  for(const row of candidates(topic)){
    const key=normalize(row.prompt);
    if(seen.has(key))continue;
    seen.add(key);
    unique.push(row);
  }
  if(unique.length<count)throw Object.assign(Error('Only '+unique.length+' unused drafts remain for '+topic+'. Choose a smaller batch or another topic.'),{status:409});
  return shuffle(unique).slice(0,count).map(row=>{
    const options=shuffle([row.correct,...row.alternatives].map(String));
    if(new Set(options.map(normalize)).size!==4)throw Error('Ambiguous options in '+topic+' draft.');
    return {subject,topic,subtopic:row.subtopic??subtopic,prompt:row.prompt,options,answer:options.indexOf(String(row.correct)),
      explanation:row.explanation,difficulty:row.difficulty??'Medium',source:row.source??research.notification,
      references:modelSources,classification:'ORIGINAL_AFCAT_STYLE',
      style:subject==='num'?'Short numerical application':subject==='ga'?'Factual recall':method,
      family:subject==='ga'||subject==='en'?undefined:method,concept:method};
  });
}
