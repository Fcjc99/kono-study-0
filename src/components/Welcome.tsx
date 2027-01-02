import { useEffect, useState, type FormEvent } from 'react'
import { TermsCheckbox } from './Legal'
import { rememberTermsAcceptance, rememberedTermsAcceptance } from '../store/termsConsent'
import type { usePlannerRepository } from '../store/repository'
import { localDate } from '../store/model'
import { lazyPanel } from '../lazyPanel'
/** The signed-out welcome screen. It's small (CSS-only animations), so it comes with this file rather
 * than as one more download after it: a new visitor's first screen is one round trip sooner. */
import Landing from './Landing'
import Scene from './scene/Scene'
import {phaseAt} from './scene/phase'
import Icon from './Icon'
import './welcome.css'
type Store=ReturnType<typeof usePlannerRepository>
// The first-run welcome and the recovery screen: only people setting up (or whose saved plan couldn't be
// read) see them, so they load on demand instead of with every start.
/** Account & data (also under the welcome form): Settings-only code, loaded when it's shown. */
const AccountPanel=lazyPanel<{store:Store}>(()=>import('./AccountSettings').then(m=>({default:m.AccountPanel})))
/** Shown instead of the welcome screen when saved data exists but this build couldn't read it. */
export function RecoveryScreen({store}:{store:Store}){
 const [status,setStatus]=useState('')
 const download=async()=>{setStatus('');try{setStatus(await store.repository.downloadUnreadable()?'Downloaded. Keep that file somewhere safe.':'')}catch{setStatus('Could not prepare the download. Your data is still in this browser.')}}
 return <main className="onboarding page-stack"><section className="card recovery-screen" role="alert"><span className="eyebrow">KONO</span><h1>We couldn't open your saved plan</h1>
  <p><strong>Your data is safe.</strong> Nothing has been changed or deleted, and KONO won't save over it while this screen is showing.</p>
  <p>This can happen right after an update. Trying again often fixes it. If it doesn't, download a copy so nothing can be lost, then check back after the next update.</p>
  <div className="account-actions"><button className="primary" onClick={()=>window.location.reload()}>Try again</button><button onClick={()=>void download()}>Download a copy of my data</button>{store.recovery.filter(file=>file.raw).map(file=><button key={file.name} onClick={()=>store.repository.downloadRecovery(file)}>Download older copy ({file.name})</button>)}</div>
  {status&&<p role="status">{status}</p>}
  {store.error&&<details><summary>Technical details</summary><p>{store.error}</p></details>}
 </section></main>
}
export function Onboarding({store}:{store:Store}){
 const profile=store.data.profiles[0], [name,setName]=useState(''),[label,setLabel]=useState('My study plan'),[deviceStart,setDeviceStart]=useState(false),[agreed,setAgreed]=useState(()=>Boolean(rememberedTermsAcceptance())),[island,setIsland]=useState<'full'|'kono'|'off'>('full'),[forFamily,setForFamily]=useState(false),[cheer,setCheer]=useState(0)
 // The app starts from its top, however far down this form the button was
 useEffect(()=>()=>window.scrollTo(0,0),[])
 // Already agreed on the sign-in page on this device: not asked twice.
 const [agreedBefore]=useState(()=>Boolean(rememberedTermsAcceptance()))
 const submit=(e:FormEvent)=>{e.preventDefault();if(!name.trim()||!label.trim()||(!store.support&&!agreed))return;const termsAcceptedAt=store.support?undefined:rememberedTermsAcceptance()??rememberTermsAcceptance();if(forFamily){try{localStorage.setItem('kono-family-setup','1')}catch{/* the Home card still offers setup */}}store.repository.update(d=>({...d,onboardingComplete:true,settings:{...d.settings,termsAcceptedAt:termsAcceptedAt??d.settings.termsAcceptedAt,...(forFamily?{parentMode:true}:{})},profiles:d.profiles.map(p=>p.id===profile.id?{...p,name:name.trim(),label:label.trim(),...(island==='full'?{}:{island})}:p)}))}
 const demo=()=>void store.repository.update(d=>({...d,onboardingComplete:true,notes:[...d.notes,{id:'demo-note-'+profile.id,profileId:profile.id,subjectId:'',title:'Welcome to your board',body:'Edit this note, change its color, or move it to Trash. Your own work starts here.',created:new Date().toISOString(),pinned:true}],tasks:[...d.tasks,{id:'demo-task-'+profile.id,profileId:profile.id,subjectId:'',title:'Try completing an assignment',due:localDate(),done:false,notes:'This optional demo task can be edited, reopened, or removed.'}]}))
 // Plans live in an account tied to your email, so they can't be lost with a browser. The demo stays on this device.
 if(store.repository.signInProvider==='email'&&!store.user&&!deviceStart)return <Landing store={store} onUseDevice={()=>setDeviceStart(true)} onDemo={demo}/>
 const phase=phaseAt(new Date().getHours(),document.documentElement.dataset.dark==='true'),glad=()=>setCheer(n=>n+1)
 return <main className="onboarding start-page">
  {/* KONO's island behind the form: low and wide on a phone, the whole window on a bigger screen. KONO jumps when something is picked. */}
  <div className="start-scene is-narrow"><Scene palette="coral" phase={phase} shape="s" cheer={cheer}/></div><div className="start-scene is-wide"><Scene palette="coral" phase={phase} shape="w" cheer={cheer}/></div>
  <form className="start-card" onSubmit={submit}>
   <h1>Let’s get you set up</h1>
   {store.support?<p className="onboarding-account">Setting up a plan for <strong>{store.support.email}</strong>. Use their name; everything you add saves to their account.</p>:<p>{forFamily?'One shared calendar for the whole family. Next, you’ll add the kids and their week.':'Next, you’ll add your classes. A photo or PDF of your schedule is enough.'}</p>}
   <label className="start-name">Your name<input required maxLength={200} value={name} onChange={e=>setName(e.target.value)} autoComplete="given-name" placeholder="What KONO calls you"/></label>
   <fieldset className="start-picks is-two"><legend>Who’s KONO for?</legend>{([[false,'Me, a student',<img src="/garden/kono/read.webp" alt=""/>],[true,'My family',<><img src="/garden/kono/happy.webp" alt=""/><img src="/garden/kono/excited.webp" alt=""/></>]] as const).map(([v,t,art])=><label key={t}><input type="radio" name="onboarding-who" checked={forFamily===v} onChange={()=>{setForFamily(v);glad();if(v&&label==='My study plan')setLabel('Our family');if(!v&&label==='Our family')setLabel('My study plan')}}/><span className="start-art" aria-hidden="true">{art}</span><b>{t}</b></label>)}</fieldset>
   <fieldset className="start-picks"><legend>Do you want the island and KONO?</legend>{([["full","Island and KONO",<img className="is-wide" src="/garden/scenes/pick-coral.webp" alt=""/>],["kono","Just KONO",<img src="/garden/kono/happy.webp" alt=""/>],["off","Just the planner",<Icon name="planner"/>]] as const).map(([v,t,art])=><label key={v}><input type="radio" name="onboarding-island" checked={island===v} onChange={()=>{setIsland(v);glad()}}/><span className="start-art" aria-hidden="true">{art}</span><b>{t}</b></label>)}<p>You can change this any time in Settings.</p></fieldset>
   <details className="onboarding-plan-name"><summary>Plan name: {label}</summary><label>Plan name<input required maxLength={200} value={label} onChange={e=>setLabel(e.target.value)}/></label></details>
   {!store.support&&!agreedBefore&&<TermsCheckbox checked={agreed} onChange={setAgreed}/>}
   <button className="primary" disabled={store.needsMigration}>{store.support?'Create their study plan':forFamily?'Create our family plan':'Create my study plan'}</button>
   {!store.user&&<button type="button" className="link-button onboarding-demo" disabled={store.needsMigration} onClick={demo}>Try a small demo instead</button>}
   {!store.support&&store.user&&<p className="start-account">Signed in as <strong>{store.user.email}</strong>. Your plan saves to this account.</p>}
  </form>{!store.support&&!store.user&&<AccountPanel store={store}/>}</main>
}
