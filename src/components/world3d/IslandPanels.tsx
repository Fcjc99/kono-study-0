import {useState,type ReactNode} from 'react'
import {BUGS,BUILDS,canBuild,canCook,CROPS,DIGS,DISHES,FISH,gatheredFrom,itemName,plotState,RELICS,type Buildable,type Built,type CropId,type Dish,type IslandLife} from '../../store/islandLife'
import {BugPic,BuildPic,DishPic,FishPic,ItemPic,JobPic,RelicPic} from './drawings'
import type {Place} from './world'

/** The drawers for life on the 3D island: the bag (what to do today, the basket, the journal), choosing seeds,
 * cooking, and building. */
function Drawer({label,title,close,children,done='Close'}:{label:string;title:ReactNode;close:()=>void;children:ReactNode;done?:string}){
 return <section className="w3-drawer" aria-label={label}><div className="w3-drawer-top"><p className="w3-drawer-title">{title}</p><button type="button" className="w3-done" onClick={close}>{done}</button></div>{children}</section>
}
const BASICS=['wood','stone','stardust']
const Need=({n,of,id}:{n:number;of:number;id:string})=><span className={'w3-need'+(of<n?' is-short':'')}><ItemPic id={id} size={22}/>{n}</span>

export function SeedDrawer({onPlant,close}:{onPlant:(id:CropId)=>void;close:()=>void}){
 return <Drawer label="Choose what to plant" title="What shall we plant?" close={close} done="Not now"><ul className="w3-strip">{CROPS.map(c=><li key={c.id}><button type="button" className="w3-tall" aria-label={'Plant '+c.many+'. Ready after '+c.need+' waterings or finished tasks'} onClick={()=>onPlant(c.id)}><ItemPic id={c.id} size={50}/><small>{c.many[0].toUpperCase()+c.many.slice(1)}</small><em>{c.note}</em><span className="w3-dots" aria-hidden="true">{Array.from({length:c.need},(_,i)=><i key={i}/>)}</span></button></li>)}</ul>
  <p className="w3-hint">Each dot is one watering (once a day) or one thing you finish in your planner.</p></Drawer>
}

export function CookDrawer({life,onCook,close}:{life:IslandLife;onCook:(d:Dish)=>void;close:()=>void}){
 return <Drawer label="Cook something" title="What’s cooking?" close={close} done="Not now"><ul className="w3-strip">{[...DISHES].sort((a,b)=>Number(canCook(life,b))-Number(canCook(life,a))).map(d=>{const can=canCook(life,d);return <li key={d.id}><button type="button" className="w3-tall" disabled={!can} onClick={()=>onCook(d)} aria-label={d.name+': '+Object.entries(d.uses).map(([k,n])=>n+' '+itemName(k,n)).join(', ')+(can?'':', not enough yet')}><DishPic id={d.id}/><small>{d.name}</small><span className="w3-needs">{Object.entries(d.uses).map(([k,n])=><Need key={k} id={k} n={n} of={life.basket[k]??0}/>)}</span></button></li>})}</ul></Drawer>
}

export function BuildDrawer({life,picked,onBuild,onPick,onTurn,onDown,close}:{life:IslandLife;picked:string|null;onBuild:(b:Buildable)=>void;onPick:(id:string|null)=>void;onTurn:()=>void;onDown:()=>void;close:()=>void}){
 const sel=life.built.find(b=>b.id===picked),name=(b:Built)=>BUILDS.find(q=>q.id===b.item)?.name??'Piece'
 return <Drawer label="Build on the island" close={close} done="Done" title={sel?<span className="w3-tools" role="group" aria-label={'Change the '+name(sel).toLowerCase()}><b>{name(sel)}</b><button type="button" onClick={onTurn}>Turn</button><button type="button" onClick={onDown}>Take down</button></span>:life.built.length?'Drag what you’ve built to move it.':'Pick something to build.'}>
  <ul className="w3-strip">{BUILDS.map(b=>{const can=canBuild(life,b);return <li key={b.id}><button type="button" className="w3-tall" disabled={!can} onClick={()=>onBuild(b)} aria-label={'Build '+b.name.toLowerCase()+': '+[b.wood&&b.wood+' wood',b.stone&&b.stone+' stone',b.stardust&&b.stardust+' stardust'].filter(Boolean).join(', ')+(can?'':', not enough yet')}><BuildPic id={b.id}/><small>{b.name}</small><span className="w3-needs">{b.wood>0&&<Need id="wood" n={b.wood} of={life.basket.wood??0}/>}{b.stone>0&&<Need id="stone" n={b.stone} of={life.basket.stone??0}/>}{!!b.stardust&&<Need id="stardust" n={b.stardust} of={life.basket.stardust??0}/>}</span></button></li>})}
   {life.built.length>0&&<li className="w3-gap" aria-hidden="true"/>}{life.built.map(b=><li key={b.id}><button type="button" aria-pressed={b.id===picked} aria-label={name(b)+', on the island'} onClick={()=>onPick(b.id===picked?null:b.id)}><BuildPic id={b.item}/><small>{name(b)}</small></button></li>)}</ul>
  <p className="w3-hint">You have {life.basket.wood??0} wood and {life.basket.stone??0} stone. Shake trees and chip rocks for more. Taking something down gives it all back.</p></Drawer>
}

type Tab='today'|'basket'|'journal'
export function BagDrawer({life,finished,today,trees,favors,winter,onGo,onBuild,close}:{life:IslandLife;finished:number;today:string;trees:number;favors:number;winter:boolean;onGo:(p:Place)=>void;onBuild:()=>void;close:()=>void}){
 const [tab,setTab]=useState<Tab>('today'),done=gatheredFrom(life,today),plots=life.plots.map(p=>plotState(p,finished,today)),count=(k:string)=>[...done].filter(d=>d.startsWith(k)).length
 const thirsty=plots.filter(p=>p?.thirsty).length,ready=plots.filter(p=>p?.ready).length,empty=plots.filter(p=>!p).length,dug=count('dig-')
 const jobs:{pic:string;text:string;ok:boolean;go?:Place}[]=[
  ready?{pic:'sunflower',text:ready+(ready===1?' bed is':' beds are')+' ready to pick',ok:false,go:'garden'}:thirsty?{pic:'sunflower',text:thirsty+(thirsty===1?' bed wants':' beds want')+' water',ok:false,go:'garden'}:empty===plots.length?{pic:'sunflower',text:'Plant something in the garden',ok:false,go:'garden'}:{pic:'sunflower',text:'The garden is happy',ok:true,go:'garden'},
  {pic:'letter',text:done.has('letter')?'Letter read':'There’s a letter for you',ok:done.has('letter'),go:'mailbox'},
  {pic:'dig',text:'Dig where it sparkles: '+dug+' of '+DIGS,ok:dug>=DIGS},
  {pic:'wood',text:'Shake trees for wood: '+count('tree-')+' of '+trees,ok:count('tree-')>=trees},
  {pic:'stone',text:'Chip rocks for stone: '+count('rock-')+' of 3',ok:count('rock-')>=3},
  {pic:'friend',text:favors?favors+(favors===1?' friend':' friends')+' could use a hand':'All your friends are helped out',ok:!favors},
 ]
 const things=Object.entries(life.basket).filter(([,n])=>n>0),met=(p:string,id:string)=>life.found[p+':'+id]??0
 const row=(title:string,have:number,of:number,list:ReactNode)=><section><h3>{title} <span>{have} of {of}</span></h3><ul>{list}</ul></section>
 const page=(key:string,known:boolean,pic:ReactNode,name:string,note:ReactNode)=><li key={key} className={known?'':'is-unmet'}>{pic}<b>{known?name:'Not met yet'}</b>{known&&<small>{note}</small>}</li>
 return <Drawer label="KONO’s bag" title="KONO’s bag" close={close}>
  <div className="w3-tabs" role="group" aria-label="In the bag">{([['today','Today'],['basket','Basket'],['journal','Journal']] as const).map(([id,label])=><button type="button" key={id} aria-pressed={tab===id} onClick={()=>setTab(id)}>{label}</button>)}</div>
  <div className="w3-page" tabIndex={0} role="group" aria-label={tab==='today'?'Today':tab==='basket'?'Basket':'Journal'}>
   {tab==='today'&&<><ul className="w3-jobs">{jobs.map(j=><li key={j.text} className={j.ok?'is-done':''}><JobPic id={j.pic}/><span>{j.text}</span>{j.ok&&<b>Done</b>}{j.go&&!j.ok&&<button type="button" onClick={()=>onGo(j.go!)} aria-label={'Go: '+j.text}>Go</button>}</li>)}</ul>
    <div className="w3-places" role="group" aria-label="Take KONO to">{([['garden','Garden'],['jetty','Jetty'],['pond','Pond'],['picnic',winter?'Campfire':'Picnic'],['house','House']] as const).map(([p,n])=><button type="button" key={p} onClick={()=>onGo(p)}>{n}</button>)}<button type="button" className="w3-build-go" onClick={onBuild}>Build</button></div>
    <p className="w3-hint">None of this has to be done. It’ll all keep until you’re back.</p></>}
   {tab==='basket'&&(things.length?<ul className="w3-basket">{things.sort(([a],[b])=>BASICS.indexOf(b)-BASICS.indexOf(a)).map(([k,n])=><li key={k}><ItemPic id={k}/><b>{n}</b><small>{itemName(k,n)}</small></li>)}</ul>:<p className="w3-hint">Nothing in here yet. Shake a tree, chip a rock, or pick something you’ve grown.</p>)}
   {tab==='journal'&&<div className="w3-journal">
    {row('Fish',Object.keys(life.fish).length,FISH.length,FISH.map(f=>{const c=life.fish[f.id];return page(f.id,!!c,<FishPic fish={f} dim={!c}/>,f.name,c&&<>{f.says}<br/>Biggest: {c.best} cm</>)}))}
    {row('Bugs',BUGS.filter(b=>met('bug',b.id)).length,BUGS.length,BUGS.map(b=>page(b.id,met('bug',b.id)>0,<BugPic bug={b} dim={!met('bug',b.id)}/>,b.name,b.says)))}
    {row('Found in the ground',RELICS.filter(r=>met('relic',r.id)).length,RELICS.length,RELICS.map(r=>page(r.id,met('relic',r.id)>0,<RelicPic id={r.id} dim={!met('relic',r.id)}/>,r.name,r.says)))}
    {row('Cooked',DISHES.filter(d=>met('dish',d.id)).length,DISHES.length,DISHES.map(d=>page(d.id,met('dish',d.id)>0,<DishPic id={d.id} dim={!met('dish',d.id)}/>,d.name,d.says)))}
   </div>}
  </div>
 </Drawer>
}
