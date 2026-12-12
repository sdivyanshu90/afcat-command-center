import type { Subject } from './types';

export function Wings(){
  return <svg viewBox="0 0 104 46" width="88" height="39" fill="currentColor" aria-hidden="true">
    <path d="M0 6 73 10 69 17 8 13Q4 12 0 6Zm11 11 56 3-4 7-44-3q-5-1-8-7Zm14 11 36 2-4 7-24-2q-5-1-8-7Zm13 11 17 1-3 6-7-1q-4-1-7-6Z"/>
    <path d="M76 10 104 0 58 44Z" fill="var(--signal)"/>
  </svg>;
}

// Decorative print. Each button supplies its own accessible subject and count.
export function SubjectMark({subject}:{subject:Subject}){
  return <span aria-hidden="true" className={'subject-mark '+subject}/>;
}

export type Illustration=Subject|'journal'|'newsprint'|'watch'|'compass';
export function StudyMark({name}:{name:Illustration}){
  if(name==='ga'||name==='en'||name==='num'||name==='rea')return <SubjectMark subject={name}/>;
  return <span aria-hidden="true" className={'desk-mark '+name}/>;
}
