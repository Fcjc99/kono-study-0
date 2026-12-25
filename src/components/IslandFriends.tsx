import {useCallback,useEffect,useMemo,useState} from 'react'
import './island-friends.css'
import {hear,tell} from '../game/islandBus'
import {gameSound} from '../konoSounds'
import {haptic} from '../game/haptics'
import type {CareEvent} from '../store/konoCare'
import Modal from './Modal'
import {chapter,favorsFor,HEARTS,OLD_FRIENDS,VOICES} from '../store/friendStories'
import {FOUND_YOU,favorEvent,favorFor,keepsakeFor,residents,thanksLine,type Favor} from '../store/islandFriends'
import {findSrc,foundCounts,type Find} from '../store/konoFinds'
import {friendSrc,type Friend} from '../store/konoFriends'
import {progress} from '../store/lanternIsles'
import {surpriseEvent,surpriseEventId,surpriseText,surpriseToday} from '../store/konoCoins'

/** Who's on the island today, over its top corner: a face for each friend (with a "!" when they'd like a favor;
 * tapping the face is the same as tapping them on the island), today's parcel, and how the favor is going, with
 * KONO to help. The friends themselves live in the game (systems/FriendsSystem). */
export default function IslandFriends({who,today,log,visitor,night,sound,onEvent,onNews,onSail}:{
 who:string;today:string;log:CareEvent[];visitor:string|null;night:boolean;sound:boolean
 onEvent:(e:CareEvent)=>void;onNews:(line:string,icon?:string)=>void
 /** The boat in the cove was tapped (components/isles). */
 onSail:()=>void
}){
 const friends=useMemo(()=>residents(log,today,visitor),[log,today,visitor])
 const [favor,setFavor]=useState<Favor|null>(null),[got,setGot]=useState(0),[heard,setHeard]=useState(''),[thanks,setThanks]=useState<{friend:Friend;keep:Find;fresh:boolean;count:number}|null>(null)
 const surprise=surpriseToday(who,today),parcel=!!surprise&&!night&&!log.some(e=>e.id===surpriseEventId(today))
 const asking=(id:string)=>!!favorFor(friends,id,log,today)
 useEffect(()=>{tell('friends',friends.map(f=>({id:f.id,name:f.name.split(' ')[0],asks:!!favorFor(friends,f.id,log,today),chats:VOICES[f.id]?.chats??[]})))},[friends,log,today])
 useEffect(()=>{tell('away',night)},[night])
 useEffect(()=>{const p=progress(log);tell('lit',p.arrived.size?[...p.lit]:['new'])},[log])
 useEffect(()=>hear('sail',onSail),[onSail])
 useEffect(()=>{tell('parcel',parcel)},[parcel])
 useEffect(()=>{tell('favor',favor?{friend:favor.friend.id,kind:favor.kind,thing:favor.thing,n:favor.n}:null)},[favor])
 useEffect(()=>()=>{tell('favor',null);tell('parcel',false);tell('friends',[])},[])

 const visit=useCallback((id:string)=>{
  const f=friends.find(x=>x.id===id);if(!f||night)return
  const ask=favor?null:favorFor(friends,id,log,today),chats=VOICES[id].chats,line=ask?ask.ask:favor?.friend.id===id?'You’re doing great!':chats[Math.floor(Math.random()*chats.length)]
  haptic('tap');gameSound(ask?'start':'place',sound)
  setHeard(f.name.split(' ')[0]+': '+line)
  if(ask){setGot(0);setFavor(ask)}
  // Hide-and-seek starts at once, so the friend says so before it runs off.
  tell('say',{friend:id,text:line})
 },[favor,friends,log,night,sound,today])
 const open=useCallback(()=>{
  if(!surprise||!parcel)return
  haptic('success');gameSound('coin',sound)
  onEvent(surpriseEvent(today,surprise,new Date()));onNews(surprise.emoji+' '+surpriseText(surprise))
 },[onEvent,onNews,parcel,sound,surprise,today])
 const count=useCallback((n:number)=>{
  if(!favor)return
  setGot(n)
  const f=favor.friend
  if(n<favor.n){haptic('tap');gameSound('score',sound,n);if(favor.kind==='seek')setHeard(f.name.split(' ')[0]+': '+FOUND_YOU[(n-1)%FOUND_YOU.length]);return}
  haptic('success');gameSound('big',sound)
  const found=foundCounts(log),keep=keepsakeFor(f.id,found,today)
  onEvent(favorEvent(f.id,keep,today,new Date()));setFavor(null);setHeard('')
  setThanks({friend:f,keep,fresh:!found.has(keep.id),count:favorsFor(log,f.id)+1})
 },[favor,log,onEvent,sound,today])
 useEffect(()=>hear('tapFriend',visit),[visit])
 useEffect(()=>hear('tapParcel',open),[open])
 useEffect(()=>hear('got',count),[count])

 const card=thanks&&<Thanks {...thanks} close={()=>{setThanks(null);onNews(thanksLine(thanks.friend,thanks.keep,thanks.fresh),findSrc(thanks.keep.id))}}/>
 if(night)return card
 return <>{card}<div className="isl-friends">
  <ul aria-label="On the island today">
   {parcel&&<li><button type="button" className="isl-face is-parcel" aria-label="Open the parcel" title="A parcel!" onClick={open}><img src="/garden/strip/parcel.webp" alt=""/></button></li>}
   {friends.map(f=>{const asks=!favor&&asking(f.id);return <li key={f.id}><button type="button" className={'isl-face'+(asks?' asks':'')+(favor?.friend.id===f.id?' is-on':'')} aria-label={f.name+(asks?', needs a hand':'')} title={f.name} onClick={()=>visit(f.id)}><img src={friendSrc(f.id)} alt=""/>{asks&&<i aria-hidden="true">!</i>}</button></li>})}
  </ul>
  {favor&&<div className="isl-favor" role="group" aria-label={favor.friend.name.split(' ')[0]+'’s favor'}>
   <p><b>{favor.kind==='seek'?'Find '+favor.friend.name.split(' ')[0]:(favor.kind==='catch'?'Catch ':'Find ')+favor.name}</b> <span>{got}/{favor.n}</span></p>
   <button type="button" onClick={()=>{gameSound('place',sound);tell('help',null)}}>KONO, help!</button>
   <button type="button" className="isl-stop" aria-label="Not now" onClick={()=>{setFavor(null);setHeard('')}}>×</button>
  </div>}
  {/* Said only in the phone's strip, where there's room. */}
  {!favor&&<p className="isl-idle">{friends.some(f=>asking(f.id))?'Tap a friend with a ! to help out.':'All helped out today. Thank you!'}</p>}
  <p className="isl-heard" role="status">{heard}</p>
 </div></>
}

/** A friend's thank-you: the keepsake, the next part of their story, and the friendship so far. */
function Thanks({friend,keep,fresh,count,close}:{friend:Friend;keep:Find;fresh:boolean;count:number;close:()=>void}){
 const name=friend.name.split(' ')[0],part=chapter(friend.id,count),of=VOICES[friend.id].story.length,hearts=Math.min(HEARTS,count)
 return <Modal title={name+' says thank you'} close={close} className="isl-thanks">
  <div className="isl-thanks-top"><img src={friendSrc(friend.id)} alt=""/><div>
   <p className="isl-who"><b>{friend.name}</b>{VOICES[friend.id].who}</p>
   <p className="isl-hearts" role="img" aria-label={'Friendship: '+hearts+' of '+HEARTS+' hearts'}>{'♥'.repeat(hearts)}<span>{'♥'.repeat(HEARTS-hearts)}</span></p>
  </div></div>
  <blockquote><p>{part??OLD_FRIENDS[count%OLD_FRIENDS.length]}</p>{part&&<footer>{name}’s story, part {count} of {of}</footer>}</blockquote>
  <div className="isl-keep"><img src={findSrc(keep.id)} alt=""/><p><b>{keep.name}</b><span>{fresh?'A new keepsake! It’s in Decorate › Finds.':'Another one for the collection.'}</span></p></div>
  <button type="button" className="primary" onClick={close}>{part&&count<of?'Tell me more next time':'Thank you, '+name}</button>
 </Modal>
}
