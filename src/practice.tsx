import { useEffect, useState } from 'react';
import { Clock3, Check, ListChecks, Timer, Target } from 'lucide-react';
import { SubjectMark } from './aviation';
import { PracticeGuide } from './guides';
import { SessionHistory } from './progress';
import { api, ids, subjectShort, duration, reviewLabel, type Dash, type Practice } from './types';
import { Section } from './ui';

export const defaultPractice:Practice={mode:'learn',subject:'',topic:'',subtopic:'',difficulty:'',filter:'all',count:10};
export function PracticePage({data,initial,start,kind='practice'}:{data:Dash;initial:Partial<Practice>;start:(options:Practice)=>Promise<void>;kind?:string}) {
  const [settings,setSettings]=useState<Practice>({...defaultPractice,...initial}),[count,setCount]=useState<{count:number;patterns:number;records:number}|null>(null),[patterns,setPatterns]=useState<{family:string;count:number}[]>([]),[error,setError]=useState(''),[countError,setCountError]=useState(''),[busy,setBusy]=useState(false);
  const topicRows=ids.filter(id=>!settings.subject||id===settings.subject).flatMap(id=>data.taxonomy[id]);
  const subtopics=Array.from(new Set(data.inventory.filter(row=>(!settings.subject||row.subject===settings.subject)&&(!settings.topic||row.topic===settings.topic)).map(row=>row.subtopic))).sort();

  const {mode,subject,topic,subtopic,difficulty,filter,reason,review,family,paper}=settings;
  const [examCounts,setExamCounts]=useState<Record<string,number>>();
  // As with mock selection, exam-style sets exclude supplemental and drill-only items.
  useEffect(()=>{
    let current=true;
    if(kind==='examstyle')api<{bySubject:Record<string,number>}>('count',{mode:'mock'})
      .then(row=>{if(current)setExamCounts(row.bySubject);}).catch(()=>{ /* The active selection still has its own count. */ });
    return()=>{current=false;};
  },[kind]);
  useEffect(()=>{
    let current=true;
    setCount(null);
    setCountError('');
    api<{count:number;patterns:number;records:number}>('count',{mode,subject,topic,subtopic,difficulty,filter,reason,review,family,paper})
      .then(row=>{if(current)setCount(row);}).catch(e=>{if(current)setCountError(e.message);});
    return()=>{current=false;};
  },[mode,subject,topic,subtopic,difficulty,filter,reason,review,family,paper]);
  const suits=kind==='practice'||kind==='examstyle';
  useEffect(()=>{
    let active=true;setPatterns([]);
    if(suits&&topic&&filter!=='unseenGroup')api<{family:string;count:number}[]>('patterns',{mode,subject,topic,subtopic,difficulty,filter,reason,review}).then(r=>{if(active)setPatterns(r);}).catch(e=>{if(active)setCountError(e.message);});
    return()=>{active=false;};
  },[suits,mode,subject,topic,subtopic,difficulty,filter,reason,review]);
  function change<K extends keyof Practice>(key:K,value:Practice[K]) {setSettings(previous=>({...previous,[key]:value,...(key==='filter'&&value!=='incorrect'?{reason:''}:{}),...(key==='subject'?{topic:'',subtopic:'',family:''}:key==='topic'?{subtopic:'',family:''}:['subtopic','difficulty','filter'].includes(key)?{family:''}:{})}));setError('');}
  const title:Record<string,string>={practice:'Practice MCQs',defence:'Defence GK',examstyle:'AFCAT 2027 Exam-Style Questions',mistakes:'Mistake Notebook',bookmarks:'Bookmarks',revision:'Revision Center'};
  const help:Record<string,string>={defence:'Study service history, institutions and defence organisations.',examstyle:'Original practice based on the 01/2027 syllabus and formats observed in official model papers.',mistakes:'Reattempt questions you got wrong on your most recent completed try.',bookmarks:'Build a practice set from questions you bookmarked.',revision:'Review questions when their recall interval comes due.'};

  const invalid=!Number.isInteger(settings.count)||settings.count<1||settings.count>100;
  const short=count&&settings.count>count.count;
  const unavailable=!!(busy||!count||invalid||short);
  const timed=mode==='timed';
  return <>
    {kind!=='revision'&&<Section title={title[kind]} desc={help[kind]??'Choose a subject or keep all four for a mixed session.'}/>}
    {review&&<div className="notice"><strong>{reviewLabel[review.kind]} questions from this attempt</strong>
      <p>The drill uses currently published versions. Withdrawn questions stay in the original review.</p>
      <div className="actions"><a href={'#session/'+review.id}>View original results</a>
        <button className="text-button" onClick={()=>change('review',undefined)}>Clear attempt filter</button></div></div>}

    {suits&&<div className="subject-grid select-subjects" role="group" aria-label="Choose a subject">
      {ids.map(id=>{
        const total=kind==='examstyle'?examCounts?.[id]:data.inventory.filter(r=>r.subject===id).reduce((n,r)=>n+r.count,0);
        return <button key={id} className="card subject-choice" aria-pressed={subject===id} onClick={()=>change('subject',subject===id?'':id)}>
          <SubjectMark subject={id}/>
          <span><strong>{subjectShort[id]}</strong><small>{total===undefined?'Exam-style set':total.toLocaleString('en-IN')+' questions'}</small></span>
        </button>;
      })}
    </div>}
    <form className="build-session" onSubmit={async e=>{
      e.preventDefault();
      if(unavailable)return;
      setBusy(true);
      try{await start(settings);}catch(e){setError((e as Error).message);}finally{setBusy(false);}
    }}>
      <section className="card panel">
        <div className="board-heading"><h2>{kind==='revision'?'Custom MCQ review':'Question filters'}</h2>
          {suits&&<button type="button" className="text-button" onClick={()=>{
            setSettings({...defaultPractice,mode:kind==='examstyle'?'examstyle':'learn',review});setError('');
          }}>Reset filters</button>}
        </div>
        <div className="form-grid">
          {kind!=='defence'&&<><label>Subject<select aria-label="Subject" value={settings.subject} onChange={e=>change('subject',e.target.value)}><option value="">Mixed subjects</option>{ids.map(id=><option value={id} key={id}>{data.subjects[id]}</option>)}</select></label>
          <label>Topic<select aria-label="Topic" value={settings.topic} onChange={e=>change('topic',e.target.value)}><option value="">All topics</option>{[...new Set(topicRows.map(t=>t[0]))].sort().map(t=><option key={t}>{t}</option>)}</select></label></>}
          <label>Subtopic<select aria-label="Subtopic" value={settings.subtopic} onChange={e=>change('subtopic',e.target.value)}><option value="">All subtopics</option>{subtopics.map(t=><option key={t}>{t}</option>)}</select></label>
          <label>Difficulty<select aria-label="Difficulty" value={settings.difficulty} onChange={e=>change('difficulty',e.target.value)}>{['','Easy','Medium','Hard'].map(x=><option value={x} key={x}>{x||'All levels'}</option>)}</select></label>
          {suits&&kind!=='examstyle'&&<label>Session timing<select value={settings.mode} onChange={e=>change('mode',e.target.value)}><option value="learn">Untimed learning</option><option value="timed">Timed practice</option></select></label>}
          {suits&&<label>Question history<select value={settings.filter} onChange={e=>change('filter',e.target.value)}>{[['all','Any question'],['new','Unattempted'],...(!review?[['unseenGroup','New facts and patterns · one each']]:[]),['attempted','Previously attempted'],['incorrect','Most recently incorrect'],['bookmarked','Bookmarked']].map(([key,label])=><option value={key} key={key}>{label}</option>)}</select></label>}
          {suits&&settings.filter!=='unseenGroup'&&settings.topic&&(patterns.length>0||settings.family)&&<label className="full">Practice pattern<select aria-label="Practice pattern" value={settings.family??''} onChange={e=>change('family',e.target.value)}><option value="">Mix patterns</option>{settings.family&&!patterns.some(p=>p.family===settings.family)&&<option value={settings.family}>{settings.family}</option>}{patterns.map(p=><option key={p.family} value={p.family}>{p.family} · {p.count}</option>)}</select></label>}
          {filter==='unseenGroup'&&<p className="full compact">Each set draws one question per new fact, passage or pattern. Answering one removes its group from this queue.</p>}
          {reason&&<p className="full">Mistake reason · {reason}</p>}
        </div>
      </section>
      <aside className="card panel session-summary" aria-labelledby="summary-heading">
        <h2 id="summary-heading">Your session</h2>
        <label className="count-entry">Question count
          <input type="number" min="1" max="100" value={settings.count||''} required onChange={e=>change('count',Number(e.target.value))}/>
        </label>
        <div className="count-picker" role="group" aria-label="Quick sizes">
          {[5,10,20,25,50,100].map(n=><button type="button" key={n} onClick={()=>change('count',n)}
            aria-pressed={n===settings.count}>{n}</button>)}
        </div>
        <div className="selection-count" role="status">
          {countError||(!count?'Checking availability…':<>
            {filter==='unseenGroup'?<><strong>{count.count.toLocaleString('en-IN')} unseen groups</strong> from {count.records.toLocaleString('en-IN')} eligible questions</>:
              <><strong>{count.count.toLocaleString('en-IN')} eligible questions</strong> across {count.patterns.toLocaleString('en-IN')} patterns or standalone items</>}
            {short&&<p>{count.count?'Choose fewer questions or change the filters.':
              filter==='bookmarked'?'Bookmark questions during practice to save them here.':
              filter==='incorrect'?'Your most recent mistakes will appear here after you submit a session.':
              filter==='due'?'No questions are due for these filters.':'Try another topic, difficulty or history filter.'}</p>}
          </>)}
          {invalid&&<p>Enter a whole number from 1 to 100.</p>}
        </div>
        <div className="session-time"><Clock3 size={18} aria-hidden/>
          {timed?(invalid?'Timed practice':duration(Math.round(settings.count*data.blueprint.duration*60/data.blueprint.count))+' at mock pace'):'Untimed learning'}
        </div>
        <small>{timed?'Review answers after submission.':'Check each answer as you go.'}</small>
        {error&&<p role="alert" className="error">{error}</p>}
        {count&&count.count>0&&short&&<button type="button" className="secondary wide" onClick={()=>change('count',Math.min(100,count.count))}>Use {Math.min(100,count.count)} available</button>}
        <button className="primary wide" disabled={unavailable}>{busy?'Starting…':'Start session'}</button>
      </aside>
    </form>
    {(suits||kind==='defence')&&topic&&<PracticeGuide subject={subject} topic={topic}/>}
  </>;
}

export function Mocks({data:d,start,open}:{data:Dash;start:(p:Practice)=>Promise<void>;open:(id:string)=>void}) {
  const [error,setError]=useState(''),[busy,setBusy]=useState(false),[counts,setCounts]=useState<Record<string,number>|null>(null);
  useEffect(()=>{api<{bySubject:Record<string,number>}>('count',{mode:'mock'}).then(r=>setCounts(r.bySubject)).catch(e=>setError(e.message));},[]);
  const [mockMix,setMix]=useState<'broad'|'varied'>('broad');
  const shortage=counts?ids.filter(id=>counts[id]<d.blueprint.split[id]):[];
  const b=d.blueprint;
  return <>
    <Section title="Full Mock Tests" desc="Practise a complete paper with AFCAT timing and raw marking rules."/>
    <div className="build-session mock-setup">
      <section className="card panel">
        <h2>{b.label} full-length mock</h2>
        <dl className="mock-numbers">
          <div><dt><ListChecks size={18} aria-hidden/> Questions</dt><dd>{b.count}</dd></div>
          <div><dt><Timer size={18} aria-hidden/> Minutes</dt><dd>{b.duration}</dd></div>
          <div><dt><Target size={18} aria-hidden/> Raw marks</dt><dd>{b.count*b.correct}</dd></div>
        </dl>
        <h3>Topic mix</h3>
        <div className="mix-picker" role="group" aria-label="Practice topic mix">
          <button aria-pressed={mockMix==='broad'} onClick={()=>setMix('broad')}>
            <strong>Broad coverage</strong><span>Spread questions across available topics.</span><Check size={17} aria-hidden/>
          </button>
          <button aria-pressed={mockMix==='varied'} onClick={()=>setMix('varied')}>
            <strong>Varied mix</strong><span>Rotate patterns and vary the topic mix.</span><Check size={17} aria-hidden/>
          </button>
        </div>
        <p className="compact">The timer starts immediately and keeps running if you leave. Answers save as you go. Explanations appear after submission.</p>
        {shortage.length>0&&<p role="alert" className="error">Insufficient published questions in {shortage.map(id=>subjectShort[id]).join(', ')}.</p>}
        {error&&<p className="error" role="alert">{error}</p>}
        <button className="primary" disabled={busy||!counts||shortage.length>0} onClick={async()=>{
          setBusy(true);
          try{await start({...defaultPractice,mode:'mock',mockMix});}catch(e){setError((e as Error).message);}finally{setBusy(false);}
        }}>{busy?'Preparing mock…':'Start full mock'}</button>
      </section>
      <aside className="card panel split-table">
        <h2>Practice subject split</h2>
        <dl>{ids.map(id=><div key={id}><dt><SubjectMark subject={id}/>{subjectShort[id]}</dt><dd>{b.split[id]}</dd></div>)}</dl>
        <p>Blueprint v{b.version} · The official notice gives no fixed subject split.</p>
        <h3>Scoring</h3>
        <div className="marking"><span>Correct <b>+{b.correct}</b></span><span>Wrong <b>{b.wrong}</b></span><span>Blank <b>{b.blank}</b></span></div>
      </aside>
    </div>
    <SessionHistory kind="mock" signedIn={!!d.account} open={open}/>
  </>;
}
