import { useState } from 'react';
import { Check } from 'lucide-react';
import { SubjectMark } from './aviation';
import { duration, ids, openTask, subjectShort, studyTask, displayTitle, type Dash, type Practice, type Task } from './types';

type Props={
  data:Dash;go:(path:string)=>void;practice:(s:Partial<Practice>)=>void;
  open:(id:string)=>void;task:(t:Task,done:boolean)=>Promise<void>;
};
const number=new Intl.NumberFormat('en-IN');
function dateLabel(date:string,short=false){
  return new Intl.DateTimeFormat('en-GB',{weekday:short?'short':undefined,day:'numeric',month:short?'short':'long',year:'numeric',
    timeZone:'Asia/Kolkata'}).format(new Date(date+'T00:00:00+05:30'));
}
const actionName=(t:Task)=>studyTask(t)?'Start lesson':t.route==='affairs'?'Read notes':t.route==='revision'?'Review':'Practise';
const taskName=(t:Task)=>t.id==='practice'?(t.mode==='timed'?'Timed MCQs':'MCQ practice'):t.title;

function Countdown({data:d,go,practice,open}:Props){
  const resume=d.history.find(s=>s.id===d.resume);
  const title=d.days>0?d.days+(d.days===1?' day':' days')+' to go':d.cards.today===d.blueprint.date?'Exam day':'Exam ended';
  return <header className="panorama" aria-label="Exam countdown">
    <div className="frame">
      <p><strong>{d.blueprint.label}</strong><time dateTime={d.blueprint.date}>{dateLabel(d.blueprint.date)}</time></p>
      <h1>{title}<span>.</span></h1>
      <div className="actions">
        {resume?<button className="primary" onClick={()=>open(resume.id)} title={displayTitle(resume.title)}>Resume session</button>:
          <button className="primary" onClick={()=>practice({})}>Start practice</button>}
        <button className="secondary" onClick={()=>go('mocks')}>Full mock</button>
      </div>
      {resume&&<p className="resume-caption">{displayTitle(resume.title)}</p>}
    </div>
  </header>;
}

function DailyPlan({data:d,go,practice,task}:Props){
  const [saving,setSaving]=useState<{key:string;done:boolean}|null>(null);
  const [error,setError]=useState('');
  const done=d.tasks.filter(t=>t.done);
  const mins=done.reduce((total,t)=>total+t.minutes,0);
  const first=d.tasks.find(t=>!t.done);
  async function toggle(t:Task){
    if(saving)return;
    setError('');setSaving({key:t.key,done:!t.done});
    try{await task(t,!t.done);}
    catch(err){setError((err as Error).message);}
    finally{setSaving(null);}
  }
  return <section className="plan-panel" aria-labelledby="plan-title">
    <header className="plan-heading">
      <h2 id="plan-title">Today’s plan</h2>
      <time dateTime={d.cards.today}>{dateLabel(d.cards.today,true)}</time>
    </header>
    <progress className="day-progress" value={mins} max={d.profile.minutes} aria-label="Planned minutes completed"/>
    <div className="day-total" role="status">
      <span>{done.length} of {d.tasks.length} complete</span>
      <span>{d.profile.minutes-mins} min left</span>
    </div>
    <ul className="day-list">
      {d.tasks.map(t=><li className={t.done?'finished':''} key={t.key}>
        <label className="day-check">
          <input type="checkbox" aria-label={'Complete '+taskName(t)} checked={saving?.key===t.key?saving.done:t.done}
            disabled={!!saving} onChange={()=>void toggle(t)}/>
          <span><Check size={15} strokeWidth={3} aria-hidden/></span>
        </label>
        <button type="button" className="day-open" onClick={()=>openTask(t,d.profile,practice,go)} title={t.objective}>
          <strong>{taskName(t)}</strong>
          <span className="day-time">{t.minutes} min</span>
          {saving?.key===t.key?<span className="day-saving">Saving…</span>:t===first?
            <span className="day-start">{actionName(t)}</span>:
            <span className="day-link">{t.done?'Revisit':actionName(t)}</span>}
        </button>
      </li>)}
    </ul>
    {error&&<p role="alert" className="error">{error}</p>}
    {!first&&<p className="success-note">Today’s tasks are complete. <a href="#/revision">Browse recall cards</a></p>}
    <a className="board-link" href="#/curriculum">View curriculum</a>
  </section>;
}

function Subjects({data:d,practice}:Props){
  return <section className="subjects-panel" aria-labelledby="subjects-title">
    <h2 id="subjects-title">Practice by subject</h2>
    <div className="course-list">
      {ids.map(id=>{
        const count=d.inventory.filter(r=>r.subject===id).reduce((n,r)=>n+r.count,0);
        const name=id==='rea'?'Reasoning & Military Aptitude':subjectShort[id];
        return <button className="course" key={id} onClick={()=>practice({subject:id})}>
          <SubjectMark subject={id}/>
          <span className="course-copy">
            <strong>{name}</strong>{' '}
            <span className="course-count">{number.format(count)} questions</span>
          </span>
        </button>;
      })}
    </div>
    <button className="board-link" onClick={()=>practice({})}>Browse all {number.format(d.count)} questions</button>
  </section>;
}

function Progress({data:d,open,go}:Props){
  const answered=d.totals.correct+d.totals.incorrect;
  const stats=[
    ['Answered',number.format(answered)],
    ['Accuracy',answered?Math.round(100*d.totals.correct/answered)+'%':'—'],
    ['Study time',d.totals.seconds?duration(d.totals.seconds):'0 min'],
    ['Study streak',d.streak+(d.streak===1?' day':' days')]
  ];
  return <section className="progress-panel" aria-labelledby="progress-title">
    <header className="board-heading">
      <h2 id="progress-title">Your progress</h2>
      <a className="board-link" href="#/analytics">View analytics</a>
    </header>
    <dl className="activity-numbers">
      {stats.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
    <div className="last-mock"><span>Latest mock</span>
      <button className="board-link" onClick={()=>d.latest?open(d.latest.id):go('mocks')}>
        {d.latest?d.latest.score+' / '+d.blueprint.count*d.blueprint.correct:'Take your first mock'}
      </button>
    </div>
  </section>;
}

function Mastery({data:d}:{data:Dash}){
  return <section className="mastery-panel" aria-labelledby="mastery-title">
    <header className="board-heading">
      <h2 id="mastery-title">Topic mastery</h2>
      <span>{d.coverage} of {d.syllabusTotal}</span>
    </header>
    {ids.map(id=>{
      const core=d.taxonomy[id].filter(row=>row[3]!=='supporting');
      const complete=d.topics.filter(t=>t.subject===id&&t.attempts>=3&&t.correct*4>=t.attempts*3&&core.some(([name])=>t.topic===name)).length;
      return <div key={id} className="subject-progress">
        <span>{subjectShort[id]}</span>
        <progress aria-label={subjectShort[id]+' topics mastered'} value={complete} max={core.length}/>
        <span>{complete} / {core.length}</span>
      </div>;
    })}
    <p className="coverage-note">Aim for at least 75% accuracy across three or more answers per core topic.</p>
  </section>;
}

export function Dashboard(props:Props){
  const {data:d,practice,go}=props;
  const dueCards=d.cards.progress.filter(c=>c.due<=d.cards.today).length;
  const weak=d.weakest.find(t=>d.profile.scope==='all'||t.subject===d.profile.priority);
  return <div className="dashboard">
    <Countdown {...props}/>
    <div className="frame dashboard-body">
      <div className="board"><DailyPlan {...props}/><Subjects {...props}/></div>
      {(d.due||dueCards)?<div className="resume-row">
        <span>Due for review <strong>{d.due} {d.due===1?'question':'questions'} and {dueCards} {dueCards===1?'card':'cards'}</strong></span>
        <button className="board-link" onClick={()=>go('revision')}>Open revision</button>
      </div>:weak?<div className="resume-row">
        <span>Revisit <strong>{weak.topic}</strong> · {weak.correct} of {weak.attempts} answered correctly</span>
        <button className="board-link" onClick={()=>practice({subject:weak.subject,topic:weak.topic,count:5})}>Practise topic</button>
      </div>:null}
      <div className="board progress-board"><Progress {...props}/><Mastery data={d}/></div>
      {(!d.account||d.account.guest)&&<p className="guest-message">Studying as a guest. <a href="#/profile">Create an account</a> to save your progress across devices.</p>}
    </div>
  </div>;
}
