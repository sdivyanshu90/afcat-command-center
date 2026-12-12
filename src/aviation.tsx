import { useId } from 'react';
import type { Subject } from './types';

export function Wings(){
  return <svg viewBox="0 0 56 40" width="46" height="35" fill="currentColor" aria-hidden="true">
    <path d="M0 3h20l8 8 8-8h20l-6.5 6.4H38L28 19.6 18 9.4H6.5Z"/>
    <path d="M10.5 13.5h6.3L28 24.6l11.2-11.1h6.3L28 31Z"/>
    <path d="m22.4 30 5.6 4.3 5.6-4.3L28 40Z" fill="#f6af42"/>
  </svg>;
}

// A small landscape drawn in layers so it can fill the countdown at any
// density. All dates and controls live in the document, outside the drawing.
export function Sky(){
  const id=useId().replaceAll(':','');
  return <svg className="sky-art" preserveAspectRatio="none" viewBox="0 0 480 216" aria-hidden="true">
    <defs>
      <linearGradient id={id+'sky'} x2="1" y2=".45">
        <stop stopColor="#edf6ff"/><stop offset=".48" stopColor="#d9ecff"/>
        <stop offset="1" stopColor="#95c7fb"/>
      </linearGradient>
      <linearGradient id={id+'trail'} x1="0" y1=".8" x2="1" y2="0">
        <stop stopColor="#fff" stopOpacity="0"/><stop offset="1" stopColor="#fff"/>
      </linearGradient>
    </defs>
    <path fill={'url(#'+id+'sky)'} d="M0 0h480v216H0z"/>
    <circle cx="379" cy="87" r="48" fill="#ffcb76"/>
    <path fill="#fff" opacity=".55" d="M195 55h66l-14-3-6-4-8 1-8-5-8 2-6 5zm170-24h94l-23-3-10-5-13 1-7-3-18 6zm40 63h75V73l-19 4-11 7-17 1-6 5zm-218 40h123l-16-6-13-1-11-8-15 3-17-1-13 8z"/>
    <path fill="#ecf6ff" d="m204 130 18-1 12-4 7-1 16 4 10-1 15 4 111-2 7-6 17-5 15-12 7-2 14 8 9-2 18-7v113H0v-62l36 4 23-4 24 4 10-1 16-4 13 3 27-8 16-7 19 1z"/>
    <path fill="#b5d6f6" d="m0 175 32-5 13 2 25-9 13 3 17-5 18 2 19-9 12-1 23-10 18 6 18-2 30-9 34 4 10-2 12-15 8-5 10 7 6-2 14-9 5-5 24 17 19-12 15 4 12-14 19-9 5 3 7-4 12 10 15 4 15-8v114H0Z"/>
    <path fill="#86b5e6" d="m0 190 54-13 38 1 17-6 14 1 18-7 33-1 38-12 17-3 24 4 19-9 17 2 13-10 18 2 9-7 6 3 20-10 18 6 15-2 17-12 18-4 20-13 12 8 6-2 19-12v122H0z"/>
    <path fill="#e0effc" d="m270 146 18-13 14-13-4 11-6 2-2 6zm16-5 16-21 10 7 6-2-2 6-10-1-4-4-10 12zm25-9 20-16 6-5-7 13 3-4 5-3 14 10-14-4-7 7-4-3-7 2-5 5zm87-8 12-13 16-14-6 10 5-2 13-9 16 13-17-6-7 6-5-1-8 8 1-7-8 8zm45-6 24-16 13-8v6l-15 13 1-7z"/>
    <path fill="#5c94cd" d="m0 209 17-3 23-9 55-11 29 2 38-10 9 2 26-9 22 2 38-10 15 2 34-10 36 3 18-15 19-4 12 5 26-11 5 1 12-6 11 2 35-19v105H0z"/>
    <path fill="#386fae" d="m0 216 61-15 38-6 22 3 47-9 29-2 35-9 17 4 31-7 29 2 38-11 14 1 27-16 14 1 16-6 12-3 19-3 31-17v93z"/>
    <path fill="#224e86" d="m105 216 34-9 48-3 41-9 8 3 19-5 34 2 53-10 19 1 24-11 32-4 12-7 13-1 38-19v72z"/>
    <path fill="#143864" d="m256 216 49-5 39-6 30-3 5-4 29-3 18-8 20-5 20-9 14-3v46z"/>
    <g fill={'url(#'+id+'trail)'}>
      <path d="M10 200Q203 164 296 102Q184 189 2 210z"/>
      <path d="M40 216Q201 176 298 106Q199 185 65 216z"/>
    </g>
    <g transform="translate(292 103) rotate(-24)">
      <path fill="#102f54" d="m52 0-37-54 14 1 57 50-6 7Z"/>
      <path fill="#4175a8" d="m49-7-32-46 9 2 47 47Z"/>
      <path fill="#f4a747" d="m15-54 14 1 5 4-14 1Z"/>
      <path fill="#143865" d="m6-1-10-29 9 1L29-3 5 4z"/>
      <path fill="#3076bd" d="m7-6-9-23 6 1 19 21z"/>
      <path fill="#ed952f" d="m-4-30 9 1 5 6-11-1z"/>
      <path fill="#163963" d="m-8-7 23 4 15 4-22 1-23-6z"/>
      <path fill="#183c63" d="m1 0 15-6 51-4 13-2 15 1 19 5 11 3 12 6-14 4-47 6-37-4L2 4z"/>
      <path fill="#fff" d="m2-2 15-4 57-6 21 1 22 5 8 3 12 6-40-2-30-1-55 3-10-1z"/>
      <path fill="#b5d7f3" d="m5 2 53-4 44 1 35 4-30 1-55 1-28 1z"/>
      <path fill="#123259" d="M73-11q19-15 33-2l9 7-33-2z"/>
      <path fill="#4d92cc" d="M78-12q14-10 28 1l-8 1z"/>
      <path stroke="#162b52" strokeWidth="2" d="m90-18 5 9"/>
      <path fill="#dd8325" d="m105 5 23-1-20 4-18 2z"/>
      <path fill="#0f2b50" d="m39 4-31 41 20 1 64-44z"/>
      <path fill="#4488cb" d="m39 4-26 38 14-1 57-40z"/>
      <path fill="#a4cff0" d="M84 1 31 37 52 6z"/>
      <path fill="#ffae3e" d="M12 39h20l-8 6H8Z"/>
      <path fill="#193b5b" d="M6 3-13 15l9 1L24 6z"/>
      <path fill="#679cca" d="M7 3-8 13l22-8 4-1z"/>
      <path fill="#fff" d="m36-3 6-1-2 4z"/>
    </g>
  </svg>;
}

// Original subject marks share one ink weight and a two-tone print palette.
export function SubjectMark({subject}:{subject:Subject}){
  return <svg viewBox="0 0 52 48" className={'subject-mark '+subject} fill="none"
    stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {subject==='ga'?<>
      <circle cx="25" cy="21" r="14.5" fill="var(--wash)"/>
      <g transform="rotate(22 25 21)">
        <ellipse cx="25" cy="21" rx="6.5" ry="14.5"/>
        <path d="M11 21h28M13 13q12 5 24 0M13 29q12-5 24 0M25 3v3m0 30v3"/>
      </g>
      <path d="M8 13a19 19 0 0 0 35 15m-18 12v4m-7 0h14"/>
    </>:subject==='en'?<>
      <path d="m5 12 18 2 3 3 3-3 18-2v27H31l-5 3-5-3H5Z" fill="var(--wash)"/>
      <path d="M26 38q-6-5-17-4V7q10 0 17 5 7-5 17-5v27q-11-1-17 4Z" fill="var(--surface)"/>
      <path d="M26 12v26M14 14l7 2m-7 5 7 2m-7 5 7 2m10-14 7-2m-7 9 7-2m-7 9 4-1"/>
    </>:subject==='num'?<>
      <path d="M12 8h26v33H12z" fill="var(--wash)" strokeWidth="2.4"/>
      <path d="M16 12h18v8H16z" fill="var(--surface)"/>
      <path d="M17 26h3m5 0h1m5 0h2m-16 5h3m5 0h1m5 0h2m-16 5h3m5 0h1m5 0h2" strokeWidth="2.6"/>
    </>:<>
      <path d="M26 4 6 15v20l20 10 20-10V15Z" fill="var(--wash)"/>
      <path d="M26 45V25l20-10v20Z" fill="var(--surface)"/>
      <path d="m6 15 20 10 20-10M16 10l20 10v19M36 10 16 20v19M6 25l20 10 20-10"/>
    </>}
  </svg>;
}
