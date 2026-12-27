import {useEffect,useId,useState} from 'react'
import {growth,type Stage} from '../store/konoPet'

/** Growth points per KONO level. Levels are worked out from KONO's growth points (nothing new is stored);
 * the stages (Baby, Kid…) still say what KONO is. */
const LV_POINTS=5

/** Where growth points come from (store/konoBond's bondPoints), in the words a player reads. */
const EARN:[string,string,string][]=[
 ['✅','Finish an assignment, test prep or task','+1'],
 ['🍙','Care for KONO on a new day (feed, pat or tuck in)','+3'],
 ['✨','Grant one of KONO’s wishes','+3'],
 ['🔎','Spot a find on the island','+2'],
 ['🐾','A friend comes to visit','+3'],
]

/** KONO's status bar over the bottom of the island, like the HUD of a side-scrolling online game: a level
 * badge, its name and stage, HP (how full) and MP (how happy) bars, and an EXP bar with the exact count and
 * percent. A new level brings a LEVEL UP banner over the island, once on this device (GREW UP when the level
 * starts a new stage).
 *
 * Two things make the loop visible. EXP earned while you were elsewhere (homework finished on Today, say)
 * pops up as "+3 EXP" when you come back, with the bar filling from where you last saw it; what was last
 * seen is remembered on this device only. And a "Next" goal names the next growth stage and how far off it
 * is; opening it explains exactly what earns EXP. Loaded on its own after the island, so it costs the
 * startup download nothing. Styles live in sanctuary-polish.css (.maple-hud). */
export default function IslandHud({who,points,stage,full,happy}:{who:string;points:number;stage:Stage;full:number;happy:number}){
 const seenKey='kono-exp-seen:'+who
 const [shown,setShown]=useState(()=>{try{const v=localStorage.getItem(seenKey);const n=v===null?NaN:Number(v);return Number.isFinite(n)&&n<points&&points-n<=50?n:points}catch{return points}})
 const [gain,setGain]=useState<{n:number;id:number}|null>(null)
 useEffect(()=>{
  try{localStorage.setItem(seenKey,String(points))}catch{/* private mode */}
  if(points<=shown)return
  const add=points-shown,timer=window.setTimeout(()=>{setGain(g=>({n:add,id:(g?.id??0)+1}));setShown(points)},650)
  return ()=>window.clearTimeout(timer)
 },[points,shown,seenKey])
 useEffect(()=>{if(!gain)return;const t=window.setTimeout(()=>setGain(null),2400);return ()=>window.clearTimeout(t)},[gain])
 const at=Math.min(shown,points)
 const lv=1+Math.floor(at/LV_POINTS),exp=at%LV_POINTS,per=LV_POINTS
 const realLv=1+Math.floor(points/LV_POINTS)
 useEffect(()=>{const key='kono-lv:'+who;let was=0;try{was=Number(localStorage.getItem(key)??'0')}catch{/* private mode */}
  if(realLv!==was)try{localStorage.setItem(key,String(realLv))}catch{/* private mode */}
  if(!was||realLv<=was)return
  const grew=stage.at>(was-1)*LV_POINTS+LV_POINTS-1
  const timer=window.setTimeout(()=>void import('../delight').then(m=>m.levelUp(document.querySelector('.wb-island'),grew?'KONO GREW UP!':'LEVEL UP!')).catch(()=>undefined),1300)
  return ()=>window.clearTimeout(timer)
 },[realLv,who,stage.at])
 const g=growth(points),next=g.next,howId='mh-how'+useId().replace(/:/g,'')
 const bars=[['hp','HP','Full',full],['mp','MP','Happy',happy]] as const
 return <div className="maple-hud" role="group" aria-label="KONO’s stats">
  <span className="mh-lv"><small>Lv.</small>{lv}</span>
  <span className="mh-name">KONO<small>{stage.name}</small></span>
  {bars.map(([k,tag,name,v])=><span key={k} className={'mh-bar is-'+k} role="meter" aria-label={name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v)}>
   <b aria-hidden="true">{tag}</b><span className="mh-track"><i style={{width:Math.round(v)+'%'}}/><em aria-hidden="true">{Math.round(v)}/100</em></span>
  </span>)}
  <span className={'mh-bar is-exp'+(gain?' is-gaining':'')} role="meter" aria-label={'Experience to level '+(lv+1)} aria-valuemin={0} aria-valuemax={per} aria-valuenow={exp}>
   <b aria-hidden="true">EXP</b><span className="mh-track"><i style={{width:exp/per*100+'%'}}/><em aria-hidden="true">{exp}/{per} [{(exp/per*100).toFixed(2)}%]</em></span>
  </span>
  <span className="mh-next">
   <button type="button" className="mh-next-pill" popoverTarget={howId} aria-label={next?'How KONO grows. Next: '+next.name+', '+g.toNext+' EXP to go':'How KONO grows'}><span aria-hidden="true">{next?next.icon:'⭐'}</span><span className="mh-next-text">{next?<>{next.name} <b>{g.toNext} EXP</b></>:'All grown up'}</span></button>
   <div className="mh-next-card" id={howId} popover="auto" role="dialog" aria-label="How KONO grows">
    <strong>How KONO grows</strong>
    {next&&<p className="mh-next-goal"><span aria-hidden="true">{next.icon}</span> <b>{next.name}</b> in {g.toNext} EXP. {next.note}</p>}
    <ul>{EARN.map(([i,what,pts])=><li key={what}><span aria-hidden="true">{i}</span>{what}<b>{pts}</b></li>)}</ul>
    <small>Every {LV_POINTS} EXP is a new level.</small>
    <button type="button" className="mh-next-close" popoverTarget={howId} popoverTargetAction="hide">Got it</button>
   </div>
  </span>
  <span className="mh-gain" role="status">{gain?<b key={gain.id}>+{gain.n} EXP</b>:null}</span>
 </div>
}
