import { useEffect, useRef, useState } from 'react';
import { Clock3, Check } from 'lucide-react';
import { SubjectMark } from './aviation';
import { PracticeGuide } from './guides';
import { SessionHistory } from './progress';
import { api, ids, subjectShort, duration, reviewLabel, type Dash, type Practice, type Subject } from './types';
import { Section, Empty } from './ui';

export const defaultPractice:Practice={mode:'learn',subject:'',topic:'',subtopic:'',difficulty:'',filter:'all',count:10};
function SubjectSelector({data,value,examCounts,examStyle,select}:{
  data:Dash;value:string;examCounts?:Record<string,number>;examStyle:boolean;select:(id:Subject|'')=>void
}){
  const counts=examStyle?examCounts:subjectCounts(data);
  const choices:Array<Subject|''>=['',...ids];
  return <div className="select-subjects" role="group" aria-label="Choose a subject">
    {choices.map(id=>{
      const total=counts&&(id?counts[id]:ids.reduce((sum,key)=>sum+counts[key],0));
      return <button type="button" key={id} className="subject-choice" aria-pressed={value===id} onClick={()=>select(id)}>
        {id?<SubjectMark subject={id}/>:<span className="subject-mark mixed" aria-hidden/>}
        <span><strong>{id?subjectShort[id]:'Mixed subjects'}</strong>
          <small>{total===undefined?'Exam-style set':total.toLocaleString('en-IN')+' questions'}</small>
        </span>
      </button>;
    })}
  </div>;
}

function subjectCounts(data:Dash){
  const counts={ga:0,en:0,num:0,rea:0};
  for(const row of data.inventory)counts[row.subject]+=row.count;
  return counts;
}

function SuggestedTopics({data,subject,choose}:{data:Dash;subject:string;choose:(id:Subject,topic:string)=>void}){
  const ideas=[
    ...data.tasks.filter(t=>!t.done&&t.topic).map(t=>({...t,reason:'In today’s plan'})),
    ...data.weakest.map(t=>({...t,reason:t.correct+' of '+t.attempts+' correct'}))
  ].filter(t=>(!subject||subject===t.subject)&&data.inventory.some(r=>r.subject===t.subject&&r.topic===t.topic));
  const picks=ideas.filter((t,i)=>ideas.findIndex(other=>t.subject===other.subject&&t.topic===other.topic)===i).slice(0,3);
  if(!picks.length)return null;
  return <div className="suggested-topics">
    <h3>Quick picks</h3>
    {picks.map(t=><button type="button" key={t.subject+t.topic} onClick={()=>choose(t.subject,t.topic)}>
      <span>{t.topic}</span><small>{t.reason}</small>
    </button>)}
  </div>;
}

export function PracticePage({data,initial,start,browse,kind='practice'}:{data:Dash;browse?:()=>void;initial:Partial<Practice>;start:(options:Practice)=>Promise<void>;kind?:string}) {
  const [settings,setSettings]=useState<Practice>({...defaultPractice,...initial}),[count,setCount]=useState<{count:number;patterns:number;records:number}|null>(null),[patterns,setPatterns]=useState<{family:string;count:number}[]>([]),[error,setError]=useState(''),[countError,setCountError]=useState(''),[busy,setBusy]=useState(false);
  const summary=useRef<HTMLElement>(null);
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
  const timeLimit=duration(Math.round(settings.count*data.blueprint.duration*60/data.blueprint.count));
  const sizeText=invalid?'Check count':countError?'Check settings':!count?'Checking…':short?count.count+' available':
    settings.count+(settings.count===1?' question':' questions');
  const personal=kind==='mistakes'||kind==='bookmarks';
  const isBookmark=kind==='bookmarks';
  if(personal&&!subject&&!topic&&!subtopic&&!difficulty&&!countError&&(!count||!count.count))return <>
    <Section title={title[kind]}/>
    {!count?<p role="status">Checking your questions…</p>:
      <Empty mark="journal" title={isBookmark?'Save a question for later':'No missed questions to retry'}
        text={isBookmark?'Choose the bookmark beside any question. Your saved questions will be available here for another attempt.':
          'After you submit a session, you can revisit incorrect answers here and record what went wrong.'}>
        {browse&&<button className="primary" onClick={browse}>Start practice</button>}
      </Empty>}
  </>;
  return <>
    {kind!=='revision'&&<Section title={title[kind]} desc={help[kind]} mark={personal?'journal':undefined}/>}
    {review&&<div className="notice"><strong>{reviewLabel[review.kind]} questions from this attempt</strong>
      <p>The drill uses currently published versions. Withdrawn questions stay in the original review.</p>
      <div className="actions"><a href={'#session/'+review.id}>View original results</a>
        <button className="text-button" onClick={()=>change('review',undefined)}>Clear attempt filter</button></div></div>}

    {suits&&<SubjectSelector data={data} examCounts={examCounts} value={subject} examStyle={kind==='examstyle'}
      select={id=>{if(id!==subject)change('subject',id);}}/>}
    <form className="build-session" onSubmit={async e=>{
      e.preventDefault();
      if(unavailable)return;
      setBusy(true);
      try{await start(settings);}catch(e){setError((e as Error).message);}finally{setBusy(false);}
    }}>
      <section className="filters">
        <div className="board-heading"><h2>{kind==='revision'?'Custom MCQ review':'Question filters'}</h2>
          {suits&&<button type="button" className="text-button" onClick={()=>{
            setSettings({...defaultPractice,mode:kind==='examstyle'?'examstyle':'learn',review});setError('');
          }}>Reset filters</button>}
        </div>
        <div className="form-grid">
          {!suits&&kind!=='defence'&&<label>Subject<select aria-label="Subject" value={settings.subject} onChange={e=>change('subject',e.target.value)}><option value="">Mixed subjects</option>{ids.map(id=><option value={id} key={id}>{data.subjects[id]}</option>)}</select></label>}
          {kind!=='defence'&&<label>Topic<select aria-label="Topic" value={settings.topic} onChange={e=>change('topic',e.target.value)}><option value="">All topics</option>{[...new Set(topicRows.map(t=>t[0]))].sort().map(t=><option key={t}>{t}</option>)}</select></label>}
          <label>Subtopic<select aria-label="Subtopic" value={settings.subtopic} onChange={e=>change('subtopic',e.target.value)}><option value="">All subtopics</option>{subtopics.map(t=><option key={t}>{t}</option>)}</select></label>
          <label>Difficulty<select aria-label="Difficulty" value={settings.difficulty} onChange={e=>change('difficulty',e.target.value)}>{['','Easy','Medium','Hard'].map(x=><option value={x} key={x}>{x||'All levels'}</option>)}</select></label>
          {suits&&<label>Question history<select value={settings.filter} onChange={e=>change('filter',e.target.value)}>{[['all','Any question'],['new','Unattempted'],...(!review?[['unseenGroup','New facts and patterns · one each']]:[]),['attempted','Previously attempted'],['incorrect','Most recently incorrect'],['bookmarked','Bookmarked']].map(([key,label])=><option value={key} key={key}>{label}</option>)}</select></label>}
          {suits&&settings.filter!=='unseenGroup'&&settings.topic&&(patterns.length>0||settings.family)&&<label className="full">Practice pattern<select aria-label="Practice pattern" value={settings.family??''} onChange={e=>change('family',e.target.value)}><option value="">Mix patterns</option>{settings.family&&!patterns.some(p=>p.family===settings.family)&&<option value={settings.family}>{settings.family}</option>}{patterns.map(p=><option key={p.family} value={p.family}>{p.family} · {p.count}</option>)}</select></label>}
          {filter==='unseenGroup'&&<p className="full compact">Each set draws one question per new fact, passage or pattern. Answering one removes its group from this queue.</p>}
          {reason&&<p className="full">Mistake reason · {reason}</p>}
        </div>
        {(suits||kind==='defence')&&topic&&<PracticeGuide subject={subject} topic={topic}/>}
        {kind==='practice'&&!topic&&filter==='all'&&!review&&<SuggestedTopics data={data} subject={subject} choose={(id,pick)=>{
          setSettings(s=>({...s,subject:id,topic:pick,subtopic:'',family:''}));setError('');
        }}/>}
      </section>
      <aside ref={summary} tabIndex={-1} className="session-summary" aria-labelledby="summary-heading">
        <div className="session-options">
          <h2 id="summary-heading">Your session</h2>
          <label className="count-entry">Question count
            <input type="number" min="1" max="100" value={settings.count||''} required onChange={e=>change('count',Number(e.target.value))}/>
          </label>
          <div className="count-picker" role="group" aria-label="Quick sizes">
            {[5,10,20,25,50,100].map(n=><button type="button" key={n} onClick={()=>change('count',n)}
              aria-pressed={n===settings.count}>{n}</button>)}
          </div>
          {kind==='practice'&&<label className="timing-entry">Session timing<select value={settings.mode} onChange={e=>change('mode',e.target.value)}><option value="learn">Untimed learning</option><option value="timed">Timed practice</option></select></label>}
        </div>
        <div className="session-info">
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
          <div className="session-time">{timed&&<><Clock3 size={18} aria-hidden/>
            <strong>{invalid?'Timed practice':timeLimit+' at mock pace'}</strong>
          </>}{kind!=='practice'&&<strong>Untimed learning</strong>}</div>
          <small>{timed?'Review answers after submission.':'Check each answer as you go.'}</small>
          {error&&<p role="alert" className="error">{error}</p>}
          {count&&count.count>0&&short&&<button type="button" className="secondary wide" onClick={()=>change('count',Math.min(100,count.count))}>Use {Math.min(100,count.count)} available</button>}
        </div>
      </aside>
      <div className="launch-strip">
        <button type="button" className="quick-adjust" onClick={()=>{
          summary.current?.focus({preventScroll:true});
          summary.current?.scrollIntoView({block:'center'});
        }}>
          <strong>{sizeText}</strong><small>{timed&&!invalid?timeLimit:'Untimed'} · <u>Edit</u></small>
        </button>
        <button className="primary" type="submit" disabled={unavailable}>{busy?'Starting…':'Start session'}</button>
      </div>
    </form>
  </>;
}

export function Mocks({data:d,start,open}:{data:Dash;start:(p:Practice)=>Promise<void>;open:(id:string)=>void}) {
  const [error,setError]=useState(''),[busy,setBusy]=useState(false),[counts,setCounts]=useState<Record<string,number>|null>(null);
  useEffect(()=>{api<{bySubject:Record<string,number>}>('count',{mode:'mock'}).then(r=>setCounts(r.bySubject)).catch(e=>setError(e.message));},[]);
  const [mockMix,setMix]=useState<'broad'|'varied'>('broad');
  const shortage=counts?ids.filter(id=>counts[id]<d.blueprint.split[id]):[];
  const b=d.blueprint;
  return <>
    <Section mark="watch" title="Full Mock Tests" desc={b.label+' · Full-length practice exam'}/>
    <div className="build-session mock-setup">
      <section aria-label="Mock exam settings">
        <dl className="mock-numbers">
          <div><dt>Questions</dt><dd>{b.count}</dd></div>
          <div><dt>Minutes</dt><dd>{b.duration}</dd></div>
          <div><dt>Raw marks</dt><dd>{b.count*b.correct}</dd></div>
        </dl>
        <h2>Topic mix</h2>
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
      <aside className="split-table">
        <h2>Practice subject split</h2>
        <dl>{ids.map(id=><div key={id}><dt><SubjectMark subject={id}/>{subjectShort[id]}</dt><dd>{b.split[id]}</dd></div>)}</dl>
        <p>Practice blueprint v{b.version}. The official notice gives no fixed subject split.</p>
        <h3>Scoring</h3>
        <div className="marking"><span>Correct <b>+{b.correct}</b></span><span>Wrong <b>{b.wrong}</b></span><span>Blank <b>{b.blank}</b></span></div>
      </aside>
    </div>
    <SessionHistory kind="mock" signedIn={!!d.account} open={open}/>
  </>;
}
