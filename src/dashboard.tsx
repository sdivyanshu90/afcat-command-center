import { useState } from 'react';
import { CalendarDays, Check, Clock3, ClipboardList, Flame, Play, Target, Timer, ListChecks } from 'lucide-react';
import { Sky, SubjectMark } from './aviation';
import { duration, ids, openTask, subjectShort, studyTask, displayTitle, type Dash, type Practice, type Task } from './types';

type Props={
  data:Dash;go:(path:string)=>void;practice:(s:Partial<Practice>)=>void;
  open:(id:string)=>void;task:(t:Task,done:boolean)=>Promise<void>;
};
const number=new Intl.NumberFormat('en-IN');
function dateLabel(date:string,day=false){
  return new Intl.DateTimeFormat('en-IN',{weekday:day?'long':undefined,day:'numeric',month:'long',year:'numeric',
    timeZone:'Asia/Kolkata'}).format(new Date(date+'T00:00:00+05:30'));
}
const actionName=(t:Task)=>studyTask(t)?'Start lesson':t.route==='affairs'?'Read notes':t.route==='revision'?'Review':'Practise';
const taskName=(t:Task)=>t.id==='practice'?(t.mode==='timed'?'Timed practice & review':'MCQ practice & review'):t.title;
function taskType(t:Task){
  if(t.id==='current')return t.route==='affairs'?'News & events':'Recall check';
  if(t.id==='practice')return t.questions+' questions';
  if(t.id==='revision')return 'Recall & retry';
  return subjectShort[t.subject];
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
  return <section className="card plan-panel" aria-labelledby="plan-title">
    <header className="board-heading">
      <h2 id="plan-title">Today’s study plan</h2>
      <button className="text-button" onClick={()=>go('curriculum')}>View curriculum</button>
    </header>
    <div className="day-total">
      <span>{done.length} of {d.tasks.length} complete</span>
      <span><Clock3 size={15} aria-hidden/>{d.profile.minutes-mins} min left</span>
    </div>
    <progress className="day-progress" value={mins} max={d.profile.minutes} aria-label="Planned minutes completed"/>
    <ul className="day-list">
      {d.tasks.map(t=><li className={t.done?'finished':''} key={t.key}>
        <label className="day-check">
          <input type="checkbox" aria-label={'Complete '+taskName(t)} checked={saving?.key===t.key?saving.done:t.done} disabled={!!saving} onChange={()=>void toggle(t)}/>
          <span><Check size={14} strokeWidth={3} aria-hidden/></span>
        </label>
        <button type="button" className="day-open" onClick={()=>openTask(t,d.profile,practice,go)}>
          <span className="day-text">
            <strong>{taskName(t)}</strong>
            <small>{taskType(t)} <span className="day-time"><span className="meta-dot"/>{t.minutes} min</span></small>
          </span>
          {saving?.key===t.key?<span className="day-link">Saving…</span>:t===first?<span className="day-start">{actionName(t)}</span>:<span className="day-link">{t.done?'Revisit':studyTask(t)?'Study':actionName(t)}</span>}
        </button>
      </li>)}
    </ul>
    <span className="sr-only" role="status">{saving?'Saving task':done.length+' of '+d.tasks.length+' tasks complete'}</span>
    {error&&<p role="alert" className="error">{error}</p>}
    {!first&&<p className="success-note">Today’s tasks are complete. <a href="#revision">Browse recall cards</a></p>}
  </section>;
}

function ExamDate({data:d}:{data:Dash}){
  return <section className="exam-date" aria-label="Exam countdown">
    <Sky/>
    <div className="exam-copy">
      <h2>{d.blueprint.label}</h2>
      <p><strong>{d.days}</strong> {d.days===1?'day':'days'} left</p>
      <time dateTime={d.blueprint.date}>{dateLabel(d.blueprint.date)}</time>
    </div>
  </section>;
}

function Progress({data:d,go,open}:Props){
  const answered=d.totals.correct+d.totals.incorrect;
  const accuracy=answered?Math.round(100*d.totals.correct/answered)+'%':'—';
  const stats=[
    {label:'Answered',value:number.format(answered),Icon:ListChecks},
    {label:'Accuracy',value:accuracy,Icon:Target},
    {label:'Study time',value:d.totals.seconds?duration(d.totals.seconds):'0 min',Icon:Timer},
    {label:'Study streak',value:d.streak+(d.streak===1?' day':' days'),Icon:Flame}
  ];
  return <section className="card progress-panel" aria-labelledby="progress-title">
    <header className="board-heading">
      <h2 id="progress-title">Your progress</h2>
      <button className="text-button" onClick={()=>go('analytics')}>View analytics</button>
    </header>
    <dl className="activity-numbers">
      {stats.map(({label,value,Icon})=><div key={label}><dt><Icon size={16} aria-hidden/>{label}</dt><dd>{value}</dd></div>)}
    </dl>
    <div className="last-mock"><span>Latest mock</span>
      <button className="text-button" onClick={()=>d.latest?open(d.latest.id):go('mocks')}>
        {d.latest?d.latest.score+' / '+d.blueprint.count*d.blueprint.correct:'Take your first mock'}
      </button>
    </div>
  </section>;
}

function Subjects({data:d,practice}:Props){
  return <section className="subjects-panel" aria-labelledby="subjects-title">
    <div className="board-heading">
      <h2 id="subjects-title">Practice by subject</h2>
      <span>{number.format(d.count)} questions</span>
    </div>
    <div className="course-list">
      {ids.map(id=>{
        const core=d.taxonomy[id].filter(row=>row[3]!=='supporting');
        const history=d.topics.filter(t=>t.subject===id);
        const complete=history.filter(t=>t.attempts>=3&&t.correct*4>=t.attempts*3&&core.some(([name])=>t.topic===name)).length;
        const count=d.inventory.filter(r=>r.subject===id).reduce((n,r)=>n+r.count,0);
        return <button className="course card" key={id} onClick={()=>practice({subject:id})}>
          <SubjectMark subject={id}/>
          <span className="course-name">{subjectShort[id]}</span>
          <span className="course-count">{number.format(count)} questions</span>
          <progress aria-label={subjectShort[id]+' topics mastered'} value={complete} max={core.length}/>
          <span className="course-progress">{complete} of {core.length} topics mastered</span>
        </button>;
      })}
    </div>
    <p className="coverage-note">{d.coverage} of {d.syllabusTotal} core topics mastered. Aim for at least 75% accuracy across three or more answers per topic.</p>
  </section>;
}

export function Dashboard(props:Props){
  const {data:d,practice,go,open}=props;
  const resume=d.history.find(s=>s.id===d.resume);
  const dueCards=d.cards.progress.filter(c=>c.due<=d.cards.today).length;
  const weak=d.weakest.find(t=>d.profile.scope==='all'||t.subject===d.profile.priority);
  return <div className="dashboard">
    <header className="dashboard-intro">
      <div>
        <h1>{d.account?'Welcome back':'Welcome'}, {d.profile.name}.</h1>
        <time dateTime={d.cards.today}><CalendarDays size={16} aria-hidden/>{dateLabel(d.cards.today,true)}</time>
      </div>
      <div className="actions">
        <button className="secondary" onClick={()=>go('mocks')}><ClipboardList size={17} aria-hidden/>Full mock</button>
        <button className="primary" onClick={()=>practice({})}>
          <Play size={15} fill="currentColor" aria-hidden/>Start practice
        </button>
      </div>
    </header>
    {resume&&<div className="resume-row"><span>In progress <strong>{displayTitle(resume.title)}</strong></span>
      <button className="text-button" onClick={()=>open(resume.id)}>Resume session</button></div>}
    <div className="board">
      <DailyPlan {...props}/>
      <div className="board-detail">
        <ExamDate data={d}/>
        <Progress {...props}/>
      </div>
    </div>
    {(d.due||dueCards)?<div className="resume-row">
      <span>Due for review <strong>{d.due} {d.due===1?'question':'questions'} and {dueCards} {dueCards===1?'card':'cards'}</strong></span>
      <button className="text-button" onClick={()=>go('revision')}>Open revision</button>
    </div>:weak?<div className="resume-row">
      <span>Revisit <strong>{weak.topic}</strong> · {weak.correct} of {weak.attempts} answered correctly</span>
      <button className="text-button" onClick={()=>practice({subject:weak.subject,topic:weak.topic,count:5})}>Practise topic</button>
    </div>:null}
    <Subjects {...props}/>
    {(!d.account||d.account.guest)&&<p className="guest-message">Studying as a guest. <a href="#profile">Create an account</a> to save your progress across devices.</p>}
  </div>;
}
