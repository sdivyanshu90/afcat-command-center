import { QuestionMap } from './question-map';
import { SubjectMark } from './aviation';
import { Debrief } from './progress';
import { type MutableRefObject, useEffect, useRef, useState } from 'react';
import { Bookmark, Clock3, Flag, Lightbulb, Grid2X2, Maximize, Minimize, Check } from 'lucide-react';
import { api, displayTitle, duration, reviewLabel, type ReviewKind, safeUrl, subjectShort, type Session, type Dash, type Count, type Practice } from './types';
import { Section, Stats } from './ui';

export function Breakdown({groups}:{groups:Record<string,Count>}) {
  if(!Object.keys(groups).length) return null;
  return <div className="table-wrap" role="region" aria-label="Scores by area" tabIndex={0}>
    <table>
      <thead><tr><th scope="col">Area</th><th scope="col">Raw score</th><th scope="col">Accuracy</th><th scope="col">Active time</th></tr></thead>
      <tbody>
        {Object.entries(groups).map(([key,v])=><tr key={key}>
          <th scope="row">{key.includes('|')?key.split('|')[1]:subjectShort[key as keyof typeof subjectShort]??key}</th>
          <td>{v.score} / {v.total*3}</td>
          <td>{v.correct+v.incorrect?Math.round(v.correct/(v.correct+v.incorrect)*100)+'%':'—'}</td>
          <td>{duration(v.activeSeconds??v.seconds)}</td>
        </tr>)}
      </tbody>
    </table>
  </div>;
}
type Change={kind:string;index:number;value?:boolean|number|null};
type Patch=Pick<Session,'id'|'position'|'serverNow'> & {index:number;patch:Partial<Session['questions'][number]>};
function mergeSave(current:Session,response:Session|Patch) {
  if(response.id!==current.id) throw Error('The session changed. Refresh to restore your answers.');
  if(!('patch' in response))return response;
  const {index,patch,position,serverNow}=response;
  const item=current.questions[index];
  if(!item||item.id!==patch.id||item.version!==patch.version)throw Error('The question changed. Refresh to restore your answers.');
  const questions=current.questions.slice();
  questions[index]={...item,...patch};
  return {...current,questions,position,serverNow};
}

export function Player({pending,data,session,onSession,exit,onMentor,practice}:{pending:MutableRefObject<string>;data:Dash;session:Session;onSession:(s:Session)=>void;exit:()=>void;onMentor:(id:string,index:number)=>void;practice:(settings:Partial<Practice>)=>void}) {
  const [busy,setBusy]=useState(false), [error,setError]=useState(''), [hint,setHint]=useState(false), [confirm,setConfirm]=useState(false), [report,setReport]=useState(false), [reportMessage,setReportMessage]=useState(''), [sent,setSent]=useState(false);
  const [review,setReview]=useState(0);
  const [filter,setFilter]=useState<ReviewKind|'all'>('all');
  const done=session.finished!==null;
  const indices=session.questions.map((_,i)=>i);
  const choices={
    all:indices, incorrect:indices.filter(i=>session.questions[i].selected!==null&&session.questions[i].selected!==session.questions[i].answer),
    blank:indices.filter(i=>session.questions[i].selected===null), marked:indices.filter(i=>session.questions[i].marked)
  };
  const sequence=choices[filter];
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{if(confirm&&!dialog.current?.open)dialog.current?.showModal();},[confirm]);
  const [time,setTime]=useState(Date.now());
  const offset=useRef({id:session.id,value:session.serverNow-Date.now()});
  if(offset.current.id!==session.id) offset.current={id:session.id,value:session.serverNow-Date.now()};
  const gate=useRef(false);
  const [retry,setRetry]=useState<Change|null>(null);
  const [saved,setSaved]=useState(false);
  const blocked=busy||retry!==null;
  const expired=useRef(false);
  useEffect(()=>{
    function warn(e:BeforeUnloadEvent){if(pending.current){e.preventDefault();e.returnValue=true;}}
    window.addEventListener('beforeunload',warn);
    return()=>{window.removeEventListener('beforeunload',warn);pending.current='';};
  },[pending]);
  useEffect(()=>{if(retry)document.getElementById('save-error')?.focus();},[retry]);
  // When a request may have reached the server, allow a full reconciliation
  // instead of treating an unconfirmed action as a successful save.
  async function restore(){
    if(gate.current)return;
    gate.current=true;setBusy(true);
    try {
      const latest=await api<Session>('session',{id:session.id});
      if(latest.id!==session.id)throw Error('Unexpected session.');
      pending.current='';setRetry(null);setSaved(true);setError('');setFilter('all');onSession(latest);
    }catch(e){setError('Could not restore saved answers. '+(e as Error).message);}
    finally{setBusy(false);gate.current=false;}
  }
  const position=done?review:session.position, q=session.questions[position];
  const cursor=sequence.indexOf(position);
  const [showGrid,setShowGrid]=useState(false);
  const [narrow,setNarrow]=useState(()=>window.matchMedia('(max-width:960px)').matches);
  const [focus,setFocus]=useState(false);
  const focused=!done&&focus;
  const compact=narrow||focused;
  useEffect(()=>{
    const media=window.matchMedia('(max-width:960px)');
    const resize=()=>setNarrow(media.matches);
    media.addEventListener('change',resize);
    return ()=>media.removeEventListener('change',resize);
  },[]);
  useEffect(()=>{if(!compact||done||confirm)setShowGrid(false);},[compact,done,confirm]);
  const lastPosition=useRef(position);
  const [prompt,...passage]=q.prompt.split(/\n\n+/);
  useEffect(()=>{
    // A completed attempt needs its score in view even after a long question.
    if(done)window.scrollTo(0,0);
  },[done]);
  useEffect(()=>{
    if(position!==lastPosition.current){
      const node=document.getElementById('attempt-item');
      const covered=document.querySelector('.attempt-header')?.getBoundingClientRect().height??0;
      if(node&&node.getBoundingClientRect().top<covered){
        node.scrollIntoView({block:'start'});
        node.focus({preventScroll:true});
      }
    }
    lastPosition.current=position;
  },[position,filter]);

  async function retrySet(kind:ReviewKind) {
    setBusy(true);setError('');
    try{
      const attempt={id:session.id,kind};
      const {count}=await api<{count:number}>('count',{review:attempt});
      if(!count){setError('No questions from this selection are still published. You can review the saved answers below.');return;}
      practice({review:attempt,count:Math.min(20,count)});
    }catch(e){setError((e as Error).message);}
    finally{setBusy(false);}
  }
  useEffect(()=>{
    if(session.finished!==null)return;
    let lastInput=Date.now(), active=false;
    const report=(visible:boolean)=>{
      active=visible;
      // Keep the final pause deliverable during navigation or tab close.
      void fetch('/api/activity',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({id:session.id,index:position,visible}),keepalive:true}).catch(()=>{});
    };
    const touch=()=>{lastInput=Date.now();if(!active&&!document.hidden)report(true);};
    const visibility=()=>{if(document.hidden)report(false);else touch();};
    const pause=()=>report(false);
    visibility();
    const timer=window.setInterval(()=>{
      if(!document.hidden&&Date.now()-lastInput<60000)report(true);
      else if(active)report(false);
    },20000);
    const events=['keydown','pointerdown','pointermove','scroll'];
    events.forEach(event=>window.addEventListener(event,touch,{passive:true}));
    document.addEventListener('visibilitychange',visibility);
    window.addEventListener('pagehide',pause);
    return ()=>{
      clearInterval(timer);events.forEach(event=>window.removeEventListener(event,touch));
      document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',pause);
      if(active)pause();
    };
  },[session.id,session.finished,position]);
  const remaining=session.deadline===null?null:Math.max(0,Math.ceil((session.deadline-time-offset.current.value)/1000));
  async function act(kind:string,value?:boolean|number|null,index=position) {
    if(gate.current)return;
    if(remaining===0&&retry&&retry.kind!=='submit')expired.current=true;
    gate.current=true;pending.current=session.id;setBusy(true);setSaved(false);setError('');setRetry(null);
    try {
      const response=await api<Session|Patch>('answer',{id:session.id,index,kind,value,compact:true});
      const next=mergeSave(session,response);
      pending.current='';
      onSession(next);
      if(next.finished!==null)setConfirm(false);
      if(kind==='pause' && next.finished===null)exit();
      setSaved(true);
    }catch(e){
      setConfirm(false);setRetry({kind,index,value});
      setError('Save could not be confirmed. '+(e as Error).message);
    }
    finally{gate.current=false;setBusy(false);}
  }
  useEffect(()=>{
    if(session.deadline===null||session.finished!==null)return;
    const timer=window.setInterval(()=>setTime(Date.now()),350);
    return ()=>clearInterval(timer);
  },[session.deadline,session.finished]);
  useEffect(()=>{if(remaining===0&&session.finished===null&&!busy&&retry?.kind!=='submit')void act('submit');});
  function go(next:number|undefined) {
    if(next===undefined||next<0||next>=session.questions.length||next===position||blocked)return;
    if(session.finished!==null)setReview(next);else void act('visit',undefined,next);
  }
  useEffect(()=>{setHint(false);setReport(false);setReportMessage('');setSent(false);},[position]);
  useEffect(()=>{
    function key(e:KeyboardEvent){
      if(document.querySelector('.sidebar.shown,.nav-popover:not([hidden]),dialog[open]') || blocked || confirm || e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement)?.closest('input,textarea,select,[contenteditable]'))return;
      if(e.key==='Escape'&&focused){e.preventDefault();setFocus(false);return;}
      if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();go(sequence[cursor+(e.key==='ArrowRight'?1:-1)]);}
      if(/^[1-4]$/.test(e.key)&&session.finished===null&&!q.locked){e.preventDefault();void act('select',Number(e.key)-1);}
    }
    window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);
  });
  const answered=session.questions.filter(x=>x.selected!==null).length;
  const navigatorButton=compact&&<button type="button" className="secondary open-grid" onClick={()=>setShowGrid(true)}
    aria-haspopup="dialog" aria-label="Show navigator" title="Show navigator">
    <Grid2X2 size={18} aria-hidden/><span>Navigator</span>
  </button>;
  return <>
    {done?<Section title="Session results" desc={displayTitle(session.title)+' · Raw AFCAT scoring'}>
      <button className="secondary" disabled={blocked} onClick={exit}>Dashboard</button>
    </Section>:<header className={'attempt-header'+(focused?' is-focused':'')}>
      <h1>{displayTitle(session.title)}</h1>
      <button type="button" className="focus-toggle" onClick={()=>{setShowGrid(false);setFocus(!focused);}}
        title={focused?'Exit focus mode (Esc)':'Focus mode'} aria-label={focused?'Exit focus mode':'Focus mode'}>
        {focused?<Minimize size={18} aria-hidden/>:<Maximize size={18} aria-hidden/>}
        <span>{focused?'Exit focus':'Focus mode'}</span>
      </button>
      <div className="attempt-controls">
        <span role="status" className="save-status">{busy?'Saving…':retry?'Save pending':saved?'Saved':'Autosave on'}</span>
        {remaining!==null&&<div className={'timer '+(remaining<=60?'urgent':'')} role="timer" aria-label="Time remaining">
          <Clock3 size={18} aria-hidden/><strong>{Math.floor(remaining/60)}:{String(remaining%60).padStart(2,'0')}</strong>
        </div>}
        {navigatorButton}
        <button className="secondary" disabled={blocked} onClick={()=>void act('pause')}>Save and exit</button>
      </div>
      <progress value={answered} max={session.questions.length} aria-label="Questions answered"/>
    </header>}
    {session.result&&<Stats stats={session.result}/>}
    {session.mode!=='diagnostic'&&session.result&&<Debrief session={session} data={data} result={session.result} practice={practice} jump={index=>{
      setFilter('all');setReview(index);
      requestAnimationFrame(()=>{const node=document.getElementById('attempt-item');node?.focus();node?.scrollIntoView({block:'start'});});
    }}/>}
    {session.mode==='diagnostic'&&session.result&&<div className="card panel">{session.result.blank>0?<p>You answered {answered} of 20. This partial attempt is saved. Complete all 20 in a diagnostic to set a new baseline. <a href="#curriculum">Return to My Curriculum</a></p>:<a href="#/curriculum/baseline">Open your first-week plan</a>}</div>}
    {session.result&&<><div className="card panel result-breakdown"><details open><summary>Subject breakdown</summary><Breakdown groups={session.result.groups.subject}/></details><details><summary>Topic breakdown</summary><Breakdown groups={session.result.groups.topic}/></details><details><summary>Difficulty breakdown</summary><Breakdown groups={session.result.groups.difficulty}/></details></div></>}
    {done&&<section className="card panel review-tools">
      <div className="board-heading"><h2>Review this attempt</h2>{navigatorButton}</div>
      <div className="actions">{(['all','incorrect','blank','marked'] as const).map(kind=>
        <button key={kind} className={kind===filter?'primary':'secondary'} disabled={!choices[kind].length||blocked}
          aria-pressed={filter===kind} onClick={()=>{setFilter(kind);setReview(choices[kind][0]);}}>
          {kind==='all'?'All':reviewLabel[kind]} · {choices[kind].length}
        </button>)}
      </div>
      {filter!=='all'&&<div className="actions"><p>Reviewing {cursor+1} of {sequence.length}</p>
        <button className="text-button" disabled={blocked} onClick={()=>retrySet(filter)}>Retry {reviewLabel[filter].toLowerCase()} questions</button></div>}
    </section>}
    {done&&expired.current&&<p className="notice">The timer ended with an unconfirmed save. Your score includes the answers received before the deadline.</p>}
    {error&&<div role="alert" className="error" id="save-error" tabIndex={-1}>{error}
      {retry&&<>
        <p>Retry to keep this change, or reload the last saved answers. {!done&&remaining!==null&&'The exam clock continues while you reconnect.'}</p>
        <div className="actions">
          <button className="primary" disabled={busy} onClick={()=>act(retry.kind,retry.value,retry.index)}>{retry.kind==='submit'?'Retry submission':'Retry save'}</button>
          <button className="secondary" disabled={busy} onClick={restore}>Reload saved answers</button>
          <button className="text-button" disabled={busy} onClick={()=>{
            if(window.confirm('The last change may be missing. Leave this attempt and keep only what reached the server?')){
              pending.current='';exit();
            }
          }}>Leave with last saved answers</button>
        </div>
      </>}
    </div>}

    <div className={'attempt-layout'+(compact?' compact-attempt':'')}>
      <article id="attempt-item" tabIndex={-1} className="question-card">
        <div className="question-top">
          <SubjectMark subject={q.subject}/>
          <div>
            <p className="eyebrow">QUESTION {position+1} OF {session.questions.length} · {subjectShort[q.subject]}</p>
            <p className="question-details">{q.topic} · {q.difficulty}{done&&q.seconds!==undefined?' · '+duration(q.seconds):''}</p>
          </div>
          <button className={'icon-button '+(q.bookmarked?'starred':'')}
            aria-label={q.bookmarked?'Remove bookmark':'Bookmark question'} title={q.bookmarked?'Remove bookmark':'Bookmark question'}
            aria-pressed={q.bookmarked} disabled={blocked} onClick={()=>act('bookmark',!q.bookmarked)}><Bookmark size={21}/></button>
        </div>
        <h2 className="prompt">{prompt}</h2>
        {passage.length>0&&<div className="passage">{passage.map((part,i)=><p key={i}>{part}</p>)}</div>}
        {q.diagram&&<pre className="diagram" aria-label="Question diagram">{q.diagram}</pre>}
        <div className="options">{q.options.map((option,i)=>{
          const selected=q.selected===i;
          const status=q.answer===i?'correct':selected&&q.answer!==undefined?'wrong':selected?'selected':'';
          return <button type="button" className={'option '+status} key={i} aria-pressed={selected}
            disabled={blocked||done||q.locked} onClick={()=>act('select',i)}>
            <span>{'ABCD'[i]}</span><span>{option}</span>
            {status==='correct'?<small>{selected?'Your answer · Correct':'Correct'}</small>:
              status==='wrong'?<small>Your answer</small>:selected?<Check size={19} aria-hidden/>:null}
          </button>;
        })}</div>
        {!done&&<div className="actions split response-tools">
          <button className="plain muted" disabled={blocked||q.locked||q.selected===null} onClick={()=>act('select',null)}>Clear response</button>
          <button className={'plain muted '+(q.marked?'starred':'')} disabled={blocked} aria-pressed={q.marked} onClick={()=>act('mark',!q.marked)}><Flag size={15}/>{q.marked?'Marked for review':'Mark for review'}</button>
          {q.hint&&<button className="plain muted" aria-expanded={hint} onClick={()=>setHint(!hint)}><Lightbulb size={16}/> Hint</button>}
          {session.mode==='learn'&&!q.locked&&<button className="primary" disabled={blocked||q.selected===null} onClick={()=>act('check')}>Submit answer</button>}
        </div>}
        {hint&&q.hint&&<p className="notice">{q.hint}</p>}
        {q.explanation&&<div className="explanation"><h3>Explanation</h3><p>{q.explanation}</p>{q.concept&&<p><strong>Concept</strong> · {q.concept}</p>}{q.family&&q.family!==q.concept&&<p><strong>Pattern</strong> · {q.family}</p>}<small>{q.classification.replaceAll('_',' ')} · v{q.version}</small><div className="actions">{safeUrl(q.source)?<a href={q.source} target="_blank" rel="noreferrer">Question reference</a>:<span>{q.source}</span>}{q.references?.filter(url=>url!==q.source&&safeUrl(url)).map((url,i)=><a key={url} href={url} target="_blank" rel="noreferrer">Supporting reference {i+1}</a>)}{q.family&&<button className="text-button" disabled={blocked} onClick={async()=>{try{const lookup={subject:q.subject,topic:q.topic,family:q.family,filter:'new'};const r=await api<{count:number}>('count',lookup);if(!r.count){setError('You have already attempted all available variants in this pattern.');return;}if(!done)await api('answer',{id:session.id,index:position,kind:'pause',compact:true});practice({...lookup,count:Math.min(r.count,5)});}catch(err){setError((err as Error).message);}}}>Practise this pattern</button>}<button className="text-button" disabled={blocked} onClick={()=>onMentor(session.id,position)}>Ask mentor</button><button className="text-button" onClick={()=>setReport(!report)}>Report issue</button></div>
          {report&&<form className="actions" onSubmit={async e=>{e.preventDefault();try{await api('report',{id:session.id,index:position,message:reportMessage});setSent(true);setReport(false);}catch(err){setError((err as Error).message);}}}><input aria-label="Question issue" value={reportMessage} minLength={8} maxLength={1000} required onChange={e=>setReportMessage(e.target.value)}/><button className="secondary">Send report</button></form>}
          {sent&&<p role="status">Issue sent for review.</p>}
        </div>}
        <div className="actions player-navigation">
          <button className="secondary" disabled={blocked||cursor<=0} onClick={()=>go(sequence[cursor-1])}>Previous</button>
          {cursor===sequence.length-1&&!done?
            <button className="primary" disabled={blocked} onClick={()=>setConfirm(true)}>Finish session</button>:
            <button className={session.mode==='learn'&&!q.locked&&!done?'secondary':'primary'} disabled={blocked||cursor===sequence.length-1} onClick={()=>go(sequence[cursor+1])}>{done?'Next':'Save and next'}</button>}
        </div>
      </article>
      <QuestionMap questions={session.questions} sequence={sequence} done={done} position={position}
        blocked={blocked} compact={compact} open={showGrid} close={()=>setShowGrid(false)}
        go={go} submit={()=>setConfirm(true)}/>
      {!done&&compact&&<div className="compact-end">
        <span>{answered} of {session.questions.length} answered</span>
        <button className="text-button" disabled={blocked} onClick={()=>setConfirm(true)}>Submit session</button>
      </div>}
    </div>
    {confirm&&<dialog ref={dialog} className="card modal" aria-labelledby="submit-title" onCancel={()=>setConfirm(false)}><h2 id="submit-title">Submit session?</h2><p>{answered} answered · {session.questions.length-answered} unattempted</p>
      {!!choices.marked.length&&<p>{choices.marked.length} marked for review. Saved responses count towards your score.</p>}
      {session.mode==='diagnostic' && answered<session.questions.length&&<p className="notice">A partial diagnostic will be scored but cannot set a baseline. Choose Keep working, then Save and exit to finish later.</p>}
      <div className="actions"><button autoFocus className="secondary" onClick={()=>setConfirm(false)}>Keep working</button><button disabled={blocked} className="primary" onClick={()=>act('submit')}>Confirm submission</button></div></dialog>}
  </>;
}
