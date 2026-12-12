import { useEffect, useRef, useState, type RefObject } from 'react';
import {
  BarChart3, BookMarked, BookOpen, Bookmark, CalendarCheck2, ClipboardList, Clock3, FileText,
  GraduationCap, LayoutDashboard, Menu, MessageCircle, Moon, Newspaper, PanelLeft,
  RefreshCcw, Search, Settings2, Shield, Sun, Target, UserRound, X, type LucideIcon
} from 'lucide-react';
import { Wings } from './aviation';
import { guidePath, ids, subjectShort, type Dash } from './types';

type Item=[string,string,LucideIcon];
const groups:{label:string;items:Item[]}[]=[
  {label:'',items:[
    ['dashboard','Dashboard',LayoutDashboard],
    ['curriculum','My Curriculum',BookOpen],
    ['analytics','Analytics',BarChart3]
  ]},
  {label:'Practice',items:[
    ['practice','Practice MCQs',ClipboardList],
    ['mocks','Full Mock Tests',Clock3],
    ['papers','Previous-Year Papers',FileText],
    ['examstyle','2027 Exam-Style',Target],
    ['challenge','Daily Challenge',CalendarCheck2]
  ]},
  {label:'Study resources',items:[
    ['affairs','Current Affairs',Newspaper],
    ['defence','Defence GK',Shield],
    ['mentor','AI Mentor',MessageCircle]
  ]},
  {label:'Review',items:[
    ['revision','Revision Center',RefreshCcw],
    ['mistakes','Mistake Notebook',BookMarked],
    ['bookmarks','Bookmarks',Bookmark]
  ]}
];
const personal:Item[]=[['profile','Profile',UserRound],['admin','Admin Panel',Settings2]];
const routes=groups.flatMap(g=>g.items).concat(personal);
export const names:Record<string,string>=Object.fromEntries(routes.map(([id,name])=>[id,name]));
type NavProps={data:Dash|null;section:string;navigate:(key:string)=>void;collapsed:boolean};
const isEditor=(data:Dash|null)=>data?.account?.role==='admin';

export function Navigation({drawer,menu,close,navigate,section,data,collapsed}:NavProps & {
  drawer:RefObject<HTMLElement>;menu:boolean;close:()=>void
}){
  const due=(data?.due??0)+(data?.cards.progress.filter(c=>c.due<=data.cards.today).length??0);
  function link([key,title,Icon]:Item){
    return <a key={key} className={section===key?'active':''} href={'#/'+key}
      aria-current={section===key?'page':undefined} aria-label={title} title={collapsed?title:undefined}
      onClick={e=>{if(e.ctrlKey||e.metaKey||e.shiftKey)return;e.preventDefault();navigate(key);}}>
      <Icon aria-hidden size={19}/><span>{title}</span>
      {key==='revision'&&due>0&&<small className="nav-count" title={due+' due'}>{due}</small>}
    </a>;
  }
  return <>
    {menu&&<button className="mobile-shade" aria-label="Dismiss menu" tabIndex={-1} onClick={close}/>}
    <aside ref={drawer} id="workspace-navigation" className={'sidebar '+(menu?'shown':'')} aria-label="Main navigation">
      <div className="brand-line">
        <button className="brand" title="AFCAT Command Center home" onClick={()=>navigate('dashboard')}>
          <Wings/><span><strong>AFCAT</strong> <small>Command Center</small></span>
        </button>
        <button className="icon-button close-menu" aria-label="Close menu" onClick={close}><X size={20}/></button>
      </div>
      <nav aria-label="Study tools">
        {groups.map(g=><div className="nav-group" key={g.label}>
          {g.label&&<p>{g.label}</p>}
          {g.items.map(link)}
        </div>)}
        <div className="nav-account">{personal.filter(([key])=>key!=='admin'||isEditor(data)||section==='admin').map(link)}</div>
      </nav>
    </aside>
  </>;
}

type Choice={title:string;detail:string;path:string;keywords:string;Icon:LucideIcon};
const norm=(value:string)=>value.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
function searchIndex(data:Dash|null):Choice[]{
  const categories:Record<string,string>={practice:'test quiz mcq solve',papers:'pyq historical past years',
    revision:'flashcard flashcards recall spaced',mocks:'exam 100 mock tests',mistakes:'incorrect errors notes',
    profile:'login register sign up sign in account preferences',curriculum:'plan schedule syllabus diagnostic lessons',
    analytics:'performance results scores history',affairs:'news current affairs',mentor:'explanation ai tutor'};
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
    <button className="search-open" title="Search topics and pages" aria-keyshortcuts="Control+k Meta+k" onClick={show}>
      <Search size={17}/><span>Search topics and pages</span> <kbd aria-hidden="true">{/Mac|iPhone|iPad/.test(navigator.platform)?'⌘ K':'Ctrl K'}</kbd>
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

export function Topbar({menuButton,openMenu,menu,dark,onTheme,collapse,collapsed,data,navigate,section}:NavProps&{
  menuButton:RefObject<HTMLButtonElement>;openMenu:()=>void;menu:boolean;dark:boolean;onTheme:()=>void;collapse:()=>void
}){
  const guest=!data?.account||data.account.guest;
  const name=data?.profile.name??'Cadet';
  const active=section==='session';
  return <header className="topbar">
    <div className="toolbar">
      <div className="location">
        <button ref={menuButton} aria-controls="workspace-navigation" className="icon-button open-menu"
          aria-label="Open navigation" aria-expanded={menu} onClick={openMenu}><Menu size={22}/></button>
        <button className="icon-button rail-toggle" aria-label={collapsed?'Expand navigation':'Collapse navigation'}
          aria-expanded={!collapsed} aria-controls="workspace-navigation" onClick={collapse}><PanelLeft size={19}/></button>
        <span className="top-divider rail-toggle"/>
        <strong>{active?'Question session':names[section]??'Dashboard'}</strong>
      </div>
      <div className="top-actions">
        {!active&&<Finder navigate={navigate} data={data} disabled={menu}/>}
        <button className="icon-button" aria-label={dark?'Use light theme':'Use dark theme'} onClick={onTheme}>{dark?<Sun size={20}/>:<Moon size={19}/>}</button>
        <span className="top-divider"/>
        <button className="profile-link" title="Open profile" onClick={()=>navigate('profile')}>
          <span className="avatar" aria-hidden="true">{name.slice(0,1).toUpperCase()}</span>
          <span className="sr-only">Open profile for </span><span className="profile-name"><span>{name} </span><small>{guest?'Guest profile':isEditor(data)?'Editor':'Student'}</small></span>
        </button>
      </div>
    </div>
  </header>;
}
