import {Fragment,useState,type ReactNode} from 'react'
import {BUGS,BUILDS,canBuild,canCook,CROPS,DIGS,canPlant,DISHES,FISH,gatheredFrom,isFlower,VEG,WILD,itemName,plotState,RELICS,type Buildable,type Built,type CropId,type Dish,type IslandLife,type IslandDay,glimmers,GLIMMERS,TRAVELLERS,travellerFor,stampsReady,islandLevel,starsPicked,STUDY_STARS} from '../../store/islandLife'
import Goals from './Goals'
import IslandMap from './IslandMap'
import {BugPic,BuildPic,WildPic,DishPic,FishPic,ItemPic,JobPic,RelicPic,TravellerPic} from './drawings'
import type {Place} from './world'

/** The drawers for life on the 3D island: the bag (what to do today, the basket, the journal), choosing seeds,
 * cooking, and building. */
function Drawer({label,title,close,children,done='Close'}:{label:string;title:ReactNode;close:()=>void;children:ReactNode;done?:string}){
 return <section className="w3-drawer" aria-label={label}><div className="w3-drawer-top"><p className="w3-drawer-title">{title}</p><button type="button" className="w3-done" onClick={close}>{done}</button></div>{children}</section>
}
/** A good day's shaking: there are far more trees than anyone needs to */
const TREES=6
const BASICS=['wood','stone','stardust']
const Need=({n,of,id}:{n:number;of:number;id:string})=><span className={'w3-need'+(of<n?' is-short':'')}><ItemPic id={id} size={22}/>{n}</span>

export function SeedDrawer({life,bed,onPlant,close}:{life:IslandLife;bed:number;onPlant:(id:CropId)=>void;close:()=>void}){
 const flowers=bed>=VEG,left=CROPS.filter(c=>c.from&&!canPlant(life,VEG,c)).length
 return <Drawer label="Choose what to plant" title={flowers?'Which puffbell?':'What shall we plant?'} close={close} done="Not now"><ul className="w3-strip">{CROPS.filter(c=>canPlant(life,bed,c)).map(c=><li key={c.id}><button type="button" className="w3-tall" aria-label={'Plant '+c.many+'. Ready after '+c.need+' waterings or finished tasks'} onClick={()=>onPlant(c.id)}><ItemPic id={c.id} size={50}/><small>{c.many[0].toUpperCase()+c.many.slice(1)}</small><em>{c.note}</em><span className="w3-dots" aria-hidden="true">{Array.from({length:c.need},(_,i)=><i key={i}/>)}</span></button></li>)}</ul>
  <p className="w3-hint">{flowers&&left?'Two colors side by side can make a new one. '+left+' still to find!':'Each dot is one watering (once a day) or one thing you finish in your planner.'}</p></Drawer>
}

export function CookDrawer({life,onCook,close}:{life:IslandLife;onCook:(d:Dish)=>void;close:()=>void}){
 return <Drawer label="Cook something" title="What’s cooking?" close={close} done="Not now"><ul className="w3-strip">{[...DISHES].sort((a,b)=>Number(canCook(life,b))-Number(canCook(life,a))).map(d=>{const can=canCook(life,d);return <li key={d.id}><button type="button" className="w3-tall" disabled={!can} onClick={()=>onCook(d)} aria-label={d.name+': '+Object.entries(d.uses).map(([k,n])=>n+' '+itemName(k,n)).join(', ')+(can?'':', not enough yet')}><DishPic id={d.id}/><small>{d.name}</small><span className="w3-needs">{Object.entries(d.uses).map(([k,n])=><Need key={k} id={k} n={n} of={life.basket[k]??0}/>)}</span></button></li>})}</ul></Drawer>
}

export function BuildDrawer({life,picked,onBuild,onPick,onTurn,onDown,close}:{life:IslandLife;picked:string|null;onBuild:(b:Buildable)=>void;onPick:(id:string|null)=>void;onTurn:()=>void;onDown:()=>void;close:()=>void}){
 const sel=life.built.find(b=>b.id===picked),name=(b:Built)=>BUILDS.find(q=>q.id===b.item)?.name??'Piece'
 return <Drawer label="Build on the island" close={close} done="Done" title={sel?<span className="w3-tools" role="group" aria-label={'Change the '+name(sel).toLowerCase()}><b>{name(sel)}</b><button type="button" onClick={onTurn}>Turn</button><button type="button" onClick={onDown}>Take down</button></span>:life.built.length?'Drag what you’ve built to move it.':'Pick something to build.'}>
  <ul className="w3-strip">{BUILDS.map(b=>{const can=canBuild(life,b),shut=(b.level??1)>islandLevel(life);return <li key={b.id}><button type="button" className="w3-tall" disabled={!can} onClick={()=>onBuild(b)} aria-label={'Build '+b.name.toLowerCase()+': '+[b.wood&&b.wood+' wood',b.stone&&b.stone+' stone',b.stardust&&b.stardust+' stardust'].filter(Boolean).join(', ')+(can?'':shut?', at island level '+b.level:', not enough yet')}><BuildPic id={b.id}/><small>{b.name}</small><span className="w3-needs">{shut&&<em>Level {b.level}</em>}{b.wood>0&&<Need id="wood" n={b.wood} of={life.basket.wood??0}/>}{b.stone>0&&<Need id="stone" n={b.stone} of={life.basket.stone??0}/>}{!!b.stardust&&<Need id="stardust" n={b.stardust} of={life.basket.stardust??0}/>}</span></button></li>})}
   {life.built.length>0&&<li className="w3-gap" aria-hidden="true"/>}{life.built.map(b=><li key={b.id}><button type="button" aria-pressed={b.id===picked} aria-label={name(b)+', on the island'} onClick={()=>onPick(b.id===picked?null:b.id)}><BuildPic id={b.item}/><small>{name(b)}</small></button></li>)}</ul>
  <p className="w3-hint">You have {life.basket.wood??0} wood and {life.basket.stone??0} stone. Shake trees and chip rocks for more. Taking something down gives it all back. Some things, built close together, bring a wild friend: KONO’s journal has clues.</p></Drawer>
}

type Tab='today'|'goals'|'map'|'basket'|'journal'
export function BagDrawer({life,finished,finishedToday,today,favors,wild,winter,day,next,dark,at:here,onSpot,onRun,onSneak,pals,onCollect,play,family,onVisit,onDerby,onPlay,onGo,onBuild,close}:{life:IslandLife;finished:number;finishedToday:number;today:string;favors:number;/** Wild friends about who haven't been said hello to today */wild:string[];winter:boolean;/** What's on today, and what's next */day:IslandDay|null;next:{day:IslandDay;inDays:number};dark:boolean;/** Where KONO is, and off to somewhere on the map */at:{x:number;z:number};onSpot:(p:{x:number;z:number})=>void;onRun:()=>void;pals:{id:string;name:string}[];onCollect:(stamp:string)=>void;/** Sneaking past friends, if there's anyone about to sneak past */onSneak:(()=>void)|null;/** Friends who'd like to play today */play:string[];family:{id:string;name:string}[];onVisit:(id:string)=>void;onDerby:()=>void;onPlay:(friend:string)=>void;onGo:(p:Place)=>void;onBuild:()=>void;close:()=>void}){
 const [tab,setTab]=useState<Tab>('today'),done=gatheredFrom(life,today),plots=life.plots.map(p=>plotState(p,finished,today)),count=(k:string)=>[...done].filter(d=>d.startsWith(k)).length
 const picked=starsPicked(life,today),stars=Math.max(0,Math.min(STUDY_STARS,finishedToday)-picked)
 const guest=travellerFor(today)
 const thirsty=plots.filter(p=>p?.thirsty).length,ready=plots.filter(p=>p?.ready).length,at:Place=(plots.findIndex(p=>ready?p?.ready:p?.thirsty))>=VEG?'flowers':'garden',empty=plots.filter(p=>!p).length,dug=count('dig-')
 const jobs:{pic:string;text:string;ok:boolean;go?:Place;play?:string}[]=[
  stars>0?{pic:'star',text:stars+(stars===1?' star is':' stars are')+' ready on the study tree',ok:false,go:'study'}:picked?{pic:'star',text:'Stars picked today: '+picked,ok:true}:{pic:'star',text:'Finish something in your planner to grow a star',ok:false},
  ready?{pic:'sunflower',text:ready+(ready===1?' bed is':' beds are')+' ready to pick',ok:false,go:at}:thirsty?{pic:'sunflower',text:thirsty+(thirsty===1?' bed wants':' beds want')+' water',ok:false,go:at}:empty===plots.length?{pic:'sunflower',text:'Plant something in the garden',ok:false,go:'garden'}:{pic:'sunflower',text:'The garden is happy',ok:true,go:'garden'},
  ...(life.post?.length?[{pic:'letter',text:'A present from '+[...new Set(life.post.map(p=>p.from))].join(' and ')+' is in the mailbox',ok:false,go:'mailbox' as Place}]:[]),
  {pic:'letter',text:done.has('letter')?'Letter read':'There’s a letter for you',ok:done.has('letter'),go:'mailbox'},
  {pic:'dig',text:'Dig where it sparkles: '+dug+' of '+DIGS,ok:dug>=DIGS,go:'dig'},
  {pic:'wood',text:'Shake trees for wood: '+Math.min(count('tree-'),TREES)+' of '+TREES,ok:count('tree-')>=TREES},
  {pic:'stone',text:'Chip rocks for stone: '+Math.min(count('rock-'),3)+' of 3',ok:count('rock-')>=3},
  ...(wild.length?[{pic:'heart',text:wild.length===1?wild[0]+' has something for you':wild.length+' wild friends have something for you',ok:false}]:[]),
  ...(guest?[{pic:'friend',text:done.has('guest')?guest.who.name+' says thank you':guest.who.name+' is passing through',ok:done.has('guest'),go:'traveller' as Place}]:[]),
  ...(winter?[{pic:'snow',text:done.has('snowman')?'A perfect snowman, made':'Roll two snowballs into a snowman',ok:done.has('snowman'),go:'snow' as Place}]:[]),
  {pic:'letter',text:done.has('bottle')?'Bottle opened':'A bottle has washed up on the beach',ok:done.has('bottle'),go:'bottle'},
  ...play.map(f=>({pic:'friend',text:f+' would like to play',ok:false,play:f})),
  {pic:'friend',text:favors?favors+(favors===1?' friend':' friends')+' could use a hand':'All your friends are helped out',ok:!favors},
 ]
 const things=Object.entries(life.basket).filter(([,n])=>n>0),met=(p:string,id:string)=>life.found[p+':'+id]??0
 const row=(title:string,have:number,of:number,list:ReactNode)=><section><h3>{title} <span>{have} of {of}</span></h3><ul>{list}</ul></section>
 const page=(key:string,known:boolean,pic:ReactNode,name:string,note:ReactNode)=><li key={key} className={known?'':'is-unmet'}>{pic}<b>{known?name:'Not met yet'}</b>{known&&<small>{note}</small>}</li>
 return <Drawer label="KONO’s bag" title="KONO’s bag" close={close}>
  <div className="w3-tabs" role="group" aria-label="In the bag">{([['today','Today'],['goals','Goals'],['map','Map'],['basket','Basket'],['journal','Journal']] as const).map(([id,label])=><button type="button" key={id} aria-pressed={tab===id} aria-label={id==='goals'&&stampsReady(life)?'Goals, '+stampsReady(life)+' ready to collect':label} onClick={()=>setTab(id)}>{label}{id==='goals'&&stampsReady(life)>0&&<i className="w3-badge" aria-hidden="true">{stampsReady(life)}</i>}</button>)}</div>
  <div className="w3-page" tabIndex={0} role="group" aria-label={{today:'Today',goals:'Goals',map:'Map',basket:'Basket',journal:'Journal'}[tab]}>
   {tab==='today'&&<>{day?<div className="w3-day"><p><b>Today: {day.name}</b>{day.says}</p>{day.id==='derby'&&<button type="button" className="w3-build-go" onClick={onDerby}>Start fishing</button>}{day.dark&&!dark&&<small>Come back after dark</small>}</div>:<p className="w3-hint">{'Coming up '+(next.inDays===1?'tomorrow':'in '+next.inDays+' days')+': '+next.day.name.toLowerCase().replace('new year','New Year')+'.'}</p>}<ul className="w3-jobs">{jobs.map(j=><li key={j.text} className={j.ok?'is-done':''}><JobPic id={j.pic}/><span>{j.text}</span>{j.ok&&<b>Done</b>}{j.go&&!j.ok&&<button type="button" onClick={()=>onGo(j.go!)} aria-label={'Go: '+j.text}>Go</button>}{j.play&&<button type="button" onClick={()=>onPlay(j.play!)} aria-label={'Play with '+j.play}>Play</button>}</li>)}</ul>
    <div className="w3-day"><p><b>Sparkle run</b>{life.found.run?'Your best is '+life.found.run+' in 45 seconds.':'How many sparkles can KONO catch in 45 seconds?'}</p><button type="button" className="w3-build-go" onClick={onRun}>Start running</button></div>
    {onSneak&&<div className="w3-day"><p><b>Bun sneak</b>{life.found.sneak?'Your best is '+life.found.sneak+(life.found.sneak===1?' bun.':' buns.'):'Take the buns while your friends look the other way. KONO makes a very good bush.'}</p><button type="button" className="w3-build-go" onClick={onSneak}>Start sneaking</button></div>}
    <div className="w3-places"><button type="button" className="w3-build-go" onClick={onBuild}>Build</button></div>
    {family.length>0&&<div className="w3-places" role="group" aria-label="Visit family">{family.map(f=><button type="button" key={f.id} onClick={()=>onVisit(f.id)}>Visit {f.name}</button>)}</div>}
    <p className="w3-hint">None of this has to be done. It’ll all keep until you’re back.</p></>}
   {tab==='goals'&&<Goals life={life} pals={pals} onCollect={onCollect}/>}
   {tab==='map'&&<>
    <p className="w3-glims"><b>{glimmers(life).length} of {GLIMMERS} glimmers found.</b> They hide all over the island. Every fifth one joins KONO.</p>
    <div className="w3-chart"><IslandMap at={here} winter={winter} onGo={onSpot}/>
    <div className="w3-places" role="group" aria-label="Take KONO to">{([['garden','Garden'],['flowers','Flower bed'],['jetty','Jetty'],['pond','Pond'],['picnic',winter?'Campfire':'Picnic'],['house','House'],['museum','Museum'],['oak','Oak swing'],['wood','Pine wood'],['orchard','Orchard'],['beach','Beach'],['lighthouse','Lighthouse']] as const).map(([p,n])=><button type="button" key={p} onClick={()=>onGo(p)}>{n}</button>)}</div></div>
   </>}
   {tab==='basket'&&(things.length?<ul className="w3-basket">{things.sort(([a],[b])=>BASICS.indexOf(b)-BASICS.indexOf(a)).map(([k,n])=><li key={k}><ItemPic id={k}/><b>{n}</b><small>{itemName(k,n)}</small></li>)}</ul>:<p className="w3-hint">Nothing in here yet. Shake a tree, chip a rock, or pick something you’ve grown.</p>)}
   {tab==='journal'&&<div className="w3-journal">
    {row('Wild friends',WILD.filter(w=>met('wild',w.id)).length,WILD.length,WILD.map(w=>{const known=met('wild',w.id)>0;return <li key={w.id} className={known?'':'is-unmet'}><WildPic id={w.id} dim={!known}/><b>{known?w.name:'Who’s this?'}</b><span className="w3-likes" role="img" aria-label={'Likes, close together: '+Object.entries(w.wants).map(([k,n])=>(n>1?n+' × ':'')+BUILDS.find(b=>b.id===k)!.name.toLowerCase()).join(', ')+(w.when?', after dark':'')}>{Object.entries(w.wants).flatMap(([k,n])=>Array.from({length:n},(_,i)=><BuildPic key={k+i} id={k} size={27}/>))}{w.when&&<em>at night</em>}</span>{known&&<small>{w.says}</small>}</li>}))}
    {row('Puffbells',CROPS.filter(c=>isFlower(c)&&met('bloom',c.id)).length,CROPS.filter(isFlower).length,CROPS.filter(isFlower).map(c=>page(c.id,met('bloom',c.id)>0,<ItemPic id={c.id} size={56} dim={!met('bloom',c.id)}/>,c.name[0].toUpperCase()+c.name.slice(1),c.note)))}
    {[{t:'Fish',l:FISH.filter(f=>f.where!=='deep')},{t:'From the deep',l:FISH.filter(f=>f.where==='deep')}].map(({t,l})=><Fragment key={t}>{row(t,l.filter(f=>life.fish[f.id]).length,l.length,l.map(f=>{const c=life.fish[f.id];return page(f.id,!!c,<FishPic fish={f} dim={!c}/>,f.name,c&&<>{f.says}<br/>Biggest: {c.best} cm</>)}))}</Fragment>)}
    {row('Travellers',TRAVELLERS.filter(t=>met('guest',t.id)).length,TRAVELLERS.length,TRAVELLERS.map(t=>page(t.id,met('guest',t.id)>0,<TravellerPic id={t.id} dim={!met('guest',t.id)}/>,t.name,t.about)))}
    {row('Bugs',BUGS.filter(b=>met('bug',b.id)).length,BUGS.length,BUGS.map(b=>page(b.id,met('bug',b.id)>0,<BugPic bug={b} dim={!met('bug',b.id)}/>,b.name,b.says)))}
    {row('Found in the ground',RELICS.filter(r=>met('relic',r.id)).length,RELICS.length,RELICS.map(r=>page(r.id,met('relic',r.id)>0,<RelicPic id={r.id} dim={!met('relic',r.id)}/>,r.name,r.says)))}
    {row('Cooked',DISHES.filter(d=>met('dish',d.id)).length,DISHES.length,DISHES.map(d=>page(d.id,met('dish',d.id)>0,<DishPic id={d.id} dim={!met('dish',d.id)}/>,d.name,d.says)))}
   </div>}
  </div>
 </Drawer>
}

/** On a visit: something from your own basket to leave in their mailbox. */
export function GiftDrawer({to,basket,onGive,close}:{to:string;basket:Record<string,number>;onGive:(item:string)=>void;close:()=>void}){
 const have=CROPS.filter(c=>(basket[c.id]??0)>0)
 return <Drawer label={'Leave a gift for '+to} title={have.length?'What would '+to+' like?':'A gift for '+to} close={close} done="Not now">{have.length?<ul className="w3-strip">{have.map(c=><li key={c.id}><button type="button" onClick={()=>onGive(c.id)} aria-label={'Leave one '+c.name+' (you have '+basket[c.id]+')'}><ItemPic id={c.id} size={50}/><small>{c.name[0].toUpperCase()+c.name.slice(1)}</small><em>You have {basket[c.id]}</em></button></li>)}</ul>:<p className="w3-hint">Your basket is empty just now. Grow something at home and bring it next time.</p>}</Drawer>
}
