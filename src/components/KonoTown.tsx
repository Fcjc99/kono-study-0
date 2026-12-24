import KonoArt from './KonoArt'
import KonoBooks from './KonoBooks'
import type {AlbumInput} from '../store/konoAlbum'
import KonoIcon,{type KonoIconName} from './KonoIcon'
import {dailyScoreEvent,dailySeed,familyBoard,skinsOwned,type TeeterHub} from '../store/teeter'
import type {CareEvent} from '../store/konoCare'
import './kono-town.css'
import {useState,type ReactNode} from 'react'
import Modal from './Modal'
import KonoFace from './KonoFace'
import BreakGames from './BreakGames'
import {playSfx} from '../konoSounds'
import {coinBurst} from '../delight'
import {COIN_ICON,COIN_ROUNDS,coinText,PER_FINISHED,type GameId,type ShopItem} from '../store/konoCoins'
import {boughtLine,foodStock,furnitureStock,outfitStock,paintStock,roomStock,treasureStock} from '../store/konoShops'
import type {OutfitId} from '../store/konoWardrobe'
import type {PaintId} from '../store/konoLooks'

export type TownTab='shops'|'home'|'arcade'|'books'
const TABS:{id:TownTab;icon:KonoIconName;label:string}[]=[{id:'shops',icon:'shop',label:'Shops'},{id:'home',icon:'palette',label:'Paint & home'},{id:'arcade',icon:'arcade',label:'Arcade'},{id:'books',icon:'album',label:'Books'}]

/** KONO Town (the coin button in the KONO bar, or KONO's corner): where coins are spent and won: the shops (food, outfits,
 * treasures; colors for KONO and furniture for KONO's house) and the arcade (the first few rounds a day win coins).
 * Loaded only when opened. */
/** A bought item's picture hops out of its card and arcs into the coin purse at the top (motion on only). */
function flyToPurse(el?:Element){
 if(document.documentElement.dataset.motion!=='full')return
 const img=el?.closest('li')?.querySelector('img'),to=document.querySelector('.town-purse span')
 if(!img||!to||typeof img.animate!=='function')return
 const a=img.getBoundingClientRect(),b=to.getBoundingClientRect(),c=img.cloneNode(true) as HTMLImageElement
 Object.assign(c.style,{position:'fixed',left:a.left+'px',top:a.top+'px',width:a.width+'px',height:a.height+'px',margin:'0',zIndex:'9999',pointerEvents:'none'})
 ;(img.closest('dialog')??document.body).appendChild(c)
 const dx=b.left+b.width/2-(a.left+a.width/2),dy=b.top+b.height/2-(a.top+a.height/2)
 c.animate([{transform:'translate(0,0) scale(1)'},{transform:`translate(${dx*.45}px,${dy*.45-70}px) scale(1.15) rotate(-12deg)`,offset:.45},{transform:`translate(${dx}px,${dy}px) scale(.2) rotate(20deg)`,opacity:.2}],{duration:700,easing:'cubic-bezier(.45,0,.55,1)'}).onfinish=()=>c.remove()
}
/** What you're saving up for in KONO Town (kept on this device; see Workspace › savingGoal). */
export type SavingGoal={key:string;name:string;price:number;emoji?:string}
export default function KonoTown({onBlastCoins,close,sound=true,balance,startTab='shops',today,outfitsOwned,found,paints,furniture,rooms,onBuy,roundsLeft,onGame,teeterIn,books,goal}:{
 /** What KONO Teeter Tower needs: skins bought, today's family board, and saving today's best. */
 teeterIn?:{profiles:{id:string;name:string;avatar?:string}[];care:Record<string,{log:{id:string;kind:string;n?:number}[]}|undefined>;profileId:string;log:CareEvent[];onEvent:(e:CareEvent)=>void}
 close:()=>void
 /** The Visitor Book and the Island Album (components/KonoBooks), read from what each collection keeps. */
 books?:AlbumInput
 /** Saving up (this device): the item you're saving for, and setting or clearing it. */
 goal?:{key:string;set:(item:SavingGoal|null)=>void}
 /** Settings › Sounds: KONO Town's little sounds. */
 sound?:boolean
 balance:number
 startTab?:TownTab
 /** For the day's stock: today, outfits KONO has, treasures found. */
 today:string;outfitsOwned:Set<OutfitId>;found:Map<string,number>
 /** Colors: all of them, which are owned, which KONO wears (null: classic), and wearing one. */
 paints:{owned:Set<PaintId>;worn:PaintId|null;onWear:(id:PaintId|null)=>void}
 /** Furniture: all of it, how many of each KONO has, and opening the house to place it. */
 furniture:{owned:Map<string,number>;onOpenHouse:()=>void}
 /** Room styles for KONO's house: which are owned, which is in use, and using one. */
 rooms:{owned:Set<string>;current:string;onUse:(id:string)=>void}
 onBuy:(item:ShopItem)=>void
 roundsLeft:number
 /** A finished arcade game: the coins it won (null when today's coin rounds are used up). */
 onGame:(game:GameId,score:number)=>number|null
 /** KONO blast's coins for a clear (store/konoCoins › blastEvent): what was paid, or null at today's limit. */
 onBlastCoins:(lines:number,streak:number)=>number|null
}){
 const food=foodStock(today),outfits=outfitStock(outfitsOwned,today),treasures=treasureStock(found,today)
 const [tab,setTab]=useState<TownTab>(startTab),[note,setNote]=useState('')
 const teeter:TeeterHub|undefined=teeterIn&&{skins:skinsOwned(teeterIn.log),board:familyBoard(teeterIn.profiles,teeterIn.care,dailySeed(),teeterIn.profileId),onDaily:(seed,height)=>teeterIn.onEvent(dailyScoreEvent(seed,height,new Date()))}
 const buy=(item:ShopItem,el?:Element)=>{if(item.price>balance)return;onBuy(item);setNote(boughtLine(item));playSfx('buy',sound);coinBurst(el??null);flyToPurse(el)}
 const shop=(title:string,blurb:string,items:ShopItem[],empty:string,owned?:(item:ShopItem)=>ReactNode,after?:ReactNode)=><section className="town-shop" aria-label={title}>
  <h3>{title} <small>{blurb}</small></h3>
  {items.length?<ul className="town-items">{items.map(item=>{const short=item.price-balance;return <li key={item.key} className={item.sale?'is-sale':undefined}>
   <span className={'town-item-art is-'+item.kind} aria-hidden="true">{item.kind==='outfit'?<span className="kono-face-box"><KonoFace pose="/garden/kono/happy.webp" outfit={item.id} size={56}/></span>:item.img?<img src={item.img} alt=""/>:<span>{item.emoji}</span>}</span>
   <strong>{item.name[0].toUpperCase()+item.name.slice(1)}</strong>
   {item.sale&&<em className="town-sale">Sale!</em>}
   {owned?.(item)??(short>0&&goal
    // Not enough yet: tap to save up for it (or stop saving). Nothing is ever locked away for good.
    ?<button type="button" className={'town-buy is-short'+(goal.key===item.key?' is-goal':'')} aria-pressed={goal.key===item.key} aria-label={(goal.key===item.key?'Stop saving for ':'Save up for ')+item.name+': '+coinText(item.price)+', '+coinText(short)+' more to go'} onClick={()=>{const on=goal.key===item.key;goal.set(on?null:{key:item.key,name:item.name,price:item.price,emoji:item.emoji});setNote(on?'Not saving for anything right now.':'🎯 Saving up for the '+item.name+'. KONO will tell you when you have enough!')}}><span aria-hidden="true"><KonoArt e={COIN_ICON}/></span> {item.price}<small className="town-short">{goal.key===item.key?'🎯 saving up':short+' more'}</small></button>
    :<button type="button" className={'town-buy'+(short>0?' is-short':'')} disabled={short>0} aria-label={'Buy '+item.name+' for '+(item.price?coinText(item.price):'free')+(short>0?' ('+coinText(short)+' more to go)':'')} onClick={e=>{buy(item,e.currentTarget);if(goal?.key===item.key)goal.set(null)}}>{item.price?<><span aria-hidden="true"><KonoArt e={COIN_ICON}/></span> {item.price}</>:'Free'}{short>0&&<small className="town-short">{short} more</small>}</button>)}
   {item.kind==='furniture'&&!!furniture.owned.get(item.id)&&<small className="town-short">You have {furniture.owned.get(item.id)}</small>}
  </li>})}</ul>:<p className="wb-muted">{empty}</p>}
  {after}
 </section>
 const useRoomButton=(item:ShopItem)=>{
  if(!rooms.owned.has(item.id))return null
  const on=rooms.current===item.id
  return <button type="button" aria-pressed={on} className={on?'primary':undefined} aria-label={on?item.name+' is in KONO’s house':'Use '+item.name+' in KONO’s house'} onClick={()=>{rooms.onUse(on?'classic':item.id);setNote(on?'KONO’s house is classic again.':'🏠 KONO’s house is '+item.name.toLowerCase()+' now!')}}>{on?'In the house ✓':'Use it'}</button>
 }
 const wearButton=(item:ShopItem)=>{
  const id=item.id as PaintId
  if(!paints.owned.has(id))return null
  const on=paints.worn===id
  return <button type="button" aria-pressed={on} className={on?'primary':undefined} aria-label={(on?'Take off ':'Paint KONO ')+item.name} onClick={()=>{paints.onWear(on?null:id);setNote(on?'KONO is back to classic.':'🎨 KONO is '+item.name+' now!')}}>{on?'Wearing ✓':'Paint KONO'}</button>
 }
 return <Modal title="KONO Town" close={close}>
  <div className="kono-town">
   {/* One row: the four places (pill tabs) and your coins. How to earn more is one tap on the coins. */}
   <div className="town-top">
    <nav className="town-tabs" aria-label="KONO Town">{TABS.map(t=><button type="button" key={t.id} aria-current={tab===t.id?'page':undefined} onClick={()=>{setTab(t.id);setNote('')}}><KonoIcon name={t.icon} size={20}/> {t.label}</button>)}</nav>
    <p className="town-purse" aria-live="polite" title="Finish things, grant KONO’s wishes and play to earn more."><span aria-hidden="true"><KonoArt e={COIN_ICON}/></span> <strong>{coinText(Math.max(0,balance))}</strong></p>
   </div>
   {tab!=='arcade'&&tab!=='books'&&<p className="town-earn"><small>Coins come from finishing things (+{PER_FINISHED} each), focus finds and KONO’s wishes. Games add a little too.</small></p>}
   {note&&<p className="town-note" role="status">{note}</p>}
   {tab==='shops'&&<>
    {shop('Food shop','For KONO’s snacks. New stock every day.',food,'Sold out! Come back tomorrow.')}
    {shop('Boutique','Outfits to keep. One is on sale each day.',outfits,'KONO has every outfit there is right now!')}
    {shop('Treasure shop','Treasures KONO hasn’t found yet, for the island.',treasures,'KONO has found every treasure there is right now!')}
   </>}
   {tab==='home'&&<>
    {shop('Paint shop','Colors KONO keeps for good. Switch any time.',paintStock(),'',wearButton,paints.worn&&<p className="town-classic"><button type="button" onClick={()=>{paints.onWear(null);setNote('KONO is back to classic.')}}>Back to classic KONO</button></p>)}
    {shop('Walls & floors','The same room with new walls and floors. Furniture stays put.',roomStock(),'',useRoomButton)}
    {shop('Furniture shop','For KONO’s house. Place it in the room.',furnitureStock(),'',undefined,<p className="town-classic"><button type="button" className="primary" onClick={furniture.onOpenHouse}>🏠 Go to KONO’s house</button></p>)}
   </>}
   {tab==='books'&&books&&<KonoBooks input={books}/>}
   {tab==='arcade'&&<section className="town-arcade" aria-label="Arcade">
    <BreakGames startedAt={0} arcade rounds={{left:roundsLeft,of:COIN_ROUNDS}} sound={sound} onBlastCoins={onBlastCoins} coins={{balance,onBuy}} teeter={teeter} onScore={(game,score)=>{const n=onGame(game,score);if(n){playSfx('coin',sound);coinBurst(document.querySelector('.town-purse'))}return n?'+'+coinText(n)+'! '+COIN_ICON:null}}/>
   </section>}
  </div>
 </Modal>
}

