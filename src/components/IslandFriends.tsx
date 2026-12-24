import {useCallback,useEffect,useMemo,useState} from 'react'
import './island-friends.css'
import {hear,tell} from '../game/islandBus'
import {gameSound} from '../konoSounds'
import {haptic} from '../game/haptics'
import type {CareEvent} from '../store/konoCare'
import {CHATS,FOUND_YOU,favorEvent,favorFor,keepsakeFor,residents,thanksLine,type Favor} from '../store/islandFriends'
import {findSrc,foundCounts} from '../store/konoFinds'
import {friendSrc} from '../store/konoFriends'
import {surpriseEvent,surpriseEventId,surpriseText,surpriseToday} from '../store/konoCoins'

/** Who's on the island today, over its top corner: a face for each friend (with a "!" when they'd like a favor;
 * tapping the face is the same as tapping them on the island), today's parcel, and how the favor is going, with
 * KONO to help. The friends themselves live in the game (systems/FriendsSystem). */
export default function IslandFriends({who,today,log,visitor,night,sound,onEvent,onNews}:{
 who:string;today:string;log:CareEvent[];visitor:string|null;night:boolean;sound:boolean
 onEvent:(e:CareEvent)=>void;onNews:(line:string,icon?:string)=>void
}){
 const friends=useMemo(()=>residents(log,today,visitor),[log,today,visitor])
 const [favor,setFavor]=useState<Favor|null>(null),[got,setGot]=useState(0),[heard,setHeard]=useState('')
 const surprise=surpriseToday(who,today),parcel=!!surprise&&!night&&!log.some(e=>e.id===surpriseEventId(today))
 const asking=(id:string)=>!!favorFor(friends,id,log,today)
 useEffect(()=>{tell('friends',friends.map(f=>({id:f.id,name:f.name.split(' ')[0],asks:!!favorFor(friends,f.id,log,today)})))},[friends,log,today])
 useEffect(()=>{tell('away',night)},[night])
 useEffect(()=>{tell('parcel',parcel)},[parcel])
 useEffect(()=>{tell('favor',favor?{friend:favor.friend.id,kind:favor.kind,thing:favor.thing,n:favor.n}:null)},[favor])
 useEffect(()=>()=>{tell('favor',null);tell('parcel',false);tell('friends',[])},[])

 const visit=useCallback((id:string)=>{
  const f=friends.find(x=>x.id===id);if(!f||night)return
  const ask=favor?null:favorFor(friends,id,log,today),line=ask?ask.ask:favor?.friend.id===id?'You’re doing great!':CHATS[Math.floor(Math.random()*CHATS.length)]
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
  onEvent(favorEvent(f.id,keep,today,new Date()));onNews(thanksLine(f,keep,!found.has(keep.id)),findSrc(keep.id))
  setFavor(null);tell('say',{friend:f.id,text:'Thank you! This is for you.'})
 },[favor,log,onEvent,onNews,sound,today])
 useEffect(()=>hear('tapFriend',visit),[visit])
 useEffect(()=>hear('tapParcel',open),[open])
 useEffect(()=>hear('got',count),[count])

 if(night)return null
 return <div className="isl-friends">
  <ul aria-label="On the island today">
   {parcel&&<li><button type="button" className="isl-face is-parcel" aria-label="Open the parcel" title="A parcel!" onClick={open}><span aria-hidden="true">🎁</span></button></li>}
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
 </div>
}
