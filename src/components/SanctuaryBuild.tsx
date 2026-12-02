import {useEffect, useRef, useState, type DragEvent, type PointerEvent as ReactPointerEvent} from 'react'
import {localDate, uid, type AppData, type BuildPlacement, type SignTextFont} from '../store/model'
import type {PlannerRepository} from '../store/repository'
import {BUILD_ASSETS, BUILD_ASSET_BY_ID, BUILD_CATEGORIES, BUILD_CATEGORY_LABELS, SIGN_TEXT_DEFAULTS, buildAssetSrc, buildItemStyle, snowfallStyle, signTextStyle, type BuildAsset, type BuildCategory} from '../game/data/buildAssets'
import {useResolvedDayPhase} from '../hooks/useResolvedDayPhase'
import type {PhaseMode} from '../game/sanctuary/types'
import DecorateDebugHUD from './DecorateDebugHUD'
import {STICKERS,stickerOffered} from '../store/stickers'
import {outfitHow,outfitProgress,type Outfit,type OutfitId,type WardrobeStats} from '../store/konoWardrobe'
import {FINDS,findHow,findsOffered} from '../store/konoFinds'
import {FRIENDS,friendHow} from '../store/konoFriends'
import {CARD_SIZE,PRESENTS,presentHow,type StampCard} from '../store/konoStamps'
import {GIFTS,giftHow,MAX_HEARTS,type BondLevel} from '../store/konoBond'
import KonoFace from './KonoFace'

/** Decorate › Wardrobe: KONO's outfits (store/konoWardrobe). */
export type WardrobeProps={offered:Outfit[];unlocked:Set<OutfitId>;worn:OutfitId|null;stats:WardrobeStats;onWear:(id:OutfitId|null)=>void}
import './sanctuary-build.css'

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

export default function SanctuaryBuild({data,save,phase,earned=new Set(),startCategory,today=localDate(),wardrobe,stamps,bond}:{data:AppData;save:PlannerRepository['update'];phase:PhaseMode;earned?:Set<string>;startCategory?:BuildCategory;today?:string;wardrobe?:WardrobeProps;stamps?:StampCard;bond?:BondLevel}){
 const profileId=data.activeProfileId
 const resolvedPhase=useResolvedDayPhase(phase)
 const assetSrc=(asset:BuildAsset):string=>buildAssetSrc(asset,resolvedPhase)
 const decorFor=(d:AppData)=>d.sanctuaryDecor[profileId]??{profileId,placements:[]}
 const decor=decorFor(data)
 const [category,setCategory]=useState<BuildCategory|null>(startCategory??BUILD_CATEGORIES[0]??null)
 const offeredFinds=new Set(findsOffered(new Map([...earned].filter(id=>id.startsWith('find-')).map(id=>[id.slice(5),1])),today).map(f=>'find-'+f.id))
 const [selected,setSelected]=useState<string|null>(null)
 const [message,setMessage]=useState('')
 const canvasRef=useRef<HTMLDivElement|null>(null)
 const tabsRef=useRef<HTMLElement|null>(null)
 // Opened from the Sanctuary's sticker count: bring the Stickers tab into view on a narrow screen.
 useEffect(()=>{if(startCategory)tabsRef.current?.querySelector('[aria-current="page"]')?.scrollIntoView({block:'nearest',inline:'center'})},[startCategory])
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
 const commit=async(change:(placements:BuildPlacement[])=>BuildPlacement[])=>{
  setMessage('')
  try{const ok=await save(d=>{if(d.activeProfileId!==profileId)throw Error('Your profile changed. Reopen this page.');return withCurrent(d,{placements:change(decorFor(d).placements)})});if(!ok)setMessage('Not saved yet. Check the save status and try again.')}
  catch(e){setMessage(e instanceof Error?e.message:'Could not save.')}
 }

 const fractionFromEvent=(e:{clientX:number;clientY:number}):{x:number;y:number}=>{
  const rect=canvasRef.current?.getBoundingClientRect()
  if(!rect||!rect.width||!rect.height)return {x:.5,y:.5}
  return {x:clampCoord((e.clientX-rect.left)/rect.width),y:clampCoord((e.clientY-rect.top)/rect.height)}
 }

 const place=(assetId:string,x:number,y:number)=>{
  if(isLocked(assetId,earned))return
  const asset=BUILD_ASSET_BY_ID[assetId]
  const placement:BuildPlacement={id:uid('placement'),assetId,x,y,rotation:0,scale:asset?.defaultScale??1,skewX:0,flipX:false}
  void commit(ps=>[...ps,placement])
  setSelected(placement.id)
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
 }
 const removeSelected=()=>{if(selected){void commit(ps=>ps.filter(p=>p.id!==selected));setSelected(null)}}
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

 return <>
  <div ref={canvasRef} className={'build-hotspot-layer'+(selected?' has-selection':'')} onDragOver={e=>e.preventDefault()} onDrop={onCanvasDrop}>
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
    return <button type="button" key={p.id} className={'build-item'+(isSelected?' is-selected':'')+(dragId===p.id?' is-dragging':'')} style={buildItemStyle(asset,{x:pos.x,y:pos.y,rotation:p.rotation,scale,skewX,flipX:p.flipX})} onPointerDown={e=>itemPointerDown(e,p)} onPointerMove={itemPointerMove} onPointerUp={e=>itemPointerUp(e,p)} aria-label={asset.label}>
     <img src={assetSrc(asset)} alt=""/>
     {asset.snowfall&&<span className="build-snowfall" aria-hidden="true" style={snowfallStyle(asset)!}/>}
     {signStyle&&<span className="build-sign-text" style={signStyle}>{signText}</span>}
    </button>
   })}
  </div>
  <section className="sanctuary-build">
   {selectedPlacement&&(()=>{
    // A fixed control bar below the map, in normal document flow — not floating over the canvas,
    // which on a narrow phone screen could cover most of the art being edited, and not built from
    // custom pointer-drag gestures for size/skew, which turned out not to land reliably across real
    // touch devices. Every control here is a plain native input or button.
    const scale=liveScale&&liveScale.id===selectedPlacement.id?liveScale.value:selectedPlacement.scale
    const skewX=liveSkew&&liveSkew.id===selectedPlacement.id?liveSkew.value:selectedPlacement.skewX
    const signText=liveText&&liveText.id===selectedPlacement.id?liveText.value:selectedPlacement.text??''
    const signTextSize=liveTextSize&&liveTextSize.id===selectedPlacement.id?liveTextSize.value:selectedPlacement.textSize??SIGN_TEXT_DEFAULTS.size
    const signTextColor=liveTextColor&&liveTextColor.id===selectedPlacement.id?liveTextColor.value:selectedPlacement.textColor??SIGN_TEXT_DEFAULTS.color
    const signTextFont=selectedPlacement.textFont??SIGN_TEXT_DEFAULTS.font
    const signable=!!BUILD_ASSET_BY_ID[selectedPlacement.assetId]?.signArea
    return <div className="build-item-panel">
     {signable&&<label>Sign text<input type="text" maxLength={120} value={signText} onChange={e=>setSelectedText(e.target.value)} placeholder="Write on this sign"/></label>}
     {signable&&signText&&<div className="build-sign-style-controls">
      <label>Text size<input type="range" min={0.6} max={2.2} step={0.1} value={signTextSize} onChange={e=>setSelectedTextSize(Number(e.target.value))}/></label>
      <label>Text color<input type="color" value={signTextColor} onChange={e=>setSelectedTextColor(e.target.value)}/></label>
      <label>Font<select value={signTextFont} onChange={e=>setSelectedTextFont(e.target.value as SignTextFont)}>
       <option value="hand">Handwritten</option>
       <option value="serif">Storybook</option>
       <option value="sans">Clean</option>
      </select></label>
     </div>}
     <label>Size<input type="range" min={MIN_SCALE} max={MAX_SCALE} step={0.05} value={scale} onChange={e=>setSelectedScale(Number(e.target.value))}/></label>
     <label>Skew<input type="range" min={MIN_SKEW} max={MAX_SKEW} step={1} value={skewX} onChange={e=>setSelectedSkew(Number(e.target.value))}/></label>
     <div className="build-item-actions">
      <button type="button" onClick={rotateSelected} aria-label="Rotate">⟳</button>
      <button type="button" aria-pressed={selectedPlacement.flipX} onClick={mirrorSelected} aria-label="Mirror">⇋</button>
      <button type="button" onClick={duplicateSelected} aria-label="Duplicate">⧉</button>
      <button type="button" onClick={removeSelected} aria-label="Remove">🗑</button>
      <button type="button" onClick={()=>setSelected(null)} aria-label="Done">✕</button>
     </div>
    </div>
   })()}
   <p className="wb-muted">Tap an item to add it to your island, or drag it on to choose where it lands. Drag a placed item anywhere to move it, or tap it once to select it — then use the controls above to resize, skew, rotate, mirror, duplicate, or remove it. A few items (like signs and the chalkboard) let you write your own text on them, too. Place as many of anything as you like.</p>
   <nav ref={tabsRef} className="build-category-tabs" aria-label="Decoration categories">{BUILD_CATEGORIES.map(c=><button type="button" key={c} aria-current={category===c?'page':undefined} onClick={()=>{setCategory(c);setSelected(null)}}>{BUILD_CATEGORY_LABELS[c]}</button>)}{wardrobe&&<button type="button" aria-current={category==='wardrobe'?'page':undefined} onClick={()=>{setCategory('wardrobe');setSelected(null)}}>Wardrobe</button>}</nav>
   {category==='presents'&&<>{stamps&&<StampCardView stamps={stamps}/>}{bond&&<BondView bond={bond}/>}<p className="build-sticker-note">Presents from KONO: one for every full stamp card ({PRESENTS.filter(p=>earned.has('present-'+p.id)).length} of {PRESENTS.length} opened), and a friendship gift for each heart from 3 on ({GIFTS.filter(g=>earned.has('gift-'+g.id)).length} of {GIFTS.length}).</p></>}
   {category==='friends'&&<p className="build-sticker-note">Friends who came to visit after a good week. Once met, they can live on your island. {FRIENDS.filter(f=>earned.has('friend-'+f.id)).length} of {FRIENDS.length} met.</p>}
   {category==='finds'&&<p className="build-sticker-note">Treasures KONO brings back from your focus sessions. Longer sessions find rarer things. {FINDS.filter(f=>earned.has('find-'+f.id)).length} of {offeredFinds.size} found.</p>}
   {category==='stickers'&&<p className="build-sticker-note">Earn stickers by keeping up with your work. {STICKERS.filter(t=>earned.has(t.id)).length} of {STICKERS.filter(t=>stickerOffered(t.id,earned,today)).length} earned.</p>}
   {category==='wardrobe'&&wardrobe?<><p className="build-sticker-note">Outfits for KONO, earned by finishing work and granting KONO’s daily wish. Tap one to put it on. {wardrobe.unlocked.size} of {wardrobe.offered.length} earned.</p>
    <div className="build-palette kono-wardrobe">{wardrobe.offered.map(o=>{const has=wardrobe.unlocked.has(o.id),on=wardrobe.worn===o.id
     return has?<button type="button" key={o.id} className={'build-palette-item kono-wardrobe-item'+(on?' is-worn':'')} aria-pressed={on} aria-label={(on?'Take off ':'Wear ')+o.name} onClick={()=>wardrobe.onWear(on?null:o.id)}><span className="kono-face-box"><KonoFace pose="/garden/kono/idle.webp" outfit={o.id} size={64}/></span><small>{o.name}{on&&' ✓'}</small></button>
      :<div key={o.id} className="build-palette-item kono-wardrobe-item is-locked" aria-label={o.name+', locked. '+outfitHow(o)}><span className="kono-face-box"><KonoFace pose="/garden/kono/idle.webp" outfit={o.id} size={64}/><i aria-hidden="true">🔒</i></span><small>{outfitHow(o)} {outfitProgress(o,wardrobe.stats)}/{o.count}</small></div>})}</div></>:
      <div className="build-palette">{BUILD_ASSETS.filter(a=>a.category===category&&(!a.id.startsWith('sticker-')||stickerOffered(a.id.slice(8),earned,today))&&(!a.id.startsWith('find-')||offeredFinds.has(a.id))).map(a=>isLocked(a.id,earned)?
    <div key={a.id} className="build-palette-item is-locked" aria-label={a.label+', locked. '+lockedHow(a.id)}><span className="build-palette-thumb"><img src={assetSrc(a)} alt="" draggable={false}/><i aria-hidden="true">🔒</i></span><small>{lockedHow(a.id)}</small></div>:
    <div role="button" tabIndex={0} draggable key={a.id} className="build-palette-item" onDragStart={e=>{e.dataTransfer.setData('text/plain',a.id);e.dataTransfer.effectAllowed='copy'}} onClick={()=>placeDefault(a.id)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();placeDefault(a.id)}}} aria-label={'Add '+a.label}><span className="build-palette-thumb"><img src={assetSrc(a)} alt="" draggable={false}/></span><small>{a.label}</small></div>
   )}</div>}
  </section>
  {message&&<p role="status">{message}</p>}
  <DecorateDebugHUD mode="decorate"/>
 </>
}
