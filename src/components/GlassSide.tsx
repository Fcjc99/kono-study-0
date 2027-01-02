import { useState, type ReactNode } from 'react'
import type { useMusicController } from '../hooks/useComfort'
import BrandLogo from './BrandLogo'
import Icon from './Icon'
import { NavIcon, type ViewName } from './Sidebar'

/** The desktop and open-Fold sidebar: a frosted-glass panel floating over the page. The arrow folds it into a
 * slim icon rail (remembered on this device); there each icon shows its name in a small glass label on hover
 * or focus. Phones keep the bottom tab bar (Sidebar's mobile header). */

const GROUPS:[string,ViewName[]][]=[['Every day',['Today','Planner','Kids','Sanctuary']],['Learning',['Subjects','Study']],['More',['Settings','Trash']]]
const LABEL:Partial<Record<ViewName,string>>={Sanctuary:'KONO',Kids:'Family',Subjects:'Classes',Exams:'Tests'}
const label=(v:ViewName)=>LABEL[v]??v
const STUDY_KIDS:ViewName[]=['Notes','K-Quiz','Exams']
/** The search shortcut as this computer writes it (the palette opens on Ctrl or ⌘ with K). */
const SHORTCUT=typeof navigator!=='undefined'&&/Mac|iPhone|iPad/.test(navigator.platform)?'⌘\u00a0K':'Ctrl\u00a0K'

type ProfileOption={id:string;label:string;avatar?:string;photo?:string;color?:string}
type Props={items:ViewName[];view:ViewName;page:ViewName;onView:(v:ViewName)=>void;mini:boolean;onToggleMini?:()=>void;badges:Partial<Record<ViewName,number>>;weatherChip?:ReactNode;onSearch?:()=>void;onMenu?:()=>void;music?:ReturnType<typeof useMusicController>;dark:boolean;onNight?:()=>void;me?:ProfileOption;profile:string;schoolYear:string;parentMode:boolean;profiles:ProfileOption[];activeProfileId?:string;onProfileChange?:(id:string)=>void;onOpenPlans?:()=>void;hidden:string[]}

const Chevron=({className}:{className?:string})=><svg className={className} viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round"><path d="m9 6 6 6-6 6"/></svg>
const Moon=()=><svg className="kicon" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="currentColor" fillOpacity=".16"/><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>

export default function GlassSide(p:Props){
 const {items,view,page,onView,mini,badges,music}=p
 const studyKids=STUDY_KIDS.filter(k=>!p.hidden.includes(k))
 const [studyOpen,setStudyOpen]=useState<boolean|null>(null)
 const showKids=!mini&&studyKids.length>1&&(studyOpen??view==='Study')
 const [tip,setTip]=useState<{text:string;top:number;left:number}|null>(null)
 // The rail's labels: the hovered or focused control's name, beside the rail (fixed, so the rail's scrolling
 // never clips it).
 const showTip=(e:{target:EventTarget})=>{
  const el=(e.target as HTMLElement).closest<HTMLElement>('[data-tip]')
  if(!mini||!el){setTip(null);return}
  const r=el.getBoundingClientRect(),side=el.closest('.gs-panel')!.getBoundingClientRect()
  setTip({text:el.dataset.tip!,top:r.top+r.height/2,left:side.right+10})
 }
 const avatar=<span className={'gs-avatar'+(p.me?.photo?' has-photo':'')} style={p.me?.color?{background:p.me.color}:undefined} aria-hidden="true">{p.me?.photo?<img src={p.me.photo} alt="" draggable={false}/>:p.me?.avatar||p.profile.slice(0,1).toUpperCase()}</span>
 return <aside className={'glass-side'+(mini?' is-mini':'')} onPointerOver={showTip} onFocus={showTip} onPointerLeave={()=>setTip(null)} onBlur={()=>setTip(null)}>
  <div className="gs-panel">
   {p.onToggleMini&&<button type="button" className="gs-fold" aria-label={mini?'Open the sidebar':'Fold the sidebar'} aria-expanded={!mini} data-tip="Open the sidebar" onClick={()=>{setTip(null);p.onToggleMini!()}}><Chevron/></button>}
   <div className="gs-head">
    <span className="gs-logo" aria-hidden="true"><BrandLogo/></span>
    <span className="gs-brand"><b>KONO</b><small>Study Sanctuary</small></span>
    {!mini&&p.weatherChip}
   </div>
   {p.onSearch&&<button type="button" className="gs-search" data-tip="Search" onClick={p.onSearch}><Icon name="search" size={20}/><span className="gs-hide">Search</span><kbd className="gs-hide" aria-hidden="true">{SHORTCUT}</kbd></button>}
   {p.onMenu&&<button type="button" className="gs-item gs-menu" data-tip="KONO’s map" aria-haspopup="dialog" onPointerDown={()=>void import('./menu/MainMenu')} onClick={p.onMenu}><Icon name="world" className="nav-glyph"/><span className="gs-hide gs-text">KONO’s map</span></button>}
   <nav className="gs-scroll" aria-label="Notebook tabs">
    {GROUPS.map(([group,pages])=>{const here=pages.filter(v=>items.includes(v));return here.length>0&&<div className="gs-group" key={group}>
     <p className="gs-label" aria-hidden="true">{group}</p>
     {here.map(v=>{const count=badges[v],kids=v==='Study'&&studyKids.length>1
      return <div className="gs-row" key={v}>
       <button type="button" className={'gs-item'+(view===v?' is-on':'')} data-tab={v} data-tip={label(v)+(count?' · '+count:'')} aria-current={view===v?'page':undefined} onClick={()=>onView(v)}>
        <NavIcon name={v}/><span className="gs-hide gs-text">{label(v)}</span>
        {count?<span className={'gs-count'+(v==='Today'?' is-hot':'')}>{count}</span>:null}
       </button>
       {kids&&!mini&&<button type="button" className={'gs-more'+(showKids?' is-open':'')} aria-label={showKids?'Hide Study’s pages':'Show Study’s pages'} aria-expanded={showKids} onClick={()=>setStudyOpen(!showKids)}><Chevron/></button>}
       {kids&&<div className={'gs-kids'+(showKids?' is-open':'')}><div>{studyKids.map(k=><button type="button" key={k} tabIndex={showKids?undefined:-1} className={'gs-sub'+(page===k?' is-on':'')} data-tab={k} aria-current={page===k?'page':undefined} onClick={()=>onView(k)}><i aria-hidden="true"/>{label(k)}</button>)}</div></div>}
      </div>})}
    </div>})}
   </nav>
   <div className="gs-foot">
    {music&&<button type="button" className={'gs-item gs-music'+(music.playing?' is-playing':'')} disabled={!music.enabled} data-tip={music.playing?'Pause music':'Play music'} aria-pressed={music.playing} aria-label={music.playing?'Pause music':'Play music'} onClick={music.toggle}><span className="gs-play" aria-hidden="true">{music.playing?'Ⅱ':'▶'}</span><span className="gs-hide gs-text">Coral Morning<small>{music.playing?'Playing':'Music to study by'}</small></span></button>}
    {p.onNight&&<button type="button" className="gs-item" data-tip="Night mode" aria-pressed={p.dark} onClick={p.onNight}><Moon/><span className="gs-hide gs-text">Night mode</span><span className="gs-switch gs-hide" aria-hidden="true"/></button>}
    {p.onOpenPlans?<button type="button" className="gs-me" data-tip="Whose plan?" onClick={p.onOpenPlans}>{avatar}<span className="gs-hide gs-who"><b>{p.profile}</b><small>{p.schoolYear}</small></span><span className="gs-hide gs-whose">Whose plan?</span></button>
    :<div className="gs-me">{avatar}<span className="gs-hide gs-who"><b>{p.profile}</b><small>{p.parentMode?'Family calendar':p.schoolYear}</small></span>{p.profiles.length>1&&<select className="gs-hide" aria-label="Switch study profile" value={p.activeProfileId} onChange={e=>p.onProfileChange?.(e.target.value)}>{p.profiles.map(o=><option key={o.id} value={o.id}>{o.label}</option>)}</select>}</div>}
   </div>
  </div>
  {tip&&<span className="gs-tip" role="presentation" style={{top:tip.top,left:tip.left}}>{tip.text}</span>}
 </aside>
}
