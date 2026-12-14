import {useState} from 'react'
import type {SettingsTab} from '../workspaceShared'

/** What lives on each Settings tab, so "dark", "pin" or "backup" finds its place. `find` is text on the
 * page to scroll to once the tab opens. */
const INDEX:{label:string;tab:SettingsTab;find:string;words:string}[]=[
 {label:'Color palette',tab:'Look & feel',find:'palette',words:'look style theme design colors palette coral sakura lavender mint honey'},
 {label:'Island & KONO (turn the island off)',tab:'Look & feel',find:'island & kono',words:'island sanctuary kono pet hide off turn plain planner game'},
 {label:'Color palette',tab:'Look & feel',find:'color palette',words:'colors colour theme coral sakura lavender mint ocean'},
 {label:'Dark mode',tab:'Look & feel',find:'dark mode',words:'dark night light black'},
 {label:'Text size',tab:'Look & feel',find:'text size',words:'font bigger larger small read'},
 {label:'Sound',tab:'Sound',find:'sound',words:'sound sounds ambient island volume pack chime music audio haptics vibrate chatter'},{label:'Motion',tab:'Look & feel',find:'motion',words:'motion animation reduce'},
 {label:'Sanctuary weather',tab:'Look & feel',find:'sanctuary weather',words:'weather rain snow island location zip'},
 {label:'Reminders and notifications',tab:'Notifications',find:'notifications',words:'reminders alerts notify lock screen push phone due'},
 {label:'Your data & privacy',tab:'Plans & account',find:'privacy',words:'privacy data who can see shared saved delete export cookies ads tracking'},
 {label:'KONO’s promises',tab:'Notifications',find:'promises',words:'promises never guilt quiet hours streak wellbeing screen time healthy'},
 {label:'Kids',tab:'Family',find:'kids',words:'children family kid add rename names'},
 {label:'Study pages in a family plan (Subjects, K-Quiz, Exams)',tab:'Family',find:'study pages',words:'subjects quiz exams tabs hide show student study pages'},
 {label:'Kids’ appearance',tab:'Family',find:'appearance',words:'kid colors emoji avatar border'},
 {label:'Share with grandparents (view-only link)',tab:'Family',find:'share with grandparents',words:'share grandparents grandma grandpa family link view only read relatives nanny sitter'},
 {label:'Parent PIN and locking a kid’s device',tab:'Family',find:'pin',words:'pin lock parent password device'},
 {label:'Classes and school schedule',tab:'Schedules',find:'schedule',words:'classes school bell rotation day periods timetable'},
 {label:'Sports season and work shifts',tab:'Schedules',find:'schedule',words:'sports practice games work shifts job'},
 {label:'Back up or restore your plan',tab:'Import & export',find:'import',words:'backup restore download file export import save copy'},
 {label:'Show KONO in Google or Apple Calendar',tab:'Import & export',find:'google calendar',words:'calendar google apple ical ics sync subscribe'},
 {label:'Share a schedule',tab:'Import & export',find:'share a schedule',words:'share send schedule friend'},
 {label:'Add homework with Siri (or the Android share sheet)',tab:'Import & export',find:'siri',words:'siri shortcut iphone android share sheet voice homework'},
 {label:'AI helper key',tab:'Import & export',find:'ai helper',words:'ai gemini openai key api scan'},
 {label:'Your profile (avatar, color, name)',tab:'Plans & account',find:'avatar',words:'profile avatar emoji picture photo color colour name me personalize customize'},
 {label:'Plans (rename, switch, delete)',tab:'Plans & account',find:'plans',words:'plan rename delete switch family master profile name'},
 {label:'Start over',tab:'Plans & account',find:'start over',words:'reset start over clear erase everything'},
 {label:'Account and sign in',tab:'Plans & account',find:'account',words:'account email sign in sign out login logout'},
 {label:'Friends',tab:'Plans & account',find:'friends',words:'friends classmates connect share'},
]

export default function SettingsSearch({onOpen}:{onOpen:(tab:SettingsTab,find:string)=>void}){
 const [q,setQ]=useState('')
 const terms=q.toLowerCase().split(/\s+/).filter(Boolean)
 const hits=terms.length?INDEX.filter(i=>terms.every(t=>(i.label+' '+i.tab+' '+i.words).toLowerCase().includes(t))).slice(0,6):[]
 return <div className="settings-search" role="search">
  <input type="search" aria-label="Search settings" placeholder="Search settings: dark mode, kids, backup…" value={q} onChange={e=>setQ(e.target.value)}/>
  {terms.length>0&&<ul className="settings-search-results" aria-label="Matching settings">{hits.length?hits.map(h=><li key={h.label}><button type="button" onClick={()=>{setQ('');onOpen(h.tab,h.find)}}><span>{h.label}</span><small>{h.tab}</small></button></li>):<li className="settings-search-none">Nothing matches “{q}”.</li>}</ul>}
 </div>
}
