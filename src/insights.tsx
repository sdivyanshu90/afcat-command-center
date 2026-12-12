import { useState } from 'react';
import { CalendarDays, CheckCircle2, Clock3, Target } from 'lucide-react';
import { displayTitle, duration, fmtDate, guidePath, ids, subjectShort, type Dash, type Practice, type Subject } from './types';

function shortDay(day:string){
  return new Intl.DateTimeFormat('en-IN',{weekday:'short',timeZone:'Asia/Kolkata'}).format(new Date(day+'T00:00:00+05:30'));
}

export function Week({data}:{data:Dash}){
  const rows=data.week;
  const total=rows.reduce((n,r)=>n+r.correct+r.incorrect,0);
  const correct=rows.reduce((n,r)=>n+r.correct,0);
  const seconds=rows.reduce((n,r)=>n+r.seconds,0);
  const days=rows.filter(r=>r.correct+r.incorrect>0).length;
  const max=Math.max(1,...rows.map(r=>r.correct+r.incorrect));
  return <section className="card panel">
    <div className="panel-title">
      <div><h2>Last seven days</h2><p>Completed sessions · India time</p></div>
      <CalendarDays size={19} aria-hidden/>
    </div>
    <div className="week-summary">
      <span><strong>{total}</strong> answered</span><span><strong>{days} / 7</strong> active days</span>
      <span><strong>{duration(seconds)}</strong> active time</span>
    </div>
    <div className="study-week">{rows.map((r,i)=>{
      const attempted=r.correct+r.incorrect;
      const desc=fmtDate(r.day)+', '+r.correct+' correct, '+r.incorrect+' incorrect, '+duration(r.seconds)+' active time';
      return <div className="day-column" key={r.day} role="img" aria-label={desc} title={desc}>
        <strong>{attempted}</strong>
        <span className="count-bar">
          <i style={{height:100*r.incorrect/max+'%'}} className="wrong-count"/>
          <i style={{height:100*r.correct/max+'%'}} className="right-count"/>
        </span>
        <small>{i===6?'Today':shortDay(r.day)}</small>
      </div>;
    })}</div>
    <div className="actions week-key"><span><i className="right-count"/>{correct} correct</span>
      <span><i className="wrong-count"/>{total-correct} incorrect</span></div>
  </section>;
}

export function ScoreHistory({data:d,open}:{data:Dash;open:(id:string)=>void}){
  const [all,setAll]=useState(d.mocks.length===0);
  const rows=all?d.recentCompleted:d.mocks;
  const [latest,previous]=d.mocks;
  const delta=latest?.result&&previous?.result?latest.result.score-previous.result.score:null;
  return <section className="card panel">
    <div className="panel-title"><div><h2>Score history</h2><p>Most recent first · Select a score to review.</p></div><Target size={19} aria-hidden/></div>
    <div className="tabs" role="group" aria-label="Score history">
      <button className={all?'':'active'} aria-pressed={!all} onClick={()=>setAll(false)}>Full mocks</button>
      <button className={all?'active':''} aria-pressed={all} onClick={()=>setAll(true)}>All sessions</button>
    </div>
    {!rows.length?<p>Submit a full mock to see your score trend. <a href="#mocks">Open mock tests</a></p>:<>
      {!all&&<p><strong>{latest.result!.score} / {latest.result!.total*3} latest</strong>
        {delta!==null?' · '+(delta>0?'+':'')+delta+' marks since your previous mock':' · First completed mock'}</p>}
      <div className="chart" key={String(all)}>{rows.map(s=>{
        const result=s.result!;
        const date=fmtDate(s.finished!);
        // A +3/-1 score spans four marks per item. Zero is one quarter
        // above the bottom and all bars share the same signed scale.
        const raw=result.score/(4*result.total)*100;
        const label=date.split(' ').slice(0,2).join(' ');
        const desc=displayTitle(s.title)+' · '+date+' · '+result.score+' of '+result.total*3;
        return <button className="chart-col" key={s.id} title={desc} onClick={()=>open(s.id)}>
          <strong>{result.score} </strong>
          <span className="chart-area" aria-hidden>
            {raw!==0&&<i className={raw<0?'below':''} style={{height:Math.abs(raw)+'%',bottom:(25+Math.min(0,raw))+'%'}}/>}
          </span>
          <small>{label}</small><span className="sr-only"> · {desc}</span>
        </button>;
      })}</div>
      <small>The line marks zero. Bars show raw marks relative to the available marks in each session.</small>
    </>}
  </section>;
}

export function TopicProgress({data,practice}:{data:Dash;practice:(settings:Partial<Practice>)=>void}){
  const [subject,setSubject]=useState<Subject>(data.profile.priority),[filter,setFilter]=useState('');
  const rows=data.taxonomy[subject].map(([name,,,priority])=>{
    const stats=data.topics.find(r=>r.subject===subject&&r.topic===name);
    const available=data.inventory.filter(r=>r.subject===subject&&r.topic===name).reduce((n,r)=>n+r.count,0);
    const mastered=!!stats&&stats.attempts>=3&&4*stats.correct>=3*stats.attempts;
    return {name,stats,available,priority,mastered};
  });
  const visible=rows.filter(r=>!filter||(filter==='new'?!r.stats:filter==='done'?r.mastered:!!r.stats&&!r.mastered));
  const aligned=rows.filter(r=>r.priority!=='supporting');
  return <section className="card panel">
    <div className="panel-title"><div><h2>Topic progress</h2>
      <p>{aligned.filter(r=>r.mastered).length} of {aligned.length} core topics at 75% accuracy or higher with at least three answers.</p></div>
      <CheckCircle2 size={19} aria-hidden/></div>
    <div className="form-grid">
      <label>View subject<select value={subject} onChange={e=>setSubject(e.target.value as Subject)}>{ids.map(id=><option key={id} value={id}>{subjectShort[id]}</option>)}</select></label>
      <label>Progress<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="">All topics</option><option value="new">Unattempted</option><option value="active">In progress</option><option value="done">Target reached</option></select></label>
    </div>
    {!visible.length&&<p>No topics match this selection.</p>}
    {visible.map(({name,stats,available,priority,mastered})=><div className="source-row topic-progress" key={name}>
      <div><strong>{name}</strong>{priority==='supporting'&&<span className="pill neutral">Supporting</span>}
        <p>{stats?stats.correct+' / '+stats.attempts+' correct · '+stats.accuracy+'% · '+(mastered?'Target reached':stats.attempts<3?'Building baseline':'Review needed'):'Unattempted'}</p>
      </div>
      <div className="actions">
        {stats&&<small><Clock3 size={13} aria-hidden/> {duration(stats.seconds/stats.attempts)} per answer</small>}
        <a href={'#'+guidePath(subject,name)}>Guide</a>
        {available>0&&<button className="secondary" aria-label={'Drill '+name} onClick={()=>practice({subject,topic:name,count:Math.min(5,available)})}>Drill</button>}
      </div>
    </div>)}
  </section>;
}
