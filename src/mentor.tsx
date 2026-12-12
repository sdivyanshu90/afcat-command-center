import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { api, displayTitle, fmtDate, guidePath, safeUrl, type Dash, type Practice, type Session } from './types';
import { Empty, Section } from './ui';

type Reply={text:string;source:string;ai:boolean;unavailable?:boolean;drill?:Partial<Practice>};

export function Mentor({data:d,selected,practice}:{data:Dash;selected?:{id:string;index:number};practice:(s:Partial<Practice>)=>void}) {
  const [id,setId]=useState(selected?.id??d.recentCompleted[0]?.id??''),[index,setIndex]=useState(selected?.index??0);
  const [session,setSession]=useState<Session|null>(null),[intent,setIntent]=useState('explain'),[enhance,setEnhance]=useState(false);
  const [reply,setReply]=useState<Reply|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  useEffect(()=>{
    let active=true;
    setSession(null);setReply(null);setError('');
    if(id)api<Session>('session',{id}).then(s=>{
      if(!active)return;
      setSession(s);
      setIndex(i=>s.questions[i]?.answer!==undefined?i:Math.max(0,s.questions.findIndex(q=>q.answer!==undefined)));
    }).catch(e=>{if(active)setError(e.message);});
    return()=>{active=false;};
  },[id]);
  const sessions=[...new Map([...d.recentCompleted,...d.history.filter(s=>s.result||s.id===selected?.id)].map(s=>[s.id,s])).values()];
  if(session && !sessions.some(s=>s.id===session.id))sessions.push(session);
  const question=session?.id===id?session.questions[index]:undefined;
  const q=question?.answer!==undefined?question:undefined;
  const optional=d.mentorAvailable && intent!=='next';
  return <>
    <Section title="AFCAT AI Mentor" desc="Review a checked answer, understand the method or choose your next drill."/>
    {!sessions.length&&!selected?<Empty title="Complete a question first" text="Open the mentor from an answer explanation or return after submitting a session.">
      <a href="#practice">Start practice</a></Empty>:
      <div className="card panel narrow-panel">
        <div className="icon-box violet"><Sparkles size={21} aria-hidden/></div>
        <form className="form-grid" onSubmit={async e=>{
          e.preventDefault();if(!q||busy)return;
          setBusy(true);setError('');setReply(null);
          try{setReply(await api<Reply>('mentor',{id,index,intent,enhance:optional&&enhance}));}
          catch(e){setError((e as Error).message);}finally{setBusy(false);setEnhance(false);}
        }}>
          <label>Session<select disabled={busy} value={id} onChange={e=>{setId(e.target.value);setIndex(0);setEnhance(false);}}>
            <option value="">Select a session</option>
            {sessions.map(s=><option key={s.id} value={s.id}>{displayTitle(s.title)} · {fmtDate(s.finished??s.started)}</option>)}
          </select></label>
          <label>Question<select disabled={!session||busy} value={index} onChange={e=>{setIndex(Number(e.target.value));setReply(null);setEnhance(false);}}>
            {session?.questions.map((item,i)=>item.answer===undefined?null:<option key={item.id} value={i}>{i+1}. {item.topic}</option>)}
          </select></label>
          {id&&!session&&!error&&<p className="full" role="status">Loading checked questions…</p>}
          {q&&<section className="full mentor-key">
            <h2>{q.prompt}</h2>{q.diagram&&<pre className="diagram">{q.diagram}</pre>}
            <p><strong>Your answer</strong> · {q.selected===null?'Skipped':q.options[q.selected]}</p>
            <p><strong>Published key</strong> · {q.options[q.answer!]}</p>
            <details><summary>Published explanation</summary><p>{q.explanation}</p></details>
          </section>}
          <label className="full">Tutor request<select disabled={busy} value={intent} onChange={e=>{setIntent(e.target.value);setReply(null);setEnhance(false);}}>
            <option value="explain">Explain the answer</option><option value="compare">Compare my choice with the key</option>
            <option value="concept">Teach the concept</option><option value="memory">Give me a recall cue</option>
            <option value="next">Suggest next practice</option>
          </select></label>
          {optional?<label className="check full"><input type="checkbox" checked={enhance} disabled={busy} onChange={e=>setEnhance(e.target.checked)}/>
            Send this question, my choice and the published solution to OpenAI for this answer.</label>:
            <small className="full">{intent==='next'?'This recommendation uses your saved topic results.':'AI is not configured. Published explanations and study guidance are available.'}</small>}
          <div className="actions full">
            <button className="primary" disabled={busy||!q}>{busy?'Preparing explanation…':'Ask mentor'}</button>
            {q&&<><a className="secondary" href={'#'+guidePath(q.subject,q.topic)}>Study guide</a>
              <a href={'#session/'+id}>{session?.result?'Review session':'Resume practice'}</a></>}
          </div>
        </form>
        {error&&<p className="error" role="alert">{error}</p>}
        {reply&&q&&<section className="explanation mentor-reply" aria-live="polite">
          <h3>{reply.ai?'AI-assisted explanation':'Published study guidance'}</h3>
          {reply.unavailable&&<p>AI is temporarily unavailable. The published solution is available below.</p>}
          <p>{reply.text}</p>
          {reply.drill&&<button className="primary" onClick={()=>practice(reply.drill!)}>
            Set up {reply.drill.count} {reply.drill.mode==='timed'?'timed':'learning'} questions</button>}
          <div className="actions">
            {safeUrl(reply.source)?<a href={reply.source} target="_blank" rel="noreferrer">Question reference</a>:<small>{reply.source}</small>}
            {q.references?.filter(url=>url!==q.source&&safeUrl(url)).map((url,i)=><a key={url} href={url} target="_blank" rel="noreferrer">Supporting reference {i+1}</a>)}
          </div>
        </section>}
      </div>}
  </>;
}
