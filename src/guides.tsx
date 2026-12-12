import { useState } from 'react';
import { ArrowRight, BookOpen, ChevronLeft, ExternalLink } from 'lucide-react';
import { guides, type Guide } from './guides/catalog';
import { guidePath, ids, subjectShort, taskPractice, type Dash, type Practice, type Task } from './types';
import { Section } from './ui';

function Walkthrough({guide:g}:{guide:Guide}) {
  return <div className="walkthrough">
    <p className="prerequisite"><strong>Before you start</strong> · {g.prerequisite}</p>
    <h2>Key idea</h2>
    <p>{g.idea}</p>
    <div className="worked">
      <h3>Try this example</h3>
      <p>{g.example}</p>
      <details><summary>Show worked solution</summary>
        <p>{g.steps}</p>
        <p className="pitfall"><strong>Watch for this</strong> · {g.watch}</p>
      </details>
    </div>
    <h3>Recall check</h3>
    <p>{g.prompt}</p>
    <details><summary>Check your answer</summary><p>{g.answer}</p></details>
    {g.url&&<a className="text-button" href={g.url} target="_blank" rel="noreferrer">
      <ExternalLink size={15} aria-hidden/> Source · {new URL(g.url).hostname.replace(/^www\./,'')}
    </a>}
  </div>;
}

export function PracticeGuide({subject,topic}:{subject:string;topic:string}) {
  const match=ids.filter(s=>(!subject||s===subject)&&Object.hasOwn(guides[s],topic));
  if(match.length!==1)return null;
  return <details className="practice-guide full" key={match[0]+topic}>
    <summary><BookOpen size={16} aria-hidden/> Study guide · {topic}</summary>
    <Walkthrough guide={guides[match[0]][topic]}/>
  </details>;
}

export function TopicGuide({data:d,path,practice,task}:{data:Dash;path:string;practice:(s:Partial<Practice>)=>void;task:(task:Task,done:boolean)=>Promise<void>}) {
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const subject=ids.find(id=>path.startsWith('curriculum/'+id+'/'));
  const row=subject && d.taxonomy[subject].find(([name])=>guidePath(subject,name)===path);
  if(!row || !subject || !guides[subject][row[0]])return <section className="card panel"><h1>Study guide unavailable</h1>
    <p>Choose a current topic on the <a href="#curriculum">syllabus map</a>.</p></section>;
  const [name,objective,sub,priority]=row;
  const drill=d.tasks.find(t=>t.subject===subject&&t.topic===name&&['core','secondary'].includes(t.id));
  const available=d.inventory.filter(r=>r.subject===subject&&r.topic===name).reduce((n,r)=>n+r.count,0);
  const count=drill?.questions||Math.min(10,available);
  const stats=d.topics.find(r=>r.subject===subject&&r.topic===name);
  return <>
    <a className="text-button" href={'#curriculum/'+subject}><ChevronLeft size={16} aria-hidden/> My Curriculum</a>
    <Section title={name} desc={subjectShort[subject]+' · '+(priority==='supporting'?'Supporting topic':priority==='high'?'High study priority':'Medium study priority')}/>
    <div className="player-grid">
      <article className="card panel">
        <Walkthrough guide={guides[subject][name]}/>
      </article>
      <aside className="card panel">
        <h2>Study objective</h2><p>{objective}</p>
        <p>{sub.replaceAll('|',' · ')}</p>
        {priority==='supporting'&&<p className="notice">This topic appears in the older syllabus and is outside the 01/2027 core plan.</p>}
        {drill&&<p>{drill.minutes} min in today’s plan</p>}
        {stats&&<p>{stats.correct} of {stats.attempts} correct · {stats.accuracy}% accuracy</p>}
        <h3>Apply what you learned</h3>
        <p>{available} practice questions available. {count>0&&<>Try {count} at {drill?.difficulty||'mixed levels'} and review your mistakes.</>}</p>
        <div className="actions">
          {count>0&&<button className="primary" onClick={()=>practice(drill?taskPractice(drill):{subject,topic:name,count})}>
            Practise {name}<ArrowRight size={16} aria-hidden/></button>}
          {drill&&<button className="secondary" disabled={busy} aria-pressed={drill.done} onClick={async()=>{
            setBusy(true);setError('');
            try{await task(drill,!drill.done);}catch(e){setError((e as Error).message);}finally{setBusy(false);}
          }}>{busy?'Saving…':drill.done?'Study complete · Undo':'Mark study complete'}</button>}
        </div>
        {error&&<p role="alert" className="error">{error}</p>}
        <p><small>Examples and recall checks are unscored. Only submitted MCQ sessions affect accuracy.</small></p>
      </aside>
    </div>
  </>;
}
