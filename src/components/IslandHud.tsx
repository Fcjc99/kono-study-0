import {useEffect} from 'react'
import type {Stage} from '../store/konoPet'

/** Growth points per KONO level. Levels are worked out from KONO's growth points (nothing new is stored);
 * the stages (Baby, Kid…) still say what KONO is. */
const LV_POINTS=5

/** KONO's status bar over the bottom of the island, like the HUD of a side-scrolling online game: a level
 * badge, its name and stage, HP (how full) and MP (how happy) bars, and an EXP bar with the exact count and
 * percent. A new level brings a LEVEL UP banner over the island, once on this device (GREW UP when the level
 * starts a new stage). Loaded on its own after the island, so it costs the startup download nothing. Styles
 * live in sanctuary-polish.css (.maple-hud). */
export default function IslandHud({who,points,stage,full,happy}:{who:string;points:number;stage:Stage;full:number;happy:number}){
 const lv=1+Math.floor(points/LV_POINTS),exp=points%LV_POINTS,per=LV_POINTS
 useEffect(()=>{const key='kono-lv:'+who;let was=0;try{was=Number(localStorage.getItem(key)??'0')}catch{/* private mode */}
  if(lv!==was)try{localStorage.setItem(key,String(lv))}catch{/* private mode */}
  if(!was||lv<=was)return
  const grew=stage.at>(was-1)*LV_POINTS+LV_POINTS-1
  const timer=window.setTimeout(()=>void import('../delight').then(m=>m.levelUp(document.querySelector('.wb-island'),grew?'KONO GREW UP!':'LEVEL UP!')).catch(()=>undefined),700)
  return ()=>window.clearTimeout(timer)
 },[lv,who,stage.at])
 const bars=[['hp','HP','Full',full],['mp','MP','Happy',happy]] as const
 return <div className="maple-hud" role="group" aria-label="KONO’s stats">
  <span className="mh-lv"><small>Lv.</small>{lv}</span>
  <span className="mh-name">KONO<small>{stage.name}</small></span>
  {bars.map(([k,tag,name,v])=><span key={k} className={'mh-bar is-'+k} role="meter" aria-label={name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v)}>
   <b aria-hidden="true">{tag}</b><span className="mh-track"><i style={{width:Math.round(v)+'%'}}/><em aria-hidden="true">{Math.round(v)}/100</em></span>
  </span>)}
  <span className="mh-bar is-exp" role="meter" aria-label={'Experience to level '+(lv+1)} aria-valuemin={0} aria-valuemax={per} aria-valuenow={exp}>
   <b aria-hidden="true">EXP</b><span className="mh-track"><i style={{width:exp/per*100+'%'}}/><em aria-hidden="true">{exp}/{per} [{(exp/per*100).toFixed(2)}%]</em></span>
  </span>
 </div>
}
