import { StudyMark, type Illustration } from './aviation';
import type { ReactNode } from 'react';
import { duration, type Count } from './types';

export function Section({title,desc,mark,children}:{title:string;desc?:string;mark?:Illustration;children?:ReactNode}) {
  return <header className="section-head">
    <div className="section-title">
      {mark&&<StudyMark name={mark}/>}
      <div><h1>{title}</h1>{desc&&<p>{desc}</p>}</div>
    </div>
    {children}
  </header>;
}
export function Empty({title,text,children,mark}:{title:string;text:string;children?:ReactNode;mark?:Illustration}) {
  return <div className={'empty'+(mark?' illustrated':'')}>
    {mark&&<StudyMark name={mark}/>}
    <div><h2>{title}</h2><p>{text}</p></div>
    {children}
  </div>;
}
export function Stats({stats}:{stats:Count}) {
  const attempted=stats.correct+stats.incorrect;
  return <dl className="card result-stats">{[
    ['Raw score',stats.score+' / '+stats.total*3],['Correct',stats.correct],['Incorrect',stats.incorrect],['Unattempted',stats.blank],
    ['Accuracy',attempted?Math.round(stats.correct/attempted*100)+'%':'—'],['Attempt rate',Math.round(attempted/stats.total*100)+'%'],['Avg. response time',attempted?duration(stats.seconds/attempted):'—'],['Active study time',duration(stats.activeSeconds??stats.seconds)]
  ].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}
