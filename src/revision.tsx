import { useState } from 'react';
import { CalendarDays, Check, RotateCcw } from 'lucide-react';
import { guides } from './guides/catalog';
import { defaultPractice, PracticePage } from './practice';
import { fmtDate, guidePath, ids, safeUrl, subjectShort, type CardProgress, type Dash, type Practice, type Recall, type Subject } from './types';
import { Section } from './ui';

export type RateCard=(key:string,recalled:boolean)=>Promise<CardProgress>;
type Card={key:string;subject:Subject;title:string;prompt:string;answer:string;source?:string;lesson?:string};

function buildDeck(data:Dash) {
  const cards:Card[]=ids.flatMap(subject=>Object.entries(guides[subject]).map(([topic,g])=>({
    key:subject+'|'+topic,subject,title:topic,prompt:g.prompt,answer:g.answer,source:g.url,lesson:guidePath(subject,topic)
  })));
  data.research.affairs.forEach((item,i)=>cards.push({key:data.cards.newsKeys[i],subject:'ga',
    title:'Current Affairs · '+fmtDate(item.event),prompt:item.prompt??'Recall a key fact about '+item.title+'.',
    answer:item.summary,source:item.url}));
  return cards;
}

function RecallCards({data,initial,rate}:{data:Dash;initial?:Subject;rate:RateCard}) {
  const [subject,setSubject]=useState<string>(initial??''),[showing,setShowing]=useState('ready');
  const [skip,setSkip]=useState(0),[revealed,setRevealed]=useState('');
  const [status,setStatus]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const {today,progress}=data.cards;
  const byKey=new Map(progress.map(p=>[p.key,p]));
  const scope=buildDeck(data).filter(c=>subject==='news'?!c.lesson:!subject||c.subject===subject);
  const due=scope.filter(c=>(byKey.get(c.key)?.due??'9999')<=today)
    .sort((a,b)=>byKey.get(a.key)!.due.localeCompare(byKey.get(b.key)!.due));
  const fresh=scope.filter(c=>!byKey.has(c.key));
  const later=scope.filter(c=>(byKey.get(c.key)?.due??'')>today)
    .sort((a,b)=>byKey.get(a.key)!.due.localeCompare(byKey.get(b.key)!.due));
  const countToday=later.filter(c=>byKey.get(c.key)?.reviewed===today).length;
  const cards=showing==='later'?later:showing==='due'?due:[...due,...fresh];
  const card=cards.length?cards[skip%cards.length]:null;
  function reset(){setSkip(0);setRevealed('');setStatus('');setError('');}
  async function answer(key:string,recalled:boolean){
    setBusy(true);setError('');setStatus('');
    try {
      const update=await rate(key,recalled);
      setStatus('Saved · Next review '+fmtDate(update.due));
      setRevealed('');setSkip(0);
    } catch(e){setError((e as Error).message);}
    finally{setBusy(false);}
  }
  return <section className="card panel" aria-labelledby="recall-ttl">
    <div className="panel-title"><div><h2 id="recall-ttl">Quick recall cards</h2>
      <p>{due.length} due · {fresh.length} new · {countToday} reviewed today</p></div>
      <span className="pill neutral">Unscored</span>
    </div>
    <div className="form-grid">
      <label>Card collection<select disabled={busy} value={subject} onChange={e=>{reset();setSubject(e.target.value);}}>
        <option value="">All subjects</option>{ids.map(id=><option key={id} value={id}>{subjectShort[id]}</option>)}
        <option value="news">Current Affairs only</option>
      </select></label>
      <label>Card queue<select disabled={busy} value={showing} onChange={e=>{reset();setShowing(e.target.value);}}>
        <option value="ready">Due first, then new</option><option value="due">Due only</option><option value="later">Scheduled for later</option>
      </select></label>
    </div>
    {status&&<p className="saved-rating" role="status"><Check size={16} aria-hidden/>{status}</p>}
    {error&&<p role="alert" className="error">{error}</p>}
    {card?<div className="flashcard" key={card.key}>
      <small>{subjectShort[card.subject]} · {card.title} · {showing==='later'?'Due '+fmtDate(byKey.get(card.key)!.due):byKey.has(card.key)?'Due now':'New'}</small>
      <h3 aria-live="polite">{card.prompt}</h3>
      {revealed===card.key&&<div className="flash-answer">
        <p>{card.answer}</p>
        <div className="actions">{card.lesson&&<a href={'#'+card.lesson}>Study guide</a>}
          {safeUrl(card.source)&&<a target="_blank" rel="noreferrer" href={card.source}>Reference</a>}</div>
      </div>}
      <div className="actions">
        {revealed!==card.key?<button className="primary" onClick={()=>setRevealed(card.key)}>Reveal answer</button>:
          showing==='later'?<button className="secondary" onClick={()=>setRevealed('')}>Hide answer</button>:
          <>
            <button className="primary" disabled={busy} onClick={()=>answer(card.key,true)}><Check size={16}/>Remembered</button>
            <button className="secondary" disabled={busy} onClick={()=>answer(card.key,false)}><RotateCcw size={15}/>Try again tomorrow</button>
          </>}
        {cards.length>1&&<button className="text-button" disabled={busy} onClick={()=>{reset();setSkip(skip+1);}}>Next card</button>}
      </div>
    </div>:<p className="notice">{showing==='later'?'Rate a card to schedule it for later.':showing==='due'?'No cards due in this collection.':'All cards in this collection are scheduled.'}
      {later.length>0&&' Next review '+fmtDate(byKey.get(later[0].key)!.due)+'.'}</p>}
    <details className="lesson"><summary>How card reviews work</summary>
      <p>Recall the answer before revealing it. Each successful recall schedules a review after 1, 3, 7, 14 and then 30 days. A miss resets the schedule to tomorrow. Days change at midnight in India.</p>
      <p>Review scheduled cards early as often as you like. A card can be rated once when due. Card ratings are separate from your MCQ score and accuracy.</p>
    </details>
  </section>;
}

const dueTime=(instant:number)=>new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}).format(instant)+' IST';

export function RevisionCenter({data,subject,start,rate,back}:{data:Dash;subject?:Subject;start:(settings:Practice)=>Promise<void>;rate:RateCard;back:()=>void}) {
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const rows=data.recalls.filter(r=>!subject||r.subject===subject);
  const due=rows.reduce((n,r)=>n+r.due,0),total=rows.reduce((n,r)=>n+r.scheduled,0);
  async function review(row?:Recall) {
    setBusy(true);setError('');
    try{await start({...defaultPractice,mode:'revision',count:Math.min(10,row?.due??due),subject:row?.subject??subject??'',topic:row?.topic??''});}
    catch(e){setError((e as Error).message);}finally{setBusy(false);}
  }
  return <>
    <Section mark="journal" title="Revision Center" desc={(subject?subjectShort[subject]:'All subjects')+' · Review mistakes and practise recall.'}>
      {subject&&<a className="secondary" href="#revision">Show all subjects</a>}
    </Section>
    <div className="dash-grid revision-layout">
      <RecallCards data={data} initial={subject} rate={rate}/>
      <section className="card panel">
        <div className="panel-title"><div><h2>MCQ review schedule</h2>
          <p>{due} due now · {total-due} scheduled for later</p></div><CalendarDays size={20} aria-hidden/></div>
        {error&&<p className="error" role="alert">{error}</p>}
        {due>0&&<div className="actions"><button className="primary" disabled={busy} onClick={()=>review()}>Review {Math.min(due,10)} due now</button></div>}
        {rows.length===0&&<p>Missed questions appear here after you submit a session. Your first review is due a day later.</p>}
        {rows.map(r=><div className="source-row compact" key={r.subject+r.topic}>
          <div><strong>{r.topic}</strong><p>{subjectShort[r.subject]} · {r.due?r.due+' due now':'Next '+dueTime(r.next)}</p></div>
          {r.due>0?<button className="secondary" disabled={busy} aria-label={'Review '+r.topic} onClick={()=>review(r)}>Review {Math.min(r.due,10)}</button>:
            <a href={'#'+guidePath(r.subject,r.topic)}>Guide</a>}
        </div>)}
        <p><small>Incorrect answers return after 1 day. Correct reattempts extend the interval to 3, 7, 14 and then 30 days.</small></p>
        <div className="actions"><button className="secondary" onClick={back}>Open mistake notebook</button></div>
      </section>
    </div>
    {due>0&&<PracticePage kind="revision" data={data} initial={{mode:'revision',subject:subject??'',count:Math.min(10,due)}} start={start}/>}
  </>;
}
