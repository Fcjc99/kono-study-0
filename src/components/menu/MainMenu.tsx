import {useRef,useState,useSyncExternalStore,type CSSProperties,type ReactNode} from 'react'
import Modal from '../Modal'
import Icon from '../Icon'
import {LAND} from './scenery'
import {PLACE,type PlaceId} from './places'
import './main-menu.css'

export type MenuPlace={id:PlaceId;/** Its name, as on the page it opens */label:string;/** What's going on there now */note?:string;here?:boolean;go:()=>void}
export type MenuSwitch={id:string;label:string;icon:string;/** For a switch: whether it's on */on?:boolean;run:()=>void;/** Stays open afterwards */stay?:boolean}
const INK='#4a2f27',WIDE='(min-width:760px)',LOW='(min-width:760px) and (max-height:480px)'
const sized=(f:()=>void)=>{const all=[WIDE,LOW].map(q=>matchMedia(q));for(const m of all)m.addEventListener('change',f);return()=>{for(const m of all)m.removeEventListener('change',f)}}
/** How much sky is left out on a phone held sideways. */
const LIFT=136
const calm=()=>document.documentElement.dataset.motion==='reduced'||matchMedia('(prefers-reduced-motion: reduce)').matches
/** Along a path that winds down the map: so many in a row, then back the other way. */
function spots(n:number,wide:boolean,lift:number){
 const cols=wide?5:3,rows=Math.ceil(n/cols),pitch=wide?180:154,top=wide?306-lift:242
 const at=Array.from({length:n},(_,i)=>{const r=Math.floor(i/cols),c=i%cols,here=r===rows-1?n-r*cols:cols,k=(c+.5)/here,x=here<cols?50+(k-.5)*Math.min(100,here*(100/cols)*1.12):100*k;return {x:r%2?100-x:x,y:top+r*pitch+[0,20,4,24,6][c]}})
 return {at,tall:top+(rows-1)*pitch+74}
}
const winding=(p:{x:number;y:number}[])=>p.reduce((d,q,i)=>{if(!i)return `M${q.x} ${q.y}`;const a=p[i-1],turn=Math.abs(a.x-q.x)<12,side=a.x>50?1:-1;return d+(turn?`C${a.x+side*16} ${a.y+20} ${q.x+side*16} ${q.y-50} ${q.x} ${q.y}`:`C${(a.x*2+q.x)/3} ${a.y+16} ${(a.x+q.x*2)/3} ${q.y+16} ${q.x} ${q.y}`)},'')
const art=(box:string,children:ReactNode,fit?:string)=><svg viewBox={box} preserveAspectRatio={fit} aria-hidden="true" stroke={INK} strokeWidth="2.800" strokeLinecap="round" strokeLinejoin="round" fill="none">{children}</svg>

/** The main menu: a drawn map of KONO's town, one place for each part of the app, in the land of your theme. Tap a place
 * and KONO hops over to it. */
export default function MainMenu({places,switches,name,line,coins,palette,dark,close}:{places:MenuPlace[];switches:MenuSwitch[];name:string;line:string;coins:number;palette:string;dark:boolean;close:()=>void}){
 const wide=useSyncExternalStore(sized,()=>matchMedia(WIDE).matches),lift=useSyncExternalStore(sized,()=>matchMedia(LOW).matches)?LIFT:0,{at,tall}=spots(places.length,wide,lift),land=LAND[palette]??LAND.coral
 const kono=useRef<HTMLImageElement>(null),[going,setGoing]=useState<number|null>(null),from=Math.max(0,places.findIndex(p=>p.here)),hour=new Date().getHours()
 const visit=(i:number)=>{
  if(going!==null)return
  const el=kono.current,map=el?.parentElement;if(!el||!map||calm()||typeof el.animate!=='function')return places[i].go()
  setGoing(i);const dx=(at[i].x-at[from].x)/100*map.clientWidth,dy=at[i].y-at[from].y,hops=Math.hypot(dx,dy)>190?3:2
  el.animate(Array.from({length:hops*2+1},(_,k)=>{const u=k/(hops*2);return {transform:`translate(${dx*u}px,${dy*u-(k%2?34:0)}px) scale(${k%2?'.95,1.06':'1.1,.9'})`,easing:k%2?'ease-in':'ease-out'}}),{duration:hops*150,fill:'forwards'})
  window.setTimeout(places[i].go,hops*150+40)
 }
 const sky=land[dark?'night':'sky'],shrubs=wide?[[1.5,266],[21,420],[41,428],[61,420],[80,428],[98.500,278],[98,446],[3,456]].map(([x,y])=>[x,y-lift]):[[1,314],[34,328],[67,322],[99,314],[1,468],[34,482],[67,476],[99,470],[5,598],[95,598]]
 return <Modal title="Menu" close={close} className="main-menu">
  <div className={'mm-map'+(dark?' is-night':'')} style={{height:tall,'--sky1':sky[0],'--sky2':sky[1],'--ground':dark?land.dusk:land.ground,'--path':land.path,'--roof':land.roof,'--leaf':land.leaf,'--leaf2':land.leaf2} as CSSProperties}>
   <div className="mm-far" aria-hidden="true">{land.sun!==false&&<i className="mm-sun"/>}{art('0 0 400 110',land.far,'xMidYMax slice')}</div>
   <svg className="mm-path" viewBox={`0 0 100 ${tall}`} preserveAspectRatio="none" aria-hidden="true" fill="none"><path d={winding(at)} className="is-edge"/><path d={winding(at)}/></svg>
   {shrubs.filter(([,y])=>y<tall-4).map(([x,y],i)=><span key={i} className="mm-plant" style={{left:x+'%',top:y,'--i':i,'--s':.72+i%3*.12} as CSSProperties} aria-hidden="true">{art('0 0 60 80',land.plant)}</span>)}
   {Array.from({length:wide?12:9},(_,i)=><span key={i} className="mm-bit" style={{left:(i*37+9)%96+'%',top:(wide?230-lift:188)+(i*83)%(tall-(wide?260-lift:218))} as CSSProperties} aria-hidden="true">{art('0 0 24 16',land.bits)}</span>)}
   <div className="mm-hello"><b>{hour<5?'Hi':hour<12?'Good morning':hour<17?'Good afternoon':'Good evening'}, {name}</b><span>{line}</span></div>
   <span className="mm-coins" role="img" aria-label={coins+' coins'}><i aria-hidden="true"/>{coins}</span>
   {places.map((p,i)=><button type="button" key={p.id} className={'mm-place is-'+p.id+(p.here?' is-here':'')+(going===i?' is-going':'')} style={{left:at[i].x+'%',top:at[i].y,'--i':i} as CSSProperties} aria-label={p.label} aria-describedby={p.note?'mm-note-'+p.id:undefined} aria-current={p.here?'page':undefined} onClick={()=>visit(i)}>{art('-4 -6 128 108',PLACE[p.id])}<b>{p.label}</b>{p.note&&<em id={'mm-note-'+p.id}>{p.note}</em>}</button>)}
   <img ref={kono} className="mm-kono" src="/garden/kono/happy.webp" alt="" draggable={false} style={{left:at[from].x+'%',top:at[from].y}}/>
  </div>
  <div className="mm-switches">{switches.map(s=><button type="button" key={s.id} aria-pressed={s.on} onClick={()=>{if(!s.stay)close();s.run()}}><Icon name={s.icon} size={22}/><span>{s.label}</span></button>)}</div>
 </Modal>
}
