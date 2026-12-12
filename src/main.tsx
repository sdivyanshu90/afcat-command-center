import { Mentor } from './mentor';
import { RevisionCenter, type RateCard } from './revision';
import { TopicGuide } from './guides';
import { Notebook } from './progress';
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Navigation, Topbar, names } from './navigation';
import '@fontsource-variable/dm-sans';
import { api, ids, type Task, type CardProgress, type Dash, type Session, type Practice } from './types';
import { Dashboard } from './dashboard';
import { Account } from './account';
import { Analytics, Challenges, Curriculum, CurrentAffairs, ExamPaperAnalysis, Papers } from './study';
import { defaultPractice, Mocks, PracticePage } from './practice';
import { Player } from './player';
import { Admin } from './admin';
import './style.css';

// Page links use a route fragment. Continue to accept existing bookmarks and lesson URLs.
const route=()=>location.hash.replace(/^#\/?/,'')||'dashboard';
function App() {
  const [path,setPath]=useState(route),[data,setData]=useState<Dash|null>(null),[session,setSession]=useState<Session|null>(null),[selection,setSelection]=useState<Partial<Practice>>({}),[variant,setVariant]=useState(0),[mentor,setMentor]=useState<{id:string;index:number}|undefined>(),[error,setError]=useState(''),[sessionError,setSessionError]=useState(''),[menu,setMenu]=useState(false),[dark,setDark]=useState(()=>localStorage.getItem('afcat-theme')==='dark');
  const section=path.split('/')[0];
  const subpage=ids.find(id=>id===path.split('/')[1]);
  const sessionId=path.startsWith('session/')?path.slice(8):'';
  const refreshId=useRef(0);
  const ratingsChanged=useRef(false);
  const pending=useRef('');
  const drawer=useRef<HTMLElement>(null),workspace=useRef<HTMLDivElement>(null),menuButton=useRef<HTMLButtonElement>(null);
  useEffect(()=>{
    if(!menu||!drawer.current||!workspace.current)return;
    const sidebar=drawer.current,main=workspace.current,opener=menuButton.current;
    const previous=document.body.style.overflow;
    main.inert=true;document.body.style.overflow='hidden';
    const items=Array.from(sidebar.querySelectorAll<HTMLElement>('button,a[href]'));
    sidebar.querySelector<HTMLElement>('.close-menu')?.focus();
    // Text scaling can switch the toolbar layout without a window resize.
    const observer=new ResizeObserver(()=>{if(!opener?.offsetWidth)setMenu(false);});
    const handle=(event:KeyboardEvent)=>{
      if(event.key==='Escape'){event.preventDefault();setMenu(false);return;}
      if(event.key!=='Tab'||!items.length)return;
      const first=items[0],last=items[items.length-1];
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
    };
    window.addEventListener('keydown',handle,true);
    if(opener)observer.observe(opener);
    return()=>{
      main.inert=false;document.body.style.overflow=previous;
      window.removeEventListener('keydown',handle,true);observer.disconnect();
      opener?.focus({preventScroll:true});
    };
  },[menu]);
  useEffect(()=>{document.title=(sessionId?'Question session':names[section]??'Dashboard')+' · AFCAT Command Center';},[section,sessionId]);
  async function refresh(){
    const request=++refreshId.current;
    try {
      const next=await api<Dash>('dashboard');
      if(request===refreshId.current){setData(next);setError('');}
    } catch(err) {if(request===refreshId.current) throw err;}
  }
  useEffect(()=>{refresh().catch(e=>setError(e.message));},[]);
  // Refresh the aggregate review schedule once after a card session instead
  // of re-reading the entire dashboard after each individual rating.
  useEffect(()=>{
    if(section==='revision'||!ratingsChanged.current)return;
    ratingsChanged.current=false;
    void refresh().catch(e=>setError(e.message));
  },[section]);
  useEffect(()=>{
    if(!data||sessionId)return;
    const midnight=Date.parse(data.cards.today+'T00:00:00+05:30')+86400000;
    const timer=window.setTimeout(()=>void refresh().catch(e=>setError(e.message)),
      Math.max(500,midnight-Date.now()+1000));
    return ()=>window.clearTimeout(timer);
  },[data?.cards.today,sessionId]);
  useEffect(()=>{
    const change=()=>{
      const next=route();
      if(pending.current && next!=='session/'+pending.current) {
        history.replaceState(null,'','#session/'+pending.current);
        setMenu(false);
        document.getElementById('save-error')?.focus();
        return;
      }
      setSession(current=>current && next==='session/'+current.id?current:null);
      setPath(next);setMenu(false);window.scrollTo(0,0);
    };
    window.addEventListener('hashchange',change);
    return()=>window.removeEventListener('hashchange',change);
  },[]);
  useEffect(()=>{
    const theme=dark?'dark':'light';
    document.documentElement.dataset.theme=theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content',dark?'#0a1b2e':'#fff9ee');
    localStorage.setItem('afcat-theme',theme);
  },[dark]);
  useEffect(()=>{
    let active=true;setSessionError('');
    // A freshly created session is already hydrated. A second request here
    // could finish after the first save and replace it with an older snapshot.
    if(sessionId && session?.id!==sessionId) {
      api<Session>('session',{id:sessionId}).then(s=>{
        if(active && route()==='session/'+s.id) setSession(current=>current?.id===s.id?current:s);
      }).catch(e=>{if(active)setSessionError(e.message);});
    }
    return()=>{active=false;};
  },[sessionId,session?.id]);
  function go(next:string){setMenu(false);if(route()===next){window.scrollTo(0,0);return;}location.hash='/'+next;}
  function practice(settings:Partial<Practice>) {setSelection(settings);setVariant(v=>v+1);go('practice');}
  async function start(settings:Practice){
    if(!data?.account)await api('guest');
    const s=await api<Session>('start',settings);
    setSession(s);go('session/'+s.id);void refresh().catch(e=>setError(e.message));
  }
  const open=(id:string)=>go('session/'+id);
  const navigate=(next:string)=>{if(next==='practice'){practice({});return;}if(next==='mentor')setMentor(undefined);go(next);};
  function page() {
    if(!data) return error?<div className="card panel"><p className="error" role="alert">{error}</p><button className="primary" onClick={()=>{setError('');void refresh().catch(e=>setError(e.message));}}>Retry</button></div>:<p role="status">Loading your study workspace…</p>;
    if(sessionId) return sessionError?<div className="card panel"><p className="error" role="alert">{sessionError}</p><button className="secondary" onClick={()=>location.reload()}>Retry restore</button></div>:session?.id===sessionId?<Player pending={pending} data={data} key={sessionId} session={session} practice={practice} onSession={s=>{
      if(route()==='session/'+s.id)setSession(s);
      if(s.finished!==null)void refresh().catch(e=>setError(e.message));
    }} exit={()=>{go('dashboard');void refresh().catch(e=>setError(e.message));}} onMentor={(id,index)=>{setMentor({id,index});go('mentor');}}/>:<p role="status">Restoring your session…</p>;
    const task=async({id,key}:Task,done:boolean)=>{
      if(!data.account)await api('guest');
      try{await api('task',{id,key,done});}finally{await refresh();}
    };
    if(section==='curriculum' && path.split('/').length>2)return <TopicGuide key={path} path={path} task={task} data={data} practice={practice}/>;
    if(section==='curriculum')return <Curriculum key={path} initial={subpage} baseline={path==='curriculum/baseline'} diagnostic={()=>start({...defaultPractice,mode:'diagnostic'})}
      open={open} data={data} practice={practice} go={go} task={task}/>;
    if(section==='revision'){
      const rate:RateCard=async(key,recalled)=>{
        if(!data.account)await api('guest');
        const progress=await api<CardProgress>('card',{key,recalled});
        if(!data.account || data.cards.today!==progress.reviewed || route().split('/')[0]!=='revision')await refresh();
        else {
          ratingsChanged.current=true;
          setData(d=>d?.account?.email===data.account?.email&&d?
            {...d,cards:{...d.cards,progress:[...d.cards.progress.filter(p=>p.key!==key),progress]}}:d);
        }
        return progress;
      };
      return <RevisionCenter key={path} data={data} subject={subpage} start={start} rate={rate} back={()=>go('mistakes')}/>;
    }
    switch(path){
      case 'practice':return <PracticePage key={'practice'+variant} data={data} initial={selection} start={start}/>;
      case 'examstyle':return <><PracticePage key={path} kind={path} data={data} initial={{mode:'examstyle'}} start={start}/><ExamPaperAnalysis data={data}/></>;
      case 'defence':return <PracticePage key={path} kind={path} data={data} initial={{subject:'ga',topic:'Defence',count:5}} start={start}/>;
      case 'mistakes':return <><PracticePage key={path} kind={path} data={data} initial={{filter:'incorrect',count:1}} start={start} browse={()=>practice({})}/>{data.totals.incorrect>0&&<Notebook signedIn={!!data.account} practice={practice}/>}</>;
      case 'bookmarks':return <PracticePage key={path} kind={path} data={data} initial={{filter:'bookmarked',count:1}} start={start} browse={()=>practice({})}/>;
      case 'papers':return <Papers data={data} practice={()=>go('examstyle')} start={options=>start({...defaultPractice,...options})}/>;
      case 'affairs':return <CurrentAffairs data={data}/>;
      case 'mocks':return <Mocks data={data} start={start} open={open}/>;
      case 'analytics':return <Analytics data={data} open={open} practice={practice}/>;
      case 'challenge':return <Challenges data={data} start={start} open={open}/>;
      case 'profile':return <Account key={data.account?.email??'new'} data={data} go={go} refresh={refresh}/>;
      case 'mentor':return <Mentor key={mentor?.id??'mentor'} data={data} selected={mentor} practice={practice}/>;
      case 'admin':return <Admin data={data} refresh={refresh} signin={()=>go('profile')}/>;
      default:return <Dashboard data={data} task={task} go={go} practice={practice} open={open}/>;
    }
  }
  return <div className={'app'+(sessionId?' in-attempt':'')}>
  <a className="skip" href="#main-content" onClick={e=>{e.preventDefault();document.getElementById('main-content')?.focus();}}>Skip to content</a>
  <Navigation data={data} section={section} menu={menu} drawer={drawer} close={()=>setMenu(false)}
    navigate={navigate}/>
  <div className="workspace" ref={workspace}>
    <Topbar data={data} section={section} navigate={navigate} menu={menu} openMenu={()=>setMenu(true)}
      menuButton={menuButton} dark={dark} onTheme={()=>setDark(!dark)}/>
    <main className={data&&section==='dashboard'?'content home':'content frame'} id="main-content" tabIndex={-1}>{data&&error&&<p className="error" role="alert">{error}</p>}{page()}</main>
    {!sessionId&&<footer className="frame footer">
      <span>Independent AFCAT preparation</span>
      <span className="motto">Prepare with Precision. Aim Higher.</span>
      {data&&<a href={data.research.notification}>Official examination notice</a>}
    </footer>}
  </div></div>;
}
createRoot(document.getElementById('root')!).render(<App/>);
