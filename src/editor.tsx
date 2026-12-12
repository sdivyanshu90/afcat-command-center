import { useState } from 'react';
import { ids, safeUrl, subjectShort, type Dash, type Subject } from './types';

type Editable = {
  prompt:string;options:string[];answer:number;explanation:string;source:string;
  topic:string;subject:Subject;subtopic:string;classification:string;difficulty:string;
  objective?:string;references?:string[];hint?:string;diagram?:string;style?:string;
  year?:number;cycle?:string;permission?:string;verifiedOn?:string;reviewBy?:string;
};
export type RecordRow=Editable&{id:string;version:number;retained:number|null;state:string};
export type Collection={topic:string;method:string;subject:Subject;size:number|null;evidence:string};

const classes=['ORIGINAL_AFCAT_STYLE','TREND_INFORMED_PRACTICE','OFFICIAL_MODEL','OFFICIAL_PREVIOUS_YEAR','LICENSED_PREVIOUS_YEAR','MEMORY_BASED_RECONSTRUCTION'];
export const example:Editable={subject:'ga',topic:'Indian Polity',subtopic:'Constitution and Preamble',prompt:'',options:['','','',''],answer:-1,explanation:'',difficulty:'Medium',source:'',classification:classes[0]};

export function InspectQuestion({q}:{q:RecordRow}){
  return <details className="inspect-question">
    <summary>Inspect answer and sources</summary>
    <p>{subjectShort[q.subject]} · {q.subtopic} · {q.difficulty}</p>
    <p>{q.prompt}</p>
    {q.diagram&&<pre className="diagram">{q.diagram}</pre>}
    <ol type="A">{q.options.map((option,i)=><li key={i}>{option} {i===q.answer&&<strong className="pill">Key</strong>}</li>)}</ol>
    <p><strong>Explanation</strong> · {q.explanation}</p>
    {q.hint&&<p>Hint · {q.hint}</p>}
    <p>{q.objective}</p>
    <p>{q.classification.replaceAll('_',' ')}{q.year&&' · '+q.cycle+'/'+q.year}</p>
    {q.permission&&<p>Permission · {q.permission}</p>}
    {q.verifiedOn&&<p>Verified {q.verifiedOn}</p>}
    {q.reviewBy&&<p>Review by {q.reviewBy}</p>}
    <div className="actions">{[q.source,...q.references??[]].map((url,i)=>safeUrl(url)?
      <a href={url} key={i} target="_blank" rel="noreferrer">{i?'Reference '+i:'Source'}</a>:<span key={i}>{url}</span>)}</div>
  </details>;
}

export function DraftBuilder({collections,busy,generate,models}:{collections:Collection[];busy:boolean;generate:(topic:string,count:number)=>void;models:Dash['research']['analysis']['models']}){
  const [topic,setTopic]=useState(collections[0]?.topic??''),[count,setCount]=useState(5);
  const chosen=collections.find(c=>c.topic===topic)??collections[0];
  if(!chosen)return <p role="status">Loading draft collections…</p>;
  return <form className="form-grid divider" onSubmit={e=>{e.preventDefault();generate(chosen.topic,count);}}>
    <h2 className="full">Build an original practice set</h2>
    <label>Draft objective<select aria-label="Draft objective" value={chosen.topic} onChange={e=>{setTopic(e.target.value);setCount(5);}}>
      {ids.map(s=><optgroup key={s} label={subjectShort[s]}>{collections.filter(c=>c.subject===s).map(c=><option key={c.topic}>{c.topic}</option>)}</optgroup>)}
    </select></label>
    <label>Draft count<input type="number" min="1" max={chosen.size??30} value={count||''} onChange={e=>setCount(Number(e.target.value))} required/></label>
    <div className="full notice">
      <strong>{chosen.method}</strong>
      <p>{chosen.size?chosen.size+' authored items in the source set.':'Parameterized practice with worked solutions.'} Previously imported prompts are excluded.</p>
      <p>Format evidence · {chosen.evidence}</p>
      <div className="actions">{models.map(m=><a key={m.url} href={m.url} target="_blank" rel="noreferrer">{m.title}</a>)}</div>
      <p>The model papers inform question formats. These original drafts require subject review and approval before students can use them.</p>
    </div>
    <div><button className="secondary" disabled={busy}>Generate drafts</button></div>
  </form>;
}

function parsed(text:string):Editable|undefined{
  try {
    const q=JSON.parse(text);
    if(q && ids.includes(q.subject)&&Array.isArray(q.options)&&q.options.length===4&&
      q.options.every((v:unknown)=>typeof v==='string')&&typeof q.classification==='string')return q;
  }catch{ /* Preserve incomplete JSON while the editor types. */ }
  return undefined;
}

export function EditQuestion({taxonomy,body,change,editing,save,busy}:{taxonomy:Dash['taxonomy'];body:string;change:(s:string)=>void;editing:RecordRow|null;save:(entry:unknown)=>void;busy:boolean}) {
  const [raw,setRaw]=useState(false),[error,setError]=useState('');
  const q=parsed(body);
  const update=(delta:Partial<Editable>)=>change(JSON.stringify({...q,...delta},null,2));
  const historical=q&&['OFFICIAL_PREVIOUS_YEAR','LICENSED_PREVIOUS_YEAR','MEMORY_BASED_RECONSTRUCTION'].includes(q.classification);
  function topic(subject:Subject,name:string) {
    const row=taxonomy[subject].find(r=>r[0]===name)??taxonomy[subject][0];
    update({subject,topic:row[0],subtopic:row[2].split('|')[0],objective:row[1]});
  }
  return <form onSubmit={e=>{
    e.preventDefault();setError('');
    try{save(JSON.parse(body));}catch(e){setError((e as Error).message);}
  }}>
    <div className="panel-title">
      <div><h2>{editing?'Edit question v'+editing.version:'New question'}</h2><p>Saving creates a draft. Publication requires a separate review.</p></div>
      <button type="button" className="secondary" disabled={raw&&!q} onClick={()=>setRaw(!raw)}>{raw?'Use form':'Edit JSON'}</button>
    </div>
    {raw||!q?<label>Question JSON<textarea rows={18} value={body} onChange={e=>change(e.target.value)} required spellCheck={false}/></label>:
      <div className="form-grid">
        <label>Subject<select aria-label="Subject" value={q.subject} onChange={e=>topic(e.target.value as Subject,'')}>{ids.map(s=><option key={s} value={s}>{subjectShort[s]}</option>)}</select></label>
        <label>Topic<select aria-label="Topic" value={q.topic} onChange={e=>topic(q.subject,e.target.value)}>{taxonomy[q.subject].map(([t])=><option key={t}>{t}</option>)}</select></label>
        <label>Subtopic<input value={q.subtopic??''} list="subtopics" onChange={e=>update({subtopic:e.target.value})} required/></label>
        <datalist id="subtopics">{taxonomy[q.subject].find(r=>r[0]===q.topic)?.[2].split('|').map(v=><option key={v} value={v}/>)}</datalist>
        <label>Difficulty<select aria-label="Difficulty" value={q.difficulty} onChange={e=>update({difficulty:e.target.value})}>{['Easy','Medium','Hard'].map(v=><option key={v}>{v}</option>)}</select></label>
        <label className="full">Question text<textarea required rows={3} minLength={12} value={q.prompt??''} onChange={e=>update({prompt:e.target.value})}/></label>
        {q.options.map((option,i)=><label key={i}>Option {'ABCD'[i]}<input value={option} required onChange={e=>update({options:q.options.map((v,index)=>i===index?e.target.value:v)})}/></label>)}
        <label className="full">Correct option<select aria-label="Correct option" required value={q.answer===-1?'':q.answer} onChange={e=>update({answer:e.target.value===''?-1:Number(e.target.value)})}>
          <option value="">Choose an answer key</option>{q.options.map((option,i)=><option key={i} value={i}>{'ABCD'[i]} · {option}</option>)}
        </select></label>
        <label className="full">Worked explanation<textarea required rows={4} minLength={20} value={q.explanation??''} onChange={e=>update({explanation:e.target.value})}/></label>
        <label className="full">Hint (optional)<input value={q.hint??''} onChange={e=>update({hint:e.target.value||undefined})}/></label>
        <label>Source type<select aria-label="Source type" value={q.classification} onChange={e=>update({classification:e.target.value,year:undefined,cycle:undefined,permission:undefined})}>
          {classes.map(v=><option key={v} value={v}>{v.replaceAll('_',' ')}</option>)}</select></label>
        <label>Source or bibliographic reference<input required minLength={4} value={q.source??''} onChange={e=>update({source:e.target.value})}/></label>
        {historical&&<>
          <label>Year<input type="number" min="2000" max="2100" value={q.year??''} required onChange={e=>update({year:e.target.value?Number(e.target.value):undefined})}/></label>
          <label>Cycle<select required value={q.cycle??''} onChange={e=>update({cycle:e.target.value})}><option value="">Choose cycle</option><option>01</option><option>02</option></select></label>
        </>}
        {(historical||q.classification==='OFFICIAL_MODEL')&&<label className="full">Publication permission<input required value={q.permission??''} onChange={e=>update({permission:e.target.value})}/></label>}
        <label>Verification date (optional)<input type="date" value={q.verifiedOn??''} onChange={e=>update({verifiedOn:e.target.value||undefined})}/></label>
        <label>Review by (optional)<input type="date" value={q.reviewBy??''} onChange={e=>update({reviewBy:e.target.value||undefined})}/></label>
      </div>}
    {error&&<p role="alert" className="error">{error}</p>}
    <div className="actions"><button className="primary" disabled={busy}>Save draft</button></div>
  </form>;
}
