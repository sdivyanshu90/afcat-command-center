import { useState } from 'react';
import { api, ids, subjectShort, type Dash, type Profile, type Subject } from './types';
import { Section } from './ui';

type Props={data:Dash;go:(path:string)=>void;refresh:()=>Promise<void>};

function Identity({data:d,refresh,go}:Props){
  const [mode,setMode]=useState<'signup'|'login'>('signup');
  const [error,setError]=useState(''),[busy,setBusy]=useState(false);
  const signup=mode==='signup';
  const guest=d.account?.guest;
  if(d.account&&!guest)return <section className="card panel identity">
    <h2>{d.profile.name}</h2>
    <p>{d.account.email}</p>
    <div className="actions">
      <button className="secondary" disabled={busy} onClick={async()=>{
        setBusy(true);setError('');
        try{await api('logout');await refresh();go('dashboard');}
        catch(e){setError((e as Error).message);}finally{setBusy(false);}
      }}>Sign out</button>
    </div>
    {error&&<p className="error" role="alert">{error}</p>}
  </section>;
  return <section className="card panel identity">
    <h2>{guest?'Guest profile':'Your account'}</h2>
    <p>{signup?guest?'Create an account to keep this browser’s saved progress when you switch devices.':
      'Keep your saved answers, bookmarks and plan across devices.':guest?
      'Signing in replaces the current guest session. To keep this guest progress, create a new account first.':
      'Use the email and password for your AFCAT study account.'}</p>
    <div className="tabs" role="group" aria-label="Account access">
      <button className={signup?'active':''} aria-pressed={signup} onClick={()=>{setError('');setMode('signup');}} disabled={busy}>Create account</button>
      <button className={signup?'':'active'} aria-pressed={!signup} onClick={()=>{setError('');setMode('login');}} disabled={busy}>Sign in</button>
    </div>
    <form className="stack" key={mode} onSubmit={async e=>{
      e.preventDefault();setBusy(true);setError('');
      const values=Object.fromEntries(new FormData(e.currentTarget));
      try{await api(mode,values);await refresh();}
      catch(e){setError((e as Error).message);}finally{setBusy(false);}
    }}>
      {signup&&<label>Name<input name="name" autoComplete="name" required defaultValue={d.profile.name} maxLength={60}/></label>}
      <label>Email address<input name="email" type="email" autoComplete="email" required/></label>
      <label>Password<input name="password" type="password" required autoComplete={signup?'new-password':'current-password'}
        aria-describedby={signup?'password-note':undefined} minLength={signup?10:1} maxLength={128}/></label>
      {signup&&<small id="password-note">Use at least 10 characters.</small>}
      {error&&<p className="error" role="alert">{error}</p>}
      <button className="primary wide" disabled={busy}>{busy?'Please wait…':signup?'Create account':'Sign in'}</button>
    </form>
  </section>;
}

export function Account({data:d,go,refresh}:Props){
  const [profile,setProfile]=useState<Profile>(d.profile);
  const [status,setStatus]=useState(''),[error,setError]=useState(''),[saving,setSaving]=useState(false);
  const change=<K extends keyof Profile>(key:K,value:Profile[K])=>{
    setStatus('');setProfile(previous=>({...previous,[key]:value}));
  };
  const focus=profile.scope==='all'?'all four subjects':subjectShort[profile.priority]+' only';
  return <>
    <Section title="Profile" desc="Manage your study preferences and account."/>
    <div className="account-layout">
      <Identity data={d} go={go} refresh={refresh}/>
      <section className="card panel">
        <header className="panel-title">
          <div><h2>Study preferences</h2><p>Plan for {profile.minutes||0} minutes a day on {focus}.</p></div>
          <span className="pill">{d.blueprint.label}</span>
        </header>
        <form className="form-grid" onSubmit={async e=>{
          e.preventDefault();setError('');setStatus('');setSaving(true);
          try{
            if(!d.account)await api('guest');
            await api('profile',profile);await refresh();setStatus('Study preferences saved.');
          }catch(e){setError((e as Error).message);}finally{setSaving(false);}
        }}>
          <label>Preferred name<input value={profile.name} onChange={e=>change('name',e.target.value)} required maxLength={60}/></label>
          <label>Preparation level<select value={profile.level} onChange={e=>change('level',e.target.value as Profile['level'])}>{['Beginner','Intermediate','Advanced'].map(x=><option key={x}>{x}</option>)}</select></label>
          <label>Daily minutes<input value={profile.minutes||''} type="number" min="15" max="480" required onChange={e=>change('minutes',Number(e.target.value))}/></label>
          <label>Priority subject<select value={profile.priority} onChange={e=>change('priority',e.target.value as Subject)}>{ids.map(id=><option key={id} value={id}>{subjectShort[id]}</option>)}</select></label>
          <label>Time allocation<select value={profile.scope} onChange={e=>change('scope',e.target.value as Profile['scope'])}><option value="priority">Priority subject only</option><option value="all">All AFCAT subjects</option></select></label>
          <label>Target raw score (optional)<input type="number" min="0" max={d.blueprint.count*d.blueprint.correct} value={profile.target??''} onChange={e=>change('target',e.target.value===''?null:Number(e.target.value))}/></label>
          <h3 className="divider full">Confidence by subject</h3>
          {ids.map(id=><label key={id}>{subjectShort[id]} confidence
            <select value={profile.confidence[id]??3} onChange={e=>change('confidence',{...profile.confidence,[id]:Number(e.target.value)})}>
              {[1,2,3,4,5].map(n=><option key={n} value={n}>{n===1?'1 · Low':n===5?'5 · High':n}</option>)}
            </select></label>)}
          {error&&<p className="error full" role="alert">{error}</p>}
          <div className="actions full">
            <button className="primary" disabled={saving}>{saving?'Saving…':'Save preferences'}</button>
            {status&&<p className="success-note" role="status">{status} <a href="#curriculum">Open my study plan</a></p>}
          </div>
        </form>
      </section>
    </div>
  </>;
}
