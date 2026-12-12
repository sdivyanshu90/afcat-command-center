import { PreparationStages, StudyOutlook } from './outlook';
import { ScoreHistory, TopicProgress, Week } from './insights';
import { defaultPractice } from './practice';
import { guides } from './guides/catalog';
import { Diagnostic, SessionHistory } from './progress';
import { useEffect, useState } from 'react';
import { CalendarDays, Check, BookOpen, ClipboardList, RefreshCcw, ShieldCheck } from 'lucide-react';
import { api, ids, fmtDate, subjectShort, safeUrl, type Dash, type Practice, type Subject, type Profile, openTask, studyTask, guidePath, type Task, duration } from './types';
import { Empty, Section } from './ui';
export function Curriculum({data:d,practice,go,task,diagnostic,open,initial,baseline}:{initial?:Subject;baseline?:boolean;diagnostic:()=>Promise<void>;open:(id:string)=>void;data:Dash;practice:(s:Partial<Practice>)=>void;go:(p:string)=>void;task:(task:Task,done:boolean)=>Promise<void>}) {
  const [subject,setSubject]=useState<Subject>(initial??d.profile.priority), [error,setError]=useState(''),[saving,setSaving]=useState('');
  function jumpTo(id:string){
    const target=document.getElementById(id);
    target?.focus({preventScroll:true});
    target?.scrollIntoView({block:'start'});
  }
  useEffect(()=>{
    if(initial||baseline)jumpTo(initial?'syllabus':'baseline');
  },[initial,baseline]);
  return <>
    <Section title="My Curriculum" desc={d.profile.level+' pathway · '+d.stage}>
      <div className="actions">
        <button className="secondary" onClick={()=>go('profile')}>Edit study profile</button>
        <button className="primary" onClick={()=>jumpTo('syllabus')}>Browse syllabus</button>
      </div>
    </Section>
    <div className="curriculum-layout">
      <section className="card panel today-schedule"><h2>Today’s schedule</h2><p>{d.profile.minutes} minutes · {d.profile.scope==='all'?'All subjects':subjectShort[d.profile.priority]+' only'}</p>{error&&<p className="error" role="alert">{error}</p>}
      <p className="plan-reason">{d.reason}</p>
      <div className="lesson-list">{d.tasks.map(t=><div className="lesson-row" key={t.key}>
        <label className="day-check"><input type="checkbox" aria-label={'Complete '+t.title} checked={t.done} disabled={!!saving} onChange={async e=>{
          setSaving(t.id);setError('');
          try{await task(t,e.target.checked);}catch(err){setError((err as Error).message);}finally{setSaving('');}
        }}/><span><Check size={14} strokeWidth={3} aria-hidden/></span></label>
        <div><h3>{t.title}</h3><p>{t.objective}</p><small>{t.minutes} min{t.questions?' · '+t.questions+' questions · '+(t.difficulty||'Mixed levels'):''}{saving===t.id?' · Saving…':t.done?' · Completed':''}</small></div>
        <button className="text-button" onClick={()=>openTask(t,d.profile,practice,go)}>{studyTask(t)?'Study guide':t.route==='practice'?'Practise':'Open'}</button>
      </div>)}</div>
      {d.earlier.length>0&&<p className="notice">Completed earlier today · {[...new Set(d.earlier.map(item=>item.topic))].join(', ')}</p>}
      </section>
      <aside>
        <StudyOutlook data={d} practice={practice}/>
        <PreparationStages data={d}/>
      </aside>
    </div>
    <Diagnostic data={d} start={diagnostic} practice={practice} open={open}/>
    <div className="card panel syllabus-map" id="syllabus" tabIndex={-1}><div className="panel-title"><div><h2>Syllabus map</h2><p>Priorities reflect syllabus relevance and prerequisite value.</p></div><a href={d.research.notification}>IAF notification</a></div><div className="tabs">{ids.map(id=><button key={id} aria-pressed={subject===id} className={subject===id?'active':''} onClick={()=>setSubject(id)}>{subjectShort[id]}</button>)}</div>
      {d.taxonomy[subject].map(([name,objective,sub,priority])=>{
        const available=d.inventory.filter(row=>row.subject===subject&&row.topic===name).reduce((n,row)=>n+row.count,0);
        const opportunity=d.topics.find(row=>row.topic===name&&row.subject===subject);
        return <details className="lesson" key={name}><summary>{name} <span className={'pill '+(priority==='high'?'':'neutral')}>{priority==='high'?'High priority':priority==='supporting'?'Supporting':'Medium priority'}</span></summary><p>{objective}</p><p><strong>Subtopics</strong> · {sub.replaceAll('|',' · ')}</p><p><strong>Study guidance</strong> · {priority==='high'?45:30} min · Start Easy or Medium · Revisit after 1, 3 and 7 days.</p><p><strong>Suggested prerequisite</strong> · {guides[subject][name]?.prerequisite}</p><p><strong>Practice target</strong> · {available} questions available. Start with {Math.min(10,available)}{opportunity?' · '+opportunity.accuracy+'% recorded accuracy':''}.</p>{priority==='supporting'&&<p>Listed in the older IAF syllabus. The 01/2027 notice omits this topic.</p>}<div className="actions"><a className="secondary" href={'#'+guidePath(subject,name)}>Study guide</a>{available>0&&<button className="secondary" onClick={()=>practice({subject,topic:name,count:Math.min(10,available)})}>Practise topic</button>}</div></details>;
      })}
    </div></>;
}
export function ExamPaperAnalysis({data}:{data:Dash}) {
  const research=data.research, analysis=research.analysis;
  return <section className="card panel">
    <h2>Exam paper analysis</h2>
    <p>{analysis.inceptionNote} <a href={analysis.inceptionSource}>2011 notice mirror</a> · <a href={analysis.inceptionCorroboration}>Contemporary report</a></p>
    <p>{analysis.onlineEra.summary} <a href={analysis.onlineEra.source}>Ministry report</a> · <a href={research.notification}>01/2027 notice</a></p>
    <details open>
      <summary>{analysis.officialItems} questions across two official model papers</summary>
      <div className="table-wrap"><table>
        <thead><tr><th>Subject</th>{analysis.models.map(model=><th key={model.title}><a href={model.url}>{model.title}</a></th>)}<th>Total items</th></tr></thead>
        <tbody>{ids.map(subject=><tr key={subject}><th scope="row">{subjectShort[subject]}</th>
          {analysis.models.map(model=><td key={model.title}>{model.ranges[subject]}</td>)}<td>{analysis.modelTotals[subject]}</td>
        </tr>)}</tbody>
      </table></div>
      <p>{analysis.method}</p>
      {analysis.findings.map(item=><article className="source-row" key={item.subject}><div>
        <h3>{subjectShort[item.subject]}</h3><p>{item.summary}</p><small>{item.anchors}</small>
      </div></article>)}
    </details>
    <details>
      <summary>Samples from third-party sources</summary>
      {analysis.historicalSamples.map(sample=><article className="source-row" key={sample.label}><div>
        <h3><a href={sample.url}>{sample.label}</a></h3><p>{sample.type} · {sample.items} entries · {sample.range}</p><p>{sample.details}</p>
      </div></article>)}
      <p>{analysis.historicalLimit}</p>
    </details>
  </section>;
}

export function Papers({data:d,practice,start}:{data:Dash;practice:()=>void;start:(options:Partial<Practice>)=>Promise<void>}) {
  const [year,setYear]=useState(''), [cycle,setCycle]=useState(''), [type,setType]=useState(''), [message,setMessage]=useState(''), [busy,setBusy]=useState(false);
  const [subject,setSubject]=useState(''), [topic,setTopic]=useState(''), [difficulty,setDifficulty]=useState(''), [filter,setFilter]=useState('all');
  const available=d.historical.filter(p=>(!year||String(p.year)===year)&&(!cycle||p.cycle===cycle)&&(!type||p.classification===type));
  const verified=d.historical.filter(p=>p.classification==='OFFICIAL_PREVIOUS_YEAR').reduce((sum,p)=>sum+p.count,0);
  const papers=d.research.papers.filter(p=>(!year||String(p.year)===year)&&(!cycle||p.cycle===cycle)&&(!type||p.type===type));
  return <><Section title="Previous-Year Papers" desc={d.research.analysis.firstYear+"–"+d.research.analysis.lastYear+" · AFCAT 01 and 02, official models, and source references."}/><ExamPaperAnalysis data={d}/>
    <div className="card panel"><div className="form-grid archive-filters"><label>Year<select aria-label="Year" value={year} onChange={e=>setYear(e.target.value)}><option value="">All years</option>{[...new Set(d.research.papers.flatMap(p=>p.year===null?[]:[p.year]))].sort((a,b)=>b-a).map(y=><option key={y}>{y}</option>)}</select></label><label>Cycle<select aria-label="Cycle" value={cycle} onChange={e=>setCycle(e.target.value)}><option value="">Both cycles</option><option>01</option><option>02</option></select></label><label>Source type<select aria-label="Source type" value={type} onChange={e=>setType(e.target.value)}><option value="">All source types</option>{[...new Set(d.research.papers.map(p=>p.type))].map(s=><option key={s} value={s}>{s.replaceAll('_',' ')}</option>)}</select></label></div>
    <p className="notice">{verified} authenticated historical questions available for in-app practice. Model papers and third-party reconstructions have their own source labels.</p>
    {papers.length===0?<Empty title="No source in this selection" text="Try both cycles or select another year."/>:papers.map(p=><article className="source-row" key={p.title}><div><span className="pill">{p.type==='OFFICIAL_PREVIOUS_YEAR'&&!p.key?'OFFICIAL ACCESS NOTICE':p.type.replaceAll('_',' ')}</span><h3>{p.title}</h3><p>{p.publisher}{p.year?' · '+p.cycle+'/'+p.year:''} · {p.complete}</p><small>{p.rights} Source checked {fmtDate(p.verified??d.research.checked)}.</small></div><div className="actions">{p.url&&<a className="secondary" href={p.url} target="_blank" rel="noreferrer">Open source</a>}{p.key&&<a className="secondary" href={p.key} target="_blank" rel="noreferrer">Answer key</a>}</div></article>)}</div>
    {available.length>0&&<div className="card panel"><h2>Published historical practice</h2><div className="form-grid"><label>Subject<select aria-label="Subject" value={subject} onChange={e=>{setSubject(e.target.value);setTopic('');}}><option value="">All subjects</option>{ids.map(id=><option key={id} value={id}>{subjectShort[id]}</option>)}</select></label>
    <label>Topic<select aria-label="Topic" value={topic} onChange={e=>setTopic(e.target.value)}><option value="">All topics</option>{[...new Set(ids.filter(id=>!subject||subject===id).flatMap(id=>d.taxonomy[id].map(t=>t[0])))].sort().map(t=><option key={t}>{t}</option>)}</select></label>
    <label>Difficulty<select aria-label="Difficulty" value={difficulty} onChange={e=>setDifficulty(e.target.value)}><option value="">All levels</option>{['Easy','Medium','Hard'].map(t=><option key={t}>{t}</option>)}</select></label><label>History<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">Any question</option><option value="new">Unattempted</option><option value="attempted">Attempted</option></select></label></div>
    {message&&<p className="notice" role="status">{message}</p>}{available.map(({count,...paper})=><article className="source-row" key={JSON.stringify(paper)}><div><h3>AFCAT {paper.cycle}/{paper.year}</h3><p>{paper.classification.replaceAll('_',' ')} · {count} published questions · Completeness depends on source documentation</p>{safeUrl(paper.source)?<a href={paper.source}>Source</a>:<small>{paper.source}</small>}</div>
    <button className="primary" disabled={busy} onClick={async()=>{setBusy(true);setMessage('');try{const options={paper,subject,topic,difficulty,filter};const result=await api<{count:number}>('count',options);if(!result.count){setMessage('No questions match these filters.');return;}await start({...options,count:Math.min(100,result.count)});}catch(e){setMessage((e as Error).message);}finally{setBusy(false);}}}>Practise available questions</button></article>)}</div>}
    <button className="primary" onClick={practice}>Practise original exam-style questions</button></>;
}
export function CurrentAffairs({data:d}:{data:Dash}) {
  const [category,setCategory]=useState(''),[month,setMonth]=useState(''),[day,setDay]=useState('');
  const categories=['Defence','Science and Technology','International Affairs','National Events','Appointments','Awards and Sports'];
  const [query,setQuery]=useState(''),[recall,setRecall]=useState(false);
  const rows=d.research.affairs.filter(x=>(!category||x.category===category)&&(!month||x.event.startsWith(month))&&
    (!day||x.event===day)&&[x.title,x.summary,x.prompt].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a,b)=>b.event.localeCompare(a.event));
  return <>
    <Section title="Current Affairs" desc="Dated revision notes with primary sources. Check the event date before using a fact in a current context.">
      <button className="secondary" aria-pressed={recall} onClick={()=>setRecall(!recall)}>{recall?'Read notes':'Practise recall'}</button>
    </Section>
    <div className="card panel">
      <label>Find a note<input type="search" placeholder="Search events, organisations and people" value={query} onChange={e=>setQuery(e.target.value)}/></label>
      <div className="form-grid archive-filters">
        <label>Category<select value={category} onChange={e=>setCategory(e.target.value)}><option value="">All categories</option>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
        <label>Event month<input type="month" value={month} onChange={e=>{setMonth(e.target.value);setDay('');}}/></label>
        <label>Event day<input type="date" value={day} onChange={e=>{setDay(e.target.value);setMonth('');}}/></label>
      </div>
      <div className="actions"><span role="status">{rows.length} of {d.research.affairs.length} notes</span>
        {(query||category||month||day)&&<button className="text-button" onClick={()=>{setCategory('');setMonth('');setDay('');setQuery('');}}>Clear filters</button>}
      </div>
      {!rows.length?<Empty title="No articles in this view" text="Clear the filters to view all available notes."/>:rows.map(r=>
        <article className="source-row" key={r.url+r.title}>
          <div><span className="pill">{r.category}</span>
            {recall?<details className="lesson"><summary>{r.prompt??'Recall a key fact about '+r.title+'.'}</summary><p>{r.summary}</p></details>:
              <><h2>{r.title}</h2><p>{r.summary}</p></>}
            <small>Event {fmtDate(r.event)} · Published {fmtDate(r.published)} · Checked {fmtDate(r.verified)}</small></div>
          <a className="secondary" href={r.url} target="_blank" rel="noreferrer">Read source</a>
        </article>)}
    </div>
  </>;
}
export function Analytics({data:d,open,practice}:{data:Dash;open:(id:string)=>void;practice:(settings:Partial<Practice>)=>void}) {
  const rows=d.recentCompleted;
  const slow=[...d.topics].filter(t=>t.attempts>=3&&t.seconds>0)
    .sort((a,b)=>b.seconds/b.attempts-a.seconds/a.attempts).slice(0,6);
  return <><Section title="Performance Analytics" desc="Accuracy, mistakes and scores from your completed sessions."/>
    {!rows.length?<Empty title="No completed sessions yet" text="Submit a practice session or mock to see your performance."/>:<>
    <div className="dash-grid"><Week data={d}/><ScoreHistory data={d} open={open}/></div>
    <div className="dash-grid"><div className="card panel"><h2>Topics to revisit</h2>{d.weakest.length?d.weakest.map(x=><div className="source-row compact" key={x.subject+x.topic}><a href={'#'+guidePath(x.subject,x.topic)}>{x.topic} · {subjectShort[x.subject]}</a><span>{x.accuracy}% · {x.attempts} answered</span></div>):<p>No missed core topics below the mastery target.</p>}</div><div className="card panel"><h2>Slowest topics</h2><p>Based on topics with recorded time and at least three answers.</p>{slow.map(x=><div className="source-row compact" key={x.subject+x.topic}><a href={'#'+guidePath(x.subject,x.topic)}>{x.topic} · {subjectShort[x.subject]}</a><span>{duration(x.seconds/x.attempts)} per answer</span></div>)}{!slow.length&&<p>Keep practising to build a timing baseline.</p>}</div></div>
    {d.weakPatterns.length>0&&<div className="card panel"><h2>Patterns to revisit</h2>{d.weakPatterns.map(p=><div className="source-row" key={p.subject+p.topic+p.family}><div><strong>{p.family}</strong><p>{p.topic} · {p.accuracy}% accuracy across {p.attempts} answered</p></div><button className="secondary" onClick={async()=>{
      const settings={subject:p.subject,topic:p.topic,family:p.family,filter:'new'};
      try{
        const fresh=await api<{count:number}>('count',settings);
        const filter=fresh.count?'new':'all';
        const available=fresh.count|| (await api<{count:number}>('count',{...settings,filter})).count;
        practice({...settings,filter,count:Math.max(1,Math.min(available,5))});
      }
      catch{practice({...settings,count:1});}
    }}>Drill pattern</button></div>)}</div>}
    </>}
    <TopicProgress data={d} practice={practice}/>
    <SessionHistory kind="completed" signedIn={!!d.account} open={open}/>
    <SessionHistory kind="unfinished" signedIn={!!d.account} open={open}/>
  </>;
}
export function Challenges({data,start,open}:{data:Dash;start:(s:Practice)=>Promise<void>;open:(id:string)=>void}) {
  const [message,setMessage]=useState(''),[busy,setBusy]=useState(false);
  return <><Section title="Daily Challenge" desc="Daily sets refresh at midnight in India. The weekly set starts on Monday and weekend revision on Saturday."/>
    {message&&<p className="error" role="alert">{message}</p>}
    <section className="card panel challenge-list"><div className="panel-title">
      <h2>{data.assignments.filter(row=>row.attempt?.result).length} of {data.assignments.length} completed</h2>
      <span>{fmtDate(data.cards.today)}</span>
    </div>{data.assignments.map(({title,subject,topic,count,attempt})=>{
      const revision=title==='Weekend revision';
      const shortage=revision && !attempt && data.due<count;
      const Icon=revision?RefreshCcw:subject==='en'?BookOpen:topic==='Defence'?ShieldCheck:subject==='ga'?ClipboardList:CalendarDays;
      return <article className="challenge-row" key={title}>
        <span className="challenge-mark">{attempt?.result?<Check aria-label="Completed" size={22}/>:<Icon aria-hidden size={22}/>}</span>
        <div><h3>{title}</h3>
        <small>{count} questions · {attempt?.result?attempt.result.score+' / '+attempt.result.total*3+' raw marks':attempt?'In progress':shortage?data.due+' of '+count+' needed for review':'Ready to start'}</small></div>
        <button className="secondary" disabled={busy} onClick={async()=>{
          if(attempt){open(attempt.id);return;}
          if(shortage){location.hash='revision';return;}
          setBusy(true);setMessage('');
          try{await start({...defaultPractice,mode:revision?'revision':'daily',subject,topic,count,challenge:title});}
          catch(e){setMessage((e as Error).message);}finally{setBusy(false);}
        }}>{attempt?.result?'Review answers':attempt?'Resume':shortage?'Open revision':'Start challenge'}</button>
      </article>;
    })}</section></>;
}
export function Account({data:d,go,refresh}:{data:Dash;go:(s:string)=>void;refresh:()=>Promise<void>}) {
  const [profile,setProfile]=useState<Profile>(d.profile),[mode,setMode]=useState<'signup'|'login'>('signup'),[status,setStatus]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const change=<K extends keyof Profile>(key:K,value:Profile[K])=>setProfile(previous=>({...previous,[key]:value}));
  return <><Section title="Profile" desc="Manage your study preferences and account."/>
    {error&&<p className="error" role="alert">{error}</p>}{status&&<p className="notice" role="status">{status} <a href="#curriculum">Open my study plan</a></p>}
    {(!d.account||d.account.guest)?<div className="card panel narrow-panel"><div className="tabs"><button className={mode==='signup'?'active':''} onClick={()=>setMode('signup')}>Create account</button><button className={mode==='login'?'active':''} onClick={()=>setMode('login')}>Sign in</button></div><form className="form-grid" onSubmit={async e=>{e.preventDefault();setBusy(true);setError('');const values=Object.fromEntries(new FormData(e.currentTarget));try{await api(mode,values);await refresh();setStatus('Account ready.');}catch(e){setError((e as Error).message);}finally{setBusy(false);}}}>
      {mode==='signup'&&<label>Name<input name="name" autoComplete="name" required defaultValue={profile.name} maxLength={60}/></label>}<label>Email address<input name="email" type="email" autoComplete="email" required/></label><label>Password<input name="password" type="password" required autoComplete={mode==='login'?'current-password':'new-password'} minLength={mode==='signup'?10:1} maxLength={128}/></label><div className="full"><button className="primary" disabled={busy}>{mode==='signup'?'Create account':'Sign in'}</button></div>
    </form></div>:<div className="card panel"><strong>{d.account.email}</strong><div className="actions"><button className="secondary" onClick={async()=>{try{await api('logout');await refresh();go('dashboard');}catch(e){setError((e as Error).message);}}}>Sign out</button></div></div>}
    <div className="card panel narrow-panel"><h2>Study preferences</h2><form className="form-grid" onSubmit={async e=>{e.preventDefault();setError('');try{if(!d.account)await api('guest');await api('profile',profile);await refresh();setStatus('Study preferences saved.');}catch(e){setError((e as Error).message);}}}>
      <label>Preferred name<input value={profile.name} onChange={e=>change('name',e.target.value)} required maxLength={60}/></label><label>Target examination<select value="01/2027" onChange={()=>{}}><option value="01/2027">AFCAT 01/2027</option></select></label>
      <label>Preparation level<select value={profile.level} onChange={e=>change('level',e.target.value as Profile['level'])}>{['Beginner','Intermediate','Advanced'].map(x=><option key={x}>{x}</option>)}</select></label><label>Daily minutes<input value={profile.minutes||''} type="number" min="15" max="480" required onChange={e=>change('minutes',Number(e.target.value))}/></label>
      <label>Priority subject<select value={profile.priority} onChange={e=>change('priority',e.target.value as Subject)}>{ids.map(id=><option key={id} value={id}>{subjectShort[id]}</option>)}</select></label><label>Time allocation<select value={profile.scope} onChange={e=>change('scope',e.target.value as Profile['scope'])}><option value="priority">Priority subject only</option><option value="all">All AFCAT subjects</option></select></label>
      <label>Target raw score (optional)<input type="number" min="0" max="300" value={profile.target??''} onChange={e=>change('target',e.target.value===''?null:Number(e.target.value))}/></label>
      <div className="form-grid full">{ids.map(id=><label key={id}>{subjectShort[id]} confidence<select value={profile.confidence[id]??3} onChange={e=>change('confidence',{...profile.confidence,[id]:Number(e.target.value)})}>{[1,2,3,4,5].map(n=><option key={n} value={n}>{n===1?'1 · Low':n===5?'5 · High':n}</option>)}</select></label>)}</div>
      <div className="full"><button className="primary">Save preferences</button></div>
    </form></div></>;
}
