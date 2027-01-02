import {useRef,useState,useSyncExternalStore,type CSSProperties} from 'react'
import Modal from '../Modal'
import Icon from '../Icon'
import Scene from '../scene/Scene'
import {phaseAt,type Phase} from '../scene/phase'
import {useLocalSetting} from '../../hooks/useLocalSetting'
import './main-menu.css'

export type PlaceId='island'|'arcade'|'shops'|'books'|'family'|'classes'|'study'|'settings'|'trash'
export type MenuPlace={id:PlaceId;/** Its name, as on the page it opens */label:string;/** What's going on there now */note?:string;here?:boolean;go:()=>void}
export type MenuSwitch={id:string;label:string;icon:string;/** For a switch: whether it's on */on?:boolean;run:()=>void;/** Stays open afterwards */stay?:boolean}
/** The three ways it can look: a game's title screen, a shelf of pictures, or a plain list. */
const LOOKS=[['title','Big words'],['shelf','Pictures'],['list','List']] as const
type Look=typeof LOOKS[number][0]
const ICON:Record<PlaceId,string>={island:'world',arcade:'arcade',shops:'town',books:'sets',family:'family',classes:'classes',study:'study',settings:'settings',trash:'trash'}
const WIDE='(min-width:700px)',LONG='(min-aspect-ratio:1/1)',sized=(f:()=>void)=>{const all=[WIDE,LONG].map(q=>matchMedia(q));for(const m of all)m.addEventListener('change',f);return()=>{for(const m of all)m.removeEventListener('change',f)}}
const calm=()=>document.documentElement.dataset.motion==='reduced'||matchMedia('(prefers-reduced-motion: reduce)').matches

/** The main menu, over KONO's island at this hour in your theme's colors. Whichever look it has, it's the same places and
 * the same switches; the look is kept on this device. Without the island (or in the simple view) it's the list. */
export default function MainMenu({places,switches,name,line,coins,palette,dark,plain,close}:{places:MenuPlace[];switches:MenuSwitch[];name:string;line:string;coins:number;palette:string;dark:boolean;plain:boolean;close:()=>void}){
 const wide=useSyncExternalStore(sized,()=>matchMedia(WIDE).matches),long=useSyncExternalStore(sized,()=>matchMedia(LONG).matches),[kept,setLook]=useLocalSetting('kono-menu-look','title'),look:Look=plain?'list':LOOKS.some(l=>l[0]===kept)?kept as Look:'title'
 const box=useRef<HTMLDivElement>(null),[going,setGoing]=useState<PlaceId|null>(null),hour=new Date().getHours(),phase=phaseAt(hour,dark,palette),season=({sakura:'spring',mint:'spring',floral:'spring',honey:'autumn',zen:'winter'} as Record<string,string>)[palette]??'summer'
 // The one you chose steps forward and the island comes closer; then you're there.
 const visit=(p:MenuPlace)=>{if(going)return;if(calm()||!box.current?.animate)return p.go();setGoing(p.id);window.setTimeout(p.go,look==='title'?300:170)}
 const hello=(hour<5?'Hi':hour<12?'Good morning':hour<17?'Good afternoon':'Good evening')+(name?', '+name:'')
 const place=(p:MenuPlace,i:number,picture?:'island'|'arcade'|'shops'|'books')=><li key={p.id} style={{'--i':i} as CSSProperties} className={'is-'+p.id+(picture?' has-picture':'')+(going===p.id?' is-going':'')}>
  <button type="button" aria-label={p.label} aria-describedby={p.note?'mm-note-'+p.id:undefined} aria-current={p.here?'page':undefined} onClick={()=>visit(p)}>
   {picture?<Picture what={picture} palette={palette} phase={phase} season={season}/>:look!=='title'&&<i className="mm-icon" aria-hidden="true"><Icon name={ICON[p.id]} size={24}/></i>}
   <span><b>{p.id==='island'&&look!=='title'?'KONO’s island':p.label}</b>{p.note&&<small id={'mm-note-'+p.id}>{p.note}</small>}</span>
  </button></li>
 const pictures:Partial<Record<PlaceId,'island'|'arcade'|'shops'|'books'>>=look==='shelf'?{island:'island',arcade:'arcade',shops:'shops',books:'books'}:{}
 return <Modal title="More" close={close} className={'main-menu is-'+look}>
  <div ref={box} className={'mm is-'+phase+(going?' is-leaving':'')}>
   {look==='title'&&<Scene palette={palette} phase={phase} shape={long?'v':'p'}/>}
   {look==='list'&&!plain&&<div className="mm-view"><Scene palette={palette} phase={phase} shape={wide?'v':'s'}/></div>}
   <div className="mm-top"><p className="mm-hello">{look==='shelf'?'Where to?':hello}</p>{look!=='shelf'&&line&&<p className="mm-line">{line}</p>}{!plain&&<span className="mm-coins" role="img" aria-label={coins+' coins'}><i aria-hidden="true"/>{coins.toLocaleString()}</span>}</div>
   <ul className="mm-places">{places.map((p,i)=>place(p,i,pictures[p.id]))}</ul>
   <div className="mm-foot">
    <div className="mm-switches">{switches.map(s=><button type="button" key={s.id} aria-pressed={s.on} onClick={()=>{if(!s.stay)close();s.run()}}><i aria-hidden="true"><Icon name={s.icon} size={23}/></i><span>{s.label}</span></button>)}</div>
    {!plain&&<div className="mm-looks" role="group" aria-label="How this menu looks">{LOOKS.map(([id,label])=><button type="button" key={id} aria-pressed={look===id} onClick={()=>{setLook(id);box.current?.closest('dialog')?.scrollTo(0,0)}}>{label}</button>)}</div>}
   </div>
  </div>
 </Modal>
}
/** A place's picture on the shelf: the island is your theme's own; the rest are photographed there too, in its season. */
const Picture=({what,palette,phase,season}:{what:'island'|'arcade'|'shops'|'books';palette:string;phase:Phase;season:string})=>what==='island'?<Scene palette={palette} phase={phase} shape="w"/>:<img className="mm-picture" src={`/garden/scenes/menu-${what}-${what==='arcade'?phase:season+'-'+phase}.webp`} alt="" draggable={false} decoding="async"/>
