import {decorPerks,type PerkId} from '../store/decorPerks'
import {useEffect, useRef, useState, type DragEvent, type PointerEvent as ReactPointerEvent} from 'react'
import {localDate, uid, type AppData, type BuildPlacement, type SignTextFont} from '../store/model'
import type {PlannerRepository} from '../store/repository'
import {BUILD_ASSETS, BUILD_ASSET_BY_ID, BUILD_CATEGORIES, BUILD_CATEGORY_LABELS, SIGN_TEXT_DEFAULTS, buildAssetSrc, buildItemStyle, snowfallStyle, signTextStyle, type BuildAsset, type BuildCategory} from '../game/data/buildAssets'
import {useResolvedDayPhase} from '../hooks/useResolvedDayPhase'
import type {PhaseMode} from '../game/sanctuary/types'
import DecorateDebugHUD from './DecorateDebugHUD'
import {STICKERS,stickerOffered} from '../store/stickers'
import {outfitHow,outfitProgress,type Outfit,type OutfitId,type WardrobeStats} from '../store/konoWardrobe'
import {FINDS,findHow,findsOffered,nextMilestone} from '../store/konoFinds'
import {FRIENDS,friendHow} from '../store/konoFriends'
import {CARD_SIZE,PRESENTS,presentHow,type StampCard} from '../store/konoStamps'
import {GIFTS,giftHow,MAX_HEARTS,type BondLevel} from '../store/konoBond'
import KonoFace from './KonoFace'

/** Island charm: how lovingly decorated the island is, from how many pieces it has and how many kinds. */
const CHARM_LEVELS:[number,string][]=[[0,'A blank canvas'],[4,'Sweet'],[12,'Cozy'],[24,'Charming'],[40,'Dreamy'],[64,'Storybook'],[96,'Legendary']]
function islandCharm(placements:BuildPlacement[]):{level:number;title:string;score:number;next:number|null;from:number}{
 const kinds=new Set(placements.map(p=>BUILD_ASSET_BY_ID[p.assetId]?.category).filter(Boolean)).size
 const pieces=new Set(placements.map(p=>p.assetId)).size
 const score=placements.length+pieces+kinds*3
 let level=0;CHARM_LEVELS.forEach(([min],i)=>{if(score>=min)level=i})
 return {level,title:CHARM_LEVELS[level][1],score,from:CHARM_LEVELS[level][0],next:CHARM_LEVELS[level+1]?.[0]??null}
}
/** What KONO says when something new goes on the island. */
const CHEERS=['Ooh, {x}!','KONO loves the {x}!','Perfect spot for the {x}!','The {x} looks so cozy there!','Yay, a {x}!','That {x} is just right.']
const cheerFor=(label:string)=>CHEERS[Math.floor(Math.random()*CHEERS.length)].replace('{x}',label.toLowerCase())
/** The category in season (it opens first and gets a sparkle): Christmas in December, Halloween in October. */
const seasonCategory=(day:string)=>day.slice(5,7)==='12'?'christmas':day.slice(5,7)==='10'?'halloween':null
/** Snap grid: steps across (and down) the island. */
const SNAP_STEPS=40
/** Which island perk each category turns on (store/decorPerks). */
const PERK_OF:Partial<Record<string,PerkId>>={homes:'home',ponds:'pond',study:'study'}
const TIPS=['Tap a piece to drop it on the island, then drag it anywhere.','Tap a placed piece to resize, flip, copy or put it away (you keep it).','Things lower on the island stand in front of things behind them.','Stuck for ideas? Try Surprise me.','Made a mistake? Undo has your back.']
/** Ideas: little ready-made scenes, placed in one tap (and taken back with one Undo). Offsets are from where
 * the scene lands, in shares of the island. */
type Kit={id:string;name:string;note:string;season?:string;pieces:[string,number,number][]}
const KITS:Kit[]=[
 {id:'winter-village',name:'Winter village',note:'A workshop, a tree and a snowman, with gifts',season:'christmas',pieces:[['christmas-workshop-cabin',0,-0.1],['christmas-tree-outdoor',-0.17,-0.02],['christmas-snowman',0.12,0.04],['christmas-gifts',0.03,0.08],['christmas-candy-cane-lantern',-0.07,0.1],['christmas-peppermint-stone',0.01,0.15]]},
 {id:'pumpkin-patch',name:'Pumpkin patch',note:'Pumpkins, a scarecrow and lanterns',season:'halloween',pieces:[['halloween-pumpkin-patch',0,0],['halloween-scarecrow',-0.09,-0.05],['halloween-jack-o-lantern-trio',0.09,0.04],['halloween-hay-bale',0.13,-0.05],['halloween-lantern-post',-0.12,0.07]]},
 {id:'study-nook',name:'Study nook',note:'A desk under the blossoms, books and a lamp',pieces:[['study-outdoor-study-desk',0,0],['study-book-stack',0.08,0.04],['light-lantern-post',-0.09,-0.01],['tree-cherry-blossom',-0.13,-0.08],['study-reading-bench',0.11,-0.05]]},
 {id:'pond-garden',name:'Pond garden',note:'A lily pond with a willow and a picnic',pieces:[['pond-long-oval-lily-pond',0,0],['tree-willow',-0.14,-0.06],['light-firefly-jar-stump',0.12,0.05],['study-picnic-study-blanket',0.07,0.11]]},
 {id:'campfire',name:'Campfire night',note:'A campfire under string lights, between pines',pieces:[['light-campfire-ring',0,0.02],['light-string-light-arch',0,-0.08],['tree-pine',-0.13,-0.05],['tree-pine',0.13,-0.05],['study-tea-table-cushions',0.08,0.08]]},
]
const RECENT_KEY='kono-decor-recent'
// (Wrapped, so the handlers that use them read as plain function calls.)
const nowMs=()=>Date.now(),rand=()=>Math.random()
const readRecent=():string[]=>{try{const v=JSON.parse(localStorage.getItem(RECENT_KEY)??'[]');return Array.isArray(v)?v.filter((x):x is string=>typeof x==='string').slice(0,12):[]}catch{return []}}

/** Decorate › Wardrobe: KONO's outfits (store/konoWardrobe). */
export type WardrobeProps={offered:Outfit[];unlocked:Set<OutfitId>;worn:OutfitId|null;stats:WardrobeStats;onWear:(id:OutfitId|null)=>void}
import './sanctuary-build.css'
import './sanctuary-build-studio.css'
import './decorate-studio.css'

const nextRotation=(r:0|90|180|270):0|90|180|270=>r===0?90:r===90?180:r===180?270:0
const DRAG_THRESHOLD=5
// MAX_SCALE used to go to 3x — but most decorations (signs, lanterns, study/cafe props) are anchored
// near their own base and already fill most of the frame's height at 1x, so anything much past ~1.3x
// pushed the recognizable part of the art above the visible island before the clip fix even had a
// chance to show it — the slider's upper range was effectively producing an invisible result. 2x still
// gives real, visible growth for every category without running out of headroom immediately.
const MIN_SCALE=0.3,MAX_SCALE=2,MIN_SKEW=-45,MAX_SKEW=45
// Mirrors model.ts's placementCoord clamp — x/y is the anchor point on an item's own art, so keeping
// it inset from the canvas edge (not the raw 0-1 range) guarantees the item's rendered box always
// overlaps the visible, clickable canvas near that point. Clamping here too means a drag never shows
// the item drifting past the edge only to snap back once it's saved.
const PLACEMENT_MIN=0.06,PLACEMENT_MAX=0.94
const clampCoord=(v:number):number=>Math.min(PLACEMENT_MAX,Math.max(PLACEMENT_MIN,v))

const STICKER_HOW:Record<string,string>=Object.fromEntries(STICKERS.map(s=>['sticker-'+s.id,s.how]))
/** A sticker (Decorate › Stickers) is placeable once it's earned; everything else always is. */
const FIND_HOW:Record<string,string>=Object.fromEntries([...FINDS.map(f=>['find-'+f.id,findHow(f)]),...FRIENDS.map(f=>['friend-'+f.id,friendHow(f)]),...PRESENTS.map(p=>['present-'+p.id,presentHow(p)]),...GIFTS.map(g=>['gift-'+g.id,giftHow(g)])])
/** Stickers, finds, friends and presents are earned: locked until store/stickers, store/konoFinds,
 * store/konoFriends, store/konoStamps or store/konoBond says so (`earned` holds sticker IDs and
 * "find-"/"friend-"/"present-"/"gift-" asset IDs). */
const isLocked=(assetId:string,earned:Set<string>)=>assetId.startsWith('sticker-')?!earned.has(assetId.slice(8)):/^(find|friend|present|gift)-/.test(assetId)&&!earned.has(assetId)
const dayLabel=(day:string)=>new Date(day+'T12:00:00').toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})
/** Decorate › Presents: KONO's bond hearts, how close you two are (only ever grows). */
function BondView({bond}:{bond:BondLevel}){
 return <div className="kono-bond" role="group" aria-label={'Bond with KONO: '+bond.level+' of '+MAX_HEARTS+' hearts, '+bond.title}>
  <p className="kono-bond-hearts" aria-hidden="true">{Array.from({length:MAX_HEARTS},(_,i)=><span key={i} className={i<bond.level?'is-full':''}>{i<bond.level?'💗':'🤍'}</span>)}</p>
  <p><strong>{bond.title}</strong> · {bond.next===null?'The closest friends there are. ♡':(bond.next-bond.points)+' more for the next heart.'} Your bond grows with everything you do together: finishing work, caring for KONO, wishes, finds and visits.</p>
 </div>
}
/** Decorate › Presents: the stamp card being filled, one paw stamp per day something got finished. */
function StampCardView({stamps}:{stamps:StampCard}){
 const full=stamps.stamped.length===CARD_SIZE
 return <div className="stamp-card" role="group" aria-label={'Stamp card: '+stamps.stamped.length+' of '+CARD_SIZE+' stamps'}>
  <ol>{Array.from({length:CARD_SIZE},(_,i)=>{const day=stamps.stamped[i];return <li key={i} className={day?'is-stamped':''} title={day?dayLabel(day):undefined}>{day?<><span aria-hidden="true">🐾</span><span className="sr-only">Stamped {dayLabel(day)}</span></>:<span className="stamp-slot-number" aria-hidden="true">{i+1}</span>}</li>})}</ol>
  <p>{full?'Card full! KONO has something for you. Your next stamp starts a new card.'
   :'A stamp for each day you finish something. Missed days don’t count against you. '+(stamps.next?(CARD_SIZE-stamps.stamped.length)+' more for the '+stamps.next.name.toLowerCase()+'.':'Every present is open: full cards now get a hug from KONO.')}</p>
 </div>
}
const lockedHow=(assetId:string)=>STICKER_HOW[assetId]??FIND_HOW[assetId]??''

export default function SanctuaryBuild({data,save,phase,earned=new Set(),startCategory,today=localDate(),wardrobe,stamps,bond,focusCount=0}:{focusCount?:number;data:AppData;save:PlannerRepository['update'];phase:PhaseMode;earned?:Set<string>;startCategory?:BuildCategory;today?:string;wardrobe?:WardrobeProps;stamps?:StampCard;bond?:BondLevel}){
 const profileId=data.activeProfileId
 const resolvedPhase=useResolvedDayPhase(phase)
 const assetSrc=(asset:BuildAsset):string=>buildAssetSrc(asset,resolvedPhase)
 const decorFor=(d:AppData)=>d.sanctuaryDecor[profileId]??{profileId,placements:[]}
 const decor=decorFor(data)
 const season=seasonCategory(today)
 const [category,setCategory]=useState<BuildCategory|null>(startCategory??season??BUILD_CATEGORIES[0]??null)
 const perks=decorPerks(decor.placements.map(p=>({id:p.assetId,category:BUILD_ASSET_BY_ID[p.assetId]?.category??''})))
 const [query,setQuery]=useState(''),[recent,setRecent]=useState<string[]>(readRecent)
 const [pops,setPops]=useState<string[]>([]),[poof,setPoof]=useState<{x:number;y:number;at:number}|null>(null),[cheer,setCheer]=useState<{text:string;at:number}|null>(null)
const [levelUp,setLevelUp]=useState<{title:string;at:number}|null>(null)
 const [tip]=useState(()=>TIPS[Math.floor(Math.random()*TIPS.length)])
 // Undo and redo: the island's placements before each change (newest last).
 const past=useRef<BuildPlacement[][]>([]),future=useRef<BuildPlacement[][]>([]),[canUndo,setCanUndo]=useState(false),[canRedo,setCanRedo]=useState(false)
 const syncHistory=()=>{setCanUndo(past.current.length>0);setCanRedo(future.current.length>0)}
 const offeredFinds=new Set(findsOffered(new Map([...earned].filter(id=>id.startsWith('find-')).map(id=>[id.slice(5),1])),today).map(f=>'find-'+f.id))
 const [selected,setSelected]=useState<string|null>(null)
 const [message,setMessage]=useState('')
 const canvasRef=useRef<HTMLDivElement|null>(null)
 const tabsRef=useRef<HTMLElement|null>(null)
 // The open tab (the season's, or Stickers when opened from the sticker count) is in view on a narrow screen,
 // by scrolling the tab row itself (not the page).
 useEffect(()=>{const tab=tabsRef.current?.querySelector('[aria-current="page"]'),row=tabsRef.current;if(tab&&row)row.scrollLeft=Math.max(0,(tab as HTMLElement).offsetLeft-row.clientWidth/2+(tab as HTMLElement).offsetWidth/2)},[startCategory])
 const [dragId,setDragId]=useState<string|null>(null)
 const [dragPos,setDragPos]=useState<{x:number;y:number}|null>(null)
 const dragStart=useRef<{x:number;y:number;moved:boolean}|null>(null)
 // Scoped by placement id rather than reset on selection change, so switching the selected item
 // naturally falls back to its own committed value with no extra effect needed.
 const [liveScale,setLiveScale]=useState<{id:string;value:number}|null>(null)
 const [liveSkew,setLiveSkew]=useState<{id:string;value:number}|null>(null)
 const [liveText,setLiveText]=useState<{id:string;value:string}|null>(null)
 const [liveTextSize,setLiveTextSize]=useState<{id:string;value:number}|null>(null)
 const [liveTextColor,setLiveTextColor]=useState<{id:string;value:string}|null>(null)
 const scaleCommitTimer=useRef<number|undefined>(undefined)
 const skewCommitTimer=useRef<number|undefined>(undefined)
 const textCommitTimer=useRef<number|undefined>(undefined)
 const textSizeCommitTimer=useRef<number|undefined>(undefined)

 const withCurrent=(d:AppData,patch:Partial<ReturnType<typeof decorFor>>)=>{
  const current=decorFor(d)
  return {...d,sanctuaryDecor:{...d.sanctuaryDecor,[profileId]:{profileId,placements:current.placements,...patch}}}
 }
 // Each change applies to the placements as saved at that moment (not to the copy this render saw), so
 // quick taps, or a sign's text saved while an earlier change is still saving, never undo each other.
 const commit=async(change:(placements:BuildPlacement[])=>BuildPlacement[],record=true)=>{
  if(record){past.current=[...past.current.slice(-39),decor.placements];future.current=[];syncHistory()}
  setMessage('')
  try{const ok=await save(d=>{if(d.activeProfileId!==profileId)throw Error('Your profile changed. Reopen this page.');return withCurrent(d,{placements:change(decorFor(d).placements)})});if(!ok)setMessage('Not saved yet. Check the save status and try again.')}
  catch(e){setMessage(e instanceof Error?e.message:'Could not save.')}
 }

 const undo=()=>{const prev=past.current.pop();if(!prev)return;future.current.push(decor.placements);syncHistory();setSelected(null);void commit(()=>prev,false)}
 const redo=()=>{const next=future.current.pop();if(!next)return;past.current.push(decor.placements);syncHistory();setSelected(null);void commit(()=>next,false)}
 // A piece just placed pops in with a sparkle, and KONO says something about it.
 const celebrate=(id:string,label:string)=>{
  setPops(ps=>[...ps,id]);window.setTimeout(()=>setPops(ps=>ps.filter(x=>x!==id)),900)
  setCheer({text:cheerFor(label),at:nowMs()})
 }
 useEffect(()=>{if(!cheer)return;const t=window.setTimeout(()=>setCheer(null),2600);return ()=>window.clearTimeout(t)},[cheer])
 useEffect(()=>{if(!poof)return;const t=window.setTimeout(()=>setPoof(null),650);return ()=>window.clearTimeout(t)},[poof])
 const remember=(assetId:string)=>setRecent(r=>{const next=[assetId,...r.filter(x=>x!==assetId)].slice(0,12);try{localStorage.setItem(RECENT_KEY,JSON.stringify(next))}catch{/* private mode: recent just isn't kept */}return next})
 // An idea: every piece of the scene at once, as one change (so one Undo takes it all back).
 const placeKit=(kit:Kit)=>{
  const cx=0.5+(rand()-0.5)*0.12,cy=0.56+(rand()-0.5)*0.08
  const added:BuildPlacement[]=kit.pieces.filter(([id])=>BUILD_ASSET_BY_ID[id]&&!isLocked(id,earned)).map(([assetId,dx,dy])=>({id:uid('placement'),assetId,x:clampCoord(cx+dx),y:clampCoord(cy+dy),rotation:0,scale:BUILD_ASSET_BY_ID[assetId]?.defaultScale??1,skewX:0,flipX:false}))
  if(!added.length)return
  void commit(ps=>[...ps,...added])
  setSelected(null)
  setPops(ps=>[...ps,...added.map(a=>a.id)]);window.setTimeout(()=>setPops(ps=>ps.filter(x=>!added.some(a=>a.id===x))),900)
  setCheer({text:'A whole '+kit.name.toLowerCase()+'! KONO is delighted.',at:nowMs()})
 }
 // Snap: pieces land on an even grid (1/40 of the island), handy for rows of trees or a neat path. Remembered on this device.
 const [snap,setSnap]=useState(()=>{try{return localStorage.getItem('kono-decor-snap')==='1'}catch{return false}})
 const toggleSnap=()=>{const next=!snap;setSnap(next);try{localStorage.setItem('kono-decor-snap',next?'1':'0')}catch{/* private mode */}}
 const snapTo=(v:number)=>snap?clampCoord(Math.round(v*SNAP_STEPS)/SNAP_STEPS):v
 const fractionFromEvent=(e:{clientX:number;clientY:number}):{x:number;y:number}=>{
  const rect=canvasRef.current?.getBoundingClientRect()
  if(!rect||!rect.width||!rect.height)return {x:.5,y:.5}
  return {x:snapTo(clampCoord((e.clientX-rect.left)/rect.width)),y:snapTo(clampCoord((e.clientY-rect.top)/rect.height))}
 }

 const place=(assetId:string,x:number,y:number)=>{
  if(isLocked(assetId,earned))return
  const asset=BUILD_ASSET_BY_ID[assetId]
  const placement:BuildPlacement={id:uid('placement'),assetId,x,y,rotation:0,scale:asset?.defaultScale??1,skewX:0,flipX:false}
  void commit(ps=>[...ps,placement])
  setSelected(placement.id)
  celebrate(placement.id,asset?.label??'piece')
  remember(assetId)
 }
 // Tapping a palette item drops it straight onto the island instead of requiring a separate "now tap
 // where you want it" step — a second precise tap is exactly what makes placement unreliable on a
 // touch screen (the two taps can land on different re-rendered layouts, or the second tap just never
 // arrives). It lands near the middle, already selected, ready to drag anywhere. Repeated taps of the
 // same item cascade slightly so they don't stack in one unreachable pile. Dragging a palette item
 // (desktop's native HTML5 drag-and-drop) still drops it exactly where it's released.
 const placeDefault=(assetId:string)=>{
  const existing=decor.placements.filter(p=>p.assetId===assetId).length
  const offset=(existing%5)*0.035
  // Base-anchored decorations (signs, lanterns, study/cafe props — anchor.y near the bottom of their
  // own art) grow upward from wherever they land: dropping them at the canvas's vertical middle, like
  // centered decorations (roads, homes, ponds, trees) can, left them already almost touching the top
  // of the frame at 1x with zero headroom for the Size slider to do anything visible. Standing them
  // nearer the "ground" by default gives them real room to grow into.
  const asset=BUILD_ASSET_BY_ID[assetId]
  const baseY=asset&&asset.anchor.y>0.8?0.8:0.5
  place(assetId,Math.min(0.9,0.5+offset),Math.min(0.92,baseY+offset))
 }
 const onCanvasDrop=(e:DragEvent<HTMLDivElement>)=>{
  e.preventDefault()
  const assetId=e.dataTransfer.getData('text/plain')
  if(!assetId)return
  const {x,y}=fractionFromEvent(e)
  place(assetId,x,y)
 }
 const rotateSelected=()=>{if(selected)void commit(ps=>ps.map(p=>p.id===selected?{...p,rotation:nextRotation(p.rotation)}:p))}
 const mirrorSelected=()=>{if(selected)void commit(ps=>ps.map(p=>p.id===selected?{...p,flipX:!p.flipX}:p))}
 const duplicateSelected=()=>{
  const source=decor.placements.find(p=>p.id===selected)
  if(!source)return
  const copy:BuildPlacement={...source,id:uid('placement'),x:Math.min(0.96,source.x+0.04),y:Math.min(0.96,source.y+0.04)}
  void commit(ps=>[...ps,copy])
  setSelected(copy.id)
  setPops(ps=>[...ps,copy.id]);window.setTimeout(()=>setPops(ps=>ps.filter(x=>x!==copy.id)),900)
 }
 const removeSelected=()=>{if(selected){const p=decor.placements.find(x=>x.id===selected);if(p)setPoof({x:p.x,y:p.y,at:nowMs()});void commit(ps=>ps.filter(p=>p.id!==selected));setSelected(null)}}
 const nudgeScale=(by:number)=>{const p=decor.placements.find(x=>x.id===selected);if(!p)return;const cur=liveScale&&liveScale.id===p.id?liveScale.value:p.scale;setSelectedScale(Math.round(Math.min(MAX_SCALE,Math.max(MIN_SCALE,cur+by))*100)/100)}
 // Surprise me: a piece from this category (or anything, from search or recent) somewhere on the island.
 const surprise=()=>{
  const pool=BUILD_ASSETS.filter(a=>(category&&BUILD_CATEGORIES.includes(category)?a.category===category:true)&&!isLocked(a.id,earned)&&!a.id.startsWith('sticker-')&&!a.id.startsWith('find-')&&a.layer!=='ground'&&a.layer!=='terrain')
  const a=pool[Math.floor(rand()*pool.length)];if(!a)return
  place(a.id,clampCoord(0.25+rand()*0.5),clampCoord(0.4+rand()*0.4))
 }
 // Committing on every slider tick would fight the in-flight-save guard in `commit` (it silently
 // drops a call while a previous save is still pending), so dragging felt sticky/laggy. Update the
 // visible value instantly via local state and only persist once the user pauses.
 const setSelectedScale=(scale:number)=>{
  if(!selected)return
  setLiveScale({id:selected,value:scale})
  window.clearTimeout(scaleCommitTimer.current)
  scaleCommitTimer.current=window.setTimeout(()=>{void commit(ps=>ps.map(p=>p.id===selected?{...p,scale}:p))},150)
 }
 const setSelectedSkew=(skewX:number)=>{
  if(!selected)return
  setLiveSkew({id:selected,value:skewX})
  window.clearTimeout(skewCommitTimer.current)
  skewCommitTimer.current=window.setTimeout(()=>{void commit(ps=>ps.map(p=>p.id===selected?{...p,skewX}:p))},150)
 }
 const setSelectedText=(text:string)=>{
  if(!selected)return
  setLiveText({id:selected,value:text})
  window.clearTimeout(textCommitTimer.current)
  textCommitTimer.current=window.setTimeout(()=>{void commit(ps=>ps.map(p=>p.id===selected?{...p,text}:p))},400)
 }
 const setSelectedTextSize=(textSize:number)=>{
  if(!selected)return
  setLiveTextSize({id:selected,value:textSize})
  window.clearTimeout(textSizeCommitTimer.current)
  textSizeCommitTimer.current=window.setTimeout(()=>{void commit(ps=>ps.map(p=>p.id===selected?{...p,textSize}:p))},150)
 }
 const setSelectedTextColor=(textColor:string)=>{
  if(!selected)return
  setLiveTextColor({id:selected,value:textColor})
  void commit(ps=>ps.map(p=>p.id===selected?{...p,textColor}:p))
 }
 const setSelectedTextFont=(textFont:SignTextFont)=>{
  if(!selected)return
  void commit(ps=>ps.map(p=>p.id===selected?{...p,textFont}:p))
 }
 const itemPointerDown=(e:ReactPointerEvent<HTMLButtonElement>,placement:BuildPlacement)=>{
  e.stopPropagation()
  e.currentTarget.setPointerCapture(e.pointerId)
  dragStart.current={x:e.clientX,y:e.clientY,moved:false}
  setDragId(placement.id);setDragPos({x:placement.x,y:placement.y})
 }
 const itemPointerMove=(e:ReactPointerEvent<HTMLButtonElement>)=>{
  if(!dragId)return
  if(dragStart.current&&(Math.abs(e.clientX-dragStart.current.x)>DRAG_THRESHOLD||Math.abs(e.clientY-dragStart.current.y)>DRAG_THRESHOLD))dragStart.current.moved=true
  setDragPos(fractionFromEvent(e))
 }
 const itemPointerUp=(e:ReactPointerEvent<HTMLButtonElement>,placement:BuildPlacement)=>{
  e.stopPropagation()
  // Placing a new item renders its button right under the pointer mid-gesture: the same tap's
  // pointerup can then land on that brand-new button instead of the canvas that started it, with no
  // matching itemPointerDown here to set dragStart. Treat that as a foreign event, not a tap-to-toggle
  // — otherwise the item selects itself in place() and immediately deselects again right here.
  if(!dragStart.current)return
  const moved=dragStart.current.moved,finalPos=dragPos
  dragStart.current=null;setDragId(null);setDragPos(null)
  if(moved&&finalPos){void commit(ps=>ps.map(p=>p.id===placement.id?{...p,x:finalPos.x,y:finalPos.y}:p));setSelected(placement.id)}
  else setSelected(sel=>sel===placement.id?null:placement.id)
 }

 // The Size/Skew controls sit in normal document flow below the canvas (see sanctuary-build.css) —
 // on a short phone screen, scrolling down to reach them can carry the canvas itself off the top of
 // the viewport, so dragging the slider produces a real, immediate change with no visible feedback at
 // all. Centering the canvas in view as soon as something is selected gives it a fighting chance of
 // starting out visible; workbench.css's sticky positioning (see --wb-sticky-top below) is what keeps
 // it that way once the controls below get scrolled further.
 useEffect(()=>{if(selected)canvasRef.current?.scrollIntoView({block:'center',behavior:'smooth'})},[selected])
 // Sticky positioning pins the canvas near the top of the viewport while decorating, but a themed
 // app header can be sticky too — without clearing its height, the canvas would stick right
 // underneath it, hidden. Measuring whichever header is actually on screen, instead of hardcoding a
 // height per theme, keeps this correct across every experience/theme and on rotation/resize.
 useEffect(()=>{
  const apply=()=>{
   const header=document.querySelector('.mobile-desk-header,.topbar,.wb-header')
   const clearance=header&&['sticky','fixed'].includes(getComputedStyle(header).position)?header.getBoundingClientRect().height:0
   document.documentElement.style.setProperty('--wb-sticky-top',(clearance+8)+'px')
  }
  apply()
  window.addEventListener('resize',apply)
  return ()=>{window.removeEventListener('resize',apply);document.documentElement.style.removeProperty('--wb-sticky-top')}
 },[])

 const selectedPlacement=decor.placements.find(p=>p.id===selected)??null
 const charm=islandCharm(decor.placements)
 // A new charm star: a celebration (not when the studio first opens).
 const lastLevel=useRef<number|null>(null)
 useEffect(()=>{
  if(lastLevel.current!==null&&charm.level>lastLevel.current){setLevelUp({title:charm.title,at:nowMs()});setCheer({text:'Your island is '+charm.title.toLowerCase()+' now!',at:nowMs()})}
  lastLevel.current=charm.level
 },[charm.level,charm.title])
 useEffect(()=>{if(!levelUp)return;const t=window.setTimeout(()=>setLevelUp(null),2400);return ()=>window.clearTimeout(t)},[levelUp])
 // Keys on a computer: arrows nudge the piece in hand (Shift for bigger steps), Delete puts it away, Escape
 // lets go, Ctrl/⌘+Z undoes and Ctrl/⌘+Shift+Z (or Ctrl+Y) redoes. Not while typing in a box.
 const keyRef=useRef<(e:KeyboardEvent)=>void>(()=>undefined)
 useEffect(()=>{keyRef.current=(e:KeyboardEvent)=>{
  const t=e.target as HTMLElement|null
  if(t&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))||document.querySelector('dialog[open]'))return
  const mod=e.ctrlKey||e.metaKey
  if(mod&&e.key.toLowerCase()==='z'){e.preventDefault();if(e.shiftKey)redo();else undo();return}
  if(mod&&e.key.toLowerCase()==='y'){e.preventDefault();redo();return}
  if(!selected)return
  if(e.key==='Escape'){setSelected(null);return}
  if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();removeSelected();return}
  const step=e.shiftKey?0.04:0.01,d=({ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]} as Record<string,number[]>)[e.key]
  if(!d)return
  e.preventDefault()
  void commit(ps=>ps.map(p=>p.id===selected?{...p,x:clampCoord(p.x+d[0]),y:clampCoord(p.y+d[1])}:p))
 }})
 useEffect(()=>{const on=(e:KeyboardEvent)=>keyRef.current(e);window.addEventListener('keydown',on);return ()=>window.removeEventListener('keydown',on)},[])
 const q=query.trim().toLowerCase()
 const visible=(a:BuildAsset)=>(!a.id.startsWith('sticker-')||stickerOffered(a.id.slice(8),earned,today))&&(!a.id.startsWith('find-')||offeredFinds.has(a.id))
 const results=q?BUILD_ASSETS.filter(a=>visible(a)&&!isLocked(a.id,earned)&&(a.label.toLowerCase().includes(q)||a.categoryLabel.toLowerCase().includes(q))).slice(0,40):[]
 const recentAssets=recent.map(id=>BUILD_ASSET_BY_ID[id]).filter((a):a is BuildAsset=>!!a&&!isLocked(a.id,earned))
 // How much of each category is on the island: distinct pieces placed out of those you can place.
 const placedIds=new Set(decor.placements.map(p=>p.assetId))
 const collection=(c:BuildCategory)=>{const all=BUILD_ASSETS.filter(a=>a.category===c&&visible(a)&&!isLocked(a.id,earned));return {have:all.filter(a=>placedIds.has(a.id)).length,of:all.length}}
 // Ideas in season first; a scene shows only when its pieces can all be placed.
 const kits=KITS.filter(k=>k.pieces.every(([id])=>BUILD_ASSET_BY_ID[id]&&!isLocked(id,earned))&&(!k.season||k.season===season||!['christmas','halloween'].includes(k.season))).sort((a,b)=>Number(b.season===season)-Number(a.season===season))
 // Each category's tab shows one of its own pieces.
 const tabArt=(c:BuildCategory)=>{const a=BUILD_ASSETS.find(x=>x.category===c&&visible(x)&&!isLocked(x.id,earned))??BUILD_ASSETS.find(x=>x.category===c);return a?assetSrc(a):null}
 const card=(a:BuildAsset)=>isLocked(a.id,earned)?
  <div key={a.id} className="build-palette-item is-locked" aria-label={a.label+', locked. '+lockedHow(a.id)}><span className="build-palette-thumb"><img src={assetSrc(a)} alt="" draggable={false}/><i aria-hidden="true">🔒</i></span><small>{lockedHow(a.id)}</small></div>:
  <div role="button" tabIndex={0} draggable key={a.id} className={'build-palette-item'+(decor.placements.some(p=>p.assetId===a.id)?' is-used':'')} onDragStart={e=>{e.dataTransfer.setData('text/plain',a.id);e.dataTransfer.effectAllowed='copy'}} onClick={()=>placeDefault(a.id)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();placeDefault(a.id)}}} aria-label={'Add '+a.label}><span className="build-palette-thumb"><img src={assetSrc(a)} alt="" draggable={false}/></span><small>{a.label}</small></div>

 return <>
  <div ref={canvasRef} className={'build-hotspot-layer is-studio'+(selected?' has-selection':'')} onDragOver={e=>e.preventDefault()} onDrop={onCanvasDrop} onPointerDown={e=>{if(e.target===e.currentTarget)setSelected(null)}}>
   {decor.placements.map(p=>{
    const asset=BUILD_ASSET_BY_ID[p.assetId]
    if(!asset)return null
    const pos=dragId===p.id&&dragPos?dragPos:p
    const isSelected=selected===p.id
    const scale=liveScale&&liveScale.id===p.id?liveScale.value:p.scale
    const skewX=liveSkew&&liveSkew.id===p.id?liveSkew.value:p.skewX
    const signText=liveText&&liveText.id===p.id?liveText.value:p.text
    const signTextSize=liveTextSize&&liveTextSize.id===p.id?liveTextSize.value:p.textSize
    const signTextColor=liveTextColor&&liveTextColor.id===p.id?liveTextColor.value:p.textColor
    const signStyle=asset.signArea&&signText?signTextStyle(asset,{flipX:p.flipX,textSize:signTextSize,textColor:signTextColor,textFont:p.textFont}):null
    return <button type="button" key={p.id} className={'build-item'+(isSelected?' is-selected':'')+(dragId===p.id?' is-dragging':'')+(pops.includes(p.id)?' is-new':'')} style={buildItemStyle(asset,{x:pos.x,y:pos.y,rotation:p.rotation,scale,skewX,flipX:p.flipX})} onPointerDown={e=>itemPointerDown(e,p)} onPointerMove={itemPointerMove} onPointerUp={e=>itemPointerUp(e,p)} aria-label={asset.label}>
     <img src={assetSrc(asset)} alt=""/>
     {asset.snowfall&&<span className="build-snowfall" aria-hidden="true" style={snowfallStyle(asset)!}/>}
     {signStyle&&<span className="build-sign-text" style={signStyle}>{signText}</span>}
     {dragId===p.id&&<span className="build-ground-shadow" aria-hidden="true" style={{top:asset.anchor.y*100+'%'}}/>}
     {pops.includes(p.id)&&<span className="build-sparkles" aria-hidden="true"><i/><i/><i/><i/><i/><i/></span>}
    </button>
   })}
   {poof&&<span key={poof.at} className="build-poof" aria-hidden="true" style={{left:poof.x*100+'%',top:poof.y*100+'%'}}><i/><i/><i/><i/><i/></span>}
   {levelUp&&<div key={levelUp.at} className="decor-levelup" aria-hidden="true"><span className="decor-levelup-burst">{Array.from({length:14},(_,i)=><i key={i} style={{['--a' as string]:i*(360/14)+'deg'}}/>)}</span><strong>★ {levelUp.title}! ★</strong><small>A new charm star for your island</small></div>}
   {cheer&&<p key={cheer.at} className="decor-cheer" role="status"><KonoFace pose="/garden/kono/happy.webp" size={34}/><span>{cheer.text}</span></p>}
  </div>
  <section className={'sanctuary-build decor-studio'+(category==='wardrobe'?' is-wardrobe':'')}>
   <div className="decor-studio-head">
    <div className="decor-charm" role="group" aria-label={'Island charm: level '+(charm.level+1)+', '+charm.title}>
     <span className="decor-charm-stars" aria-hidden="true">{Array.from({length:CHARM_LEVELS.length-1},(_,i)=><b key={i} className={i<charm.level?'is-on':''}>★</b>)}</span>
     <span className="decor-charm-text"><strong>{charm.title}</strong><small>{decor.placements.length} piece{decor.placements.length===1?'':'s'} on your island{charm.next!==null?' · '+(charm.next-charm.score)+' charm to the next star':''}</small></span>
     {charm.next!==null&&<em className="decor-charm-bar" aria-hidden="true"><u style={{width:Math.round((charm.score-charm.from)/(charm.next-charm.from)*100)+'%'}}/></em>}
    </div>
    <div className="decor-studio-tools">
     <button type="button" onClick={undo} disabled={!canUndo} aria-label="Undo" title="Undo">↶</button>
     <button type="button" onClick={redo} disabled={!canRedo} aria-label="Redo" title="Redo">↷</button>
     <button type="button" className="decor-snap" aria-pressed={snap} onClick={toggleSnap} title="Line pieces up on a grid"><span aria-hidden="true">▦</span> Snap</button>
     <button type="button" className="decor-surprise" onClick={surprise}><span aria-hidden="true">🎲</span> Surprise me</button>
    </div>
   </div>
   {selectedPlacement&&(()=>{
    const scale=liveScale&&liveScale.id===selectedPlacement.id?liveScale.value:selectedPlacement.scale
    const skewX=liveSkew&&liveSkew.id===selectedPlacement.id?liveSkew.value:selectedPlacement.skewX
    const signText=liveText&&liveText.id===selectedPlacement.id?liveText.value:selectedPlacement.text??''
    const signTextSize=liveTextSize&&liveTextSize.id===selectedPlacement.id?liveTextSize.value:selectedPlacement.textSize??SIGN_TEXT_DEFAULTS.size
    const signTextColor=liveTextColor&&liveTextColor.id===selectedPlacement.id?liveTextColor.value:selectedPlacement.textColor??SIGN_TEXT_DEFAULTS.color
    const signTextFont=selectedPlacement.textFont??SIGN_TEXT_DEFAULTS.font
    const asset=BUILD_ASSET_BY_ID[selectedPlacement.assetId]
    const signable=!!asset?.signArea
    return <div className="build-item-panel decor-selection" role="group" aria-label={(asset?.label??'Piece')+' controls'}>
     <div className="decor-selection-top">
      <span className="decor-selection-thumb" aria-hidden="true">{asset&&<img src={assetSrc(asset)} alt=""/>}</span>
      <strong>{asset?.label}</strong>
      <button type="button" className="decor-selection-done" onClick={()=>setSelected(null)} aria-label="Done">Done</button>
     </div>
     <div className="build-item-actions">
      <button type="button" onClick={rotateSelected} aria-label="Rotate" title="Rotate">⟳</button>
      <button type="button" aria-pressed={selectedPlacement.flipX} onClick={mirrorSelected} aria-label="Mirror" title="Mirror">⇋</button>
      <button type="button" onClick={duplicateSelected} aria-label="Duplicate" title="Duplicate">⧉</button>
      <button type="button" onClick={removeSelected} aria-label="Put away" title="Put away (it stays in your collection)">📦</button>
     </div>
     <div className="decor-size">
      <button type="button" onClick={()=>nudgeScale(-0.1)} aria-label="Smaller">−</button>
      <label>Size<input type="range" min={MIN_SCALE} max={MAX_SCALE} step={0.05} value={scale} onChange={e=>setSelectedScale(Number(e.target.value))}/></label>
      <button type="button" onClick={()=>nudgeScale(0.1)} aria-label="Bigger">+</button>
     </div>
     {signable&&<label className="decor-sign">Sign text<input type="text" maxLength={120} value={signText} onChange={e=>setSelectedText(e.target.value)} placeholder="Write on this sign"/></label>}
     {signable&&signText&&<div className="build-sign-style-controls">
      <label>Text size<input type="range" min={0.6} max={2.2} step={0.1} value={signTextSize} onChange={e=>setSelectedTextSize(Number(e.target.value))}/></label>
      <label>Text color<input type="color" value={signTextColor} onChange={e=>setSelectedTextColor(e.target.value)}/></label>
      <label>Font<select value={signTextFont} onChange={e=>setSelectedTextFont(e.target.value as SignTextFont)}>
       <option value="hand">Handwritten</option>
       <option value="serif">Storybook</option>
       <option value="sans">Clean</option>
      </select></label>
     </div>}
     <details className="decor-more"><summary>Tilt</summary><label>Skew<input type="range" min={MIN_SKEW} max={MAX_SKEW} step={1} value={skewX} onChange={e=>setSelectedSkew(Number(e.target.value))}/></label></details>
    </div>
   })()}
   <p className="decor-tip"><span aria-hidden="true">💡</span> {tip}</p>
   <label className="decor-search"><span className="sr-only">Find a piece</span><span aria-hidden="true">🔍</span><input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Find a piece: snowman, lantern, bench…"/></label>
   {q?<>
    <p className="build-sticker-note">{results.length?results.length+' piece'+(results.length===1?'':'s')+' for “'+query.trim()+'”':'Nothing called “'+query.trim()+'” yet.'}</p>
    <div className="decor-results">{results.map(card)}</div>
   </>:<>
   <nav ref={tabsRef} className="build-category-tabs decor-tabs" aria-label="Decoration categories">
    {recentAssets.length>0&&<button type="button" className="decor-tab-recent" aria-current={category==='recent'?'page':undefined} onClick={()=>{setCategory('recent');setSelected(null)}}><span className="decor-tab-art" aria-hidden="true">🕘</span>Recent</button>}
    <button type="button" className="decor-tab-ideas" aria-current={category==='ideas'?'page':undefined} onClick={()=>{setCategory('ideas');setSelected(null)}}><span className="decor-tab-art" aria-hidden="true">💡</span>Ideas</button>
    {BUILD_CATEGORIES.map(c=>{const art=tabArt(c),{have,of}=collection(c);return <button type="button" key={c} className={c===season?'is-season':undefined} aria-current={category===c?'page':undefined} onClick={()=>{setCategory(c);setSelected(null)}}><span className="decor-tab-art" aria-hidden="true">{art&&<img src={art} alt=""/>}{c===season&&<i>✨</i>}</span>{BUILD_CATEGORY_LABELS[c]}{of>0&&<small className={'decor-tab-count'+(have===of?' is-full':'')} aria-hidden="true">{have===of?'★ ':''}{have}/{of}</small>}</button>})}
    {wardrobe&&<button type="button" aria-current={category==='wardrobe'?'page':undefined} onClick={()=>{setCategory('wardrobe');setSelected(null)}}><span className="decor-tab-art" aria-hidden="true"><KonoFace pose="/garden/kono/idle.webp" size={30}/></span>Wardrobe</button>}
   </nav>
   {/* Decor that does something (store/decorPerks): the perk for this kind of piece, and whether it's on. */}
   {category&&PERK_OF[category]&&(()=>{const perk=perks.find(p=>p.id===PERK_OF[category]);return perk?<p className={'decor-perk'+(perk.active?' is-on':'')}><span aria-hidden="true">{perk.icon}</span><span><strong>{perk.title}:</strong> {perk.what}</span><b>{perk.active?'✓ On':'Place one to turn it on'}</b></p>:null})()}
   {category==='ideas'?<>
    <p className="build-sticker-note">Little ready-made scenes. Tap one to set it on your island; then move any piece, or Undo to take it all back.</p>
    <div className="decor-kits">{kits.map(k=><button type="button" key={k.id} className={'decor-kit'+(k.season===season?' is-season':'')} onClick={()=>placeKit(k)} aria-label={'Place the '+k.name.toLowerCase()}>
     <span className="decor-kit-art" aria-hidden="true">{k.pieces.slice(0,4).map(([id],i)=>{const a=BUILD_ASSET_BY_ID[id];return a?<img key={i} src={assetSrc(a)} alt=""/>:null})}</span>
     <strong>{k.name}</strong><small>{k.note}</small>
    </button>)}</div>
   </>:category==='recent'?<div className="decor-results">{recentAssets.map(card)}</div>:<>
   {category==='presents'&&<>{stamps&&<StampCardView stamps={stamps}/>}{bond&&<BondView bond={bond}/>}<p className="build-sticker-note">Presents from KONO: one for every full stamp card ({PRESENTS.filter(p=>earned.has('present-'+p.id)).length} of {PRESENTS.length} opened), and a friendship gift for each heart from 3 on ({GIFTS.filter(g=>earned.has('gift-'+g.id)).length} of {GIFTS.length}).</p></>}
   {category==='friends'&&<p className="build-sticker-note">Friends who came to visit after a good week. Once met, they can live on your island. {FRIENDS.filter(f=>earned.has('friend-'+f.id)).length} of {FRIENDS.length} met.</p>}
   {category==='finds'&&<p className="build-sticker-note">Treasures KONO brings back from your focus sessions (longer ones find rarer things), and keepsakes from friends you do favors for on the island. {FINDS.filter(f=>earned.has('find-'+f.id)).length} of {offeredFinds.size} found.{nextMilestone(focusCount)?' 🌱 '+focusCount+' focus session'+(focusCount===1?'':'s')+' so far: at '+nextMilestone(focusCount)+', KONO brings a rare find too.':''}</p>}
   {category==='stickers'&&<p className="build-sticker-note">Earn stickers by keeping up with your work. {STICKERS.filter(t=>earned.has(t.id)).length} of {STICKERS.filter(t=>stickerOffered(t.id,earned,today)).length} earned.</p>}
   {category==='wardrobe'&&wardrobe?<><p className="build-sticker-note">Outfits for KONO, earned by finishing work and granting KONO’s daily wish. Tap one to put it on. {wardrobe.unlocked.size} of {wardrobe.offered.length} earned.</p>
    <div className="build-palette kono-wardrobe">{wardrobe.offered.map(o=>{const has=wardrobe.unlocked.has(o.id),on=wardrobe.worn===o.id
     return has?<button type="button" key={o.id} className={'build-palette-item kono-wardrobe-item'+(on?' is-worn':'')} aria-pressed={on} aria-label={(on?'Take off ':'Wear ')+o.name} onClick={()=>wardrobe.onWear(on?null:o.id)}><span className="kono-face-box"><KonoFace pose="/garden/kono/idle.webp" outfit={o.id} size={64}/></span><small>{o.name}{on&&' ✓'}</small></button>
      :<div key={o.id} className="build-palette-item kono-wardrobe-item is-locked" aria-label={o.name+', locked. '+outfitHow(o)}><span className="kono-face-box"><KonoFace pose="/garden/kono/idle.webp" outfit={o.id} size={64}/><i aria-hidden="true">🔒</i></span><small>{outfitHow(o)} {outfitProgress(o,wardrobe.stats)}/{o.count}</small></div>})}</div></>:
      <div className="build-palette">{BUILD_ASSETS.filter(a=>a.category===category&&visible(a)).map(card)}</div>}
   </>}
   </>}
  </section>
  {message&&<p role="status">{message}</p>}
  <DecorateDebugHUD mode="decorate"/>
 </>
}
