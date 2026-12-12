import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import type { Question } from './types';

type Props={
  questions:Question[];sequence:number[];position:number;done:boolean;blocked:boolean;
  compact:boolean;open:boolean;close:()=>void;go:(n:number)=>void;submit:()=>void;
};
type State='Answered'|'Unanswered'|'Unvisited'|'Correct'|'Incorrect'|'Unattempted';

// Marking a response for review does not change whether it has been answered.
function statusOf(item:Question,done:boolean):State{
  if(done)return item.selected===null?'Unattempted':item.selected===item.answer?'Correct':'Incorrect';
  if(item.selected!==null)return 'Answered';
  return item.visited?'Unanswered':'Unvisited';
}

export function QuestionMap({questions,sequence,position,done,blocked,compact,open,close,go,submit}:Props){
  const dialog=useRef<HTMLDialogElement>(null);
  const grid=useRef<HTMLDivElement>(null);
  const title=done?'Answer review':'Question navigator';
  const statuses=done?['Correct','Incorrect','Unattempted']:['Answered','Unanswered','Unvisited','Marked'];
  const rows=sequence.map(index=>({
    index,question:questions[index],status:statusOf(questions[index],done)
  }));
  const answered=questions.filter(x=>x.selected!==null).length;

  useEffect(()=>{
    const node=dialog.current;
    if(!node||!compact||!open)return;
    if(!node.open)node.showModal();
    return ()=>node.close();
  },[compact,open]);
  useEffect(()=>{
    const box=grid.current;
    const current=box?.querySelector<HTMLElement>('[aria-current=step]');
    if(box&&current&&current.offsetHeight){
      const y=current.offsetTop-box.scrollTop;
      if(y<0||y+current.offsetHeight>box.clientHeight)box.scrollTop=current.offsetTop-box.clientHeight/2;
    }
  },[position,compact,open,sequence.length]);

  if(compact&&!open)return null;
  function visit(i:number){
    if(blocked)return;
    if(compact)close();
    go(i);
  }
  const body=<>
    <div className="palette-top">
      <h2 id="map-title">{title}</h2>
      {compact&&<button type="button" autoFocus className="icon-button" aria-label="Close navigator" onClick={close}><X size={21}/></button>}
    </div>
    <p>{answered} of {questions.length} answered</p>
    <div ref={grid} className="question-grid">
      {rows.map(({index:i,question:item,status})=>{
        const marked=!done&&item.marked;
        return <button key={item.id} type="button"
          className={status.toLowerCase()+(marked?' marked':'')+(i===position?' active':'')}
          aria-current={i===position?'step':undefined}
          aria-label={'Question '+(i+1)+', '+(marked?'Marked, ':'')+status}
          disabled={blocked} onClick={()=>visit(i)}>{i+1}</button>;
      })}
    </div>
    <h3 className="jump-title">Jump by status</h3>
    <div className="legend" role="group" aria-label="Jump by status">
      {statuses.map(label=>{
        const matches=rows.filter(r=>label==='Marked'?r.question.marked:r.status===label);
        const target=matches.find(r=>r.index>position)??matches[0];
        const available=!!target&&target.index!==position;
        return <button key={label} type="button" disabled={!available||blocked}
          title={'Go to next '+label.toLowerCase()+' question'}
          onClick={()=>target&&visit(target.index)}>
          <i className={label.toLowerCase()} aria-hidden/>{label}{' '}<b>{matches.length}</b>
          {available&&<span className="sr-only">Jump to next {label.toLowerCase()} question</span>}
        </button>;
      })}
    </div>
    {!done&&<button className="secondary wide" disabled={blocked} onClick={()=>{close();submit();}}>Submit session</button>}
    {!compact&&<p className="keyboard">{done?'Use the arrow keys to review answers.':'Use 1–4 to answer and arrow keys to navigate.'}</p>}
  </>;
  return compact?
    <dialog className="modal palette" aria-labelledby="map-title" ref={dialog} onCancel={close}
      onClick={e=>{if(e.target===dialog.current)close();}}><div>{body}</div></dialog>:
    <aside className="palette" aria-labelledby="map-title">{body}</aside>;
}
