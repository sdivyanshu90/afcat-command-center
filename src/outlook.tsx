import { useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { fmtDate, guidePath, subjectShort, type Dash, type Practice } from './types';

const weekday=new Intl.DateTimeFormat('en-IN',{weekday:'short',timeZone:'Asia/Kolkata'});

function StageTip({data:d}:{data:Dash}){
  if(d.days===0)return <p>The scheduled exam date has arrived. Check the current <a href={d.research.notification}>cycle notice</a> before setting your next study target.</p>;
  switch(d.stage){
    case 'Final Revision':
      return <p>Keep drills short this week. Revisit missed answers in your <a href="#mistakes">Mistake Notebook</a>, then recall the key idea without the options.</p>;
    case 'Mock Examination Training':
    case 'Examination Application': {
      const duration=d.blueprint.duration;
      const fits=d.profile.scope==='all' && d.profile.minutes>=duration+30;
      return <p>Use the timed drill to practise pacing. {fits?'For a mock day, replace the regular plan with ':'For a full mock, reserve a separate block of '}
        {duration} uninterrupted minutes and 30 minutes for review.{' '}
        {d.latest?<a href={'#session/'+d.latest.id}>Review your last mock</a>:<a href="#mocks">Choose a full mock</a>}</p>;
    }
    case 'Weakness Elimination':
      return <p>Work through the weakest topic in your plan without a timer. Write down the first step you missed and check it on a fresh question. <a href="#analytics">See topic results</a></p>;
    case 'Syllabus Development':
      return <p>Alternate the two study topics below. At the end of each block, explain the main idea from memory before checking the guide.</p>;
    default:
      return <p>Start with the core guide. Work through the example on paper, then answer the recall prompt before checking the solution.</p>;
  }
}

export function PreparationStages({data:d}:{data:Dash}){
  return <section className="card panel">
    <h2>Preparation stages</h2>
    <div className="stages">{d.stages.map(s=><span key={s} aria-current={s===d.stage?'step':undefined}
      className={'pill '+(s===d.stage?'':'neutral')}>{s}</span>)}</div>
    <StageTip data={d}/>
  </section>;
}

export function StudyOutlook({data:d,practice}:{data:Dash;practice:(s:Partial<Practice>)=>void}){
  const [date,setDate]=useState('');
  const day=d.outlook.find(r=>r.day===date)??d.outlook[0];
  if(!day)return null;
  const all=d.profile.scope==='all';
  const [core,secondary,current,drill,revision]=d.tasks;
  const reviews=day.mcqs+day.cards;
  return <section className="card panel outlook">
    <div className="panel-title">
      <h2>Study outlook</h2><CalendarDays size={19} aria-hidden/>
    </div>
    <p>{all?'Your priority subject stays first. The other three rotate, with an extra session each week for the lowest confidence rating.':
      'Both study blocks focus on '+subjectShort[d.profile.priority]+'.'} Topics can change as you practise.</p>
    <div className="outlook-dates" role="group" aria-label="Study dates in India">
      {d.outlook.map((row,i)=><button key={row.day} type="button" aria-pressed={day.day===row.day}
        onClick={()=>setDate(row.day)}>
        <small>{i?weekday.format(new Date(row.day+'T00:00:00+05:30')):'Today'}</small>{' '}
        <strong>{Number(row.day.slice(-2))}<span className="sr-only"> {fmtDate(row.day).split(' ').slice(1).join(' ')}</span></strong>
      </button>)}
    </div>
    <div aria-live="polite" aria-atomic="true">
      <h3>{fmtDate(day.day)} · {d.profile.minutes} minutes</h3>
      <div className="outlook-topics">
        {[day.core,day.secondary].map(({subject,topic},i)=><div key={i}>
          <small>{subjectShort[subject]} · {(i?secondary:core).minutes} min</small>
          {topic?<a href={'#'+guidePath(subject,topic)}>{topic}</a>:<span>Choose a topic from the syllabus map.</span>}
        </div>)}
      </div>
      <p>{current.title} · {current.minutes} min<br/>
        {drill.minutes} min for {day.questions} {day.mode==='timed'?'timed':'untimed'} {day.questions===1?'MCQ':'MCQs'} and answer review{day.questions?' · '+(day.difficulty||'Mixed levels'):''}</p>
      <p>{revision.minutes} min for revision. {reviews?'On the schedule · '+day.mcqs+' '+(day.mcqs===1?'MCQ':'MCQs')+' and '+day.cards+' '+(day.cards===1?'card':'cards')+'.':'Try some new recall cards.'}</p>
    </div>
    <div className="actions">
      {!!day.questions&&<button className="secondary" onClick={()=>practice({...day.core,count:day.questions,
        mode:day.mode,difficulty:day.difficulty})}>Configure this drill</button>}
      <a className="text-button" href={all?'#revision':'#revision/'+d.profile.priority}>View review schedule</a>
    </div>
    <small>India time. Today includes overdue reviews. Later dates count only reviews scheduled for that date.</small>
  </section>;
}
