import {useCallback,useEffect,useRef,useState,type PointerEvent as ReactPointerEvent,type ReactNode} from 'react'
import {createPortal} from 'react-dom'
import FriendThanks from '../FriendThanks'
import IslandPhoto from '../IslandPhoto'
import {ambience} from '../isles/islesSound'
import {haptic} from '../../game/haptics'
import {gameSound} from '../../konoSounds'
import {FOUND_YOU,favorEvent,favorFor,keepsakeFor,residents,type Favor} from '../../store/islandFriends'
import {foundCounts,type Find} from '../../store/konoFinds'
import type {Friend} from '../../store/konoFriends'
import {favorsFor,VOICES} from '../../store/friendStories'
import type {LookId} from '../../store/konoLooks'
import type {CareEvent,HouseItem} from '../../store/konoCare'
import {christmasTime,clampSpot,FURNITURE,SIZES} from '../../store/konoFurniture'
import {uid} from '../../store/model'
import Decorator from './Decorator'
import {BagPic,BugPic,DishPic,FishPic,ItemPic,RelicPic,WildPic} from './drawings'
import ChimeGame from './ChimeGame'
import {GuessGame,RopeGame} from './PlayGames'
import {useIsle,type SendIsle} from './useIsle'
import type {Isle} from '../../store/isle'
import {GiftDrawer,BagDrawer,BuildDrawer,CookDrawer,SeedDrawer} from './IslandPanels'
import {biteOf,build,cook,cropOf,digUp,doneToday,gather,gatheredFrom,letterFor,meet,note,pick as pickCrop,plant,plotState,take,unbuild,water,wish,CROPS,hello,WILD,aItem,balloonFor,bottleFor,dayOn,nextDay,DERBY_PRIZE,DERBY_SECONDS,ROPE_PRIZE,openPost,receive,score,isFlower,playTune,TUNE_PRIZE,mixAt,sprinkle,wildHere,itemName,type WildId,glimmers,glimpse,GLIMMERS,RUN_PRIZE,FETCH,helpTraveller,SNEAK_PRIZE,travellerFor,befriend,heartsOf,collect,stampsReady,islandLevel,LEVELS,BUILDS,pickStar,starsPicked,STUDY_STARS} from '../../store/islandLife'
import {RUN_MS,SNEAK_MS} from './play'
import Loading from './Loading'
import type {RoomLook} from './room'
import {World,type LifeEvent,type Moment,type Phase} from './world'
import './world3d.css'

const KEYS:Record<string,'up'|'down'|'left'|'right'>={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',w:'up',s:'down',a:'left',d:'right',W:'up',S:'down',A:'left',D:'right'}
const seasonAt=(month:number)=>month===11||month<=1?'winter':month<=4?'spring':month<=7?'summer':'autumn'
const PLURAL:Record<string,string>={apple:'apples',peach:'peaches',shell:'shells',fish:'fish'}

/** What's in the pocket, drawn in the island's brown ink. */
const DRAWN:Record<string,ReactNode>={
 apple:<><path d="M12 8c-4-3-9 0-8 6 .7 4.500 3.500 7 5.500 7 1 0 1.500-.5 2.500-.5s1.500.5 2.500.5c2 0 4.800-2.500 5.500-7 1-6-4-9-8-6z" fill="#e2574c"/><path d="M12 8c0-2 .5-3.500 2-5" fill="none"/><path d="M13.500 5.500c1-2 3-2.500 5-2-.5 2-2.500 3-5 2z" fill="#8fb551"/></>,
 peach:<><path d="M12 7.500C6.500 5 3 9.500 4.200 14.500 5.200 18.500 9 21 12 21s6.800-2.500 7.800-6.500C21 9.500 17.500 5 12 7.500z" fill="#f7a57c"/><path d="M12 7.500c-1.800 3.500-1.500 7.500.5 10" fill="none"/><path d="M12 7c.5-3 3-4 6-3.500C17.500 6.500 15 8 12 7z" fill="#8fb551"/></>,
 shell:<><path d="M12 20 4 12.500C3 8 7 4 12 4s9 4 8 8.500z" fill="#ffc6d0"/><path d="M12 20V4.500M12 20 7.500 6M12 20l4.500-14M9.500 20.500h5" fill="none"/></>,
 fish:<><path d="M3 12c3-5.500 9.500-6.500 14-1l4-3.500v9L17 13c-4.500 5.500-11 4.500-14-1z" fill="#7fb0e0"/><circle cx="7.500" cy="11.300" r="1" fill="#7a4130" stroke="none"/><path d="M11.500 9c1 2 1 4 0 6" fill="none"/></>,
}
const Drawn=({kind}:{kind:string})=><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" stroke="#7a4130" strokeWidth="1.700" strokeLinejoin="round" strokeLinecap="round">{DRAWN[kind]}</svg>
/** On someone else's island everything there is to gather has been left for them. */
const HANDS_OFF=new Set(['letter','bottle','balloon',...Array.from({length:30},(_,i)=>['tree-'+i,'rock-'+i,'dig-'+i]).flat(),...WILD.map(w=>'wild-'+w.id)])
const SOUND:Record<Moment,Parameters<typeof gameSound>[0]>={pick:'score',shake:'place',cast:'place',bite:'coin',catch:'win',miss:'nope',gift:'start',kick:'place',thud:'nope',pat:'score'}

/** KONO's island in 3D (KONO › 3D island): walk KONO round a storybook version of the island with the stick or
 * the arrow keys. The friends who are out today are the same ones as on the KONO page, with the same favors
 * (store/islandFriends): doing one here saves the same keepsake. There's fruit to shake down, shells on the
 * beach and fish off the jetty, just for the visit. Fills the screen; Escape or Close goes back. Loaded (with
 * three.js) only when it's opened. */
export default function World3D({close,log,today,visitor,paint,now,phase,outfit,sound,onEvent,onSail,finishedToday=0,house:savedHouse,owned,room,rooms,onRoom,onHouse,onShop,plan,finished,isle,onIsle,family,onVisit,guest}:{
 close:()=>void;log:CareEvent[];today:string;visitor:string|null;paint:LookId|null;now:Date;phase:Phase;outfit:string|null;sound:boolean;onEvent:(e:CareEvent)=>void
 /** Off to the Lantern Isles in the boat */
 onSail:()=>void
 /** KONO's house: what stands where, the furniture owned, and the style it's in (the same as the flat house's) */
 house:HouseItem[];owned:Map<string,number>;room:string;rooms:string[]
 onRoom:(id:string)=>void;onHouse:(items:HouseItem[])=>void;onShop:()=>void
 /** Whose island this is, and how many things they've ever finished (crops grow with it) */
 plan:string;finished:number;/** How many of those were today: each grows a star on the study tree */finishedToday?:number
 /** The island as the account has it, and sending it there */
 isle:Isle|undefined;onIsle:SendIsle
 /** The others in the family plan, whose islands KONO can go and see */
 family:{id:string;name:string}[];onVisit:(id:string|null)=>void
 /** On a visit: whose island this is, their KONO, what you could leave them, and leaving it */
 guest?:{name:string;look:string|null;outfit:string|null;mine:Record<string,number>;onLeave:(item:string)=>void}
}){
 const ref=useRef<HTMLDialogElement>(null),canvas=useRef<HTMLCanvasElement>(null),world=useRef<World|null>(null),stick=useRef<HTMLDivElement>(null)
 const [near,setNear]=useState<{label:string;ready:boolean}|null>(null),[say,setSay]=useState<{who:string;line:string;pic?:ReactNode}|null>(null),[knob,setKnob]=useState({x:0,y:0}),[pocket,setPocket]=useState<Record<string,number>>({})
 const [failed,setFailed]=useState(()=>{try{const c=document.createElement('canvas');return !(c.getContext('webgl2')||c.getContext('webgl'))}catch{return true}})
 const [ready,setReady]=useState(false),[photo,setPhoto]=useState<HTMLElement|null>(null)
 // Who's about is settled when the visit starts, so nobody pops in or out half way through
 const [friends]=useState(()=>residents(log,today,visitor))
 const [favor,setFavor]=useState<Favor|null>(null),[got,setGot]=useState(0),[thanks,setThanks]=useState<{friend:Friend;keep:Find;fresh:boolean;count:number}|null>(null)
 const held=useRef(new Set<string>()),drag=useRef<number|null>(null),pinch=useRef(new Map<number,{x:number;y:number}>()),press=useRef<{id:number;x:number;y:number;at:number}|null>(null)
 const first=(f:Friend)=>f.name.split(' ')[0]

 // One of them brings a rope and the other a riddle, and they swap every day
 const gameOf=useCallback((f:Friend):'rope'|'guess'=>friends.indexOf(f)%2===Number(today.slice(-2))%2?'rope':'guess',[friends,today])
 const wantsPlay=useRef<(id:string)=>boolean>(()=>false),closer=useRef<(friend:string,how:'hi'|'gift'|'play'|'favor')=>void>(()=>undefined),startPlay=useRef<(f:Friend,game:'rope'|'guess')=>void>(()=>undefined)
 const talk=useCallback((id:string)=>{
  const f=friends.find(x=>x.id===id);if(!f)return
  const ask=favor||guest?null:favorFor(friends,id,log,today),chats=VOICES[id]?.chats??['Hello!']
  // With nothing to ask, a friend would like to play, once a day each
  if(!ask&&!favor&&!guest&&wantsPlay.current(id)){haptic('tap');gameSound('start',sound);setSay(null);startPlay.current(f,gameOf(f));return}
  haptic('tap');gameSound(ask?'start':'place',sound);closer.current(id,'hi')
  setSay({who:first(f),line:ask?ask.ask:favor?.friend.id===id?'You’re doing great!':chats[Math.floor(Math.random()*chats.length)]})
  if(ask){setGot(0);setFavor(ask)}
 },[favor,friends,gameOf,guest,log,sound,today])
 const count=useCallback((n:number)=>{
  if(!favor)return
  const f=favor.friend;setGot(n)
  if(n<favor.n){setSay(favor.kind==='seek'?{who:first(f),line:FOUND_YOU[(n-1)%FOUND_YOU.length]}:{who:'',line:n+' of '+favor.n+' '+favor.name+(favor.kind==='catch'?' caught.':' found.')});return}
  haptic('success');gameSound('big',sound)
  const found=foundCounts(log),keep=keepsakeFor(f.id,found,today)
  onEvent(favorEvent(f.id,keep,today,new Date()));closer.current(f.id,'favor');setFavor(null);setSay(null);world.current?.cheer(f.id)
  const next={friend:f,keep,fresh:!found.has(keep.id),count:favorsFor(log,f.id)+1}
  window.setTimeout(()=>setThanks(next),900)
 },[favor,log,onEvent,sound,today])
 const moment=useCallback((what:Moment)=>{gameSound(SOUND[what],sound);haptic(what==='bite'||what==='catch'?'success':'tap')},[sound])
 // ── KONO's house ──
 // Quick changes in a row each build on the one before, not on what has been saved so far: from the first
 // change on, this visit's own copy is the house, and every change saves all of it.
 const [edited,setEdited]=useState<HouseItem[]|null>(null),house=edited??savedHouse,newest=useRef(savedHouse)
 useEffect(()=>{newest.current=house},[house])
 const putHouse=useCallback((f:(now:HouseItem[])=>HouseItem[])=>{const next=f(newest.current);newest.current=next;setEdited(next);onHouse(next)},[onHouse])
 const [inside,setInside]=useState(false),[decorating,setDecorating]=useState(false),[picked,setPicked]=useState<string|null>(null)
 const style:RoomLook=room==='mint'?'mint':room==='christmas'||christmasTime(now)?'christmas':'classic'
 const moved=useCallback((id:string,x:number,y:number)=>{haptic('tap');gameSound('place',sound);putHouse(all=>all.map(h=>h.id===id?{...h,x,y}:h))},[putHouse,sound])
 const change=(f:(h:HouseItem)=>HouseItem|null)=>{gameSound('place',sound);putHouse(all=>all.flatMap(h=>{if(h.id!==picked)return [h];const next=f(h);return next?[next]:[]}))}
 const pick=(id:string|null)=>{setPicked(id);world.current?.room?.select(id)}
 const place=(item:string)=>{const f=FURNITURE.find(x=>x.id===item),id=uid('furn');haptic('tap');gameSound('place',sound);putHouse(all=>[...all,{id,item,...clampSpot(f,.5,f?.wall?.2:.7)}]);pick(id)}
 const decorate=(on:boolean)=>{setDecorating(on);setPicked(null);setSay(null);world.current?.room?.setDecorating(on)}
 const goOut=()=>{decorate(false);setInside(false)}
 // ── Life on the island (store/islandLife): garden, fish, bugs, digging, cooking, letters, building ──
 const {life,newest:newestLife,change:live3}=useIsle(plan,isle,onIsle,!!guest)
 const day=dayOn(now),dark=phase==='night'||phase==='evening',calm=typeof document!=='undefined'&&document.documentElement.dataset.motion==='reduced'
 const [hall,setHall]=useState(false),indoors=inside||hall,[playing,setPlaying]=useState<Friend|null>(null),[derby,setDerby]=useState<{cm:number;n:number}|null>(null),[left,setLeft]=useState(0),[run,setRun]=useState<{n:number;end:number;sneak?:boolean}|null>(null),[here,setHere]=useState({x:0,z:0})
 const [sheet,setSheet]=useState<'bag'|'seeds'|'cook'|'build'|'chimes'|'rope'|'guess'|'gift'|null>(null),[bed,setBed]=useState(0),[picked3,setPicked3]=useState<string|null>(null),[star,setStar]=useState(false)
 const night=phase==='night',winter=seasonAt(now.getMonth())==='winter'
 const views=life.plots.map(p=>{const v=plotState(p,finished,today);return p&&v?{...v,crop:p.crop}:null}),tell=(line:string,pic?:ReactNode)=>setSay({who:'',line,pic})
 const fishFor=useCallback((where:'sea'|'pond'|'deep')=>biteOf(where,night,winter,newestLife.current.fish,Math.random(),Math.random()),[newestLife,night,winter])
 const onLife=useCallback((e:LifeEvent)=>{
  const w=world.current,l=newestLife.current,ok=(kind:Parameters<typeof gameSound>[0]='score')=>{haptic('tap');gameSound(kind,sound)}
  if(e.kind==='plot'){
   const p=l.plots[e.i],s=plotState(p,finished,today)
   if(!p){setBed(e.i);setSheet('seeds');return}
   const c=cropOf(p)
   if(s?.ready){const mix=isFlower(c)?mixAt(l,e.i):null,fresh=mix&&!l.found['bloom:'+mix.id];live3(q=>pickCrop(q,e.i,finished,today));ok('big');w?.show('crop',mix?.id??p.crop)
    if(mix){if(fresh)haptic('success');setSay({who:'',line:fresh?'Look, a new color! These two made '+(/^[aeiou]/.test(mix.name)?'an ':'a ')+mix.name+'. You can plant it now.':'KONO picked '+c.gives+' '+c.many+', and '+(/^[aeiou]/.test(mix.name)?'an ':'a ')+mix.name+'!',pic:<ItemPic id={mix.id} size={50}/>});return}
    setSay({who:'',line:'KONO picked '+c.gives+' '+(c.gives===1?c.name:c.many)+'!',pic:<ItemPic id={p.crop} size={50}/>})}
   else{const next=plotState(live3(q=>water(q,e.i,finished,today)).plots[e.i],finished,today)!;ok('place');setSay({who:'',line:next.ready?'One good drink, and the '+c.many+' are ready to pick!':'The '+c.many+' had a good drink. '+(next.need-next.grown)+' more to go: water them tomorrow, or finish something in your planner.'})}
  }else if(e.kind==='gather'){const n=e.item==='wood'?2:1;live3(q=>gather(q,e.source,e.item,n,today));ok();setSay(s=>s&&/branch/.test(s.line)?s:{who:'',line:'+'+n+' '+e.item+'. You have '+(newestLife.current.basket[e.item]??0)+'.',pic:<ItemPic id={e.item} size={40}/>})
  }else if(e.kind==='dig'){const r=digUp(l,Math.random()),first=!l.found['relic:'+r.id];live3(q=>note(doneToday(q,'dig-'+e.i,today),'relic:'+r.id));ok('big');w?.show('relic',r.id);setSay({who:'',line:'KONO dug up a'+(/^[AO]/.test(r.name)?'n ':' ')+r.name.toLowerCase()+'! '+(first?r.says:'Another one for the shelf.'),pic:<RelicPic id={r.id}/>})
  }else if(e.kind==='bug'){const first=!l.found['bug:'+e.bug.id];live3(q=>note(q,'bug:'+e.bug.id));ok('win');w?.show('bug',e.bug.id);setSay({who:'',line:'Hello, '+e.bug.name+'! '+(first?e.bug.says:'Nice to see you again.')+' KONO let it go.',pic:<BugPic bug={e.bug}/>})
  }else if(e.kind==='met'){const was=l.fish[e.fish.id];live3(q=>meet(q,e.fish.id,e.cm));if(e.fish.where!=='deep')setDerby(d=>d&&{...d,cm:d.cm+e.cm,n:d.n+1});w?.show('fish',e.fish.id);setSay({who:'',line:(was?e.cm>was.best?'Your biggest '+e.fish.name+' yet':'It’s '+e.fish.name+' again':'You met '+e.fish.name)+', '+e.cm+' cm! '+(was?'':e.fish.says+' ')+'KONO let it go.',pic:<FishPic fish={e.fish}/>})
  }else if(e.kind==='bottle'){const g=bottleFor(today);live3(q=>receive(q,'bottle',g.item,g.n,today));ok('start');setSay({who:'A note in a bottle',line:g.text+' (+'+g.n+' '+itemName(g.item,g.n)+')',pic:<ItemPic id={g.item} size={46}/>})
  }else if(e.kind==='balloon'){const g=balloonFor(today);live3(q=>receive(q,'balloon',g.item,g.n,today));ok('win');setSay({who:'',line:'Got it! '+g.n+' '+itemName(g.item,g.n)+', all wrapped up. Goodbye, balloon!',pic:<ItemPic id={g.item} size={46}/>})
  }else if(e.kind==='letter'&&l.post?.length){const p=l.post,who=[...new Set(p.map(q=>q.from))].join(' and ');live3(openPost);ok('win');setSay({who,line:'A present was waiting in the mailbox: '+p.map(q=>q.n===1?aItem(q.item):q.n+' '+itemName(q.item,q.n)).join(', ')+'!',pic:<ItemPic id={p[0].item} size={50}/>})
  }else if(e.kind==='letter'){const from=friends[0],t=letterFor(today,from?.id??'');live3(q=>{const r=doneToday(q,'letter',today);return r===q?q:{...r,basket:{...r.basket,[t.item]:(r.basket[t.item]??0)+t.n}}});ok('start');setSay({who:from?first(from):'A friend',line:t.text+' (+'+t.n+' '+t.item+')'})
  }else if(e.kind==='cook'){if(guest)setSay({who:'',line:'KONO is a guest today, so somebody else is doing the washing up. Bliss.'});else setSheet('cook')}
  else if(e.kind==='moved'){ok('place');live3(q=>({...q,built:q.built.map(b=>b.id===e.id?{...b,x:e.x,z:e.z}:b)}))}
  else if(e.kind==='picked')setPicked3(e.id)
  else if(e.kind==='wild'){const was=l.found['wild:'+e.wild.id],next=live3(q=>hello(q,e.wild,finished,today)),g=e.wild.gives,wet=next.plots.filter((p,i)=>p!==l.plots[i]).length;haptic('success');gameSound('win',sound)
   setSay({who:e.wild.name,line:(was?'':e.wild.says+' ')+('item' in g?'It has something for you: '+g.n+' '+itemName(g.item,g.n)+'.':wet?'It watered '+wet+(wet===1?' bed':' beds')+' for you.':'It would water your garden, but nothing is thirsty.'),pic:<WildPic id={e.wild.id}/>})}
  else if(e.kind==='use'){
   if(e.item==='chimes'){haptic('tap');setSay(null);setSheet('chimes')}
   else if(e.item==='telescope')setSay({who:'',line:night?['There’s a star out there shaped like a radish.','KONO counted forty-one stars, then lost its place.','Someone far away is looking back. KONO waved.'][Math.floor(Math.random()*3)]:['A ship? No, a very determined duck.','You can see the Lantern Isles from here. Just.','KONO is looking through the wrong end again.'][Math.floor(Math.random()*3)]})
   else if(e.item==='well')setSay({who:'',line:['The well said “hello” back.','Drip. Drop. Drip. Very good advice.','KONO’s reflection waved first.'][Math.floor(Math.random()*3)]})
   else{ok('place');setSay(null)}
  }else if(e.kind==='glim'){const next=live3(q=>glimpse(q,e.i)),n=glimmers(next).length,five=n%5===0;haptic('success');gameSound(five?'big':'win',sound)
   setSay({who:'',line:n===GLIMMERS?'That’s every last glimmer on the island! They’ll follow KONO anywhere now.':five?n+' glimmers found! One is coming along with KONO, and left some stardust.':n===1?'A glimmer! There are '+GLIMMERS+' hiding on the island. Look high, low and behind things.':'A glimmer! '+n+' of '+GLIMMERS+' found.'})
  }else if(e.kind==='fetched'){haptic('success');gameSound('win',sound);const t=travellerFor(today)?.who;if(t)setSay({who:'',line:e.n<FETCH?e.n+' of '+FETCH+' '+t.thing+' found.':'That’s all '+FETCH+'! Take them back to '+t.name+'.'})
  }else if(e.kind==='gifted')closer.current(e.friend,'gift')
  else if(e.kind==='helped'){const t=travellerFor(today);if(!t)return;const was=newestLife.current,next=live3(q=>helpTraveller(q,today)),ok=next!==was;w?.settle(ok);if(ok){haptic('success');gameSound('big',sound);setSay({who:t.who.name,line:t.who.thanks,pic:<ItemPic id={t.who.gives.item} size={46}/>})}
   else{gameSound('place',sound);setSay({who:t.who.name,line:'Two '+t.want.many+', whenever you have them. I’m in no hurry. I’m never in a hurry.',pic:<ItemPic id={t.want.id} size={46}/>})}
  }else if(e.kind==='study'){const was=starsPicked(l,today),next=live3(q=>pickStar(q,finishedToday,today)),left=Math.min(STUDY_STARS,finishedToday)-was-1
   if(next!==l){haptic('success');gameSound(left?'win':'big',sound);setSay({who:'',line:left>0?'A star, for something you finished today! '+left+' more to pick.':was+1>=STUDY_STARS?'Every star the tree can grow in a day! What a day’s work.':'A star, for something you finished today! Finish something else and another will grow.',pic:<ItemPic id="stardust" size={46}/>})}
   else{gameSound('place',sound);setSay({who:'',line:finished?'The study tree has grown with everything you’ve finished: '+finished+' so far. '+(was>=STUDY_STARS?'New stars tomorrow!':'Finish something in your planner and a star will grow.'):'The study tree is only a sapling. Finish something in your planner and watch it grow.'})}
  }else if(e.kind==='snowman'){const had=gatheredFrom(l,today).has('snowman');if(e.perfect)live3(q=>receive(q,'snowman','stardust',2,today));haptic('success');gameSound(e.perfect?'big':'win',sound);setSay({who:e.perfect?'Snowman':'',line:e.perfect?'Oh, I’m PERFECT. Look at my proportions!'+(had?' Another masterpiece.':' Here, have some stardust, it was in my hat.'):'A snowman! It’s a little wobbly, and very pleased to be here. For a perfect one, make the head about two thirds as big as the body.'})
  }else if(e.kind==='sneak'){
   if(e.state==='go'){gameSound('start',sound);haptic('tap');setRun({n:0,end:performance.now()+SNEAK_MS,sneak:true});setLeft(SNEAK_MS/1000);setSay({who:'',line:'Shh! Take the buns without being seen. Keep out of the yellow light, or be a bush and stand very still.'})}
   else if(e.state==='on'){gameSound('score',sound);haptic('tap');setRun(r=>r&&{...r,n:e.n})}
   else{const best=e.n>(l.found.sneak??0),prize=e.n>=SNEAK_PRIZE&&!gatheredFrom(l,today).has('sneak');live3(q=>score(q,'sneak',e.n,SNEAK_PRIZE,today));setRun(null);gameSound('win',sound);haptic('success');w?.cheer('');setSay({who:'',line:'KONO got away with '+e.n+(e.n===1?' bun.':' buns.')+(best&&e.n?' That’s your best yet!':l.found.sneak?' Your best is '+l.found.sneak+'.':'')+(prize?' And some stardust, for style.':' Everyone shares them out.')})}
  }else if(e.kind==='run'){
   if(e.state==='go'){gameSound('start',sound);haptic('tap');setRun({n:0,end:performance.now()+RUN_MS});setLeft(RUN_MS/1000);setSay({who:'',line:'Go! Follow the arrow from sparkle to sparkle. Some want a hop.'})}
   else if(e.state==='on'){gameSound('score',sound);haptic('tap');setRun(r=>r&&{...r,n:e.n})}
   else{const best=e.n>(l.found.run??0),prize=e.n>=RUN_PRIZE&&!gatheredFrom(l,today).has('run');live3(q=>score(q,'run',e.n,RUN_PRIZE,today));setRun(null);gameSound('win',sound);haptic('success');w?.cheer('');setSay({who:'',line:'Time! '+e.n+(e.n===1?' sparkle':' sparkles')+'.'+(best&&e.n?' That’s your best yet!':l.found.run?' Your best is '+l.found.run+'.':'')+(prize?' Here’s some stardust for those quick feet.':'')})}
  }else live3(q=>take(q,e.item))
 },[finished,finishedToday,friends,guest,live3,newestLife,night,sound,today])
 useEffect(()=>{wantsPlay.current=id=>!gatheredFrom(newestLife.current,today).has('play-'+id);startPlay.current=(f,game)=>{setPlaying(f);setSheet(game)}},[newestLife,today])
 // Friends grow closer; a new heart is worth saying something about, once whatever they were saying is over
 useEffect(()=>{closer.current=(id,how)=>{if(guest)return;const f=friends.find(q=>q.id===id),was=heartsOf(newestLife.current,id),next=live3(q=>befriend(q,id,how,today)),n=heartsOf(next,id);if(!f||n<=was)return;window.setTimeout(()=>{haptic('success');gameSound('big',sound);world.current?.cheer(id);setSay({who:first(f),line:['','I was hoping you’d come by today. Here, I saved you some stardust.','I told everyone about you. Good things! Here, this is for you.','I keep a spot for you, you know. Right next to mine. And some stardust.','You’re my best friend. I practiced saying it. Here, I want you to have this.'][n-1]+' ('+n+' hearts!)',pic:<ItemPic id="stardust" size={46}/>})},how==='hi'?3600:2200)}},[friends,guest,live3,newestLife,sound,today])
 const readyStamps=stampsReady(life),lastReady=useRef(readyStamps)
 // A stamp earned while out and about: said once whatever else is being said is over
 useEffect(()=>{const more=readyStamps>lastReady.current;lastReady.current=readyStamps;if(!more||!ready||guest)return;const t=window.setTimeout(()=>{gameSound('coin',sound);setSay(s=>s??{who:'',line:'A new stamp is ready to collect! It’s in the bag, under Goals.'})},4600);return ()=>window.clearTimeout(t)},[guest,ready,readyStamps,sound])
 const onStamp=(id:string)=>{const was=islandLevel(life),next=live3(q=>collect(q,id)),now_=islandLevel(next);haptic('success');gameSound(now_>was?'big':'win',sound);if(now_>was){const b=BUILDS.find(q=>q.level===now_);world.current?.cheer('');tell('The island is now level '+now_+': '+LEVELS[now_-1]+'!'+(b?' You can build the '+b.name.toLowerCase()+' now.':''),<ItemPic id="stardust" size={46}/>)}}
 /** Playing with a friend is something for today's list, whoever wins; a good go earns a little something. */
 const played=(item:string|null)=>{const f=playing;if(!f)return;const had=gatheredFrom(newestLife.current,today).has('play-'+f.id);live3(q=>item&&!had?receive(q,'play-'+f.id,item,2,today):doneToday(q,'play-'+f.id,today));closer.current(f.id,'play');world.current?.cheer(f.id);haptic('success')}
 // The fishing afternoon: two minutes by the sand, however many fish that is
 const derbyOn=!!derby
 useEffect(()=>{if(!derbyOn)return;const end=performance.now()+DERBY_SECONDS*1000,t=window.setInterval(()=>{const s=Math.max(0,Math.ceil((end-performance.now())/1000));setLeft(s);if(!s)setDerby(null)},250);return ()=>window.clearInterval(t)},[derbyOn])
 const lastDerby=useRef(derby)
 useEffect(()=>{const was=lastDerby.current;lastDerby.current=derby;if(world.current)world.current.eager=!!derby;if(!was||derby)return;gameSound('win',sound);haptic('success');const l=newestLife.current,best=was.cm>(l.found.derby??0),prize=was.cm>=DERBY_PRIZE&&!gatheredFrom(l,today).has('derby');live3(q=>score(q,'derby',was.cm,DERBY_PRIZE,today));const t=window.setTimeout(()=>setSay({who:'',line:'Time! '+was.n+(was.n===1?' fish':' fish')+', '+was.cm+' cm nose to tail.'+(best&&was.cm?' That’s your best yet!':'')+(prize?' Some stardust for a fine afternoon.':''),pic:<ItemPic id="stardust" size={46}/>}),0);return ()=>window.clearTimeout(t)},[derby,live3,newestLife,sound,today])
 const runEnd=run?.end
 useEffect(()=>{if(!runEnd)return;const t=window.setInterval(()=>setLeft(Math.max(0,Math.ceil((runEnd-performance.now())/1000))),200);return ()=>window.clearInterval(t)},[runEnd])
 const startDerby=()=>{openSheet(null);setLeft(DERBY_SECONDS);setDerby({cm:0,n:0});world.current?.goTo('jetty');setSay({who:'',line:'Two minutes on the sand timer. The fish are biting: off you go!'})}
 const lifeKey=JSON.stringify([life.plots,life.built,life.gathered,life.day,life.basket,life.post,glimmers(life).length,finished,finishedToday,today])
 useEffect(()=>{world.current?.setLife({plots:views,done:guest?HANDS_OFF:(d=>{if(life.post?.length)d.delete('letter');return d})(gatheredFrom(life,today)),built:life.built,glims:glimmers(life),study:{ready:guest?0:Math.min(STUDY_STARS,finishedToday),picked:starsPicked(life,today)},gift:guest?null:CROPS.find(c=>life.basket[c.id])?.id??null,guest:!!guest})
  // eslint-disable-next-line react-hooks/exhaustive-deps -- lifeKey stands for all of it
 },[lifeKey,ready])
 // Sprinklers do their round when KONO arrives, and when one is put down or moved
 const sprinklers=life.built.filter(b=>b.item==='sprinkler').map(b=>b.x+','+b.z).join(';')
 useEffect(()=>{if(!ready||!sprinklers)return;const t=window.setTimeout(()=>live3(q=>sprinkle(q,finished,today)),600);return ()=>window.clearTimeout(t)},[finished,live3,ready,sprinklers,today])
 // Someone new has moved in
 const wild=wildHere(life.built,night).map(h=>h.wild),wildKey=wild.map(w=>w.id).join(','),known3=useRef<string|null>(null)
 useEffect(()=>{if(!ready)return;const had=known3.current;known3.current=wildKey;if(had===null)return;const now_=wildKey.split(',').filter(Boolean),came=now_.find(id=>!had.split(',').includes(id));if(!came)return;haptic('success');gameSound('win',sound);const t=window.setTimeout(()=>setSay({who:'',line:newestLife.current.found['wild:'+came]?'An old friend has come back to live here!':'Someone shy has moved in! Go and say hello.',pic:<WildPic id={came as WildId}/>}),350);return ()=>window.clearTimeout(t)},[newestLife,ready,sound,wildKey])
 const openSheet=(s:typeof sheet)=>{if(world.current)setHere(world.current.where);if(s){world.current?.stopRun();setRun(null)}setSheet(s);setSay(null);setPicked3(null);world.current?.setBuilding(s==='build')}
 const pick3=(id:string|null)=>{setPicked3(id);world.current?.pickBuild(id)}
 // While building, the arrow keys move what's picked
 const push3=useCallback((way:'up'|'down'|'left'|'right')=>{
  if(sheet!=='build'||!picked3)return false
  const at=world.current?.stepBuilt(picked3,way==='left'?-.3:way==='right'?.3:0,way==='up'?-.3:way==='down'?.3:0);if(at)live3(q=>({...q,built:q.built.map(b=>b.id===picked3?{...b,...at}:b)}))
  return true
 },[live3,picked3,sheet])
 // Now and then, after dark, a shooting star: a few seconds to make a wish
 useEffect(()=>{
  if(!night||!ready)return
  let gone=0;const t=window.setInterval(()=>{if(document.hidden||Math.random()<.35)return;setStar(true);window.clearTimeout(gone);gone=window.setTimeout(()=>setStar(false),6500)},24000)
  return ()=>{window.clearInterval(t);window.clearTimeout(gone)}
 },[night,ready])
 // While decorating, the arrow keys move the picked piece (and never KONO)
 const nudge=useCallback((way:'up'|'down'|'left'|'right')=>{
  if(!decorating)return false
  const [dx,dy]={left:[-.02,0],right:[.02,0],up:[0,-.02],down:[0,.02]}[way];if(picked)putHouse(all=>all.map(h=>h.id===picked?{...h,...clampSpot(FURNITURE.find(f=>f.id===h.item),h.x+dx,h.y+dy)}:h))
  return true
 },[decorating,picked,putHouse])
 // The world is built once; it always calls the newest of these
 const live=useRef({talk,count,moment,onSail,moved,nudge,push3,onLife,fishFor,busy:false})
 useEffect(()=>{live.current={talk,count,moment,onSail,moved,nudge,push3,onLife,fishFor,busy:!!thanks||!!photo};if(world.current)world.current.paused=!!photo},[photo,talk,count,moment,onSail,moved,nudge,push3,onLife,fishFor,thanks])
 useEffect(()=>{
  const w=world.current;if(!w)return
  if(!inside){if(w.room&&!hall)w.leave();return}
  w.enter({style,house,onNear:(label,ready)=>setNear(label?{label,ready}:null),onSay:(who,line)=>setSay({who,line}),onMoment:m=>live.current.moment(m),onLeave:()=>setInside(false),onPick:setPicked,onMove:(id,x,y)=>live.current.moved(id,x,y)})
  // The room is built when KONO goes in; what's in it follows below.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[inside])
 useEffect(()=>{
  const w=world.current;if(!w)return
  if(!hall){if(w.room&&!inside)w.leave();return}
  w.visitMuseum({life:newestLife.current,onNear:(label,ready)=>setNear(label?{label,ready}:null),onSay:(who,line)=>setSay({who,line}),onMoment:m=>live.current.moment(m),onLeave:()=>setHall(false)})
  // eslint-disable-next-line react-hooks/exhaustive-deps -- built when KONO goes in
 },[hall])
 useEffect(()=>{world.current?.room?.sync(house)},[house,inside])
 useEffect(()=>{world.current?.room?.setStyle(style)},[style])

 useEffect(()=>{
  const opener=document.activeElement as HTMLElement|null;ref.current?.showModal();canvas.current?.focus()
  // KONO's own motion setting, which follows the phone's unless it's been changed
  const html=document.documentElement.dataset,still=html.still!==undefined,calm=html.motion==='reduced'
  // One frame first, so the "drawing" card is up while the island is painted
  let soon=0
  const start=()=>{if(!failed)try{
   world.current=new World({canvas:canvas.current!,look:paint,phase,season:seasonAt(now.getMonth()),still,calm,friends:friends.map(f=>({id:f.id,name:first(f)})),
    onNear:(label,ready)=>setNear(label?{label,ready}:null),onSay:(who,line)=>setSay({who,line}),onTalk:id=>live.current.talk(id),onGot:n=>live.current.count(n),onPocket:setPocket,onSail:()=>live.current.onSail(),onHome:()=>setInside(true),finished,onMuseum:()=>setHall(true),day:day&&!guest?day.id:null,host:guest?{name:guest.name,look:guest.look,outfit:guest.outfit}:null,onHost:()=>setSay({who:guest!.name+'’s KONO',line:['You came! Sit anywhere. I sat everywhere this morning, it’s all good.','Welcome! Mind the bit of lawn that hops.','I was hoping it was you. I say that to everyone, but this time I meant it.'][Math.floor(Math.random()*3)]}),today,fishFor:w=>live.current.fishFor(w),onLife:e=>live.current.onLife(e),onReady:()=>setReady(true),outfit,onMoment:m=>live.current.moment(m)})
   if(import.meta.env.DEV)Object.assign(window,{__world3d:world.current})
  }catch{setFailed(true)}}
  soon=requestAnimationFrame(()=>{soon=requestAnimationFrame(start)})
  return ()=>{cancelAnimationFrame(soon);world.current?.dispose();world.current=null;opener?.focus()}
  // The world is built once for this visit.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[])
 useEffect(()=>{world.current?.setFavor(favor?{friend:favor.friend.id,kind:favor.kind,thing:favor.thing,n:favor.n}:null)},[favor])
 const asking=guest?'':friends.filter(f=>favorFor(friends,f.id,log,today)).map(f=>f.id).join()
 useEffect(()=>{world.current?.setAsks(favor?[]:asking.split(','))},[asking,favor,ready])
 // Waves (or wind over the snow), quietly, while the island is on screen
 useEffect(()=>{
  if(!sound||failed)return
  let stop:(()=>void)|null=null
  const play=()=>{if(document.hidden){stop?.();stop=null}else stop??=ambience(seasonAt(now.getMonth())==='winter'?'snow':'beach')}
  play();document.addEventListener('visibilitychange',play)
  return ()=>{document.removeEventListener('visibilitychange',play);stop?.()}
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the season doesn't change during a visit
 },[sound,failed])
 useEffect(()=>{if(!say)return;const t=window.setTimeout(()=>setSay(null),Math.max(4200,say.line.length*85));return ()=>window.clearTimeout(t)},[say])
 useEffect(()=>{
  const k=held.current
  const send=()=>{const x=(k.has('right')?1:0)-(k.has('left')?1:0),y=(k.has('down')?1:0)-(k.has('up')?1:0);if(drag.current===null){world.current?.setSteer(x,y);setKnob({x:x*.7,y:y*.7})}}
  const down=(e:KeyboardEvent)=>{
   if(e.metaKey||e.ctrlKey||e.altKey||live.current.busy)return
   if((e.key===' '||e.key==='e'||e.key==='E')&&!e.repeat){if(e.target instanceof HTMLButtonElement&&e.key===' ')return;e.preventDefault();world.current?.act();return}
   if((e.key==='f'||e.key==='F')&&!e.repeat){e.preventDefault();world.current?.dance();return}
   if(e.key==='+'||e.key==='='||e.key==='-'){e.preventDefault();world.current?.zoomBy(e.key==='-'?1.12:.89);return}
   const way=KEYS[e.key];if(!way)return
   if(live.current.nudge(way)||live.current.push3(way)){e.preventDefault();return}
   e.preventDefault();if(!k.has(way)){k.add(way);send()}
  }
  const up=(e:KeyboardEvent)=>{const way=KEYS[e.key];if(way&&k.delete(way))send()}
  const off=()=>{if(k.size){k.clear();send()}}
  window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',off)
  return ()=>{window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',off)}
 },[])
 const aim=(e:ReactPointerEvent)=>{
  const r=stick.current!.getBoundingClientRect(),rad=r.width/2
  let x=(e.clientX-(r.left+rad))/rad,y=(e.clientY-(r.top+rad))/rad;const len=Math.hypot(x,y);if(len>1){x/=len;y/=len}
  setKnob({x,y});world.current?.setSteer(x,y)
 }
 const letGo=()=>{drag.current=null;setKnob({x:0,y:0});world.current?.setSteer(0,0)}
 // Two fingers on the island bring it nearer or further
 const spread=(e:ReactPointerEvent)=>{
  const p=pinch.current;if(!p.has(e.pointerId))return
  const width=()=>{const [a,b]=[...p.values()];return b?Math.hypot(a.x-b.x,a.y-b.y):0},was=width();p.set(e.pointerId,{x:e.clientX,y:e.clientY})
  if(p.size===2&&was>20)world.current?.zoomBy(was/Math.max(20,width()))
 }
 const lift=(e:ReactPointerEvent)=>pinch.current.delete(e.pointerId)
 const share=(e:ReactPointerEvent):[number,number]=>{const r=e.currentTarget.getBoundingClientRect();return [(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height]}
 // A quick tap (not a pinch or a drag) sends KONO there
 const tapped=(e:ReactPointerEvent)=>{
  const p=press.current;press.current=null
  if(!p||p.id!==e.pointerId||e.timeStamp-p.at>500||Math.hypot(e.clientX-p.x,e.clientY-p.y)>14)return
  world.current?.tap(...share(e))
 }
 // Escape steps back: from decorating, then out of the house, then out of the 3D island
 const back=()=>sheet?openSheet(null):decorating?decorate(false):inside?goOut():hall?setHall(false):guest?onVisit(null):close()
 // With nothing in reach the button hops (unless everything's asked to keep still)
 const hops=!indoors&&document.documentElement.dataset.still===undefined
 const things=Object.entries(pocket)
 return <>{createPortal(<dialog ref={ref} className="world3d" aria-label="KONO’s island in 3D" onCancel={e=>{e.preventDefault();back()}} onClose={close}>
  <canvas ref={canvas} className="w3-canvas" tabIndex={-1} aria-label="KONO’s island. Tap where KONO should go, or walk with the arrow keys or the stick; press A or Space to do what the button says." role="img" onWheel={e=>world.current?.zoomBy(Math.exp(e.deltaY*.0012))}
   onPointerDown={e=>{if(decorating||sheet==='build'){const [u,v]=share(e);if(world.current?.grab(u,v))e.currentTarget.setPointerCapture(e.pointerId);return}pinch.current.set(e.pointerId,{x:e.clientX,y:e.clientY});press.current=pinch.current.size===1?{id:e.pointerId,x:e.clientX,y:e.clientY,at:e.timeStamp}:null}} onPointerMove={e=>{if(decorating||sheet==='build')world.current?.drag(...share(e));else spread(e)}} onPointerUp={e=>{if(decorating||sheet==='build')world.current?.drop();else{tapped(e);lift(e)}}} onPointerCancel={e=>{if(decorating||sheet==='build')world.current?.drop();lift(e)}} onPointerLeave={lift}/>
  {failed&&<p className="w3-failed">This device can’t show the 3D island. The island on the KONO page is still all yours.</p>}
  {!ready&&!failed&&<Loading look={paint} season={seasonAt(now.getMonth())}/>}
  {ready&&<div key={inside?'in':hall?'hall':'out'} className="w3-iris" aria-hidden="true"/>}
  <div className="w3-left">
  <button type="button" className="w3-close" onClick={()=>{setSay(null);if(inside)goOut();else if(hall)setHall(false);else if(guest)onVisit(null);else close()}}>{indoors?'← Outside':guest?'← Home':'✕ Close'}</button>
  {ready&&!failed&&<button type="button" className="w3-camera" aria-label="Take a photo" title="Take a photo" onClick={()=>{const c=world.current?.photo();if(!c)return;const box=document.createElement('div');box.append(c);gameSound('place',sound);setPhoto(box)}}>
   <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true" stroke="#7a4130" strokeWidth="2" strokeLinejoin="round"><path d="M3.500 8.500C3.500 7 4.500 6 6 6h2.500L10 3.500h6L17.500 6H20c1.500 0 2.500 1 2.500 2.500V18c0 1.500-1 2.500-2.500 2.500H6C4.500 20.500 3.500 19.500 3.500 18z" fill="#ffcb57"/><circle cx="13" cy="13" r="4.300" fill="#fff8e8"/><circle cx="13" cy="13" r="1.600" fill="#7a4130" stroke="none"/></svg>
  </button>}
  {ready&&!failed&&hops&&!run&&!sheet&&<button type="button" className="w3-camera" aria-label="Dance" title="Dance (F)" onClick={()=>world.current?.dance()}><svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true" stroke="#7a4130" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"><path d="M10 19V6l11-2.500v13" fill="none"/><ellipse cx="7" cy="19.500" rx="3.300" ry="2.600" fill="#ef7f6d"/><ellipse cx="18" cy="17" rx="3.300" ry="2.600" fill="#ef7f6d"/></svg></button>}
  </div>
  <div className="w3-top">
   {!indoors&&!sheet&&ready&&!failed&&!guest&&<button type="button" className="w3-decorate" aria-label={readyStamps?'Bag, '+readyStamps+(readyStamps===1?' stamp ready':' stamps ready'):'Bag'} onClick={()=>openSheet('bag')}><BagPic/>Bag{readyStamps>0&&<i className="w3-badge" aria-hidden="true">{readyStamps}</i>}</button>}
   {!indoors&&!sheet&&ready&&!failed&&guest&&<button type="button" className="w3-decorate" onClick={()=>openSheet('gift')}><BagPic/>Leave a gift</button>}
   {inside&&!decorating&&<button type="button" className="w3-decorate" onClick={()=>decorate(true)}><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" stroke="#7a4130" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round"><path d="M6 11V6.500C6 4.500 7.500 3 9.500 3h5C16.500 3 18 4.500 18 6.500V11" fill="#ffcb57"/><path d="M3 12.500a2 2 0 0 1 4 0V15h10v-2.500a2 2 0 0 1 4 0V19H3z" fill="#ef7f6d"/><path d="M5.500 19v2M18.500 19v2"/></svg>Decorate</button>}
   {!indoors&&things.length>0&&<p className="w3-pocket" role="img" aria-label={'In KONO’s pocket: '+things.map(([k,n])=>n+' '+(n===1?k:PLURAL[k])).join(', ')}>{things.map(([k,n])=><span key={k}><Drawn kind={k}/>{n}</span>)}</p>}
   {derby&&!indoors&&<div className="w3-favor w3-derby" role="timer" aria-label="Fishing afternoon"><span><b>{Math.floor(left/60)}:{String(left%60).padStart(2,'0')}</b><small>{derby.cm} cm, {derby.n} fish</small></span></div>}
   {run&&!indoors&&<div className="w3-favor w3-derby" role="timer" aria-label={run.sneak?'Bun sneak':'Sparkle run'}><span><b>{run.n}{run.sneak?(run.n===1?' bun':' buns'):''}</b><small>{left}s left</small></span></div>}
   {!indoors&&favor&&<div className="w3-favor" role="group" aria-label={first(favor.friend)+'’s favor'}>
    <p><b>{favor.kind==='seek'?'Find '+first(favor.friend):(favor.kind==='catch'?'Catch ':'Find ')+favor.name}</b><span className="w3-dots" role="img" aria-label={got+' of '+favor.n}>{Array.from({length:favor.n},(_,i)=><i key={i} className={i<got?'is-got':''}/>)}</span></p>
    <button type="button" aria-label="Not now" onClick={()=>{setFavor(null);setSay(null)}}>×</button>
   </div>}
  </div>
  {star&&!indoors&&!guest&&!sheet&&<><i className="w3-star" aria-hidden="true"/><button type="button" className="w3-wish" onClick={()=>{setStar(false);live3(wish);haptic('success');gameSound('win',sound);world.current?.cheer('');tell('You made a wish. A little stardust drifted down.',<ItemPic id="stardust" size={46}/>)}}>A shooting star! Make a wish</button></>}
  <div className="w3-say-spot" role="status">{say&&<p key={say.who+say.line} className="w3-say">{say.who&&<b>{say.who}</b>}{say.pic?<span className="w3-say-with">{say.pic}<span>{say.line}</span></span>:say.line}</p>}</div>
  {!indoors&&sheet==='seeds'&&<SeedDrawer life={life} bed={bed} close={()=>openSheet(null)} onPlant={id=>{const c=CROPS.find(q=>q.id===id)!;live3(q=>plant(q,bed,id,finished));gameSound('place',sound);openSheet(null);tell('KONO planted '+c.many+'. Give them some water!')}}/>}
  {!indoors&&sheet==='chimes'&&<ChimeGame best={life.found.tune??0} sound={sound} close={()=>openSheet(null)} onTune={n=>{const had=gatheredFrom(newestLife.current,today).has('tune');live3(q=>playTune(q,n,today));world.current?.cheer('');if(n===TUNE_PRIZE&&!had){haptic('success');tell('What a tune! A little stardust fell out of the sky.',<ItemPic id="stardust" size={46}/>)}}}/>}
  {!indoors&&sheet==='rope'&&playing&&<RopeGame friend={first(playing)} best={life.found.rope??0} sound={sound} calm={calm} close={()=>openSheet(null)} onJumps={n=>{live3(q=>score(q,'rope',n,ROPE_PRIZE,today));if(n)played(n>=5?'strawberry':null)}}/>}
  {!indoors&&sheet==='guess'&&playing&&<GuessGame who={playing.id} friend={first(playing)} sound={sound} calm={calm} close={()=>openSheet(null)} onDone={right=>played(right>=4?'blueberry':null)}/>}
  {!indoors&&sheet==='gift'&&guest&&<GiftDrawer to={guest.name} basket={guest.mine} close={()=>openSheet(null)} onGive={item=>{guest.onLeave(item);haptic('success');gameSound('win',sound);openSheet(null);tell('KONO left '+aItem(item)+' in '+guest.name+'’s mailbox. What a nice surprise that will be!',<ItemPic id={item} size={50}/>)}}/>}
  {day?.id==='lanterns'&&dark&&ready&&!indoors&&!sheet&&!guest&&<button type="button" className="w3-wish" onClick={()=>{world.current?.lantern();gameSound('win',sound);haptic('tap');const had=gatheredFrom(newestLife.current,today).has('lantern');if(!had)live3(q=>receive(q,'lantern','stardust',1,today));tell(had?'Up it goes, after the others.':'KONO let a lantern go, and thought of someone. A little stardust drifted down.')}}>Let a lantern go</button>}
  {!indoors&&sheet==='cook'&&<CookDrawer life={life} close={()=>openSheet(null)} onCook={d=>{live3(q=>cook(q,d));haptic('success');gameSound('big',sound);openSheet(null);for(const f of friends)world.current?.cheer(f.id);if(day?.id==='harvest')live3(q=>receive(q,'harvest','stardust',1,today));tell(d.name+' for everyone! '+d.says,<DishPic id={d.id}/>)}}/>}
  {!indoors&&sheet==='build'&&<BuildDrawer life={life} picked={picked3} close={()=>openSheet(null)} onPick={pick3} onBuild={b=>{const at=world.current?.freeSpot(b.r);if(!at){tell('There’s no room just here. Take KONO somewhere with more space.');return}const id=uid('isle');live3(q=>build(q,id,b.id,at.x,at.z));haptic('tap');gameSound('big',sound);pick3(id)}}
   onTurn={()=>{gameSound('place',sound);live3(q=>({...q,built:q.built.map(b=>b.id===picked3?{...b,turn:(b.turn+Math.PI/4)%(Math.PI*2)}:b)}))}} onDown={()=>{gameSound('place',sound);live3(q=>unbuild(q,picked3??''));pick3(null)}}/>}
  {!indoors&&sheet==='bag'&&<BagDrawer life={life} finished={finished} finishedToday={finishedToday} today={today} wild={wild.filter(w=>!gatheredFrom(life,today).has('wild-'+w.id)).map(w=>w.name)} favors={asking?asking.split(',').length:0} winter={winter} day={day} next={nextDay(now)} dark={dark} at={here} onSpot={p=>{openSheet(null);world.current?.goSpot(p)}} onRun={()=>{openSheet(null);world.current?.startRun()}} onSneak={friends.length?()=>{openSheet(null);world.current?.startSneak()}:null} pals={friends.map(f=>({id:f.id,name:first(f)}))} onCollect={onStamp} play={friends.filter(f=>!gatheredFrom(life,today).has('play-'+f.id)&&!favorFor(friends,f.id,log,today)).map(first)} family={family} onVisit={id=>onVisit(id)} onDerby={startDerby} onPlay={name=>{const f=friends.find(q=>first(q)===name);if(f){setPlaying(f);setSheet(gameOf(f))}}} close={()=>openSheet(null)} onBuild={()=>openSheet('build')} onGo={p=>{openSheet(null);world.current?.goTo(p)}}/>}
  {decorating&&<Decorator house={house} owned={owned} picked={picked} phase={phase} rooms={rooms} room={room} onRoom={onRoom} onPick={pick} onPlace={place} onShop={onShop} onDone={()=>decorate(false)}
   onSize={step=>change(h=>{const i=SIZES.indexOf(h.size??1);return {...h,size:SIZES[Math.min(SIZES.length-1,Math.max(0,(i<0?2:i)+step))]}})} onTurn={()=>change(h=>({...h,flip:!h.flip}))} onAway={()=>{change(()=>null);pick(null)}}/>}
  {!failed&&ready&&!decorating&&!sheet&&<><div ref={stick} className="w3-stick" aria-hidden="true"
   onPointerDown={e=>{drag.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);aim(e)}}
   onPointerMove={e=>{if(drag.current===e.pointerId)aim(e)}}
   onPointerUp={letGo} onPointerCancel={letGo} onLostPointerCapture={()=>{if(drag.current!==null)letGo()}}>
   <span className="w3-knob" style={{transform:`translate(${knob.x*34}px,${knob.y*34}px)`}}/>
  </div>
  <button type="button" className="w3-act" disabled={near?!near.ready:!hops} onClick={()=>world.current?.act()} aria-label={near?.label??(hops?'Hop':'Nothing in reach')}>
   <span>{near?.label??(hops?'Hop':asking&&!favor&&!indoors&&!guest?'Find a friend with a !':'Tap to walk')}</span><span className="w3-act-key" aria-hidden="true">A</span>
  </button></>}
 </dialog>,document.body)}
 {photo&&createPortal(<IslandPhoto stage={photo} close={()=>setPhoto(null)}/>,document.body)}
 {thanks&&createPortal(<FriendThanks {...thanks} close={()=>setThanks(null)}/>,document.body)}</>
}
