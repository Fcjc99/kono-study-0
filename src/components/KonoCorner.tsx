import {useRef,useState,type DragEvent,type PointerEvent,type ReactNode} from 'react'
import KonoFace from './KonoFace'
import KonoSprite from './KonoSprite'
import Modal from './Modal'
import {lazyPanel} from '../lazyPanel'
import './kono-corner.css'
import type {PantryItem,Treat} from '../store/konoCare'
import {petpetSrc} from '../store/konoPet'
import {DiaryPanel,NeedChips,PetpetPicker,ProfilePanel,StageBadge,TodayPanel,type PetInfo} from './KonoPetPanels'

const BreakGames=lazyPanel(()=>import('./BreakGames'))
const SNACK_TYPE='application/x-kono-snack'

export type CornerMeter={key:'full'|'rested'|'happy';icon:string;label:string;value:number;low:boolean;gain?:{n:number;at:number}}
export type CornerTile={id:string;icon:string;label:string;detail:string;ariaLabel?:string;onOpen:()=>void}

/** KONO's corner (tap KONO's face in the KONO bar): a big KONO to pat, how it's doing, the one care
 * action that fits right now, and everything that grows with KONO (stickers, stamp card, wardrobe,
 * bond hearts) in one place, so the KONO bar itself stays a single slim strip. */
export default function KonoCorner({close,pose,outfit,costume,line,faceClass,reaction,live,onPet,meters,action,extras,streak,week,tiles,notes,snacks,favorite,tried,allTreats,onFeed,asleep,playAt,onPlay,now,pet}:{
 close:()=>void
 pose:string;outfit:string|null;costume?:string;line:string;faceClass:string;reaction:ReactNode
 /** For the animated KONO (KonoSprite): the latest reaction. Left out when KONO wears an outfit or a paint the animation doesn't have. */
 live?:{react?:string;reactAt?:number}
 onPet:(tapAt:number)=>void
 meters:CornerMeter[]
 action:ReactNode
 extras?:ReactNode
 streak:number;week:{done:number;total:number}
 tiles:CornerTile[]
 notes:ReactNode
 /** The snack tray: earned snacks (tap one, or drag it onto KONO), this week's favorite, and the snack book. */
 snacks:PantryItem[];favorite:Treat;tried:Set<string>;allTreats:Treat[];onFeed:(taskId:string)=>void
 /** Play time: a break game with KONO, once an hour (playAt is when it counts again). */
 asleep:boolean;playAt:number;onPlay:()=>void;now:number
 /** KONO as a pet: growing up, needs, the bath, fetch, the day's checklist, diary and profile. */
 pet?:PetInfo
}){
 const [playing,setPlaying]=useState<number|null>(null),[dropping,setDropping]=useState(false)
 // One button per kind of snack, the favorite first.
 const kinds=[...new Map(snacks.map(s=>[s.treat.id,{...s,count:snacks.filter(x=>x.treat.id===s.treat.id).length}])).values()].sort((a,b)=>Number(b.treat.id===favorite.id)-Number(a.treat.id===favorite.id))
 const drop=(e:DragEvent)=>{e.preventDefault();setDropping(false);const id=e.dataTransfer.getData(SNACK_TYPE);if(id)feed(id,snacks.find(x=>x.taskId===id)?.treat.emoji??'🍙')}
 const canPlay=!asleep&&now>=playAt
 const play=()=>{setPlaying(Date.now());onPlay()}
 // KONO as a pet: which tab, which tool is in your hand (pat, or the sponge), the bubbles, the ball, a care game.
 const [tab,setTab]=useState<'care'|'today'|'diary'|'profile'>('care'),[tool,setTool]=useState<'pet'|'bath'>('pet')
 const [suds,setSuds]=useState(0),[bubbles,setBubbles]=useState<{id:number;x:number;y:number}[]>([]),[ball,setBall]=useState(0)
 const rub=useRef({x:0,y:0,d:0,on:false}),bubbleSeq=useRef(0)
 // Hearts where your finger is when you pat or rub KONO; a snack flying in when KONO eats.
 const [hearts,setHearts]=useState<{id:number;x:number;y:number}[]>([]),[nom,setNom]=useState<{emoji:string;at:number}|null>(null)
 const heart=(x=50,y=40)=>{const id=++bubbleSeq.current;setHearts(h=>[...h.slice(-10),{id,x,y}]);window.setTimeout(()=>setHearts(h=>h.filter(v=>v.id!==id)),1100)}
 const faceRef=useRef<HTMLButtonElement|null>(null)
 const feed=(taskId:string,emoji:string)=>{const at=++bubbleSeq.current;setNom({emoji,at});window.setTimeout(()=>setNom(n=>n?.at===at?null:n),950);onFeed(taskId)}
 // Dragging a snack with a finger (touch screens don't do drag and drop): it follows the finger, and
 // letting go over KONO feeds it.
 const [carry,setCarry]=useState<{taskId:string;emoji:string;x:number;y:number}|null>(null)
 const carryStart=useRef<{x:number;y:number;taskId:string;emoji:string;moved:boolean}|null>(null)
 const overFace=(x:number,y:number)=>{const r=faceRef.current?.getBoundingClientRect();return !!r&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom}
 const snackDown=(e:PointerEvent<HTMLButtonElement>,taskId:string,emoji:string)=>{if(e.pointerType==='mouse')return;carryStart.current={x:e.clientX,y:e.clientY,taskId,emoji,moved:false}}
 const snackMove=(e:PointerEvent<HTMLButtonElement>)=>{const c=carryStart.current;if(!c)return;if(!c.moved&&Math.hypot(e.clientX-c.x,e.clientY-c.y)<10)return;if(!c.moved){c.moved=true;e.currentTarget.setPointerCapture(e.pointerId)}setCarry({taskId:c.taskId,emoji:c.emoji,x:e.clientX,y:e.clientY});setDropping(overFace(e.clientX,e.clientY))}
 const snackUp=(e:PointerEvent<HTMLButtonElement>)=>{const c=carryStart.current;carryStart.current=null;setCarry(null);setDropping(false);if(c?.moved){e.preventDefault();if(overFace(e.clientX,e.clientY))feed(c.taskId,c.emoji)}}
 const [petpetSays,setPetpetSays]=useState<{at:number;text:string}|null>(null)
 const tapPetpet=()=>{if(!pet?.petpet)return;const taps=pet.petpet.taps,at=Date.now();setPetpetSays({at,text:taps[at%taps.length]});window.setTimeout(()=>setPetpetSays(s=>s?.at===at?null:s),2600)}
 const scrub=(amount:number,x=50,y=50)=>{
  if(!pet)return
  setBubbles(b=>[...b.slice(-14),{id:++bubbleSeq.current,x:x+(Math.random()-.5)*30,y:y+(Math.random()-.5)*30}])
  setSuds(v=>{const next=Math.min(100,v+amount);if(v<100&&next>=100){window.setTimeout(()=>{pet.onBath();setSuds(0);setBubbles([]);setTool('pet')},900)}return next})
 }
 const tapFace=(e:React.MouseEvent<HTMLButtonElement>)=>{const r=e.currentTarget.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*100||50,y=(e.clientY-r.top)/r.height*100||40;if(tool==='bath'&&pet){scrub(20,x,y)}else{heart(x,y);onPet(e.timeStamp)}}
 // Rubbing KONO (moving a finger or the mouse across it while pressed) pats it, or scrubs with the sponge.
 const rubMove=(e:PointerEvent<HTMLButtonElement>)=>{
  const r=rub.current;if(!r.on)return
  const d=Math.hypot(e.clientX-r.x,e.clientY-r.y);r.x=e.clientX;r.y=e.clientY;r.d+=d
  if(r.d<70)return
  r.d=0
  const box=e.currentTarget.getBoundingClientRect()
  const x=(e.clientX-box.left)/box.width*100,y=(e.clientY-box.top)/box.height*100
  if(tool==='bath')scrub(9,x,y);else{heart(x,y);onPet(e.timeStamp)}
 }
 const fetch=()=>{if(!pet||ball)return;setBall(Date.now());window.setTimeout(()=>setBall(0),1600);pet.onFetch()}
 const messy=pet&&pet.clean<45
 return <Modal title="KONO’s corner" close={close}>
  <div className="kono-corner">
   {pet&&<div className="pet-tabs" role="tablist" aria-label="KONO’s corner">{([['care','🐾','Care'],['today','☀️','Today'],['diary','📔','Diary'],['profile','💳','KONO']] as const).map(([id,icon,label])=><button type="button" role="tab" key={id} aria-selected={tab===id} className={tab===id?'is-on':''} onClick={()=>setTab(id)}><span aria-hidden="true">{icon}</span>{label}{id==='today'&&pet.daily.all&&!pet.daily.claimed&&<i className="pet-dot" aria-label="(bonus ready)"/>}</button>)}</div>}
   {pet&&tab==='today'&&<TodayPanel pet={pet}/>}
   {pet&&tab==='diary'&&<DiaryPanel pet={pet}/>}
   {pet&&tab==='profile'&&<ProfilePanel pet={pet}/>}
   {(!pet||tab==='care')&&<>
   <div className="kono-corner-hero">
    <button type="button" ref={faceRef} className={'kono-mood-face kono-corner-face '+faceClass+(dropping?' is-drop-target':'')+(ball>0?' is-fetching':'')+(nom?' is-eating':'')+(tool==='bath'?' is-bathing':'')+(messy?' is-messy':'')+(pet?.needs.some(n=>n.id==='sleepy')||meters.some(m=>m.key==='rested'&&m.value<40)&&!asleep?' is-sleepy':'')+(meters.some(m=>m.key==='happy'&&m.value>=80)&&!asleep?' is-bouncy':'')} style={pet?{'--kono-scale':pet.growth.stage.scale} as React.CSSProperties:undefined} data-costume={costume} aria-label={tool==='bath'?'Scrub KONO':'Pet KONO'} onClick={tapFace} onPointerDown={e=>{rub.current={x:e.clientX,y:e.clientY,d:0,on:true}}} onPointerMove={rubMove} onPointerUp={()=>{rub.current.on=false}} onPointerLeave={()=>{rub.current.on=false}} onDragOver={e=>{if(e.dataTransfer.types.includes(SNACK_TYPE)){e.preventDefault();setDropping(true)}}} onDragLeave={()=>setDropping(false)} onDrop={drop}><span className="kono-face-box kono-corner-facebox">{live?<KonoSprite size={112} pose={pose} asleep={asleep} react={live.react} reactAt={live.reactAt} fallback={<KonoFace pose={pose} outfit={outfit} size={112}/>}/>:<KonoFace pose={pose} outfit={outfit} size={112}/>}</span>{reaction}</button>
    {/* The same line is announced by the KONO bar's live line, so here it's only drawn. */}
    <p className="kono-corner-line" data-line={line} aria-hidden="true"/>
    {pet&&<StageBadge growth={pet.growth}/>}
    {pet?.petpet&&<button type="button" className={'pet-petpet'+(asleep?' is-asleep':'')} aria-label={'Pet '+pet.petpet.name} onClick={tapPetpet}><img src={petpetSrc(pet.petpet.id)} alt=""/>{petpetSays&&<span key={petpetSays.at} className="pet-petpet-says" role="status">{petpetSays.text}</span>}</button>}
    <span className="pet-fx is-love" aria-hidden="true">{hearts.map(h=><i key={h.id} className="pet-heart" style={{left:h.x+'%',top:h.y+'%'}}>💗</i>)}{nom&&<i key={nom.at} className="pet-nom">{nom.emoji}</i>}{nom&&<span key={'c'+nom.at} className="pet-crumbs"><i/><i/><i/><i/></span>}</span>
    {pet&&<span className="pet-fx" aria-hidden="true">{bubbles.map(b=><i key={b.id} className="pet-bubble" style={{left:b.x+'%',top:b.y+'%'}}/>)}{ball>0&&<i key={ball} className="pet-ball">⚽</i>}{suds>=100&&<i className="pet-sparkle">✨</i>}</span>}
   </div>
   {pet&&!asleep&&<div className="pet-tools" role="group" aria-label="Care for KONO">
    <button type="button" aria-pressed={tool==='pet'} onClick={()=>setTool('pet')}><span aria-hidden="true">✋</span> Pet</button>
    <button type="button" aria-pressed={tool==='bath'} onClick={()=>setTool(t=>t==='bath'?'pet':'bath')}><span aria-hidden="true">🧽</span> {tool==='bath'?'Scrub!':'Bath'}</button>
    <button type="button" disabled={ball>0} onClick={fetch}><span aria-hidden="true">⚽</span> Fetch</button>
    {tool==='bath'&&<span className="pet-suds" role="meter" aria-label="Bubbles" aria-valuemin={0} aria-valuemax={100} aria-valuenow={suds}><i style={{width:suds+'%'}}/></span>}
   </div>}
   {pet&&<PetpetPicker pet={pet}/>}
   {pet&&<NeedChips needs={pet.needs} onArcade={()=>{close();pet.onArcade()}}/>}
   <div className="kono-corner-meters" role="group" aria-label="KONO’s needs">
    {meters.map(m=><div key={m.key} className={'kono-corner-meter is-'+m.key+(m.low?' is-low':'')+(m.gain?' is-up':'')}>
     <span className="kono-corner-meter-label"><span aria-hidden="true">{m.icon}</span> {m.label}</span>
     <span className="kono-care-bar" role="meter" aria-label={m.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={m.value}><i style={{width:m.value+'%'}}/></span>
     <span className="kono-corner-meter-value">{m.value}%</span>
     {m.gain&&<b key={m.gain.at} className="kono-care-gain" aria-hidden="true">+{m.gain.n}</b>}
    </div>)}
   </div>
   {action&&<div className="kono-corner-action">{action}</div>}
   {!asleep&&<section className="kono-snack-tray" aria-label="Snacks">
    <h3>Snacks <small>Tap one, or drag it onto KONO (a finger works too)</small></h3>
    {kinds.length?<div className="kono-snack-list">{kinds.map(k=><button type="button" key={k.treat.id} className={'kono-snack'+(k.treat.id===favorite.id?' is-favorite':'')} draggable onDragStart={e=>{e.dataTransfer.setData(SNACK_TYPE,k.taskId);e.dataTransfer.effectAllowed='move'}} onClick={e=>{if(e.defaultPrevented)return;feed(k.taskId,k.treat.emoji)}} onPointerDown={e=>snackDown(e,k.taskId,k.treat.emoji)} onPointerMove={snackMove} onPointerUp={snackUp} onPointerCancel={()=>{carryStart.current=null;setCarry(null);setDropping(false)}} aria-label={'Feed KONO a '+k.treat.name+(k.treat.id===favorite.id?' (its favorite this week)':'')+(k.count>1?', '+k.count+' left':'')}><span aria-hidden="true">{k.treat.emoji}</span>{k.count>1&&<small aria-hidden="true">×{k.count}</small>}{k.treat.id===favorite.id&&<i aria-hidden="true">♥</i>}</button>)}</div>
     :<p className="kono-snack-empty">No snacks yet. Finish something to earn KONO one.</p>}
    <p className="kono-snack-book" aria-label={'Snack book: '+tried.size+' of '+allTreats.length+' snacks tried'}>{allTreats.map(t=><span key={t.id} className={tried.has(t.id)?'is-tried':''} title={tried.has(t.id)?t.name+(t.id===favorite.id?' · favorite this week':''):'Not tried yet'}>{tried.has(t.id)?t.emoji:'?'}</span>)}<small>{tried.size}/{allTreats.length} tried · favorite this week: {favorite.emoji}</small></p>
   </section>}
   <div className="kono-corner-play">{playing!==null?<BreakGames startedAt={playing} onClose={()=>setPlaying(null)}/>:<button type="button" className="kono-play" disabled={!canPlay} onClick={play}><span aria-hidden="true">🎮</span> {asleep?'KONO is sleeping':canPlay?'Play with KONO':'Play again at '+new Date(playAt).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})}</button>}</div>
   {carry&&<span className="kono-snack-carry" aria-hidden="true" style={{left:carry.x,top:carry.y}}>{carry.emoji}</span>}
   {extras}
   <p className="kono-corner-stats"><span>🔥 <strong>{streak}</strong> day streak</span><span>✓ {week.total?<><strong>{week.done}/{week.total}</strong> done this week</>:'Nothing due this week'}</span></p>
   <div className="kono-corner-tiles">{tiles.map(t=><button type="button" key={t.id} className="kono-corner-tile" aria-label={t.ariaLabel} onClick={()=>{close();t.onOpen()}}><span className="kono-corner-tile-icon" aria-hidden="true">{t.icon}</span><strong>{t.label}</strong><small>{t.detail}</small></button>)}</div>
   <div className="kono-corner-notes">{notes}</div>
   </>}
  </div>
 </Modal>
}
