import { Layers } from 'lucide-react';
import type { ReactNode } from 'react';
import { duration, type Count } from './types';

export function Section({title,desc,children}:{title:string;desc?:string;children?:ReactNode}) {
  return <section><header className="section-head"><div><h1>{title}</h1>{desc&&<p>{desc}</p>}</div>{children}</header></section>;
}
export function Empty({title,text,children}:{title:string;text:string;children?:ReactNode}) {
  return <div className="empty"><Layers size={24}/><h2>{title}</h2><p>{text}</p>{children}</div>;
}
export function Stats({stats}:{stats:Count}) {
  const attempted=stats.correct+stats.incorrect;
  return <dl className="card result-stats">{[
    ['Raw score',stats.score+' / '+stats.total*3],['Correct',stats.correct],['Incorrect',stats.incorrect],['Unattempted',stats.blank],
    ['Accuracy',attempted?Math.round(stats.correct/attempted*100)+'%':'—'],['Attempt rate',Math.round(attempted/stats.total*100)+'%'],['Avg. response time',attempted?duration(stats.seconds/attempted):'—'],['Active study time',duration(stats.activeSeconds??stats.seconds)]
  ].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}
