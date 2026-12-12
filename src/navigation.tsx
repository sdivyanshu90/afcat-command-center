import { useEffect, useRef, useState, type RefObject } from 'react';
import {
  BarChart3, BookMarked, BookOpen, Bookmark, CalendarCheck2, ClipboardList, Clock3, FileText,
  GraduationCap, LayoutDashboard, Menu, MessageCircle, Moon, Newspaper,
  RefreshCcw, Search, Settings2, Shield, Sun, Target, UserRound, X, type LucideIcon
} from 'lucide-react';
import { Wings } from './aviation';
import { guidePath, ids, subjectShort, type Dash } from './types';

type Item=[string,string,LucideIcon];
const home:Item=['dashboard','Today',LayoutDashboard];
const progress:Item=['analytics','Progress',BarChart3];
const groups:{label:string;items:Item[]}[]=[
  {label:'Study',items:[
    ['curriculum','My Curriculum',BookOpen],
    ['affairs','Current Affairs',Newspaper],
    ['defence','Defence GK',Shield],
    ['mentor','AI Mentor',MessageCircle]
  ]},
  {label:'Practice',items:[
    ['practice','Practice MCQs',ClipboardList],
    ['mocks','Full Mock Tests',Clock3],
    ['papers','Previous-Year Papers',FileText],
    ['examstyle','2027 Exam-Style',Target],
    ['challenge','Daily Challenge',CalendarCheck2]
  ]},
  {label:'Review',items:[
    ['revision','Revision Center',RefreshCcw],
    ['mistakes','Mistake Notebook',BookMarked],
    ['bookmarks','Bookmarks',Bookmark]
  ]}
];
const profile:Item=['profile','Profile',UserRound],admin:Item=['admin','Admin Panel',Settings2];
const routes=[home,...groups.flatMap(g=>g.items),progress,profile,admin];
export const names:Record<string,string>=Object.fromEntries(routes.map(([id,name])=>[id,name]));
type NavProps={data:Dash|null;section:string;navigate:(key:string)=>void};
const isEditor=(data:Dash|null)=>data?.account?.role==='admin';

function Brand({navigate}:Pick<NavProps,'navigate'>){
  return <a className="brand" href="#/dashboard" aria-label="AFCAT Command Center home"
    onClick={e=>{if(e.ctrlKey||e.metaKey||e.shiftKey)return;e.preventDefault();navigate('dashboard');}}>
    <Wings/><span><strong>AFCAT</strong> <small>Command Center</small></span>
  </a>;
}

function navLink({section,navigate,data}:NavProps,[key,title,Icon]:Item){
  const due=key==='revision'&&data?data.due+data.cards.progress.filter(c=>c.due<=data.cards.today).length:0;
  return <a key={key} href={'#/'+key} aria-current={section===key?'page':undefined}
    onClick={e=>{if(e.ctrlKey||e.metaKey||e.shiftKey)return;e.preventDefault();navigate(key);}}>
    <Icon aria-hidden size={19}/><span>{title}</span>
    {due>0&&<small className="nav-count">{due} due</small>}
  </a>;
}

export function Navigation({drawer,menu,close,...props}:NavProps & {
  drawer:RefObject<HTMLElement>;menu:boolean;close:()=>void
}){
  return <>
    {menu&&<button className="mobile-shade" aria-label="Dismiss menu" tabIndex={-1} onClick={close}/>}
    <aside ref={drawer} id="workspace-navigation" className={'sidebar '+(menu?'shown':'')} aria-label="Main navigation">
      <div className="brand-line">
        <Brand navigate={props.navigate}/>
        <button className="icon-button close-menu" aria-label="Close menu" onClick={close}><X size={22}/></button>
      </div>
      <nav aria-label="Study tools">
        {navLink(props,home)}
        {groups.map(g=><div className="nav-group" key={g.label}>
          <p>{g.label}</p>
          {g.items.map(item=>navLink(props,item))}
        </div>)}
        {navLink(props,progress)}
        {navLink(props,profile)}
        {isEditor(props.data)&&navLink(props,admin)}
      </nav>
    </aside>
  </>;
}

function Sections(props:NavProps){
  const [group,setGroup]=useState('');
  const nav=useRef<HTMLElement>(null);
  useEffect(()=>{
    if(!group)return;
    const close=()=>setGroup('');
    const outside=(e:Event)=>{if(!nav.current?.contains(e.target as Node))close();};
    const observer=new ResizeObserver(()=>{if(!nav.current?.offsetWidth)close();});
    document.addEventListener('pointerdown',outside);
    document.addEventListener('focusin',outside);
    window.addEventListener('hashchange',close);
    if(nav.current)observer.observe(nav.current);
    return ()=>{
      document.removeEventListener('pointerdown',outside);
      document.removeEventListener('focusin',outside);
      window.removeEventListener('hashchange',close);
      observer.disconnect();
    };
  },[group]);
  const links={...props,navigate:(id:string)=>{setGroup('');props.navigate(id);}};
  return <nav className="sections" ref={nav} aria-label="Main navigation">
    {navLink(links,home)}
    {groups.map(({label,items})=>{
      const expanded=group===label;
      const selected=items.some(([path])=>props.section===path)||(props.section==='session'&&label==='Practice');
      const id='links-'+label;
      return <div className="section-nav" key={label}
        onBlur={e=>{if(expanded&&e.relatedTarget&&!e.currentTarget.contains(e.relatedTarget))setGroup('');}}
        onKeyDown={e=>{
          if(e.key==='Escape'&&expanded){
            e.preventDefault();setGroup('');e.currentTarget.querySelector('button')?.focus();
          }
          if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;
          e.preventDefault();
          const menu=e.currentTarget;
          setGroup(label);
          requestAnimationFrame(()=>{
            const entries=Array.from(menu.querySelectorAll('a'));
            const i=entries.findIndex(a=>a===document.activeElement);
            const next=e.key==='ArrowDown'?i+1:i<=0?entries.length-1:i-1;
            entries[next%entries.length]?.focus();
          });
        }}>
        <button aria-expanded={expanded} aria-controls={id} className={selected?'selected':''}
          onClick={()=>setGroup(expanded?'':label)}>{label}</button>
        <div id={id} className="nav-popover" hidden={!expanded}>
          {items.map(item=>navLink(links,item))}
        </div>
      </div>;
    })}
    {navLink(links,progress)}
  </nav>;
}

type Choice={title:string;detail:string;path:string;keywords:string;Icon:LucideIcon};
const norm=(value:string)=>value.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
function searchIndex(data:Dash|null):Choice[]{
  const categories:Record<string,string>={dashboard:'dashboard home today',analytics:'analytics performance results scores history',practice:'test quiz mcq solve',papers:'pyq historical past years',
    revision:'flashcard flashcards recall spaced',mocks:'exam 100 mock tests',mistakes:'incorrect errors notes',
    profile:'login register sign up sign in account preferences',curriculum:'plan schedule syllabus diagnostic lessons',
    affairs:'news current affairs',mentor:'explanation ai tutor'};
  const pages=routes.filter(([key])=>key!=='admin'||isEditor(data)).map(([path,title,Icon])=>({
    path,title,detail:'Page',keywords:categories[path]??'',Icon
  }));
  if(!data)return pages;
  const lessons=ids.flatMap(subject=>data.taxonomy[subject].map(([title,,subtopics])=>({
    title,detail:subjectShort[subject],keywords:subjectShort[subject]+' '+subtopics+' '+({num:'math maths',ga:'gk',rea:'reasoning',en:'verbal'}[subject]),
    path:guidePath(subject,title),Icon:GraduationCap
  })));
  return [...pages,...lessons];
}

function Finder({data,navigate,disabled}:{data:Dash|null;navigate:NavProps['navigate'];disabled:boolean}){
  const dialog=useRef<HTMLDialogElement>(null);
  const input=useRef<HTMLInputElement>(null);
  const [query,setQuery]=useState(''),[active,setActive]=useState(0);
  const term=norm(query);
  const terms=term.split(' ');
  const choices=searchIndex(data);
  const matches=term?choices.filter(c=>terms.every(q=>norm(c.title+' '+c.keywords).includes(q)))
    .sort((a,b)=>Number(norm(b.title).includes(term))-Number(norm(a.title).includes(term))):choices.filter(
      c=>['practice','mocks','curriculum','revision','profile'].includes(c.path));
  const current=matches[active];
  const close=()=>dialog.current?.close();
  function show(){
    if(disabled||document.querySelector('dialog[open],.sidebar.shown'))return;
    setActive(0);setQuery('');dialog.current?.showModal();input.current?.focus();
  }
  function choose(item:Choice){
    close();navigate(item.path);
    window.requestAnimationFrame(()=>document.getElementById('main-content')?.focus({preventScroll:true}));
  }
  useEffect(()=>{
    const onKey=(e:KeyboardEvent)=>{
      if(e.key.toLowerCase()==='k'&&(e.metaKey||e.ctrlKey)&&!e.altKey&&!disabled){
        e.preventDefault();show();
      }
    };
    window.addEventListener('keydown',onKey);
    window.addEventListener('hashchange',close);
    return ()=>{window.removeEventListener('keydown',onKey);window.removeEventListener('hashchange',close);};
  },[disabled]);
  useEffect(()=>{
    if(dialog.current?.open)document.getElementById('find-'+active)?.scrollIntoView({block:'nearest'});
  },[active,term]);
  return <>
    <button className="icon-button search-open" aria-label="Search topics and pages"
      title={'Search topics and pages ('+(/Mac|iPhone|iPad/.test(navigator.platform)?'⌘ K':'Ctrl K')+')'}
      aria-keyshortcuts="Control+k Meta+k" onClick={show}>
      <Search size={24} aria-hidden/>
    </button>
    <dialog className="finder" aria-label="Search topics and pages" ref={dialog}
      onClick={e=>{if(e.target===dialog.current)close();}}>
      <div className="finder-body">
        <div className="find-field">
          <Search size={20} aria-hidden/>
          <input ref={input} value={query} onChange={e=>{setQuery(e.target.value);setActive(0);}}
            placeholder="Find a lesson or page" role="combobox" aria-label="Search lessons and pages" autoComplete="off"
            aria-controls="search-results" aria-expanded="true" aria-autocomplete="list" aria-activedescendant={current?'find-'+active:undefined}
            onKeyDown={e=>{
              if(e.nativeEvent.isComposing)return;
              if(current&&(e.key==='ArrowDown'||e.key==='ArrowUp')){
                e.preventDefault();e.stopPropagation();
                setActive(i=>(i+(e.key==='ArrowDown'?1:-1)+matches.length)%matches.length);
              }
              if(e.key==='Enter'&&current){e.preventDefault();choose(current);}
            }}/>
          <button className="icon-button" aria-label="Close search" onClick={close}><X size={18}/></button>
        </div>
        <div className="find-label" role="status">{term?matches.length+' '+(matches.length===1?'result':'results'):'Quick links'}</div>
        <div className="find-list" role="listbox" aria-label="Search results" id="search-results">
          {matches.map((entry,i)=><div key={entry.path} role="option" id={'find-'+i} aria-selected={i===active}
            onMouseDown={e=>e.preventDefault()} onClick={()=>choose(entry)}>
            <entry.Icon size={18} aria-hidden/><span>{entry.title}</span><small>{entry.detail}</small>
          </div>)}
        </div>
        {!matches.length&&<p className="find-empty">No matches. Try a subject or a topic like “percentages”.</p>}
      </div>
    </dialog>
  </>;
}

export function Topbar({menuButton,openMenu,menu,dark,onTheme,...props}:NavProps&{
  menuButton:RefObject<HTMLButtonElement>;openMenu:()=>void;menu:boolean;dark:boolean;onTheme:()=>void
}){
  const {data,navigate,section}=props;
  const name=data?.profile.name||'Cadet';
  const guest=!data?.account||data.account.guest;
  return <header className="topbar">
    <div className="toolbar">
      <div className="location">
        <button ref={menuButton} aria-controls="workspace-navigation" className="icon-button open-menu"
          aria-label="Open navigation" aria-expanded={menu} onClick={openMenu}><Menu size={24}/></button>
        <Brand navigate={navigate}/>
      </div>
      <Sections {...props}/>
      <div className="top-actions">
        {isEditor(data)&&<a href="#/admin" aria-label="Admin Panel" title="Admin Panel" className="icon-button admin-link"
          aria-current={section==='admin'?'page':undefined}><Settings2 size={22}/></a>}
        {section!=='session'&&<Finder navigate={navigate} data={data} disabled={menu}/>}
        <button className="icon-button" aria-label={dark?'Use light theme':'Use dark theme'} onClick={onTheme}>
          {dark?<Sun size={24}/>:<Moon size={24} fill="currentColor"/>}
        </button>
        <a className="profile-link" href="#/profile" title={guest?'Guest profile · Sign in or register':name+' · Profile'}
          aria-label="Profile" aria-current={section==='profile'?'page':undefined}>
          <span className="avatar" aria-hidden="true">{Array.from(name)[0].toUpperCase()}</span>
        </a>
      </div>
    </div>
  </header>;
}
