import { useEffect, useState } from 'react';
import { api, displayTitle, fmtDate, subjectShort, type Dash, type History, type Practice, type Result, type Subject } from './types';
import { Empty } from './ui';

type Page<T>={rows:T[];more:boolean};
function usePage<T>(endpoint:string,key:'kind'|'reason',filter:string,signedIn:boolean) {
  const [page,setPage]=useState(0),[revision,setRevision]=useState(0);
  const [data,setData]=useState<Page<T>|null>(null),[error,setError]=useState('');
  useEffect(()=>{
    let active=true;
    setError('');
    setData(null);
    if(signedIn) api<Page<T>>(endpoint,{[key]:filter,page}).then(result=>{if(active)setData(result);})
      .catch(err=>{if(active)setError(err.message);});
    else setData({rows:[],more:false});
    return ()=>{active=false;};
  },[endpoint,key,filter,page,revision,signedIn]);
  const reload=()=>setRevision(n=>n+1);
  const controls=<div className="actions">
    {error&&<><p role="alert" className="error">{error}</p><button className="secondary" onClick={reload}>Retry</button></>}
    {page>0&&<button className="secondary" onClick={()=>setPage(page-1)}>Previous page</button>}
    {data?.more&&<button className="secondary" onClick={()=>setPage(page+1)}>Next page</button>}
  </div>;
  return {data,loading:!data&&!error,controls,reload};
}
export function SessionHistory({kind,signedIn,open}:{kind:'mock'|'completed'|'unfinished';signedIn:boolean;open:(id:string)=>void}) {
  const {data,loading,controls}=usePage<History>('history','kind',kind,signedIn);
  const title={mock:'Mock history',completed:'Completed sessions',unfinished:'Unfinished sessions'}[kind];
  return <section className="card panel"><h2>{title}</h2>
    {loading&&<p role="status">Loading sessions…</p>}
    {data?.rows.length===0&&<p>No sessions on this page.</p>}
    {data?.rows.map(s=><div key={s.id} className="source-row"><div><strong>{displayTitle(s.title)}</strong>
      <p>{fmtDate(s.started)} · {s.result?s.result.score+' / '+s.result.total*3+' raw marks':'In progress'}</p></div>
      <button className="secondary" onClick={()=>open(s.id)}>{s.result?'Review answers':'Resume'}</button></div>)}
    {controls}</section>;
}

type Drill=(settings:Partial<Practice>)=>void;
function drillTopic(subject:Subject,topic:string,data:Dash,practice:Drill) {
  const count=data.inventory.filter(r=>r.subject===subject&&r.topic===topic).reduce((sum,r)=>sum+r.count,0);
  return count?<button className="secondary" onClick={()=>practice({subject,topic,count:Math.min(count,5)})}>Practise {topic}</button>:null;
}
function rankedTopics(result:Result) {
  return Object.entries(result.groups.topic).map(([key,stats])=>{
    const [subject,topic]=key.split('|');
    return {subject:subject as Subject,topic,stats};
  }).sort((a,b)=>(b.stats.incorrect-a.stats.incorrect)||(b.stats.blank-a.stats.blank)||a.topic.localeCompare(b.topic));
}
export function Diagnostic({data,start,practice,open}:{data:Dash;start:()=>Promise<void>;practice:Drill;open:(id:string)=>void}) {
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const baseline=data.baseline,result=baseline?.result;
  const complete=data.daysPlan.filter(d=>d.answered===d.questions).length;
  return <section className="card panel"><h2>Four-subject diagnostic</h2>
    <p>Answer all 20 questions, five per subject, to set your baseline. Partial attempts keep your existing plan.</p>
    {result&&baseline&&<>
      <div className="panel-title plan-title"><div><h3>First-week plan</h3>
        <p>Baseline from {fmtDate(baseline.finished!)} · {result.score} / 60 raw marks</p></div>
        <span className="pill">{complete} of {data.daysPlan.length} drills complete</span></div>
      <p>Start with your lowest-scoring subject. Revisit three subjects after the first round. Completed topic practice since the diagnostic counts toward each target.</p>
      <ol className="week-drills">{data.daysPlan.map((day,i)=>{
        const done=day.answered>=day.questions;
        return <li key={i} className={done?'drill-complete':''}>
          <div><strong>Day {i+1} · {subjectShort[day.subject]}</strong>
            <p>{day.topic} · {day.incorrect} missed of {day.total} in the diagnostic</p>
            <small>{day.answered} of {day.questions} practised · {day.difficulty||'Mixed levels'}</small>
          </div>
          <button className="secondary" onClick={()=>practice({subject:day.subject,topic:day.topic,
            count:done?day.questions:day.questions-day.answered,difficulty:day.difficulty})}>{done?'Practise again':'Start drill'}</button>
        </li>;
      })}</ol>
      {data.daysPlan.length<7&&<p>Some baseline topics have no published questions available.</p>}
      <button className="secondary" onClick={()=>open(baseline.id)}>Review baseline</button>{' '}
    </>}
    <button className="primary" disabled={busy} onClick={async()=>{
      setBusy(true);setError('');try{await start();}catch(err){setError((err as Error).message);}finally{setBusy(false);}
    }}>{result?'Retake diagnostic':'Start diagnostic'}</button>
    {error&&<p role="alert" className="error">{error}</p>}</section>;
}
export function MockDebrief({data,result,practice}:{data:Dash;result:Result;practice:Drill}) {
  const target=data.profile.target;
  const choice=rankedTopics(result).find(t=>(t.stats.incorrect||t.stats.blank)&&data.inventory.some(r=>r.subject===t.subject&&r.topic===t.topic));
  return <section className="card panel"><h2>Mock debrief</h2>
    <p>{target===null?<a href="#profile">Set a target raw score in Profile</a>:result.score>=target?
      'Target reached · '+result.score+' scored against a target of '+target+'.':
      (target-result.score)+' marks below your target of '+target+'.'}</p>
    <p>{result.incorrect} {result.incorrect===1?'mark deducted':'marks deducted'} for incorrect answers · {result.blank} unanswered.</p>
    {choice&&<><p>{choice.topic} · {choice.stats.incorrect} incorrect and {choice.stats.blank} unanswered in this mock.</p>
      {drillTopic(choice.subject,choice.topic,data,practice)}</>}</section>;
}

const reasons=['Concept gap','Calculation slip','Misread question','Time pressure','Other'];
type Mistake={id:string;topic:string;prompt:string;selected:string;correct:string;explanation:string;due:number|null;reason:string;note:string};
function MistakeEntry({item,saved}:{item:Mistake;saved:()=>void}) {
  const [reason,setReason]=useState(item.reason),[note,setNote]=useState(item.note),[busy,setBusy]=useState(false),[error,setError]=useState('');
  return <details className="lesson"><summary>{item.prompt}</summary><p>{item.topic}{item.due?' · Next recall '+fmtDate(item.due):''}</p>
    <p>Your answer · {item.selected}<br/>Correct answer · {item.correct}</p><p>{item.explanation}</p>
    <form className="stack" onSubmit={async e=>{e.preventDefault();setBusy(true);setError('');
      try{await api('annotate',{questionId:item.id,reason,note});saved();}catch(err){setError((err as Error).message);}finally{setBusy(false);}
    }}><label>Reason<select aria-label="Reason" value={reason} onChange={e=>setReason(e.target.value)}><option value="">Unclassified</option>{reasons.map(r=><option key={r}>{r}</option>)}</select></label>
      <label>My note<textarea maxLength={1000} value={note} onChange={e=>setNote(e.target.value)}/></label>
      <button className="secondary" disabled={busy}>Save note</button>{error&&<p role="alert">{error}</p>}</form></details>;
}
function MistakeList({reason,signedIn,practice}:{reason:string;signedIn:boolean;practice:Drill}) {
  const {data,loading,controls,reload}=usePage<Mistake>('notebook','reason',reason,signedIn);
  const [message,setMessage]=useState('');
  async function retry() {
    try{const settings={filter:'incorrect',reason};const {count}=await api<{count:number}>('count',settings);
      if(count)practice({...settings,count:Math.min(10,count)});
      else setMessage('These questions are currently unavailable for practice.');
    }catch(err){setMessage((err as Error).message);}
  }
  return <>{loading&&<p role="status">Loading mistakes…</p>}{data?.rows.length===0&&<Empty title="No mistakes on this page" text="Missed answers from completed sessions appear here."/>}
    {!!data?.rows.length&&<button className="secondary" onClick={retry}>Retry {reason||'missed questions'}</button>}
    {data?.rows.map(item=><MistakeEntry key={item.id} item={item} saved={()=>{setMessage('Note saved.');reload();}}/>)}
    {message&&<p role="status">{message}</p>}{controls}</>;
}
export function Notebook({signedIn,practice}:{signedIn:boolean;practice:Drill}) {
  const [reason,setReason]=useState('');
  return <section className="card panel"><h2>Review missed answers</h2>
    <label>Filter by reason<select aria-label="Filter by reason" value={reason} onChange={e=>setReason(e.target.value)}><option value="">All mistakes</option>{reasons.map(r=><option key={r}>{r}</option>)}</select></label>
    <MistakeList key={reason} reason={reason} signedIn={signedIn} practice={practice}/></section>;
}
